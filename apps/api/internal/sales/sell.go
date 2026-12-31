package sales

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/commission"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

type sold struct {
	ID     uuid.UUID
	Change money.Rupiah
}

// sellKey dipakai bareng nota tanpa internet, jadi satu nomor cuma bisa jadi satu nota lewat jalur mana pun.
const sellKey = "sale.sell"

// Sell mencatat satu penjualan utuh: nota, uang, stok, dan utangnya. Salah satu gagal berarti semuanya batal.
func (s Service) Sell(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.SellRequest) (out contract.SaleResult, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		done, err := workspace.Once(ctx, p, sellKey, key, in, func() (sold, error) { return s.sell(ctx, p, in, nil) })
		if errors.Is(err, idempotency.ErrMismatch) {
			done, err = soldOffline(ctx, p, key, err)
		}
		if err != nil {
			return err
		}
		out.Change = done.Change
		out.Sale, err = one(ctx, p, done.ID)
		return err
	})
	return out, err
}

// sell memakai o cuma untuk nota yang sudah terjadi waktu internet putus.
// sell menjual, lalu mengirim tiketnya ke dapur. Yang dijual waktu internet putus sudah disajikan, jadi tidak masuk antrean dapur lagi.
func (s Service) sell(ctx context.Context, p *workspace.Place, in contract.SellRequest, o *offline) (sold, error) {
	if o != nil {
		out, _, err := settleCart(ctx, p, in, o, nil)
		return out, err
	}
	way, err := p.TillFlow(in.Flow)
	if err != nil {
		return sold{}, err
	}
	out, b, err := settleCart(ctx, p, in, o, nil)
	if err != nil || s.Kitchen == nil {
		return out, err
	}
	b.Out()
	return out, s.Kitchen.Sold(ctx, p, out.ID, b, in.Details, way)
}

// settleCart menulis notanya. fix diisi buat barang yang harganya sudah dikunci dan barangnya sudah di tangan pembeli, jadi harga dan tanggalnya tidak diperiksa lagi.
func settleCart(ctx context.Context, p *workspace.Place, in contract.SellRequest, o *offline, fix func(*bill) error) (out sold, basket *Bill, err error) {
	drawer, err := o.drawer(ctx, p)
	if err != nil {
		return out, nil, err
	}
	day, approved := o.terms(p)
	approved = approved || fix != nil
	b, err := composeOn(ctx, p, in.Cart, day, approved)
	if err != nil {
		return out, nil, err
	}
	if err := o.settle(b); err != nil {
		return out, nil, err
	}
	if fix != nil {
		if err := fix(b); err != nil {
			return out, nil, err
		}
	}
	used, err := readPoints(p, in.Points, in.Cart.CustomerId)
	if err != nil {
		return out, nil, err
	}
	points := money.Rupiah(used * int64(p.Business.PointsWorth))
	if points > b.total {
		return out, nil, problem.Field("points", "Poinnya lebih dari totalnya.")
	}
	delivery, err := o.delivery(p, in.Cart.Delivery)
	if err != nil {
		return out, nil, err
	}
	charges, due, err := b.charge(p, b.total-points, delivery, onlyCash(in))
	if err != nil {
		return out, nil, err
	}
	if o != nil && o.approved {
		charges, due = o.charges, b.total-points+o.charges.Sum("")
	}
	if in.Billed != nil {
		if billed, err := money.ParseRupiah(*in.Billed); err != nil || billed != due {
			return out, nil, problem.Rule("PRICE_CHANGED", "Harganya berubah. Yang ditagih "+billed.Text()+", sekarang "+due.Text()+".")
		}
	}
	details, serials, err := readDetails(p, in.Details)
	if err != nil {
		return out, nil, err
	}
	if len(serials) > 0 {
		// Dikunci satu usaha, supaya dua cabang tidak menjual nomor seri yang sama di detik yang sama.
		if err := p.LockShared(ctx); err != nil {
			return out, nil, err
		}
		sold, err := p.FindSoldSerials(ctx, dbgen.FindSoldSerialsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Serials: serials})
		if err != nil {
			return out, nil, err
		}
		if len(sold) > 0 {
			return out, nil, serialSold(sold[0])
		}
	}
	held, err := findHeld(ctx, p, in.HeldId)
	if err != nil {
		return out, nil, err
	}
	var approver *uuid.UUID
	var note *string
	if held != nil && held.Approval != nil && *held.Approval == "approved" {
		now, err := fingerprint(in.Cart, b.total)
		if err != nil {
			return out, nil, err
		}
		if bytes.Equal(now, held.ApprovalHash) {
			approver, note = held.DecidedBy, held.ApprovalReason
		}
	}
	if approver == nil && fix == nil {
		if err := b.check(p); err != nil {
			return out, nil, err
		}
	}
	if err := b.redeem(points); err != nil {
		return out, nil, err
	}
	pay, err := readPayments(in, due)
	if err != nil {
		return out, nil, err
	}
	if due := pay["cash"]; due > 0 {
		got, err := money.ParseRupiah(in.Received)
		if err != nil || got < due {
			return out, nil, problem.RuleField("NOT_ENOUGH", "Uangnya belum cukup.", "received", "Uangnya belum cukup.")
		}
		out.Change = got - due
	}
	debt := pay["credit"]
	if err := b.owe(ctx, p, in.Cart.CustomerId, debt, fix != nil); err != nil {
		return out, nil, err
	}
	pledged, err := dueOn(p, in.DueOn, debt)
	if err != nil {
		return out, nil, err
	}
	r := dbgen.InsertSaleParams{Kind: "sale", DueOn: pledged, Summary: b.summary(), Total: due, Charges: charges, Debt: debt, CustomerID: in.Cart.CustomerId, PriceGroupID: b.group, Details: details, Serials: serials, Note: note, ApproverID: approver, Points: points}
	if in.Cart.CustomerId != nil && p.On(Points) {
		r.PointsSpend, r.PointsEach = p.Business.PointsSpend, p.Business.PointsEach
	}
	if points > 0 {
		r.PointsWorth = p.Business.PointsWorth
	}
	r.DiscountKind, r.DiscountValue = split(b.discount)
	if err := b.creditSales(ctx, p, in.SalespersonId, &r); err != nil {
		return out, nil, err
	}
	o.stamp(p, &r)
	if err := insert(ctx, p, "A", drawer, &r, pay); err != nil {
		return out, nil, err
	}
	lines, parts := make([]dbgen.InsertSaleLinesParams, len(b.lines)), make([]product.Part, len(b.lines))
	for i, l := range b.lines {
		l.SaleID, lines[i] = r.ID, l.InsertSaleLinesParams
		lines[i].SaleID = r.ID
		base, err := money.MulDiv(int64(l.Quantity), int64(l.Factor), 1000)
		if err != nil {
			return out, nil, err
		}
		parts[i] = product.Part{ID: l.ProductID, Qty: money.Qty(base), Note: l.Note}
	}
	if err := workspace.Run(p.InsertSaleLines(ctx, lines).Exec); err != nil {
		return out, nil, err
	}
	needs, err := b.set.Needs(parts, p.On("resep"))
	if err != nil {
		return out, nil, err
	}
	if err := keepParts(ctx, p, r.ID, b.set, parts); err != nil {
		return out, nil, err
	}
	if err := stock.Take(ctx, p, stock.Event{ID: r.ID, Kind: "sale", Reason: "Terjual", Reference: &r.Number}, needs, approved); err != nil {
		return out, nil, err
	}
	if held != nil {
		if err := workspace.Changed(p.SellHeld(ctx, dbgen.SellHeldParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: held.ID, SoldAs: &r.ID})); err != nil {
			return out, nil, err
		}
	}
	if points > 0 {
		if err := movePoints(ctx, p, *in.Cart.CustomerId, source{sale: &r.ID}, "use", -used); err != nil {
			return out, nil, err
		}
	}
	seller := r.ActorID
	if r.SalespersonID != nil {
		seller = *r.SalespersonID
	}
	soldAt := time.Now()
	if r.SoldAt != nil {
		soldAt = *r.SoldAt
	}
	if err := commission.Sold(ctx, p, r.ID, seller, soldAt); err != nil {
		return out, nil, err
	}
	if err := paidUp(ctx, p, r.ID); err != nil {
		return out, nil, err
	}
	if b.discountBp() > 0 || slices.ContainsFunc(b.lines, billLine.bargained) {
		if err := p.Log(ctx, "sale.discount", r.ID, map[string]any{"gross": b.gross}, map[string]any{"number": r.Number, "total": due, "approver": approver}); err != nil {
			return out, nil, err
		}
	}
	out.ID = r.ID
	return out, &Bill{b}, nil
}

// insert menulis kepala nota, pembayarannya, dan uang lacinya. Uang plus berarti masuk.
func insert(ctx context.Context, p *workspace.Place, prefix string, drawer *cash.Drawer, r *dbgen.InsertSaleParams, pay map[string]money.Rupiah) error {
	var err error
	if r.Number, err = workspace.Number(ctx, p, prefix); err != nil {
		return err
	}
	r.TenantID, r.BusinessID, r.OutletID, r.ID = p.Tenant, p.Business.ID, p.Outlet.ID, uuid.New()
	if r.ActorID == uuid.Nil {
		r.ActorID = p.Me()
	}
	if r.Details == nil {
		r.Details = []byte("{}")
	}
	if r.Charges == nil {
		r.Charges = money.Charges{}
	}
	if r.Serials == nil {
		r.Serials = []string{}
	}
	if drawer != nil {
		r.ShiftID = &drawer.Shift.ID
	}
	if err := p.InsertSale(ctx, *r); err != nil {
		return err
	}
	var rows []dbgen.InsertPaymentsParams
	for _, m := range methods {
		if pay[m] != 0 {
			rows = append(rows, dbgen.InsertPaymentsParams{TenantID: p.Tenant, SaleID: r.ID, Method: m, Amount: pay[m]})
		}
	}
	if len(rows) > 0 {
		if err := workspace.Run(p.InsertPayments(ctx, rows).Exec); err != nil {
			return err
		}
	}
	if pay["cash"] == 0 {
		return nil
	}
	if drawer == nil {
		if r.ShiftID != nil {
			return nil // lacinya sudah ditutup, uangnya sudah ikut dihitung waktu itu
		}
		return errors.New("uang tunai tanpa laci")
	}
	kind := r.Kind
	if kind == "return" {
		kind = "refund"
	}
	return drawer.Move(ctx, p, kind, pay["cash"], r.ID, "")
}

// Record menulis nota tanpa barang, misalnya pelunasan utang atau jaminan wadah. Yang tunai butuh kasir terbuka.
func Record(ctx context.Context, p *workspace.Place, prefix string, r dbgen.InsertSaleParams, method string) (uuid.UUID, error) {
	drawer, err := cash.Find(ctx, p)
	if err == nil && drawer == nil && method == "cash" {
		_, err = cash.Need(ctx, p)
	}
	if err != nil {
		return uuid.Nil, err
	}
	err = insert(ctx, p, prefix, drawer, &r, map[string]money.Rupiah{method: r.Total})
	return r.ID, err
}

var methods = []string{"cash", "qris", "transfer", "credit"}

// onlyCash menjawab apakah tidak ada sebagian pun yang lewat QRIS, transfer, atau bayar nanti.
func onlyCash(in contract.SellRequest) bool {
	if in.Payments == nil {
		return in.Method == contract.SellRequestMethodCash
	}
	return !slices.ContainsFunc(*in.Payments, func(x contract.PaymentInput) bool {
		return string(x.Method) != "cash" && strings.Trim(x.Amount, "0") != ""
	})
}

func readPayments(in contract.SellRequest, total money.Rupiah) (map[string]money.Rupiah, error) {
	out := map[string]money.Rupiah{}
	if in.Payments == nil {
		if !in.Method.Valid() {
			return nil, problem.Field("payments", "Pilih cara bayarnya.")
		}
		out[string(in.Method)] = total
		return out, nil
	}
	f := workspace.Form{}
	var sum money.Rupiah
	for _, x := range *in.Payments {
		n, m := f.Money("payments", x.Amount, "Isi tiap bagiannya pakai angka."), string(x.Method)
		if _, twice := out[m]; twice || !x.Method.Valid() {
			f.Wrong("payments", "Isi tiap bagiannya pakai angka.")
		}
		out[m] = n
		sum += n
	}
	if sum != total {
		f.Wrong("payments", "Jumlah semua bagiannya harus sama dengan totalnya.")
	}
	return out, f.Err()
}

// dueOn membaca tanggal bonnya harus dibayar. Yang lunas tidak punya tanggal, jadi kirimannya diabaikan.
func dueOn(p *workspace.Place, s *string, debt money.Rupiah) (*money.Day, error) {
	if debt == 0 {
		return nil, nil
	}
	f := workspace.Form{}
	d := f.Day("due_on", s, "Pilih tanggalnya.")
	if err := f.Err(); err != nil || d == nil {
		return nil, err
	}
	if last := money.DayOf(time.Now().In(p.Zone()).AddDate(1, 0, 0)); *d < p.Today() || *d > last {
		return nil, problem.Field("due_on", "Pilih hari ini sampai setahun ke depan.")
	}
	return d, nil
}

// owe memastikan yang bayar nanti memang orang yang dikenal dan belum lewat batasnya. taken berarti barangnya sudah di tangan pembelinya, jadi bonnya tetap dicatat walau fitur Bayar nanti tidak ada di usaha itu.
func (b *bill) owe(ctx context.Context, p *workspace.Place, id *uuid.UUID, debt money.Rupiah, taken bool) error {
	if debt > 0 && !taken && !p.On("bayar_nanti") {
		return problem.Rule("FEATURE_OFF", "Bayar nanti belum dinyalain di menu Fitur.")
	}
	if id == nil {
		if debt > 0 {
			return problem.Field("customer_id", "Pilih dulu siapa yang bayar nanti.")
		}
		return nil
	}
	if debt > 0 {
		// Barisnya dikunci, jadi dua cabang tidak bisa sama-sama lolos dari batas yang sama.
		c, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: *id})
		if errors.Is(err, pgx.ErrNoRows) {
			return problem.Field("customer_id", "Pelanggannya udah nggak ada.")
		}
		if err != nil {
			return err
		}
		if c.CreditLimit != nil {
			owed, err := p.SumDebt(ctx, dbgen.SumDebtParams{TenantID: p.Tenant, CustomerID: *id})
			if err != nil {
				return err
			}
			rest, err := p.SumOrderDebt(ctx, dbgen.SumOrderDebtParams{TenantID: p.Tenant, CustomerID: *id})
			if err != nil {
				return err
			}
			if owed+rest+debt > *c.CreditLimit {
				return problem.Field("customer_id", "Lewat batasnya "+c.Name+".")
			}
		}
	}
	return p.TouchCustomer(ctx, dbgen.TouchCustomerParams{TenantID: p.Tenant, ID: *id})
}

func (b *bill) creditSales(ctx context.Context, p *workspace.Place, id *uuid.UUID, r *dbgen.InsertSaleParams) error {
	if id == nil {
		return nil
	}
	if _, err := p.FindActiveMember(ctx, dbgen.FindActiveMemberParams{TenantID: p.Tenant, ID: *id, BusinessID: p.Business.ID}); errors.Is(err, pgx.ErrNoRows) {
		return problem.Field("salesperson_id", "Pilih dari daftar karyawan.")
	} else if err != nil {
		return err
	}
	// Yang turun harga tidak membuat hak sales jadi minus.
	difference, share := max(b.total+b.points-b.gross, 0), money.Rupiah(0)
	switch p.Business.SalesMode {
	case "sales":
		share = difference
	case "split":
		n, err := money.MulDiv(int64(difference), int64(p.Business.SalesPct), 100)
		if err != nil {
			return err
		}
		share = money.Rupiah(n)
	}
	r.SalespersonID, r.SalesDifference, r.SalesShare = id, &difference, &share
	return nil
}

var (
	ownDetail = regexp.MustCompile(`^khas\.[a-z]{1,20}$`)
	between   = regexp.MustCompile(`[,;\s]+`)
)

func serialSold(s string) error {
	return problem.Rule("SERIAL_SOLD", "Nomor seri "+s+" udah pernah dijual. Cek lagi nomornya, ya.")
}

// readDetails cuma menyimpan isian milik fitur yang menyala. Nomor serinya ikut dipisah satu-satu.
func readDetails(p *workspace.Place, in *map[string]string) ([]byte, []string, error) {
	f, keep, serials := workspace.Form{}, map[string]string{}, []string{}
	if in != nil {
		if len(*in) > 20 {
			return nil, nil, problem.Field("details", "Isiannya kebanyakan.")
		}
		for k, v := range *in {
			if ownDetail.MatchString(k) || (catalog.AskedAtTill(k) && p.On(k)) {
				if v = f.Text("details", v, 300, ""); v != "" {
					keep[k] = v
				}
			}
		}
	}
	if err := f.Err(); err != nil {
		return nil, nil, err
	}
	for _, x := range between.Split(strings.ToUpper(keep["seri"]), -1) {
		if x == "" {
			continue
		}
		if slices.Contains(serials, x) {
			return nil, nil, serialSold(x)
		}
		serials = append(serials, x)
	}
	raw, err := json.Marshal(keep)
	return raw, serials, err
}
