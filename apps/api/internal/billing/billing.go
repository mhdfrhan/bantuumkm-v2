// Package billing mengurus paket, tagihan, dan hak fitur tambahan.
// Aturannya satu: yang dibeli baru jalan setelah kabar lunas yang sah dari penyedia bayar, dan satu kabar cuma dipasang sekali.
package billing

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"reflect"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

type Service struct {
	DB *db.DB
	// Pay kosong berarti pembayaran belum dibuka. Tagihan tidak bisa dibuat, dan kabar bayar ditolak.
	Pay Gateways
	// HardwareNote merangkum isi pesanan alat kasir buat baris tagihannya.
	HardwareNote func(dbgen.HardwareOrder) string
	// Box mengunci nomor rekening tujuan uang balik.
	Box *secret.Box
}

var (
	closed       = problem.New(http.StatusServiceUnavailable, "PAYMENT_CLOSED", "Pembayaran belum dibuka. Kamu belum ditagih apa-apa.")
	priceChanged = problem.New(http.StatusConflict, "PRICE_CHANGED", "Harganya barusan berubah. Cek lagi totalnya, ya.")
	checking     = problem.Rule("NOT_ALLOWED", "Pembayaranmu yang tadi masih dicek. Tunggu kabarnya dulu, biar nggak bayar dua kali.")
)

// owner membuka usahanya buat pemilik. Yang masa paketnya habis tetap boleh, karena di sinilah tempat memperpanjangnya.
func owner(ctx context.Context, d *db.DB, c workspace.Caller, tenant, business uuid.UUID, change bool, fn func(context.Context, *workspace.Space, workspace.Business) error) error {
	open := workspace.Open
	if change {
		open = workspace.OpenToChange
	}
	return open(ctx, d, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		return fn(ctx, w, b)
	})
}

func (s Service) load(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID, b workspace.Business, cur plan.Current) (*state, error) {
	st := &state{cur: cur, tenant: tenant, business: b.ID, template: b.Template, hardwareLineNote: s.HardwareNote}
	var err error
	if st.now, err = q.BillingClock(ctx); err != nil {
		return nil, err
	}
	zone, err := q.BillingZone(ctx, dbgen.BillingZoneParams{TenantID: tenant, BusinessID: b.ID})
	if err != nil {
		return nil, err
	}
	if st.zone, err = time.LoadLocation(zone); err != nil {
		return nil, err
	}
	if st.outlets, err = q.CountOpenOutlets(ctx, tenant); err != nil {
		return nil, err
	}
	if st.staff, err = q.CountActiveStaff(ctx, tenant); err != nil {
		return nil, err
	}
	if st.addons, err = q.ListAddonVersions(ctx); err != nil {
		return nil, err
	}
	if st.grants, err = q.ListGrants(ctx, dbgen.ListGrantsParams{TenantID: tenant, BusinessID: b.ID}); err != nil {
		return nil, err
	}
	outlets, err := q.ListOutlets(ctx, tenant)
	if err != nil {
		return nil, err
	}
	for _, o := range outlets {
		if o.BusinessID == b.ID {
			st.outletIDs = append(st.outletIDs, o.ID)
		}
	}
	st.offers = func(id uuid.UUID) (dbgen.CustomOffer, error) {
		return q.FindOffer(ctx, dbgen.FindOfferParams{TenantID: tenant, TicketID: id})
	}
	st.hardware = func(id uuid.UUID) (dbgen.HardwareOrder, error) {
		return q.FindHardwareOrder(ctx, dbgen.FindHardwareOrderParams{TenantID: tenant, BusinessID: b.ID, ID: id})
	}
	return st, nil
}

// Quote adalah rincian sebelum membayar. Angkanya dihitung lagi waktu tagihannya dibuat.
type Quote struct {
	Lines []Line
	Total money.Rupiah
	// Payable false berarti totalnya di luar batas penyedia bayar.
	Payable    bool
	Start      time.Time
	Until      *time.Time
	Direct     bool
	Next       *time.Time
	NextAmount money.Rupiah
	ValidUntil time.Time
	// Deposit berarti bulannya baru dihitung waktu modulnya jalan.
	Deposit bool
}

func (s Service) Quote(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, r Request) (out Quote, err error) {
	err = owner(ctx, s.DB, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		st, err := s.load(ctx, w.Queries, tenant, b, w.Plan)
		if err != nil {
			return err
		}
		o, err := st.offer(r.clean(), nil)
		if err != nil {
			return err
		}
		out = Quote{Lines: o.lines, Total: o.total, Start: o.start, Until: o.until, Direct: o.direct, Next: o.next, Deposit: o.deposit, ValidUntil: st.now.Add(quoteFor)}
		out.Payable = s.Payable(o.total)
		if o.next != nil {
			out.NextAmount = o.lines[0].Amount
		}
		return nil
	})
	return out, err
}

// Start membuat satu tagihan. Dua permintaan yang sama, walau bersamaan dari dua HP, selalu jadi satu tagihan.
func (s Service) Start(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, r Request, expected money.Rupiah) (out dbgen.BillingInvoice, err error) {
	gate := s.Pay.Now()
	if gate == nil {
		return out, closed
	}
	r = r.clean()
	if r.Kind == "hardware" && r.Order == nil {
		return out, noThing
	}
	var stale *uuid.UUID
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if w.Plan.Closing != nil {
			return problem.Closing
		}
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "billing.start", Key: key}
		id, _, err := idempotency.Do(ctx, w.Queries, cmd, []any{r, expected}, func() (uuid.UUID, error) {
			st, err := s.load(ctx, w.Queries, tenant, b, w.Plan)
			if err != nil {
				return uuid.Nil, err
			}
			o, err := st.offer(r, nil)
			if err != nil {
				return uuid.Nil, err
			}
			if o.total != expected || o.total <= 0 {
				return uuid.Nil, priceChanged
			}
			if _, err = gate.Cost(o.total); err != nil {
				return uuid.Nil, err
			}
			old, err := w.FindOpenInvoice(ctx, dbgen.FindOpenInvoiceParams{TenantID: tenant, Lane: r.lane()})
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				return uuid.Nil, err
			}
			open := err == nil
			if open && old.Status == "review" {
				return uuid.Nil, checking
			}
			if open && old.ExpiresAt.After(st.now) && old.Total == o.total && sameRequest(old.Request, r) && visible(old, business) {
				return old.ID, nil
			}
			request, err := json.Marshal(o.saved)
			if err != nil {
				return uuid.Nil, err
			}
			lines, err := json.Marshal(o.lines)
			if err != nil {
				return uuid.Nil, err
			}
			in := dbgen.InsertInvoiceParams{
				TenantID: tenant, ID: uuid.New(), BusinessID: business, Number: "BU" + st.now.In(st.zone).Format("060102") + "-" + secret.Code(6), OrderRef: "BU-" + uuid.NewString(),
				Lane: r.lane(), Kind: r.Kind, Request: request, Lines: lines, Total: o.total, BasisID: o.basis, CreatedBy: &c.User, CreatedAt: st.now, ExpiresAt: st.now.Add(invoiceFor), Terms: settings.Now().Text("syarat_versi"),
			}
			err = db.AsBilling(ctx, w.Tx(), func() error {
				if open {
					stale = &old.ID
					to := "cancelled"
					if !old.ExpiresAt.After(st.now) {
						to = "expired"
					}
					if err := workspace.Changed(w.MoveInvoice(ctx, dbgen.MoveInvoiceParams{TenantID: tenant, ID: old.ID, Status: to, OldStatus: old.Status})); err != nil {
						return err
					}
				}
				if err := w.InsertInvoice(ctx, in); err != nil {
					return err
				}
				return w.InsertOrderRef(ctx, dbgen.InsertOrderRefParams{OrderRef: in.OrderRef, TenantID: tenant, InvoiceID: in.ID})
			})
			if err != nil {
				return uuid.Nil, err
			}
			// Yang membeli toko online pasti mau memakainya, jadi menunya langsung ada begitu lunas. Halamannya sendiri memang boleh dibuka tanpa fitur tambahan.
			if o.addon != nil && o.addon.Sku == workspace.Storefront {
				if err := w.SetModule(ctx, dbgen.SetModuleParams{TenantID: tenant, BusinessID: business, ModuleKey: catalog.OnlineStore, Enabled: true}); err != nil {
					return uuid.Nil, err
				}
			}
			return in.ID, w.Audit(ctx, workspace.Change{Action: "billing.start", Object: in.ID, Business: &business, After: map[string]any{"number": in.Number, "title": o.lines[0].Title, "total": o.total}})
		})
		if err != nil {
			return err
		}
		out, err = w.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: id})
		return err
	})
	if err != nil {
		return out, err
	}
	// Penyedia bayar dihubungi setelah tagihannya tersimpan, jadi kabar secepat apa pun selalu ketemu tagihannya.
	if stale != nil {
		s.Shut(ctx, tenant, *stale, "")
	}
	if out.Status != "pending" {
		return out, nil
	}
	return s.page(ctx, c.User, tenant, out)
}

// pageLeft: halaman yang sisa waktunya kurang dari ini diganti baru, supaya tidak habis waktu orangnya lagi membayar.
const pageLeft = 10 * time.Minute

// page memastikan tagihannya punya halaman bayar yang masih hidup. Nomornya disimpan dulu, baru penyedia bayar dihubungi.
func (s Service) page(ctx context.Context, user, tenant uuid.UUID, i dbgen.BillingInvoice) (dbgen.BillingInvoice, error) {
	if i.PayUrl != nil && i.PayUntil != nil && time.Until(*i.PayUntil) > pageLeft {
		return i, nil
	}
	gate := s.Pay.Now()
	// Kodenya mungkin lagi dibuka ketukan yang lain. Ditunggu, supaya satu tagihan tidak punya dua kode yang bisa dibayar.
	if i.PayRef != nil && i.PayUrl == nil && !paperless(gate) {
		var open bool
		var err error
		if i, open, err = s.opened(ctx, user, tenant, i.ID); err != nil || open {
			return i, err
		}
	}
	// Sebelum dibukakan kode baru, dipastikan dulu kode yang lama belum dibayar.
	if i.PayRef != nil && s.Ask(ctx, tenant, i.ID) {
		if err := s.DB.InTenantTx(ctx, user, tenant, func(_ pgx.Tx, q *dbgen.Queries) (err error) {
			i, err = q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: i.ID})
			return err
		}); err != nil || i.Status != "pending" {
			return i, err
		}
	}
	cost, err := gate.Cost(i.Total)
	if err != nil {
		return i, err
	}
	// Nomor yang sudah pernah dikirim tidak dipakai lagi, karena penyedianya menolak nomor yang sama.
	ref, again := i.OrderRef, i.PayRef != nil
	if again {
		ref = "BU-" + uuid.NewString()
	}
	write := func(fn func(*dbgen.Queries) error) error {
		return s.DB.InTenantTx(ctx, user, tenant, func(tx pgx.Tx, q *dbgen.Queries) error {
			return db.AsBilling(ctx, tx, func() error { return fn(q) })
		})
	}
	if err := write(func(q *dbgen.Queries) error {
		if again {
			if err := q.InsertOrderRef(ctx, dbgen.InsertOrderRefParams{OrderRef: ref, TenantID: tenant, InvoiceID: i.ID}); err != nil {
				return err
			}
		}
		if err := workspace.Changed(q.OpenOrderRef(ctx, dbgen.OpenOrderRefParams{Provider: gate.Name(), Cost: cost, Watched: gate.Watched(), OrderRef: ref})); err != nil {
			return err
		}
		n, err := q.OpenPayPage(ctx, dbgen.OpenPayPageParams{TenantID: tenant, ID: i.ID, PayRef: &ref, OldRef: i.PayRef})
		return workspace.Changed(n, err)
	}); errors.Is(err, problem.Conflict) {
		// Keduluan ketukan lain, atau keburu dibayar atau dibatalkan dari layar lain.
		now, open, err := s.opened(ctx, user, tenant, i.ID)
		if err != nil {
			return i, err
		}
		if now.Status != "pending" {
			return i, notPayable
		}
		if open || paperless(gate) {
			return now, nil
		}
		return i, notOpened
	} else if err != nil {
		return i, err
	}
	p, err := gate.Open(ctx, Bill{Ref: ref, Number: i.Number, Total: i.Total, Until: i.ExpiresAt})
	if err != nil {
		// Tagihannya tetap ada. Menekan bayar lagi memakai tagihan yang sama.
		slog.ErrorContext(ctx, "halaman bayar belum terbuka", "invoice", i.ID, "error", err)
		return i, notOpened
	}
	if p.URL == "" {
		return i, nil
	}
	var code *string
	if p.Code != "" {
		code = &p.Code
	}
	fee := money.Rupiah(0) // Pelanggan membayar persis total tagihannya.
	if err := write(func(q *dbgen.Queries) error {
		_, err := q.SetPayPage(ctx, dbgen.SetPayPageParams{TenantID: tenant, ID: i.ID, PayUrl: &p.URL, PayFee: &fee, PayUntil: &p.Until, PayCode: code, PayRef: &ref})
		return err
	}); err != nil {
		return i, err
	}
	i.PayRef, i.PayUrl, i.PayFee, i.PayUntil, i.PayCode = &ref, &p.URL, &fee, &p.Until, code
	if again {
		s.Shut(ctx, tenant, i.ID, ref) // Supaya kode yang lama tidak ikut kebayar.
	}
	return i, nil
}

// paperless: penyedia tiruan tidak punya halaman bayar, jadi tidak ada yang perlu ditunggu.
func paperless(g Gateway) bool { _, ok := g.(Fake); return ok }

// opened menunggu kode yang lagi dibuka permintaan lain, paling lama lima detik sejak dibuka. true berarti tagihannya sudah punya kode atau sudah tidak menunggu bayaran.
func (s Service) opened(ctx context.Context, user, tenant, id uuid.UUID) (i dbgen.BillingInvoice, done bool, err error) {
	for {
		var opening bool
		if err = s.DB.InTenantTx(ctx, user, tenant, func(tx pgx.Tx, q *dbgen.Queries) (err error) {
			if i, err = q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: id}); err != nil || i.PayRef == nil {
				return err
			}
			return db.AsBilling(ctx, tx, func() (err error) {
				opening, err = q.OrderRefOpening(ctx, *i.PayRef)
				return err
			})
		}); err != nil {
			return i, false, err
		}
		if done = i.Status != "pending" || i.PayUrl != nil; done || !opening || paperless(s.Pay.Now()) {
			return i, done, nil
		}
		select {
		case <-ctx.Done():
			return i, false, ctx.Err()
		case <-time.After(150 * time.Millisecond):
		}
	}
}

var notOpened = problem.New(http.StatusServiceUnavailable, "PAYMENT_DOWN", "Halaman bayarnya belum kebuka. Tagihanmu udah kesimpan, coba tekan lagi sebentar.")

var notPayable = problem.Rule("NOT_ALLOWED", "Tagihan ini udah nggak bisa dibayar. Muat ulang halamannya, ya.")

// OpenPage membuka halaman bayar buat tagihan yang sudah ada, juga yang dibuat tim.
func (s Service) OpenPage(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out dbgen.BillingInvoice, err error) {
	if len(s.Pay) == 0 {
		return out, closed
	}
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		if w.Plan.Closing != nil {
			return problem.Closing
		}
		if out, err = findInvoice(ctx, w, business, id); err != nil {
			return err
		}
		if Shown(out, time.Now()) != "pending" {
			return notPayable
		}
		return nil
	})
	if err != nil {
		return out, err
	}
	return s.page(ctx, c.User, tenant, out)
}

// Payable false berarti totalnya di luar batas penyedia bayar.
func (s Service) Payable(total money.Rupiah) bool {
	gate := s.Pay.Now()
	if gate == nil {
		return true
	}
	_, err := gate.Cost(total)
	return err == nil
}

func sameRequest(raw []byte, r Request) bool {
	var old saved
	return json.Unmarshal(raw, &old) == nil && reflect.DeepEqual(old.clean(), r)
}

// Shown adalah status yang dilihat pemilik. Yang lewat waktunya langsung terbaca lewat, walau kabar dari penyedianya belum datang.
func Shown(i dbgen.BillingInvoice, now time.Time) string {
	if i.Status == "pending" && !now.Before(i.ExpiresAt) {
		return "expired"
	}
	return i.Status
}

func (s Service) Invoices(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out []dbgen.BillingInvoice, back []dbgen.ListRefundsRow, err error) {
	err = owner(ctx, s.DB, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		if out, err = w.ListInvoices(ctx, dbgen.ListInvoicesParams{TenantID: tenant, BusinessID: business}); err != nil {
			return err
		}
		ids := make([]uuid.UUID, 0, len(out))
		for _, i := range out {
			ids = append(ids, i.ID)
		}
		back, err = w.ListRefunds(ctx, dbgen.ListRefundsParams{TenantID: tenant, Invoices: ids})
		return err
	})
	return out, back, err
}

// visible: paket berlaku buat semua usaha pemiliknya, jadi tagihannya terlihat dari usaha mana pun. Yang lain cuma dari usahanya sendiri.
func visible(i dbgen.BillingInvoice, business uuid.UUID) bool {
	return i.BusinessID == business || i.Lane == "plan"
}

func findInvoice(ctx context.Context, w *workspace.Space, business, id uuid.UUID) (dbgen.BillingInvoice, error) {
	i, err := w.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: w.Tenant, ID: id})
	if err == nil && !visible(i, business) {
		err = pgx.ErrNoRows
	}
	return i, err
}

func (s Service) Invoice(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out dbgen.BillingInvoice, back []dbgen.ListRefundsRow, err error) {
	read := func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		if out, err = findInvoice(ctx, w, business, id); err != nil {
			return err
		}
		back, err = w.ListRefunds(ctx, dbgen.ListRefundsParams{TenantID: tenant, Invoices: []uuid.UUID{id}})
		return err
	}
	// Orangnya lagi menunggu lunas. Kalau kabarnya belum datang, ditanyakan langsung.
	if err = owner(ctx, s.DB, c, tenant, business, false, read); err == nil && out.Status == "pending" && out.PayRef != nil && s.Ask(ctx, tenant, id) {
		err = owner(ctx, s.DB, c, tenant, business, false, read)
	}
	return out, back, err
}

func (s Service) Cancel(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out dbgen.BillingInvoice, err error) {
	// Sekalian memastikan belum dibayar, supaya yang uangnya sudah masuk tidak kebatalin.
	if _, _, err = s.Invoice(ctx, c, tenant, business, id); err != nil {
		return out, err
	}
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		i, err := findInvoice(ctx, w, business, id)
		if err != nil {
			return err
		}
		if Shown(i, time.Now()) != "pending" {
			return problem.Rule("NOT_ALLOWED", "Tagihan ini udah nggak bisa dibatalin.")
		}
		err = db.AsBilling(ctx, w.Tx(), func() error {
			return workspace.Changed(w.MoveInvoice(ctx, dbgen.MoveInvoiceParams{TenantID: tenant, ID: id, Status: "cancelled", OldStatus: "pending"}))
		})
		if err != nil {
			return err
		}
		if err = w.Audit(ctx, workspace.Change{Action: "billing.cancel", Object: id, Business: &business, After: map[string]any{"number": i.Number}}); err != nil {
			return err
		}
		out, err = w.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: id})
		return err
	})
	if err == nil {
		s.Shut(ctx, tenant, id, "")
	}
	return out, err
}

// Overview adalah isi halaman Paket dan tagihan, juga halaman Fitur tambahan. Cuma pemilik yang bisa membukanya.
type Overview struct {
	Plan           plan.Current
	Outlets, Staff int64
	Invoices       []dbgen.BillingInvoice
	Grants         []dbgen.ListGrantsRow
	Wallets        []dbgen.ListWalletsRow
	Addons         []dbgen.ListAddonVersionsRow
	Now            time.Time
	Offer          *dbgen.CustomOffer
	Open           bool
}

func (s Service) Overview(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out Overview, err error) {
	err = owner(ctx, s.DB, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		out, err = s.overview(ctx, w, b)
		return err
	})
	return out, err
}

func (s Service) overview(ctx context.Context, w *workspace.Space, b workspace.Business) (out Overview, err error) {
	out.Open = len(s.Pay) > 0
	// Dibaca lagi, karena bisa baru saja berubah di transaksi yang sama.
	if out.Plan, err = plan.Load(ctx, w.Queries, w.Tenant, time.Now()); err != nil {
		return out, err
	}
	st, err := s.load(ctx, w.Queries, w.Tenant, b, out.Plan)
	if err != nil {
		return out, err
	}
	out.Outlets, out.Staff, out.Grants, out.Now = st.outlets, st.staff, st.grants, st.now
	for _, a := range st.addons {
		// Yang sudah tidak dijual tetap tampil buat yang punya, supaya bisa diperpanjang.
		if (a.Billing == "service" || catalogFits(b, a)) && (st.sells(a) == "" || slices.ContainsFunc(st.grants, func(g dbgen.ListGrantsRow) bool { return g.Sku == a.Sku && st.running(g) })) {
			out.Addons = append(out.Addons, a)
		}
	}
	if out.Offer, err = CurrentOffer(ctx, w); err != nil {
		return out, err
	}
	if out.Wallets, err = w.ListWallets(ctx, dbgen.ListWalletsParams{TenantID: w.Tenant, BusinessID: b.ID}); err != nil {
		return out, err
	}
	all, err := w.ListInvoices(ctx, dbgen.ListInvoicesParams{TenantID: w.Tenant, BusinessID: b.ID})
	for _, i := range all {
		if i.PaidAt != nil {
			out.Invoices = append(out.Invoices, i)
		}
	}
	return out, err
}

// CurrentOffer adalah kesepakatan Paket Khusus yang jalan sekarang atau sudah dibayar buat nanti.
func CurrentOffer(ctx context.Context, w *workspace.Space) (*dbgen.CustomOffer, error) {
	for _, p := range w.Plan.Periods {
		if p.OfferID != nil {
			k, err := w.FindOffer(ctx, dbgen.FindOfferParams{TenantID: w.Tenant, TicketID: *p.OfferID})
			return &k, err
		}
	}
	return nil, nil
}

func catalogFits(b workspace.Business, a dbgen.ListAddonVersionsRow) bool {
	return !isAbility(a.Needs) || b.Template.Able(a.Needs)
}

// TryPlan mengganti paket yang dicoba. Tidak ada uang yang terlibat, dan hari cobanya tidak bertambah.
func (s Service) TryPlan(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, key string) (out Overview, err error) {
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if w.Plan.Closing != nil {
			return problem.Closing
		}
		if w.Plan.Status != plan.Trial {
			return problem.Rule("NOT_ALLOWED", "Ganti paket gratis cuma bisa selama masa coba.")
		}
		var to *plan.Plan
		for _, p := range w.Plan.Plans() {
			if p.Key == key && len(p.Prices) > 0 && p.OnSale {
				to = &p
			}
		}
		if to == nil {
			return planField("Paketnya nggak ada.")
		}
		st, err := s.load(ctx, w.Queries, tenant, b, w.Plan)
		if err != nil {
			return err
		}
		if err = st.fits(to.Name, to.OutletLimit, to.StaffLimit); err != nil {
			return err
		}
		if err = db.AsBilling(ctx, w.Tx(), func() error {
			return workspace.Changed(w.SetTrialPlan(ctx, dbgen.SetTrialPlanParams{TenantID: tenant, PlanVersionID: to.ID}))
		}); err != nil {
			return err
		}
		if err = w.Audit(ctx, workspace.Change{Action: "billing.trial_plan", Object: business, Business: &business, Before: map[string]any{"name": w.Plan.Name}, After: map[string]any{"name": to.Name}}); err != nil {
			return err
		}
		out, err = s.overview(ctx, w, b)
		return err
	})
	return out, err
}

// Remind mengatur pengingat perpanjangan satu fitur. Tidak ada uang yang dipotong otomatis, karena belum ada izin potongnya.
func (s Service) Remind(ctx context.Context, c workspace.Caller, tenant, business, grant uuid.UUID, on bool) (out Overview, err error) {
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		st, err := s.load(ctx, w.Queries, tenant, b, w.Plan)
		if err != nil {
			return err
		}
		var g *dbgen.ListGrantsRow
		for i := range st.grants {
			if st.grants[i].ID == grant {
				g = &st.grants[i]
			}
		}
		if g == nil {
			return pgx.ErrNoRows
		}
		if !st.running(*g) {
			return problem.Rule("NOT_ALLOWED", "Fitur ini udah selesai masanya.")
		}
		if err = db.AsBilling(ctx, w.Tx(), func() error {
			return workspace.Changed(w.SetGrantRemind(ctx, dbgen.SetGrantRemindParams{TenantID: tenant, ID: grant, Remind: on}))
		}); err != nil {
			return err
		}
		if err = w.Audit(ctx, workspace.Change{Action: "billing.remind", Object: grant, Business: &business, After: map[string]any{"name": st.addonName(g.Sku), "on": on}}); err != nil {
			return err
		}
		out, err = s.overview(ctx, w, b)
		return err
	})
	return out, err
}
