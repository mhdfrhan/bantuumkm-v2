package storefront

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/workspace"
)

var postalOK = regexp.MustCompile(`^[1-9][0-9]{4}$`)

// orderCode tidak urut, jadi orang luar tidak bisa menghitung pesanan tokonya.
func orderCode() string { return secret.Code(8) }

// request adalah satu pesanan toko dengan isinya, pembayarannya, dan pengirimannya.
type request struct {
	row      dbgen.ListStoreRequestsRow
	lines    []contract.ShopLine
	pays     []dbgen.ListStorePaymentsRow
	shipment *dbgen.ListStoreShipmentsRow
}

func gather(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID, rows []dbgen.ListStoreRequestsRow) ([]*request, error) {
	out, by, ids := make([]*request, len(rows)), map[uuid.UUID]*request{}, make([]uuid.UUID, len(rows))
	for i, r := range rows {
		out[i] = &request{row: r, lines: []contract.ShopLine{}}
		by[r.ID], ids[i] = out[i], r.ID
	}
	lines, err := q.LoadStoreRequestLines(ctx, dbgen.LoadStoreRequestLinesParams{TenantID: tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, l := range lines {
		r := by[l.RequestID]
		r.lines = append(r.lines, contract.ShopLine{ProductId: l.ProductID, UnitId: l.UnitID, Name: l.Name, Unit: l.Unit, Quantity: int32(l.Quantity), Price: l.Price, Total: l.Total, Note: l.Note})
	}
	pays, err := q.ListStorePayments(ctx, dbgen.ListStorePaymentsParams{TenantID: tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	for _, x := range pays {
		by[x.RequestID].pays = append(by[x.RequestID].pays, x)
	}
	ships, err := q.ListStoreShipments(ctx, dbgen.ListStoreShipmentsParams{TenantID: tenant, Ids: ids})
	for i, x := range ships {
		by[x.RequestID].shipment = &ships[i]
	}
	return out, err
}

func one(ctx context.Context, q *dbgen.Queries, tenant, business, id uuid.UUID) (*request, error) {
	rows, err := q.ListStoreRequests(ctx, dbgen.ListStoreRequestsParams{TenantID: tenant, BusinessID: business, One: &id, Before: time.Date(9999, 1, 1, 0, 0, 0, 0, time.UTC), BeforeID: uuid.Max, Size: 1})
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, access.ErrNotFound
	}
	out, err := gather(ctx, q, tenant, rows)
	if err != nil {
		return nil, err
	}
	return out[0], nil
}

// received berarti uangnya pernah masuk lewat penyedia bayar, termasuk yang masih perlu dicek.
func (r *request) received() bool {
	for _, x := range r.pays {
		if x.Status == "paid" || x.Status == "check" {
			return true
		}
	}
	return false
}

func (r *request) paid() bool {
	if r.row.OrderID != nil {
		return r.row.OrderPaid
	}
	for _, x := range r.pays {
		if x.Status == "paid" {
			return true
		}
	}
	return false
}

func (r *request) payment() *contract.ShopPaymentState {
	if len(r.pays) == 0 {
		return nil
	}
	x := r.pays[len(r.pays)-1]
	out := contract.ShopPaymentState{Status: contract.ShopPaymentStateStatus(x.Status), Amount: x.Amount, Until: x.ExpiresAt, Qr: x.Qr}
	if x.Status == "waiting" && time.Now().After(x.ExpiresAt) {
		out.Status = "expired"
	}
	if out.Status != "waiting" {
		out.Qr = nil
	}
	return &out
}

// status menghitung yang lewat waktu waktu dibaca, jadi tidak ada petugas yang harus menutupnya tepat waktu.
func (r *request) status() string {
	if r.row.OrderCancelled {
		return "cancelled"
	}
	if r.row.Status != "pending" || r.paid() {
		return r.row.Status
	}
	if time.Since(r.row.CreatedAt) > requestAge {
		return "expired"
	}
	if p := r.payment(); r.row.Pay == "online" && p != nil && p.Status == "expired" {
		return "expired"
	}
	return "pending"
}

func (s Service) buyer(tenant, id uuid.UUID, sealed []byte) (b buyer, err error) {
	raw, err := s.Box.Open(buyerPurpose(tenant, id), sealed)
	if err != nil {
		return b, err
	}
	return b, json.Unmarshal(raw, &b)
}

/* Staf */

// BuyerPhone adalah nomor yang ditulis pembeli untuk pesanan papan ini. Kosong kalau bukan dari toko online, atau orangnya tidak menjawab pesanan toko.
func (s Service) BuyerPhone(ctx context.Context, c workspace.Caller, at workspace.At, target uuid.UUID) (phone *string, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreAnswer), func(ctx context.Context, p *workspace.Place) error {
		r, err := p.FindBuyerOfOrder(ctx, dbgen.FindBuyerOfOrderParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Target: target})
		if workspace.None(err) {
			return nil
		}
		if err != nil {
			return err
		}
		b, err := s.buyer(p.Tenant, r.ID, r.SealedBuyer)
		phone = &b.Phone
		return err
	})
	// Yang tidak boleh melihat nomornya tetap dapat tautannya.
	if no := (*problem.Problem)(nil); errors.As(err, &no) || errors.Is(err, access.ErrNotFound) {
		return nil, nil
	}
	return phone, err
}

func (s Service) shown(ctx context.Context, p *workspace.Place, r *request) (contract.StoreOrder, error) {
	x := r.row
	out := contract.StoreOrder{Id: x.ID, Number: x.Number, Status: contract.StoreOrderStatus(r.status()), Note: x.Note, Receive: x.Receive, Area: x.Area, Pay: x.Pay, Lines: r.lines, Goods: x.Goods, Extra: x.Extra, ExtraName: x.ExtraName, Shipping: x.Shipping, Total: x.Total, At: x.CreatedAt,
		Reason: x.Reason, Decider: x.Decider, OrderId: x.OrderID, OrderNumber: x.OrderNumber, Stage: x.OrderStage, Paid: r.paid(), ShippedWith: x.ShippedWith, Tracking: x.Tracking, Payment: r.payment(),
		Deposit: x.Deposit, Received: r.amount(), Since: x.Since}
	if x.Need != nil {
		need := contract.StoreOrderNeed(*x.Need)
		out.Need = &need
	}
	// Nama dan alamat orang cuma buat yang memang menjawab pesanannya.
	if x.SealedBuyer != nil && p.Can(access.StoreAnswer) {
		b, err := s.buyer(p.Tenant, x.ID, x.SealedBuyer)
		if err != nil {
			return out, err
		}
		out.Name, out.Phone, out.Address = &b.Name, &b.Phone, &b.Address
	}
	if p.Can(access.StoreAnswer) {
		out.Trouble, out.CancelReason, out.Earlier, out.Dropped, out.Blocked = x.TroubleNote, x.CancelReason, &x.Earlier, &x.Dropped, &x.Blocked
	}
	if r.shipment != nil {
		out.Shipment = &contract.StoreShipment{Status: contract.StoreShipmentStatus(r.shipment.Status), Service: r.shipment.Service, Cost: r.shipment.Cost}
	}
	if out.Status == "pending" {
		if q, err := s.Orders.QuoteOnline(ctx, p, r.wanted(), deref(x.Shipping)); err == nil {
			out.CurrentTotal = &q.Total
		}
	}
	return out, nil
}

func (r *request) wanted() []orders.OnlineLine {
	out := make([]orders.OnlineLine, len(r.lines))
	for i, l := range r.lines {
		out[i] = orders.OnlineLine{Product: l.ProductId, Unit: l.UnitId, Name: l.Name, Quantity: int(l.Quantity), Note: l.Note, Price: l.Price, Total: l.Total}
	}
	return out
}

func deref(n *money.Rupiah) money.Rupiah {
	if n == nil {
		return 0
	}
	return *n
}

func (s Service) List(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.StoreOrders, err error) {
	out.Items = []contract.StoreOrder{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreRead), func(ctx context.Context, p *workspace.Place) error {
		if _, err := here(ctx, p); err != nil {
			return err
		}
		rows, err := p.ListStoreRequests(ctx, dbgen.ListStoreRequestsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil {
			return err
		}
		// Yang perlu dicek selalu ikut di halaman pertama, seberapa pun lamanya, jadi angkanya di menu selalu ketemu isinya.
		shown := rows
		if cursor == nil {
			asks, err := p.ListStoreRequests(ctx, dbgen.ListStoreRequestsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Needing: true, Before: page.Before, BeforeID: page.ID, Size: 200})
			if err != nil {
				return err
			}
			for _, a := range asks {
				if !slices.ContainsFunc(rows, func(r dbgen.ListStoreRequestsRow) bool { return r.ID == a.ID }) {
					shown = append(shown, a)
				}
			}
		} else {
			shown = slices.DeleteFunc(slices.Clone(rows), func(r dbgen.ListStoreRequestsRow) bool { return r.Need != nil })
		}
		all, err := gather(ctx, p.Queries, p.Tenant, shown)
		if err != nil {
			return err
		}
		for _, r := range all {
			v, err := s.shown(ctx, p, r)
			if err != nil {
				return err
			}
			out.Items = append(out.Items, v)
		}
		if n := len(rows); n > 0 {
			out.Next = workspace.Next(n == pageSize, rows[n-1].CreatedAt, rows[n-1].ID)
		}
		return nil
	})
	return out, err
}

// answer membuka satu pesanan buat dijawab. Kunci cabangnya sudah dipegang, jadi dua staf tidak bisa menjawab bersamaan.
func (s Service) answer(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, fn func(context.Context, *workspace.Place, *store, *request) error) (out contract.StoreOrder, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StoreAnswer), func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		if err := p.LockPlace(ctx, uuid.NewSHA1(p.Business.ID, []byte("store_requests"))); err != nil {
			return err
		}
		r, err := one(ctx, p.Queries, p.Tenant, p.Business.ID, id)
		if err != nil {
			return err
		}
		if err := fn(ctx, p, x, r); err != nil {
			return err
		}
		if r, err = one(ctx, p.Queries, p.Tenant, p.Business.ID, id); err != nil {
			return err
		}
		out, err = s.shown(ctx, p, r)
		return err
	})
	return out, err
}

func (s Service) Accept(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.AcceptStoreOrderRequest) (contract.StoreOrder, error) {
	return s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, x *store, r *request) error {
		// Fitur tambahannya boleh sudah habis. Yang terlanjur dipesan pembeli tetap bisa dilayani.
		if r.row.Status != "pending" {
			return alreadyDone
		}
		if r.status() == "expired" {
			return problem.Rule("TOO_LATE", "Udah lewat 24 jam. Hubungi pembelinya lewat WA, terus minta pesan lagi.")
		}
		if r.row.Pay == "online" && !r.paid() {
			return problem.Rule("NOT_PAID", "Pembelinya belum bayar.")
		}
		if r.row.SealedBuyer == nil {
			return problem.Rule("TOO_LATE", "Data pembelinya udah dihapus.")
		}
		ship := deref(r.row.Shipping)
		if r.row.Shipping == nil {
			f := workspace.Form{}
			if ship = f.Money("shipping", workspace.Str(in.Shipping), "Isi ongkirnya. Kalau gratis, isi 0."); ship < 0 || ship > 10_000_000 {
				f.Wrong("shipping", "Ongkirnya 0 sampai 10 juta.")
			}
			if err := f.Err(); err != nil {
				return err
			}
		}
		b, err := s.buyer(p.Tenant, id, r.row.SealedBuyer)
		if err != nil {
			return err
		}
		o := orders.Online{Number: r.row.Number, Buyer: b.Name, Address: b.Address, Note: r.row.Note, Lines: r.wanted(), Shipping: ship, Deposit: r.row.Deposit, ReadyBy: time.Now().Add(time.Duration(readyHours(x)) * time.Hour)}
		if r.row.Pay == "online" {
			o.Paid = r.row.Total
		}
		order, number, total, err := s.Orders.AcceptOnline(ctx, p, o)
		if err != nil {
			return err
		}
		// Pembeli selalu ditagih sebanyak yang dia setujui, ditambah ongkir yang memang belum pasti. Yang masih bisa beda cuma pajaknya.
		if agreed := r.row.Total + ship - deref(r.row.Shipping); in.Total != agreed.String() {
			return repriced
		} else if total != agreed {
			return problem.Rule("PRICE_UP", "Aturan pajak di notamu berubah sesudah pembelinya pesan. Balikin dulu aturannya, atau tolak dan minta dia pesan lagi.")
		}
		me := p.Me()
		if err := workspace.Changed(p.DecideStoreRequest(ctx, dbgen.DecideStoreRequestParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, Status: "accepted", DecidedBy: &me, OrderID: &order, Ship: &ship, Sum: &total})); err != nil {
			return err
		}
		return p.Log(ctx, "store.accept", id, nil, map[string]any{"number": r.row.Number, "order": number})
	})
}

func readyHours(x *store) int32 {
	if x.live != nil {
		return x.live.ReadyHours
	}
	return x.draft.ReadyHours
}

func (s Service) Reject(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.RejectStoreOrderRequest) (contract.StoreOrder, error) {
	f := workspace.Form{}
	reason := f.Text("reason", in.Reason, 160, "Kasih tahu alasannya, pembelinya bakal baca.")
	if err := f.Err(); err != nil {
		return contract.StoreOrder{}, err
	}
	return s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ *store, r *request) error {
		if r.row.Status != "pending" {
			return alreadyDone
		}
		me := p.Me()
		if err := workspace.Changed(p.DecideStoreRequest(ctx, dbgen.DecideStoreRequestParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, Status: "rejected", DecidedBy: &me, Reason: &reason})); err != nil {
			return err
		}
		// Uangnya ada di akun usahanya, jadi pengembaliannya ditandai supaya tidak terlupa.
		if err := p.FlagStorePayment(ctx, dbgen.FlagStorePaymentParams{TenantID: p.Tenant, RequestID: id}); err != nil {
			return err
		}
		return p.Log(ctx, "store.reject", id, nil, map[string]any{"number": r.row.Number, "reason": reason})
	})
}

func (s Service) Track(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.TrackStoreOrderRequest) (contract.StoreOrder, error) {
	f := workspace.Form{}
	with := f.Text("shipped_with", in.ShippedWith, 40, "Isi nama kurirnya.")
	code := f.Text("tracking", in.Tracking, 60, "Isi nomor resinya.")
	if err := f.Err(); err != nil {
		return contract.StoreOrder{}, err
	}
	return s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ *store, r *request) error {
		if r.row.Status != "accepted" || r.row.OrderCancelled {
			return problem.Rule("NOT_ACCEPTED", "Terima dulu pesanannya, baru isi resinya.")
		}
		if err := workspace.Changed(p.TrackStoreRequest(ctx, dbgen.TrackStoreRequestParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, ShippedWith: &with, Tracking: &code})); err != nil {
			return err
		}
		return p.Log(ctx, "store.track", id, map[string]any{"tracking": r.row.Tracking}, map[string]any{"number": r.row.Number, "tracking": code})
	})
}
