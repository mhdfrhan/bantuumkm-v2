package sales

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/stock"
	"bantuumkm/api/internal/workspace"
)

var notRefundable = problem.Rule("ALREADY_DONE", "Nota ini nggak bisa dikembaliin lagi.")

type back struct {
	dbgen.LoadSaleLinesRow
	now    money.Qty
	value  money.Rupiah
	points money.Rupiah
}

// weigh menghitung uang yang kembali dari harga yang benar-benar dibayar, bukan harga di daftar barang.
func weigh(ctx context.Context, p *workspace.Place, sale dbgen.ListSalesRow, in contract.ReturnRequest) (lines []back, charges money.Charges, total money.Rupiah, reason string, err error) {
	f := workspace.Form{}
	reason = f.Text("reason", in.Reason, 200, "Tulis alasannya biar gampang dicek nanti.")
	if in.Method != nil && !in.Method.Valid() {
		f.Wrong("method", "Pilih uangnya balik lewat apa.")
	}
	if err = f.Err(); err != nil {
		return
	}
	if sale.Kind != "sale" {
		return nil, nil, 0, reason, notRefundable
	}
	rows, err := p.LoadSaleLines(ctx, dbgen.LoadSaleLinesParams{TenantID: p.Tenant, Ids: []uuid.UUID{sale.ID}})
	if err != nil {
		return
	}
	if len(rows) == 0 {
		if sale.HasReturns {
			err = notRefundable
		}
		return nil, nil, sale.Total, reason, err
	}
	if !slices.ContainsFunc(rows, func(r dbgen.LoadSaleLinesRow) bool { return r.Returned < r.Quantity }) {
		return nil, nil, 0, reason, notRefundable
	}
	const tooMany = "Jumlahnya lebih dari yang dibeli."
	want := map[int]money.Qty{}
	if in.Lines != nil {
		for _, l := range *in.Lines {
			n, e := money.ParseQty(l.Quantity)
			if _, twice := want[l.Line]; e != nil || twice || l.Line < 0 || l.Line >= len(rows) {
				return nil, nil, 0, reason, problem.Field("lines", tooMany)
			}
			want[l.Line] = n
		}
	}
	// goods seluruh barangnya, gone yang sudah balik sebelum ini. Tambahannya ikut balik sebanding.
	var goods, gone money.Rupiah
	all := true
	for i, r := range rows {
		left := r.Quantity - r.Returned
		was, e := money.Part(r.Total, r.Quantity, r.Returned)
		if e != nil {
			return nil, nil, 0, reason, e
		}
		goods, gone = goods+r.Total, gone+was
		n := left
		if in.Lines != nil {
			n = want[i]
		}
		all = all && n == left
		if n == 0 {
			continue
		}
		if n > left {
			return nil, nil, 0, reason, problem.Field("lines", tooMany)
		}
		v, e := money.Refund(r.Total, r.Quantity, r.Returned, n)
		if e != nil {
			return nil, nil, 0, reason, e
		}
		// Poin yang dulu dipakai balik jadi poin, bukan jadi uang.
		points, e := money.Refund(r.Points, r.Quantity, r.Returned, n)
		if e != nil {
			return nil, nil, 0, reason, e
		}
		total += v
		lines = append(lines, back{r, n, v, points})
	}
	if len(lines) == 0 {
		return nil, nil, 0, reason, problem.Field("lines", "Pilih dulu yang dikembaliin.")
	}
	if charges, err = sale.Charges.Refund(goods, gone, gone+total, all); err != nil {
		return nil, nil, 0, reason, err
	}
	return lines, charges, total + charges.Sum(""), reason, nil
}

// refund membuat nota R. Utang di notanya dipotong duluan, sisanya baru keluar sebagai uang.
func (s Service) refund(ctx context.Context, p *workspace.Place, id uuid.UUID, in contract.ReturnRequest, asked *dbgen.ListReturnRequestsRow) (uuid.UUID, error) {
	sale, err := find(ctx, p, id)
	if err != nil {
		return id, err
	}
	lines, charges, total, reason, err := weigh(ctx, p, sale, in)
	if err != nil {
		return id, err
	}
	// Yang disetujui adalah uang sebesar itu untuk nota itu. Kalau notanya sudah berubah, harus diajukan lagi.
	if asked != nil && total != asked.Value {
		return id, problem.Rule("ALREADY_DONE", "Notanya udah berubah sejak diajuin. Tolak dulu, terus minta diajuin lagi.")
	}
	if sale.CustomerID != nil {
		// Dikunci bareng pelunasan, karena cabang lain bisa menerima bayaran utang nota ini di saat yang sama.
		if _, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: *sale.CustomerID}); err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return id, err
		}
	}
	debt, err := p.LockSaleDebt(ctx, dbgen.LockSaleDebtParams{TenantID: p.Tenant, ID: id})
	if err != nil {
		return id, err
	}
	forgiven := min(total, debt)
	out, method := total-forgiven, "cash"
	if in.Method != nil {
		method = string(*in.Method)
	} else {
		paid, err := p.LoadPayments(ctx, dbgen.LoadPaymentsParams{TenantID: p.Tenant, Ids: []uuid.UUID{id}})
		if err != nil {
			return id, err
		}
		for _, x := range paid {
			if x.Method != "credit" {
				method = x.Method
				break
			}
		}
	}
	drawer, err := cash.Find(ctx, p)
	if err != nil {
		return id, err
	}
	if drawer == nil && out > 0 && method == "cash" {
		if _, err := cash.Need(ctx, p); err != nil {
			return id, err
		}
	}
	names, points := make([]string, len(lines)), money.Rupiah(0)
	for i, l := range lines {
		points += l.points
		names[i] = l.Name + " " + l.now.Text() + " " + l.Unit
	}
	what := strings.Join(names, ", ")
	if len(lines) == 0 {
		what = sale.Summary
	}
	note := reason
	if asked != nil {
		note += " (diminta " + asked.Actor + ")"
	}
	pay := map[string]money.Rupiah{"credit": -forgiven}
	pay[method] -= out
	for i := range charges {
		charges[i].Amount = -charges[i].Amount
	}
	r := dbgen.InsertSaleParams{Kind: "return", Charges: charges, Summary: workspace.Cut("Kembali "+what, 2000), Total: -total, CustomerID: sale.CustomerID, OriginID: &id, Note: &note, Points: points}
	if err := insert(ctx, p, "R", drawer, &r, pay); err != nil {
		return id, err
	}
	if forgiven > 0 {
		if err := settle(ctx, p, id, r.ID, forgiven); err != nil {
			return id, err
		}
	}
	rows := make([]dbgen.InsertSaleLinesParams, len(lines))
	for i, l := range lines {
		if _, err := p.AddReturned(ctx, dbgen.AddReturnedParams{TenantID: p.Tenant, SaleID: id, Position: l.Position, Quantity: l.now}); err != nil {
			return id, err
		}
		rows[i] = dbgen.InsertSaleLinesParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, SaleID: r.ID, Position: int16(i), ProductID: l.ProductID, Name: l.Name, Quantity: l.now, Unit: l.Unit, Factor: l.Factor, Price: l.Price,
			ListPrice: l.ListPrice, PriceKind: l.PriceKind, Total: l.value, Points: l.points, Cost: l.Cost, Labor: l.Labor, RecipeVersion: l.RecipeVersion, Reason: l.Reason, Note: l.Note}
	}
	if len(rows) > 0 {
		if err := workspace.Run(p.InsertSaleLines(ctx, rows).Exec); err != nil {
			return id, err
		}
		if err := shelve(ctx, p, sale, r.ID, lines, in.Sellable); err != nil {
			return id, err
		}
	}
	if points > 0 {
		if err := giveBack(ctx, p, *sale.CustomerID, id, r.ID); err != nil {
			return id, err
		}
	}
	if err := paidUp(ctx, p, id); err != nil {
		return id, err
	}
	if s.Kitchen != nil {
		if err := s.Kitchen.Refunded(ctx, p, id, reason); err != nil {
			return id, err
		}
	}
	if err := p.Log(ctx, "sale.refund", id, nil, map[string]any{"number": sale.Number, "as": r.Number, "total": total, "reason": reason, "sellable": in.Sellable}); err != nil {
		return id, err
	}
	return r.ID, notify.Tell(ctx, p, notify.Event{Kind: notify.Returned, Key: r.ID.String(), Title: "Ada barang dikembaliin", Summary: "Nota " + sale.Number + ", dicatat " + p.Actor.Name, Module: "transaksi", Details: []notify.Detail{
		{Label: "Nota", Value: sale.Number}, {Label: "Dicatat oleh", Value: p.Actor.Name}, {Label: "Uang kembali", Value: out.Text()}, {Label: "Alasan", Value: reason}}})
}

func settle(ctx context.Context, p *workspace.Place, sale, by uuid.UUID, amount money.Rupiah) error {
	if _, err := p.ReduceDebt(ctx, dbgen.ReduceDebtParams{TenantID: p.Tenant, ID: sale, Amount: amount}); err != nil {
		return err
	}
	return p.InsertSettlement(ctx, dbgen.InsertSettlementParams{TenantID: p.Tenant, SaleID: sale, SettledBy: by, Amount: amount})
}

// keepParts mencatat barang yang keluar untuk tiap baris nota.
func keepParts(ctx context.Context, p *workspace.Place, sale uuid.UUID, set product.Set, parts []product.Part) error {
	rows := []dbgen.InsertSaleLineStockParams{}
	for i, x := range parts {
		needs, err := set.Needs([]product.Part{x}, p.On("resep"))
		if err != nil {
			return err
		}
		for _, n := range needs {
			rows = append(rows, dbgen.InsertSaleLineStockParams{TenantID: p.Tenant, SaleID: sale, Position: int16(i), ProductID: n.Item.ID, Quantity: n.Qty})
		}
	}
	if len(rows) == 0 {
		return nil
	}
	return workspace.Run(p.InsertSaleLineStock(ctx, rows).Exec)
}

// returned menghitung barang yang balik dari catatan waktu dijual. Dihitung menumpuk, jadi retur sedikit-sedikit tetap pas.
func returned(set product.Set, lines []back, kept []dbgen.ListSaleLineStockRow) (out []stock.Need, err error) {
	for _, l := range lines {
		for _, k := range kept {
			x := set[k.ProductID]
			if k.Position != l.Position || x == nil || (!x.Tracked && x.Row.PurgedAt == nil) {
				continue
			}
			n, err := money.Refund(money.Rupiah(k.Quantity), l.Quantity, l.Returned, l.now)
			if err != nil {
				return nil, err
			}
			if i := slices.IndexFunc(out, func(y stock.Need) bool { return y.Item.ID == x.ID }); i >= 0 {
				out[i].Qty += money.Qty(n)
			} else {
				out = append(out, stock.Need{Item: &x.Item, Qty: money.Qty(n)})
			}
		}
	}
	return out, nil
}

// shelve menaruh barangnya balik ke rak, atau mencatat modalnya hilang kalau sudah tidak layak jual.
func shelve(ctx context.Context, p *workspace.Place, sale dbgen.ListSalesRow, event uuid.UUID, lines []back, sellable bool) error {
	var lost money.Rupiah
	parts, ids := make([]product.Part, len(lines)), make([]uuid.UUID, len(lines))
	for i, l := range lines {
		base, err := money.MulDiv(int64(l.now), int64(l.Factor), 1000)
		if err != nil {
			return err
		}
		parts[i], ids[i] = product.Part{ID: l.ProductID, Qty: money.Qty(base), Note: l.Note}, l.ProductID
		if l.Cost != nil {
			v, err := l.Cost.Times(l.now)
			if err != nil {
				return err
			}
			lost += v
		}
	}
	if !sellable {
		return stock.Lose(ctx, p, event, lost)
	}
	kept, err := p.ListSaleLineStock(ctx, dbgen.ListSaleLineStockParams{TenantID: p.Tenant, SaleID: sale.ID})
	if err != nil {
		return err
	}
	for _, k := range kept {
		ids = append(ids, k.ProductID)
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return err
	}
	needs, err := returned(set, lines, kept)
	if len(kept) == 0 {
		needs, err = set.Needs(parts, p.On("resep"))
	}
	if err != nil {
		return err
	}
	lost = 0
	for _, n := range needs {
		// Yang balik tidak boleh melebihi yang dulu keluar.
		taken, err := p.SumOriginTaken(ctx, dbgen.SumOriginTakenParams{TenantID: p.Tenant, ProductID: n.Item.ID, Origin: sale.ID})
		if err != nil {
			return err
		}
		if n.Qty = min(n.Qty, taken); n.Qty <= 0 {
			continue
		}
		if x := set[n.Item.ID]; x.Row.PurgedAt != nil {
			v, err := set.Of(x, n.Qty)
			if err != nil {
				return err
			}
			lost += v
			continue
		}
		if err := stock.GiveBack(ctx, p, stock.Event{ID: event, Kind: "sale_return", Reason: "Barang balik dari pembeli", Reference: &sale.Number, Origin: &sale.ID}, n.Item, n.Qty); err != nil {
			return err
		}
	}
	return stock.Lose(ctx, p, event, lost)
}

func (s Service) Refund(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReturnRequest) (out contract.Sale, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.RefundsCreate), func(ctx context.Context, p *workspace.Place) error {
		made, err := workspace.Once(ctx, p, "sale.refund", key, []any{id, in}, func() (uuid.UUID, error) { return s.refund(ctx, p, id, in, nil) })
		if err != nil {
			return err
		}
		out, err = one(ctx, p, made)
		return err
	})
	return out, err
}

// AskRefund dipakai kasir yang boleh melihat notanya, tapi tidak boleh mengembalikan uang sendiri.
func (s Service) AskRefund(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.ReturnRequest) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesReadAll, access.SalesReadOwn), func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "refund.ask", key, []any{id, in}, func() (uuid.UUID, error) { return id, ask(ctx, p, id, in) })
		return err
	})
}

func ask(ctx context.Context, p *workspace.Place, id uuid.UUID, in contract.ReturnRequest) error {
	sale, err := find(ctx, p, id)
	if err != nil {
		return err
	}
	if mine := onlyMine(p); mine != nil && sale.ActorID != *mine {
		return access.ErrNotFound
	}
	_, _, total, reason, err := weigh(ctx, p, sale, in)
	if err != nil {
		return err
	}
	raw, err := json.Marshal(in)
	if err != nil {
		return err
	}
	n, err := p.InsertReturnRequest(ctx, dbgen.InsertReturnRequestParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: uuid.New(), SaleID: id, Request: raw, Reason: reason, Value: total, CreatedBy: p.Me()})
	if err != nil {
		return err
	}
	if n == 0 {
		return problem.Rule("ALREADY_DONE", "Nota ini udah diajuin. Tinggal nunggu dicek.")
	}
	return p.Log(ctx, "refund.ask", id, nil, map[string]any{"number": sale.Number, "value": total, "reason": reason})
}

/* Tautan nota */

const codeLength = 20

func (s Service) receiptCode(tenant, sale uuid.UUID, generation int32) string {
	raw, _ := json.Marshal([]any{tenant, sale, generation})
	return s.Box.Derive("receipt", string(raw), codeLength)
}

func (s Service) receipt(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesReadAll, access.SalesReadOwn, access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		sale, err := find(ctx, p, id)
		if err != nil {
			return err
		}
		if mine := onlyMine(p); sale.Kind == "deposit" || (mine != nil && sale.ActorID != *mine) {
			return access.ErrNotFound
		}
		return fn(ctx, p)
	})
}

// share mengembalikan kode yang sama selama belum dicabut. Yang disimpan cuma sidiknya.
func (s Service) share(ctx context.Context, p *workspace.Place, id uuid.UUID, row dbgen.InsertReceiptLinkParams, action string) (string, error) {
	g, err := p.FindReceiptGeneration(ctx, dbgen.FindReceiptGenerationParams{TenantID: p.Tenant, Target: id})
	if err != nil {
		return "", err
	}
	if g.Live > 0 {
		return s.receiptCode(p.Tenant, id, g.Live), nil
	}
	code := s.receiptCode(p.Tenant, id, g.Last+1)
	row.CodeHash, row.TenantID, row.Generation = s.Box.Fingerprint("receipt.link", code), p.Tenant, g.Last+1
	if err := p.InsertReceiptLink(ctx, row); err != nil {
		return "", err
	}
	return code, p.Log(ctx, action, id, nil, nil)
}

func revoke(ctx context.Context, p *workspace.Place, id uuid.UUID, action string) error {
	n, err := p.RevokeReceiptLinks(ctx, dbgen.RevokeReceiptLinksParams{TenantID: p.Tenant, Target: id})
	if err != nil || n == 0 {
		return err
	}
	return p.Log(ctx, action, id, nil, nil)
}

// ShareOrder dan RevokeOrder dipakai kerjaan yang sudah memeriksa izinnya sendiri.
func (s Service) ShareOrder(ctx context.Context, p *workspace.Place, id uuid.UUID) (string, error) {
	return s.share(ctx, p, id, dbgen.InsertReceiptLinkParams{OrderID: &id}, "receipt.share")
}

func RevokeOrder(ctx context.Context, p *workspace.Place, id uuid.UUID) error {
	return revoke(ctx, p, id, "receipt.revoke")
}

// ShareDocument dan RevokeDocument memakai tautan yang sama dengan nota, tapi cuma bisa dibuka di jalur dokumen.
func (s Service) ShareDocument(ctx context.Context, p *workspace.Place, id uuid.UUID) (string, error) {
	return s.share(ctx, p, id, dbgen.InsertReceiptLinkParams{DocumentID: &id}, "document.share")
}

func RevokeDocument(ctx context.Context, p *workspace.Place, id uuid.UUID) error {
	return revoke(ctx, p, id, "document.revoke")
}

func (s Service) ShareReceipt(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) (out contract.ReceiptLink, err error) {
	err = s.receipt(ctx, c, at, id, func(ctx context.Context, p *workspace.Place) error {
		out.Code, err = s.share(ctx, p, id, dbgen.InsertReceiptLinkParams{SaleID: &id}, "receipt.share")
		return err
	})
	return out, err
}

func (s Service) RevokeReceipt(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return s.receipt(ctx, c, at, id, func(ctx context.Context, p *workspace.Place) error { return revoke(ctx, p, id, "receipt.revoke") })
}

// publicOrder adalah nota kerjaan yang belum selesai: rincian, sisa bayar, dan sampai tahap mana. Isian pribadinya tidak pernah ikut.
// OrderPurpose mengikat isian pribadi satu kerjaan ke usaha dan kerjaannya, jadi tidak bisa ditukar.
func OrderPurpose(tenant, id uuid.UUID) string {
	return "order.private:" + tenant.String() + ":" + id.String()
}

func (s Service) publicOrder(ctx context.Context, q *dbgen.Queries, tenant, id uuid.UUID) (out contract.PublicReceipt, err error) {
	r, err := q.FindPublicOrder(ctx, dbgen.FindPublicOrderParams{TenantID: tenant, ID: id})
	if err != nil {
		return out, err
	}
	out = contract.PublicReceipt{Business: r.Business, Place: r.ReceiptAddress, Phone: r.ReceiptPhone, Footer: r.ReceiptFooter, Number: r.Number, At: r.CreatedAt, Timezone: contract.Timezone(r.Timezone), Title: r.Title, Total: r.Total, Paid: r.Paid,
		EndsAt: r.EndsAt, Lines: []contract.ReceiptLine{}, Cancelled: r.Cancelled}
	out.Charges = Listed(r.Charges)
	s.Dress(ctx, q, tenant, r.BusinessID, &out)
	if r.Outlets > 1 {
		out.Place = strings.TrimSuffix(r.Outlet+", "+r.ReceiptAddress, ", ")
	}
	if err := OrderLines(ctx, q, tenant, id, &out); err != nil {
		return out, err
	}
	template, _ := catalog.FindTemplate(r.TemplateID)
	path := template.Stages(r.Module)
	at, steps := slices.Index(path, r.Stage), []contract.ReceiptStage{}
	var way *catalog.Flow
	flow, picked := catalog.FindFlow(workspace.Str(r.Flow))
	if picked {
		way = &flow
	}
	hidden := map[string]string{}
	if flow.Pickup && r.SealedDetails != nil {
		// Cuma dilihat ada alamatnya atau tidak. Alamatnya sendiri tidak pernah ikut ke halaman ini.
		raw, err := s.Box.Open(OrderPurpose(tenant, id), r.SealedDetails)
		if err != nil {
			return out, err
		}
		if err := json.Unmarshal(raw, &hidden); err != nil {
			return out, err
		}
	}
	for _, name := range catalog.Path(path, way, hidden["kirim"] == "") {
		steps = append(steps, contract.ReceiptStage{Name: name, Passed: slices.Index(path, name) <= at})
	}
	out.Progress = &steps
	return out, nil
}

// OrderLines mengisi barang, diskon, dan biaya lain satu pesanan, supaya angkanya pas dijumlah.
func OrderLines(ctx context.Context, q *dbgen.Queries, tenant, id uuid.UUID, out *contract.PublicReceipt) error {
	lines, err := q.LoadOrderLines(ctx, dbgen.LoadOrderLinesParams{TenantID: tenant, Ids: []uuid.UUID{id}})
	if err != nil {
		return err
	}
	for _, l := range lines {
		n := l.Quantity
		if l.BilledQuantity != nil && *l.BilledQuantity == 0 {
			n = 0
		}
		if err := publicLine(out, l.Name, l.Unit, n, dbgen.InsertSaleLinesParams{Price: l.Price, ListPrice: l.ListPrice, Quantity: l.Quantity, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total}); err != nil {
			return err
		}
	}
	publicRest(out)
	return nil
}

// Dress memasang gaya, hiasan, dan logo yang lisensinya masih bisa dipakai. Kalau gagal dibaca, notanya tetap tampil polos.
func (s Service) Dress(ctx context.Context, q *dbgen.Queries, tenant, business uuid.UUID, out *contract.PublicReceipt) {
	style, plain := contract.PublicReceiptDesign(workspace.StandardReceipt), contract.ReceiptIdentity{Shape: contract.Soft}
	out.Design, out.Identity = &style, &plain
	b, err := workspace.BusinessFor(ctx, q, tenant, business)
	var cur plan.Current
	if err == nil {
		cur, err = plan.Load(ctx, q, tenant, time.Now())
	}
	if err == nil && b.Brands(cur) {
		style = contract.PublicReceiptDesign(b.Design(cur))
		var tag string
		if plain, tag = b.Identity(cur); tag != "" {
			var raw []byte
			if raw, err = q.FindLogo(ctx, dbgen.FindLogoParams{TenantID: tenant, BusinessID: business}); err == nil {
				logo := base64.StdEncoding.EncodeToString(raw)
				out.Logo = &logo
			}
		}
	}
	if err != nil {
		slog.ErrorContext(ctx, "desain nota tidak terbaca", "error", err)
	}
}

// publicLine menulis harga dan nilai sebelum diskon. Harga yang dinaikkan waktu tawar-menawar tidak pernah menyebut harga aslinya.
func publicLine(out *contract.PublicReceipt, name, unit string, n money.Qty, row dbgen.InsertSaleLinesParams) error {
	l := billLine{InsertSaleLinesParams: row}
	if l.ListPrice != nil && *l.ListPrice <= l.Price {
		l.ListPrice = &l.Price
	}
	if err := l.reprice(); err != nil {
		return err
	}
	price := l.Price
	if l.ListPrice != nil {
		price = *l.ListPrice
	}
	out.Lines = append(out.Lines, contract.ReceiptLine{Name: name, Detail: n.Text() + " " + unit, Price: &price, Value: max(l.gross, l.Total+l.Points)})
	if cut := l.cut(); cut > 0 {
		if out.Discount != nil {
			cut += *out.Discount
		}
		out.Discount = &cut
	}
	return nil
}

// publicRest mengisi biaya di luar barang, supaya angka di notanya selalu pas dijumlah.
func publicRest(out *contract.PublicReceipt) {
	rest := out.Total
	for _, l := range out.Lines {
		rest -= l.Value
	}
	if out.Discount != nil {
		rest += *out.Discount
	}
	if out.Points != nil {
		rest += *out.Points
	}
	if out.Charges != nil {
		rest -= money.Charges(*out.Charges).Sum("")
	}
	if len(out.Lines) > 0 && rest > 0 {
		out.Other = &rest
	}
}

// findLink mencari pemilik kode. Yang disimpan cuma sidiknya, jadi kode yang bocor dari database tidak bisa dibuka.
func (s Service) findLink(ctx context.Context, code string) (link dbgen.FindReceiptLinkRow, err error) {
	if code = strings.ToUpper(strings.TrimSpace(code)); len(code) != codeLength {
		return link, pgx.ErrNoRows
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		link, err = q.FindReceiptLink(ctx, s.Box.Fingerprint("receipt.link", code))
		return err
	})
	return link, err
}

// FindDocumentLink mengembalikan nomor kosong kalau kodenya tidak dikenal atau bukan kode dokumen.
func (s Service) FindDocumentLink(ctx context.Context, code string) (tenant, document uuid.UUID, err error) {
	link, err := s.findLink(ctx, code)
	if errors.Is(err, pgx.ErrNoRows) || err == nil && link.DocumentID == nil {
		return uuid.Nil, uuid.Nil, nil
	}
	if err != nil {
		return uuid.Nil, uuid.Nil, err
	}
	return link.TenantID, *link.DocumentID, nil
}

// OpenReceipt bisa dibuka siapa saja yang punya kodenya, jadi tidak pernah memuat nama atau nomor orang.
func (s Service) OpenReceipt(ctx context.Context, code string) (out contract.PublicReceipt, err error) {
	lost := problem.New(404, "RECEIPT_NOT_FOUND", "Notanya nggak ketemu. Minta tautan yang baru ke penjualnya, ya.")
	link, err := s.findLink(ctx, code)
	if errors.Is(err, pgx.ErrNoRows) || err == nil && link.DocumentID != nil {
		return out, lost
	}
	if err != nil {
		return out, err
	}
	err = s.DB.Public(ctx, link.TenantID, func(q *dbgen.Queries) error {
		if link.OrderID != nil {
			out, err = s.publicOrder(ctx, q, link.TenantID, *link.OrderID)
			return err
		}
		r, err := q.FindPublicReceipt(ctx, dbgen.FindPublicReceiptParams{TenantID: link.TenantID, ID: *link.SaleID})
		if err != nil {
			return err
		}
		lines, err := q.LoadSaleLines(ctx, dbgen.LoadSaleLinesParams{TenantID: link.TenantID, Ids: []uuid.UUID{*link.SaleID}})
		if err != nil {
			return err
		}
		out = contract.PublicReceipt{Business: r.Business, Place: r.ReceiptAddress, Phone: r.ReceiptPhone, Footer: r.ReceiptFooter, Number: r.Number, At: r.CreatedAt, Timezone: contract.Timezone(r.Timezone), Title: r.Summary, Total: r.Total, Paid: r.Total - r.Debt, Lines: []contract.ReceiptLine{}, Cancelled: r.Kind == "sale" && len(lines) > 0}
		out.Charges = Listed(r.Charges)
		s.Dress(ctx, q, link.TenantID, r.BusinessID, &out)
		if r.Outlets > 1 {
			out.Place = strings.TrimSuffix(r.Outlet+", "+r.ReceiptAddress, ", ")
		}
		for _, l := range lines {
			out.Cancelled = out.Cancelled && l.Returned == l.Quantity
			if r.Kind == "return" {
				out.Lines = append(out.Lines, contract.ReceiptLine{Name: l.Name, Detail: l.Quantity.Text() + " " + l.Unit, Value: l.Total})
			} else if err := publicLine(&out, l.Name, l.Unit, l.Quantity, dbgen.InsertSaleLinesParams{Price: l.Price, ListPrice: l.ListPrice, Quantity: l.Quantity, Amount: l.Amount, BilledQuantity: l.BilledQuantity, Total: l.Total, Points: l.Points}); err != nil {
				return err
			}
		}
		if r.Points > 0 {
			out.Points = &r.Points
		}
		if r.Kind == "sale" {
			publicRest(&out)
		}
		payments, err := q.LoadPayments(ctx, dbgen.LoadPaymentsParams{TenantID: link.TenantID, Ids: []uuid.UUID{*link.SaleID}})
		if err != nil {
			return err
		}
		list := []contract.Payment{}
		for _, y := range payments {
			if y.Method != "credit" {
				list = append(list, contract.Payment{Method: contract.PaymentMethod(y.Method), Amount: y.Amount})
			}
		}
		out.Payments = &list
		return nil
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return out, lost
	}
	return out, err
}

// PayDebts melunasi nota yang paling lama duluan. Pelanggannya harus sudah dikunci.
func PayDebts(ctx context.Context, p *workspace.Place, customer uuid.UUID, amount money.Rupiah, method string) (uuid.UUID, error) {
	id, err := Record(ctx, p, "A", dbgen.InsertSaleParams{Kind: "debt_payment", Summary: "Pelunasan", Total: amount, CustomerID: &customer}, method)
	if err != nil {
		return id, err
	}
	debts, err := p.ListDebts(ctx, dbgen.ListDebtsParams{TenantID: p.Tenant, CustomerID: customer})
	if err != nil {
		return id, err
	}
	for _, d := range debts {
		n := min(amount, d.Debt)
		if n == 0 {
			break
		}
		if err := settle(ctx, p, d.ID, id, n); err != nil {
			return id, err
		}
		if err := paidUp(ctx, p, d.ID); err != nil {
			return id, err
		}
		amount -= n
	}
	if amount != 0 {
		return id, errors.New("pelunasan lebih besar dari utangnya")
	}
	return id, nil
}
