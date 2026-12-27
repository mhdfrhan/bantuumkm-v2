package billing

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/support"
	"bantuumkm/api/internal/workspace"
)

// Receive menerima satu kabar dari penyedia bayar. Kesalahan yang dikembalikan membuat penyedianya mengirim ulang.
// Semua perubahan dari satu kabar terjadi di satu transaksi, jadi tidak pernah ada yang terpasang setengah.
func (s Service) Receive(ctx context.Context, provider string, head http.Header, body []byte, requestID string) error {
	gate := s.Pay.For(provider)
	if gate == nil {
		return problem.New(404, "NOT_FOUND", "Tidak ditemukan.")
	}
	e, err := gate.Verify(head, body)
	if err != nil || e.Ref == "" {
		return err
	}
	return s.deliver(ctx, provider, e, requestID)
}

// deliver memasang satu kabar yang sudah terbukti asalnya, dari webhook atau dari Check.
func (s Service) deliver(ctx context.Context, provider string, e Event, requestID string) error {
	var at dbgen.FindBillingRefRow
	err := s.DB.InTenantTx(ctx, uuid.Nil, uuid.Nil, func(tx pgx.Tx, q *dbgen.Queries) error {
		return db.AsBilling(ctx, tx, func() (err error) {
			at, err = q.FindBillingRef(ctx, e.Ref)
			if err == nil && at.Provider != provider {
				at, err = dbgen.FindBillingRefRow{}, pgx.ErrNoRows // Nomornya milik penyedia lain, atau belum pernah dibuka.
			}
			if errors.Is(err, pgx.ErrNoRows) {
				slog.WarnContext(ctx, "kabar bayar tanpa tagihan", "request_id", requestID, "provider", provider)
				_, err = q.InsertBillingEvent(ctx, e.row(provider, nil, "unknown_order"))
			}
			return err
		})
	})
	if err != nil || at.TenantID == uuid.Nil {
		return err
	}
	return s.DB.InTenantTx(ctx, uuid.Nil, at.TenantID, func(tx pgx.Tx, q *dbgen.Queries) error {
		if err := q.LockTenant(ctx, at.TenantID); err != nil {
			return err
		}
		i, err := q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: at.TenantID, ID: at.InvoiceID})
		if err != nil {
			return err
		}
		r := &receipt{Service: s, ctx: ctx, tx: tx, q: q, i: i, e: e.net(at), fee: at.Fee, requestID: requestID}
		return r.take(provider)
	})
}

// net menyiapkan nominalnya buat dicocokkan persis dengan tagihan. Kode baru dibayar persis totalnya, dan potongannya jadi biaya BantuUMKM.
// Kode lama masih memuat biaya yang ditambahkan ke pelanggan, jadi itu dibuang dulu dan tidak pernah dihitung sebagai biaya kita.
func (e Event) net(at dbgen.FindBillingRefRow) Event {
	if at.Cost == nil {
		fee := at.Fee
		if e.Cut != nil {
			fee = *e.Cut
		}
		e.Amount, e.Cut = max(e.Amount-fee, 0), nil
		return e
	}
	if e.Exact = e.Cut != nil; !e.Exact {
		e.Cut = at.Cost
	}
	return e
}

func (e Event) row(provider string, invoice *uuid.UUID, outcome string) dbgen.InsertBillingEventParams {
	status := e.Status
	if status == "" {
		status = "ignored"
	}
	var team *string
	if e.Team != "" {
		team = &e.Team
	}
	var cost money.Rupiah
	if e.Cut != nil && status == "paid" && invoice != nil && outcome != "ignored" {
		cost = min(*e.Cut, e.Amount)
	}
	return dbgen.InsertBillingEventParams{Cost: cost, CostExact: cost > 0 && e.Exact, TeamName: team, Note: e.Note, Provider: provider, Fingerprint: e.Fingerprint[:], OrderRef: e.Ref, InvoiceID: invoice, ProviderStatus: method(e.Raw), Status: status, Amount: e.Amount, Outcome: outcome}
}

// receipt adalah satu kabar yang sedang diproses, sesudah ruang usahanya dikunci.
type receipt struct {
	Service
	ctx       context.Context
	tx        pgx.Tx
	q         *dbgen.Queries
	i         dbgen.BillingInvoice
	e         Event
	requestID string
	now       time.Time
	// keep berarti uangnya dikembalikan tapi yang dibeli dibiarkan jalan. Cuma dipakai tim.
	keep bool
	// back adalah jumlah yang mau dikembalikan tim.
	back money.Rupiah
	// fee adalah biaya di nomor yang dibayar.
	fee money.Rupiah
}

func (r *receipt) billing(fn func() error) error { return db.AsBilling(r.ctx, r.tx, fn) }

// may: kabar yang datang telat tidak boleh menurunkan yang sudah lunas.
func may(from, to string) bool {
	switch from {
	case "pending":
		return to != "refunded" && to != "disputed" && to != ""
	case "review":
		return to == "paid" || to == "failed" || to == "expired" || to == "cancelled"
	case "paid":
		return to == "refunded" || to == "disputed"
	case "refunded":
		return false
	}
	return to == "paid"
}

func (r *receipt) take(provider string) (err error) {
	if r.now, err = r.q.BillingClock(r.ctx); err != nil {
		return err
	}
	outcome := "accepted"
	switch {
	case !r.e.Rupiah || r.e.Amount != r.i.Total:
		outcome = "wrong_amount"
		slog.ErrorContext(r.ctx, "nominal kabar bayar beda dengan tagihannya", "request_id", r.requestID, "invoice", r.i.ID)
	case !may(r.i.Status, r.e.Status) || r.e.Status == r.i.Status:
		outcome = "ignored"
	}
	from, n := r.i.Status, int64(0)
	err = r.billing(func() error {
		if outcome == "ignored" && r.e.Status == "paid" && r.i.PaidAt != nil {
			// Tagihannya sudah lunas lewat jalan lain, jadi ini uang kedua. Kabar kedua buat nomor yang sama bukan uang baru.
			known, err := r.q.PaidThrough(r.ctx, dbgen.PaidThroughParams{InvoiceID: &r.i.ID, Provider: provider, OrderRef: r.e.Ref})
			if err != nil {
				return err
			}
			if !known {
				outcome = "extra"
			}
		}
		if r.e.Cut != nil && r.e.Status == "paid" {
			// Kabar kedua buat nomor yang sama tidak menambah biayanya.
			known, err := r.q.CostNoted(r.ctx, dbgen.CostNotedParams{Provider: provider, OrderRef: r.e.Ref})
			if err != nil {
				return err
			}
			if known {
				r.e.Cut = nil
			}
		}
		if n, err = r.q.InsertBillingEvent(r.ctx, r.e.row(provider, &r.i.ID, outcome)); err != nil || n == 0 {
			return err
		}
		if r.e.Gone {
			return r.q.ClosePayPage(r.ctx, dbgen.ClosePayPageParams{TenantID: r.i.TenantID, ID: r.i.ID, PayRef: &r.e.Ref})
		}
		if outcome != "accepted" {
			return nil
		}
		if r.e.Status == "disputed" {
			return r.q.DisputeInvoice(r.ctx, dbgen.DisputeInvoiceParams{TenantID: r.i.TenantID, ID: r.i.ID, DisputedAt: &r.now})
		}
		p := dbgen.MoveInvoiceParams{TenantID: r.i.TenantID, ID: r.i.ID, Status: r.e.Status, OldStatus: from}
		if r.e.Method != "" {
			p.Method = &r.e.Method
		}
		if r.e.Status == "paid" {
			p.PaidAt = &r.now
		}
		if err := workspace.Changed(r.q.MoveInvoice(r.ctx, p)); err != nil || r.e.Status != "paid" || r.e.Team != "" || r.i.PayRef == nil || *r.i.PayRef == r.e.Ref {
			return err
		}
		return r.q.SetPaidPage(r.ctx, dbgen.SetPaidPageParams{TenantID: r.i.TenantID, ID: r.i.ID, PayRef: &r.e.Ref, PayFee: &r.fee})
	})
	if err != nil || n == 0 {
		return err
	}
	switch {
	case outcome == "extra":
		slog.ErrorContext(r.ctx, "tagihan yang sudah lunas dibayar lagi", "request_id", r.requestID, "invoice", r.i.ID)
		if err = r.audit("billing.extra", map[string]any{"number": r.i.Number, "total": r.e.Amount}); err != nil {
			return err
		}
		return r.ticket("Tagihan", "Kebayar dua kali "+r.i.Number, "Tagihan "+r.i.Number+" kebayar dua kali. Yang kedua "+r.e.Amount.Text()+", dan itu bakal kami balikin. Ajuin dan isi rekeningnya di halaman Uang balik, ya.")
	case outcome == "wrong_amount" && r.e.Status == "paid":
		return r.ticket("Tagihan", "Cek pembayaran "+r.i.Number, "Ada uang masuk buat tagihan "+r.i.Number+", tapi jumlahnya beda. Tim kami cek dulu, jadi jangan bayar lagi ya.")
	case outcome != "accepted":
		return nil
	}
	if err = r.audit("billing."+r.e.Status, map[string]any{"number": r.i.Number, "total": r.i.Total}); err != nil {
		return err
	}
	switch r.e.Status {
	case "paid":
		return r.paid(from)
	case "refunded":
		return r.refunded()
	case "disputed":
		return r.ticket("Tagihan", "Cek pembayaran "+r.i.Number, "Ada pengembalian sebagian atau sanggahan buat pembayaran "+r.i.Number+". Tim kami cek dulu, ya. Sementara ini paket dan fiturmu nggak berubah.")
	}
	return nil
}

func (r *receipt) audit(action string, after map[string]any) error {
	raw, err := json.Marshal(map[string]any{"before": nil, "after": after})
	if err != nil {
		return err
	}
	return r.q.InsertAudit(r.ctx, dbgen.InsertAuditParams{TenantID: r.i.TenantID, BusinessID: &r.i.BusinessID, Action: action, ObjectID: r.i.ID, Changes: raw, RequestID: r.requestID})
}

func (r *receipt) ticket(category, title, body string) error {
	_, err := support.System(r.ctx, r.q, r.i.TenantID, r.i.BusinessID, &r.i.ID, category, title, body)
	return err
}

// paid memasang yang dibeli. Kalau keadaannya sudah berubah, uangnya tetap dicatat dan tim yang memeriksa. Tidak ada yang ditebak.
func (r *receipt) paid(from string) error {
	hold, err := r.settle(from)
	if err != nil || hold == "" {
		return err
	}
	slog.WarnContext(r.ctx, "pembayaran ditahan buat diperiksa", "request_id", r.requestID, "invoice", r.i.ID)
	if err := r.billing(func() error {
		return workspace.Changed(r.q.SettleInvoice(r.ctx, dbgen.SettleInvoiceParams{TenantID: r.i.TenantID, ID: r.i.ID, HeldReason: &hold}))
	}); err != nil {
		return err
	}
	return r.ticket("Tagihan", "Cek pembayaran "+r.i.Number, "Uangmu udah masuk, tapi belum bisa dipasang otomatis. "+hold+" Tim kami yang beresin, jadi nggak usah bayar lagi.")
}

// settle menghitung ulang lalu memasang. Kalau tidak bisa, yang dikembalikan adalah alasannya, dan belum ada yang berubah.
func (r *receipt) settle(from string) (hold string, err error) {
	if from == "cancelled" || from == "expired" {
		hold = "Bayarnya masuk setelah tagihannya ditutup."
	}
	// Kabar bisa datang terbalik. Uang yang sudah dikembalikan tidak boleh membuka apa pun.
	if err := r.billing(func() error {
		back, err := r.q.WasRefunded(r.ctx, &r.i.ID)
		if back {
			hold = "Uangnya udah pernah dikembalikan."
		}
		return err
	}); err != nil {
		return "", err
	}
	if from == "failed" {
		newer, err := r.q.HasNewerInvoice(r.ctx, dbgen.HasNewerInvoiceParams{TenantID: r.i.TenantID, ID: r.i.ID})
		if err != nil {
			return "", err
		}
		if newer {
			hold = "Udah ada tagihan lain yang menggantikannya."
		}
	}
	var o offer
	var st *state
	if hold == "" {
		var was saved
		if err := json.Unmarshal(r.i.Request, &was); err != nil {
			return "", err
		}
		cur, err := plan.Load(r.ctx, r.q, r.i.TenantID, r.now)
		if err != nil {
			return "", err
		}
		b, err := workspace.BusinessFor(r.ctx, r.q, r.i.TenantID, r.i.BusinessID)
		if err != nil {
			return "", err
		}
		if st, err = r.load(r.ctx, r.q, r.i.TenantID, b, cur); err != nil {
			return "", err
		}
		o, err = st.offer(was.Request, &was)
		p := new(problem.Problem)
		switch {
		case errors.As(err, &p):
			hold = p.Message
			for _, m := range p.Fields {
				hold = m
			}
		case errors.Is(err, pgx.ErrNoRows):
			hold = "Yang dibayar udah nggak ada."
		case err != nil:
			return "", err
		case r.i.BasisID != nil && st.tail().ID != *r.i.BasisID:
			hold = "Masa paketnya udah berubah, jadi potongannya harus dihitung lagi."
		case was.Kind == "hardware" && o.total != r.i.Total:
			hold = "Harga pesanannya udah berubah."
		}
	}
	if hold != "" {
		return hold, nil
	}
	if o.deposit {
		return "", r.billing(func() error {
			if err := workspace.Changed(r.q.HoldDeposit(r.ctx, dbgen.HoldDepositParams{TenantID: r.i.TenantID, TicketID: *o.saved.Ticket, DepositInvoice: &r.i.ID})); err != nil {
				return err
			}
			// Alasan ditahannya dihapus kalau tadinya ditahan. Terpasangnya nanti, waktu modulnya jalan.
			return workspace.Changed(r.q.SettleInvoice(r.ctx, dbgen.SettleInvoiceParams{TenantID: r.i.TenantID, ID: r.i.ID}))
		})
	}
	if err := r.billing(func() error {
		if err := r.install(o); err != nil {
			return err
		}
		return workspace.Changed(r.q.SettleInvoice(r.ctx, dbgen.SettleInvoiceParams{TenantID: r.i.TenantID, ID: r.i.ID, AppliedAt: &r.now}))
	}); err != nil {
		return "", err
	}
	if o.addon != nil && o.addon.Sku == support.SetupSKU {
		id, err := support.System(r.ctx, r.q, r.i.TenantID, r.i.BusinessID, &r.i.ID, "Jasa", o.addon.Name, "Udah dibayar. Pilih tiga waktu yang cocok di sini, nanti tim kami ambil salah satunya.")
		if err != nil {
			return "", err
		}
		return "", r.billing(func() error {
			return r.q.InsertSetups(r.ctx, dbgen.InsertSetupsParams{TenantID: r.i.TenantID, BusinessID: r.i.BusinessID, TicketID: id, InvoiceID: &r.i.ID, Count: int32(o.targets[0].quantity)})
		})
	}
	if o.addon != nil && o.addon.Billing == "service" {
		return "", r.ticket("Jasa", o.addon.Name, "Udah dibayar, "+o.lines[0].Note+". Tim kami bakal ngabarin jadwalnya di sini, ya.")
	}
	return "", nil
}

func (r *receipt) install(o offer) error {
	t, inv := r.i.TenantID, r.i.ID
	if n := o.span; n != nil {
		if len(n.replace) > 0 {
			got, err := r.q.ReplacePeriods(r.ctx, dbgen.ReplacePeriodsParams{TenantID: t, At: &r.now, InvoiceID: &inv, Ids: n.replace})
			if err != nil {
				return err
			}
			if got != int64(len(n.replace)) {
				return errors.New("masa lama tidak tertutup semua")
			}
		}
		anchor := int16(n.anchor)
		if err := r.q.InsertPeriod(r.ctx, dbgen.InsertPeriodParams{TenantID: t, ID: uuid.New(), PlanVersionID: n.version, StartAt: n.start, EndAt: n.end, OutletLimit: n.outlets, StaffLimit: n.staffs, InvoiceID: &inv, PaidFrom: &n.from, Price: &n.price, AnchorDay: &anchor, OfferID: n.offer}); err != nil {
			return err
		}
		if k := o.saved.Ticket; k != nil {
			// Perpanjangan memakai tawaran yang sudah jalan, jadi nol baris tidak apa-apa.
			if _, err := r.q.SetOfferStatus(r.ctx, dbgen.SetOfferStatusParams{TenantID: t, TicketID: *k, Status: "running", OldStatus: "ready"}); err != nil {
				return err
			}
		}
	}
	for _, x := range o.targets {
		id, anchor := uuid.New(), int16(x.anchor)
		if x.old != nil {
			id = x.old.ID
			if err := workspace.Changed(r.q.UpdateGrant(r.ctx, dbgen.UpdateGrantParams{TenantID: t, ID: id, BoughtAt: x.bought, AnchorDay: anchor, Remind: o.saved.Remind && o.addon.Billing == "month"})); err != nil {
				return err
			}
		} else if err := r.q.InsertGrant(r.ctx, dbgen.InsertGrantParams{TenantID: t, ID: id, Sku: o.addon.Sku, BusinessID: x.business, OutletID: x.outlet, Quantity: int32(x.quantity), Many: x.many || o.addon.Billing == "service", BoughtAt: x.bought, AnchorDay: anchor, Remind: o.saved.Remind && o.addon.Billing == "month"}); err != nil {
			return err
		}
		if err := r.q.InsertAddonPeriod(r.ctx, dbgen.InsertAddonPeriodParams{TenantID: t, GrantID: id, InvoiceID: inv, StartAt: x.start, EndAt: x.end, Pack: max(cmp.Or(o.saved.Pack, o.addon.Pack), 1)}); err != nil {
			return err
		}
	}
	if o.credits > 0 {
		w := dbgen.AddCreditParams{TenantID: t, BusinessID: r.i.BusinessID, Sku: o.addon.Sku, Balance: int32(o.credits)}
		if err := r.q.AddCredit(r.ctx, w); err != nil {
			return err
		}
		n, err := r.q.InsertCreditEntry(r.ctx, dbgen.InsertCreditEntryParams{TenantID: t, BusinessID: w.BusinessID, Sku: w.Sku, Operation: "buy:" + inv.String(), Delta: w.Balance, InvoiceID: &inv})
		if err != nil {
			return err
		}
		if n != 1 {
			return errors.New("kuota dari tagihan ini sudah pernah masuk")
		}
	}
	if o.saved.Kind == "hardware" {
		if err := workspace.Changed(r.q.MoveHardwareOrder(r.ctx, dbgen.MoveHardwareOrderParams{TenantID: t, ID: *o.saved.Order, Status: "paid", OldStatus: "quoted"})); err != nil {
			return err
		}
		return r.q.InsertHardwareHistory(r.ctx, dbgen.InsertHardwareHistoryParams{TenantID: t, OrderID: *o.saved.Order, Status: "paid"})
	}
	return nil
}

var laterPaid = problem.Rule("NOT_ALLOWED", "Ada masa lain yang dibayar sesudahnya. Balikin uang yang itu dulu.")

// dropGifts menarik juga hari gratis yang menempel di belakang masa yang uangnya dibalikin. Kalau tidak, paketnya tetap jalan padahal uangnya sudah kembali.
func (r *receipt) dropGifts(periods []dbgen.PeriodsOfInvoiceRow) error {
	t, inv := r.i.TenantID, r.i.ID
	if len(periods) > 0 {
		later, err := r.q.LaterPeriods(r.ctx, dbgen.LaterPeriodsParams{TenantID: t, InvoiceID: inv, StartAt: periods[0].StartAt})
		if err != nil {
			return err
		}
		for _, p := range later {
			if !p.Gift {
				return laterPaid
			}
			// Penggantinya tagihan hadiah itu sendiri, supaya tidak ikut hidup lagi oleh RestorePeriods.
			if _, err := r.q.ReplacePeriods(r.ctx, dbgen.ReplacePeriodsParams{TenantID: t, At: &r.now, InvoiceID: &p.InvoiceID, Ids: []uuid.UUID{p.ID}}); err != nil {
				return err
			}
		}
	}
	addons, err := r.q.LaterAddonPeriods(r.ctx, dbgen.LaterAddonPeriodsParams{TenantID: t, InvoiceID: inv})
	if err != nil {
		return err
	}
	for _, p := range addons {
		if !p.Gift {
			return laterPaid
		}
		if _, err := r.q.RevokeAddonPeriods(r.ctx, dbgen.RevokeAddonPeriodsParams{TenantID: t, InvoiceID: p.InvoiceID, RevokedAt: &r.now}); err != nil {
			return err
		}
	}
	return nil
}

// refunded mencabut yang dibeli dengan uang yang sudah dikembalikan. Kalau sudah ada masa lain di belakangnya, tim yang memutuskan.
func (r *receipt) refunded() error {
	t, inv := r.i.TenantID, r.i.ID
	manual := "Tim kami cek dulu paket dan fiturnya, ya."
	done := false
	// Kalau tim yang memutuskan, uangnya belum terkirim. Kabar terkirimnya baru dari Team.Send.
	news := "Uang buat tagihan " + r.i.Number + " udah dikembalikan. "
	if r.e.Team != "" {
		news = "Uang buat tagihan " + r.i.Number + " mau kami balikin, sebesar " + r.back.Text() + ". Sekarang lagi disiapin. Begitu udah dikirim, kami kabarin lagi lengkap sama nomor buktinya. "
	} else if err := r.returned(); err != nil {
		return err
	}
	if r.keep {
		return r.ticket("Tagihan", "Pengembalian "+r.i.Number, news+"Yang udah kamu dapat tetap bisa dipakai.")
	}
	err := r.billing(func() error {
		// Sesi bantuan yang belum selesai ikut batal. Yang sudah selesai tetap tercatat selesai.
		if _, err := r.q.CancelSetups(r.ctx, dbgen.CancelSetupsParams{TenantID: t, InvoiceID: &inv}); err != nil {
			return err
		}
		if _, err := r.q.FailOffer(r.ctx, dbgen.FailOfferParams{TenantID: t, DepositInvoice: &inv}); err != nil {
			return err
		}
		periods, err := r.q.PeriodsOfInvoice(r.ctx, dbgen.PeriodsOfInvoiceParams{TenantID: t, InvoiceID: &inv})
		if err != nil {
			return err
		}
		if r.e.Team != "" {
			if err := r.dropGifts(periods); err != nil {
				return err
			}
		}
		live := []uuid.UUID{}
		for _, p := range periods {
			if p.ReplacedAt != nil && r.e.Team != "" {
				continue // Penggantinya sudah ikut ditarik oleh dropGifts.
			}
			if p.ReplacedAt != nil {
				return nil
			}
			later, err := r.q.HasLaterPeriod(r.ctx, dbgen.HasLaterPeriodParams{TenantID: t, InvoiceID: inv, StartAt: p.StartAt})
			if err != nil || later {
				return err
			}
			live = append(live, p.ID)
		}
		if later, err := r.q.HasLaterAddonPeriod(r.ctx, dbgen.HasLaterAddonPeriodParams{TenantID: t, InvoiceID: inv}); err != nil || later {
			return err
		}
		credits, err := r.q.CreditsOfInvoice(r.ctx, dbgen.CreditsOfInvoiceParams{TenantID: t, InvoiceID: inv})
		if err != nil {
			return err
		}
		if len(live) > 0 {
			if _, err := r.q.ReplacePeriods(r.ctx, dbgen.ReplacePeriodsParams{TenantID: t, At: &r.now, InvoiceID: &inv, Ids: live}); err != nil {
				return err
			}
			if err := r.q.RestorePeriods(r.ctx, dbgen.RestorePeriodsParams{TenantID: t, InvoiceID: &inv}); err != nil {
				return err
			}
		}
		if _, err := r.q.RevokeAddonPeriods(r.ctx, dbgen.RevokeAddonPeriodsParams{TenantID: t, InvoiceID: inv, RevokedAt: &r.now}); err != nil {
			return err
		}
		done = true
		for _, k := range credits {
			// Yang sudah kepakai tidak bisa ditarik, jadi sisanya saja dan tim memeriksa selisihnya.
			back := min(k.Delta, k.Balance)
			done = done && back == k.Delta
			if back == 0 {
				continue
			}
			if _, err := r.q.TakeCredit(r.ctx, dbgen.TakeCreditParams{TenantID: t, BusinessID: k.BusinessID, Sku: k.Sku, Amount: back}); err != nil {
				return err
			}
			if _, err := r.q.InsertCreditEntry(r.ctx, dbgen.InsertCreditEntryParams{TenantID: t, BusinessID: k.BusinessID, Sku: k.Sku, Operation: "refund:" + inv.String(), Delta: -back}); err != nil {
				return err
			}
		}
		// Jasa dan alat bisa sudah dikerjakan atau dikirim.
		done = done && (r.i.Kind != "hardware" || r.e.Team != "")
		return nil
	})
	if err != nil {
		return err
	}
	if done {
		manual = "Yang dibeli pakai uang itu udah kami tutup. Catatan usahamu tetap aman."
	}
	return r.ticket("Tagihan", "Pengembalian "+r.i.Number, news+manual)
}

// returned mencatat uang yang dikembalikan langsung oleh penyedia bayar. Nomor buktinya nomor pembayarannya sendiri.
func (r *receipt) returned() error {
	return r.billing(func() error {
		room, err := r.q.RefundRoom(r.ctx, dbgen.RefundRoomParams{TenantID: r.i.TenantID, InvoiceID: r.i.ID})
		if err != nil {
			return err
		}
		left := r.i.Total - room.Back
		if left <= 0 {
			return nil
		}
		who := "Penyedia bayar"
		return r.q.InsertRefund(r.ctx, dbgen.InsertRefundParams{TenantID: r.i.TenantID, ID: uuid.New(), InvoiceID: r.i.ID, Amount: left, Whole: true, Reason: "Dikembalikan lewat penyedia bayar", Status: "sent", Method: "Cara bayar asalnya", Proof: r.i.Number, TeamName: who, SentBy: &who, SentAt: &r.now})
	})
}
