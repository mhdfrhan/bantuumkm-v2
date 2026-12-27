package billing

import (
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

const (
	manual = "manual"
	// overdue adalah lama tagihan dari tim tetap bisa dibayar setelah jatuh temponya lewat.
	overdue = 30 * 24 * time.Hour
	forever = 10 * 365 * 24 * time.Hour
	maxGift = 365
)

// Team adalah pintu uang buat server admin. Semua yang didapat pelanggan tetap lewat tagihan, juga yang gratis (Rp0),
// jadi hitungan masa, kuota, dan pencabutannya sama persis dengan yang dibayar sendiri. Transaksinya punya pemanggilnya.
type Team struct {
	Service
	Tx              pgx.Tx
	Q               *dbgen.Queries
	Name, RequestID string
}

// Endless berarti hak ini tidak dihitung ada habisnya.
func Endless(end, now time.Time) bool { return end.Sub(now) > forever/2 }

// enter mengunci ruang usahanya, supaya tidak balapan dengan pembayaran yang masuk di detik yang sama.
func (t Team) enter(ctx context.Context, tenant uuid.UUID) (*state, workspace.Business, error) {
	if err := t.Q.SetTeam(ctx, dbgen.SetTeamParams{Name: t.Name, TenantID: tenant.String()}); err != nil {
		return nil, workspace.Business{}, err
	}
	if err := t.Q.LockTenant(ctx, tenant); err != nil {
		return nil, workspace.Business{}, err
	}
	return t.read(ctx, tenant)
}

func (t Team) read(ctx context.Context, tenant uuid.UUID) (*state, workspace.Business, error) {
	rows, err := t.Q.ListBusinesses(ctx, tenant)
	if err != nil {
		return nil, workspace.Business{}, err
	}
	if len(rows) == 0 {
		return nil, workspace.Business{}, pgx.ErrNoRows
	}
	// Uangnya selalu dicatat di usaha yang pertama, sama seperti yang tampil di admin.
	first := slices.MinFunc(rows, func(a, b dbgen.ListBusinessesRow) int { return cmp.Compare(a.ID.String(), b.ID.String()) })
	b, err := workspace.BusinessFor(ctx, t.Q, tenant, first.ID)
	if err != nil {
		return nil, b, err
	}
	now, err := t.Q.BillingClock(ctx)
	if err != nil {
		return nil, b, err
	}
	cur, err := plan.Load(ctx, t.Q, tenant, now)
	if err != nil {
		return nil, b, err
	}
	st, err := t.load(ctx, t.Q, tenant, b, cur)
	return st, b, err
}

func (t Team) audit(ctx context.Context, tenant, business, object uuid.UUID, action string, after map[string]any) error {
	raw, err := json.Marshal(map[string]any{"before": nil, "after": after})
	if err != nil {
		return err
	}
	return t.Q.InsertAudit(ctx, dbgen.InsertAuditParams{TenantID: tenant, BusinessID: &business, Action: action, ObjectID: object, Changes: raw, RequestID: t.RequestID})
}

// Issue adalah permintaan tagihan dari tim. Title dan Amount cuma dipakai buat tagihan lain di luar katalog.
type Issue struct {
	Request
	Title  string
	Amount money.Rupiah
	Due    money.Day
	Promo  string
	// Cut menghitung potongan promonya dari harga barang utamanya. Yang ditolak mengembalikan problem.
	Cut func(total money.Rupiah) (money.Rupiah, error)
}

var openPlan = problem.Field("tenant", "Masih ada tagihan yang belum dibayar buat hal ini. Batalin dulu yang lama.")

// Issue membuat tagihan yang bisa dibayar pelanggan, atau ditandai lunas oleh tim.
func (t Team) Issue(ctx context.Context, tenant uuid.UUID, in Issue) (id uuid.UUID, err error) {
	st, b, err := t.enter(ctx, tenant)
	if err != nil {
		return id, err
	}
	id = uuid.New()
	var o offer
	lane := "other:" + id.String()
	if in.Kind == "other" {
		o.saved, o.lines = saved{Request: Request{Kind: "other"}, Price: in.Amount}, []Line{{Title: in.Title, Amount: in.Amount}}
	} else {
		r := in.Request.clean()
		if r.Kind == "hardware" && r.Order == nil {
			return id, noThing
		}
		if o, err = st.offer(r, nil); err != nil {
			return id, err
		}
		lane = r.lane()
	}
	o.sum()
	if in.Promo != "" {
		// Potongannya cuma dari barang utamanya, jadi nilai sisa paket di hari depan tidak pernah lebih dari uang yang dibayar.
		cut, err := in.Cut(o.lines[0].Amount)
		if err != nil {
			return id, err
		}
		cut = min(cut, o.lines[0].Amount)
		if o.saved.Kind != "addon" {
			o.saved.Price -= cut
		}
		o.lines = append(o.lines, Line{Title: "Potongan " + in.Promo, Amount: -cut})
		o.sum()
	}
	if o.total <= 0 {
		return id, problem.Field("promo", "Potongannya bikin tagihannya jadi nol. Kasih gratis aja dari halaman usahanya.")
	}
	if _, err = t.Q.FindOpenInvoice(ctx, dbgen.FindOpenInvoiceParams{TenantID: tenant, Lane: lane}); err == nil {
		return id, openPlan
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return id, err
	}
	due, err := time.ParseInLocation(time.DateOnly, string(in.Due), st.zone)
	if err != nil || due.Before(startOfDay(st.now, st.zone)) || due.After(st.now.AddDate(1, 0, 0)) {
		return id, problem.Field("due", "Pilih hari ini atau setelahnya.")
	}
	return id, t.insert(ctx, st, b, id, lane, in.Kind, o, due.Add(24*time.Hour+overdue), &in.Due, in.Promo, "")
}

func startOfDay(t time.Time, zone *time.Location) time.Time {
	t = t.In(zone)
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, zone)
}

func (t Team) insert(ctx context.Context, st *state, b workspace.Business, id uuid.UUID, lane, kind string, o offer, until time.Time, due *money.Day, promo, note string) error {
	request, err := json.Marshal(o.saved)
	if err != nil {
		return err
	}
	lines, err := json.Marshal(o.lines)
	if err != nil {
		return err
	}
	in := dbgen.InsertTeamInvoiceParams{
		TenantID: st.tenant, ID: id, BusinessID: b.ID, Number: "BU" + st.now.In(st.zone).Format("060102") + "-" + secret.Code(6), OrderRef: "BU-" + uuid.NewString(),
		Lane: lane, Kind: kind, Request: request, Lines: lines, Total: o.total, BasisID: o.basis, CreatedAt: st.now, ExpiresAt: until, TeamName: &t.Name, Note: note, DueOn: due, Terms: settings.Now().Text("syarat_versi"),
	}
	if promo != "" {
		in.Promo = &promo
	}
	if err = db.AsBilling(ctx, t.Tx, func() error {
		if err := t.Q.InsertTeamInvoice(ctx, in); err != nil {
			return err
		}
		return t.Q.InsertOrderRef(ctx, dbgen.InsertOrderRefParams{OrderRef: in.OrderRef, TenantID: st.tenant, InvoiceID: id})
	}); err != nil {
		return err
	}
	if kind == "gift" {
		return nil
	}
	return t.audit(ctx, st.tenant, b.ID, id, "billing.start", map[string]any{"number": in.Number, "title": o.lines[0].Title, "total": o.total})
}

func (t Team) receipt(ctx context.Context, tenant, invoice uuid.UUID, e Event) (*receipt, error) {
	if _, _, err := t.enter(ctx, tenant); err != nil {
		return nil, err
	}
	i, err := t.Q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: invoice})
	if err != nil {
		return nil, err
	}
	now, err := t.Q.BillingClock(ctx)
	if e.Ref == "" {
		e.Ref, e.Amount, e.Rupiah, e.Raw, e.Team = i.OrderRef, i.Total, true, manual, t.Name
		e.Fingerprint = sha256.Sum256([]byte(manual + ":" + invoice.String() + ":" + e.Status))
	}
	return &receipt{Service: t.Service, ctx: ctx, tx: t.Tx, q: t.Q, i: i, e: e, requestID: t.RequestID, now: now}, err
}

// Paid mencatat uang yang diterima tim sendiri, misalnya transfer langsung. Hasilnya sama dengan kabar lunas dari penyedia bayar.
func (t Team) Paid(ctx context.Context, tenant, invoice uuid.UUID, how string) error {
	r, err := t.receipt(ctx, tenant, invoice, Event{Status: "paid", Method: manual, Note: how})
	if err != nil {
		return err
	}
	if s := Shown(r.i, r.now); s != "pending" && s != "review" {
		return problem.Rule("NOT_ALLOWED", map[bool]string{true: "Tagihannya udah lunas.", false: "Tagihannya udah ditutup. Bikin yang baru, ya."}[r.i.PaidAt != nil])
	}
	return r.take(manual)
}

// Heard memasang kabar yang diambil sendiri dari penyedia bayar. Isinya datang langsung dari server mereka, bukan dari orang.
func (t Team) Heard(ctx context.Context, tenant, invoice uuid.UUID, provider string, e Event) error {
	var at dbgen.FindBillingRefRow
	if err := db.AsBilling(ctx, t.Tx, func() (err error) {
		at, err = t.Q.FindBillingRef(ctx, e.Ref)
		return err
	}); err != nil {
		return err
	}
	if at.InvoiceID != invoice || at.Provider != provider {
		return errors.New("nomor bayarnya bukan milik tagihan ini")
	}
	r, err := t.receipt(ctx, tenant, invoice, e.net(at))
	if err != nil {
		return err
	}
	r.fee = at.Fee
	return r.take(provider)
}

// Retry memasang uang yang sudah masuk tapi ditahan. Dihitung ulang dari keadaan sekarang, dan yang masih tidak cocok dijelaskan alasannya.
func (t Team) Retry(ctx context.Context, tenant, invoice uuid.UUID) error {
	r, err := t.receipt(ctx, tenant, invoice, Event{Status: "paid"})
	if err != nil {
		return err
	}
	if r.i.Status != "paid" || r.i.AppliedAt != nil || r.i.HeldReason == nil {
		return problem.Rule("NOT_ALLOWED", "Nggak ada uang yang lagi ditahan di tagihan ini.")
	}
	hold, err := r.settle("pending")
	if err != nil {
		return err
	}
	if hold != "" {
		return problem.Rule("NOT_ALLOWED", hold+" Uangnya belum bisa dipasang.")
	}
	return r.audit("billing.paid", map[string]any{"number": r.i.Number, "total": r.i.Total})
}

// Close membatalkan tagihan yang belum dibayar. Kode bayarnya ditutup sesudah ini lewat Shut.
func (t Team) Close(ctx context.Context, tenant, invoice uuid.UUID, why string) error {
	r, err := t.receipt(ctx, tenant, invoice, Event{Status: "cancelled"})
	if err != nil {
		return err
	}
	if r.i.Status != "pending" && r.i.Status != "review" {
		return problem.Rule("NOT_ALLOWED", "Yang ini udah nggak bisa dibatalin.")
	}
	if r.i.Status == "review" {
		return problem.Rule("NOT_ALLOWED", "Pembayarannya masih dicek penyedia bayar. Tunggu hasilnya dulu.")
	}
	if err := r.billing(func() error {
		if err := t.Q.SetInvoiceNote(ctx, dbgen.SetInvoiceNoteParams{TenantID: tenant, ID: invoice, Note: why}); err != nil {
			return err
		}
		return workspace.Changed(t.Q.MoveInvoice(ctx, dbgen.MoveInvoiceParams{TenantID: tenant, ID: invoice, Status: "cancelled", OldStatus: "pending"}))
	}); err != nil {
		return err
	}
	return r.audit("billing.cancel", map[string]any{"number": r.i.Number})
}

// Back adalah satu permintaan mengembalikan uang. Amount nol berarti semua sisanya.
type Back struct {
	Amount money.Rupiah
	Why    string
	// Keep membiarkan yang sudah didapat tetap jalan, walau uangnya balik semua. Buat uang balik sebagian, yang ditutup cuma sesi bantuan yang belum jalan.
	Keep bool
}

// refund memutuskan uangnya dikembalikan. Uangnya sendiri baru tercatat terkirim lewat refundSent.
// Tagihan aslinya tidak pernah dihapus. Kalau baliknya semua, yang dibeli ikut ditutup kecuali diminta dibiarkan.
// Jalannya cuma satu: dari pengajuan yang sudah disetujui.
func (t Team) refund(ctx context.Context, tenant, invoice uuid.UUID, in Back) (id uuid.UUID, err error) {
	r, err := t.receipt(ctx, tenant, invoice, Event{Status: "refunded", Note: in.Why})
	if err != nil {
		return id, err
	}
	if r.i.PaidAt == nil {
		return id, problem.Rule("NOT_ALLOWED", "Tagihannya belum dibayar, jadi nggak ada uang yang dibalikin.")
	}
	room, err := t.Q.RefundRoom(ctx, dbgen.RefundRoomParams{TenantID: tenant, InvoiceID: invoice})
	if err != nil {
		return id, err
	}
	left := r.i.Total + room.Extra - room.Back
	if left <= 0 {
		return id, problem.Rule("NOT_ALLOWED", "Uangnya udah pernah dibalikin.")
	}
	if in.Amount == 0 {
		in.Amount = left
	}
	if in.Amount < 1 || in.Amount > left {
		return id, problem.Field("amount", "Paling banyak "+left.Text()+".")
	}
	whole := in.Amount == left && r.i.Status == "paid"
	if r.titipan() {
		in.Keep = false // Belum ada yang jalan, jadi tidak ada yang bisa dibiarkan.
	}
	id = uuid.New()
	row := dbgen.InsertRefundParams{TenantID: tenant, ID: id, InvoiceID: invoice, Amount: in.Amount, Whole: whole, Reason: in.Why, Status: "process", TeamName: t.Name}
	if err = r.billing(func() error { return t.Q.InsertRefund(ctx, row) }); err != nil {
		return id, err
	}
	if whole {
		r.keep, r.back = in.Keep, in.Amount
		return id, r.take(manual)
	}
	news := " Paket dan fiturmu nggak berubah."
	if !in.Keep {
		var gone int64
		if err = r.billing(func() (err error) {
			gone, err = t.Q.CancelSetups(ctx, dbgen.CancelSetupsParams{TenantID: tenant, InvoiceID: &invoice})
			return err
		}); err != nil {
			return id, err
		}
		if gone > 0 {
			news = " Sesi yang belum jalan ikut dibatalin."
		}
	}
	if err = r.audit("billing.refund", map[string]any{"number": r.i.Number, "total": in.Amount}); err != nil {
		return id, err
	}
	return id, r.ticket("Tagihan", "Pengembalian "+r.i.Number, in.Amount.Text()+" dari tagihan "+r.i.Number+" mau kami balikin. Sekarang lagi disiapin. Begitu udah dikirim, kami kabarin lagi lengkap sama nomor buktinya."+news)
}

func (t Team) moveRefund(ctx context.Context, tenant, id uuid.UUID, from, to, how, proof, news string) error {
	if _, _, err := t.enter(ctx, tenant); err != nil {
		return err
	}
	x, err := t.Q.FindRefund(ctx, dbgen.FindRefundParams{TenantID: tenant, ID: id})
	if err != nil {
		return err
	}
	if x.Status != from {
		return problem.Rule("NOT_ALLOWED", "Langkahnya udah lewat. Muat ulang halamannya, ya.")
	}
	if to == "cancelled" && x.Whole {
		return problem.Rule("NOT_ALLOWED", "Tagihannya udah ditutup karena uangnya balik semua, jadi nggak bisa dibatalin. Bikin tagihan baru kalau pelanggannya lanjut.")
	}
	r, err := t.receipt(ctx, tenant, x.InvoiceID, Event{Status: "refunded"})
	if err != nil {
		return err
	}
	p := dbgen.MoveRefundParams{TenantID: tenant, ID: id, Status: to, Method: how, Proof: proof, OldStatus: from}
	if to == "sent" {
		p.SentBy, p.SentAt = &t.Name, &r.now
	}
	if err = r.billing(func() error { return workspace.Changed(t.Q.MoveRefund(ctx, p)) }); err != nil {
		return err
	}
	if err = r.audit("billing.refund_"+to, map[string]any{"number": r.i.Number, "total": x.Amount}); err != nil {
		return err
	}
	return r.ticket("Tagihan", "Pengembalian "+r.i.Number, x.Amount.Text()+" dari tagihan "+r.i.Number+" "+news)
}

// refundSent dipanggil setelah uangnya benar-benar dikirim. Tanpa nomor bukti tidak bisa.
func (t Team) refundSent(ctx context.Context, tenant, id uuid.UUID, how, proof string) error {
	return t.moveRefund(ctx, tenant, id, "process", "sent", how, proof, "udah kami kirim lewat "+how+". Nomor buktinya "+proof+". Kalau belum kelihatan masuk, balas di sini ya.")
}

// refundFailed dipakai kalau kirimannya balik lagi, misalnya nomor rekeningnya salah. Uangnya tetap harus dikirim.
func (t Team) refundFailed(ctx context.Context, tenant, id uuid.UUID) error {
	return t.moveRefund(ctx, tenant, id, "sent", "process", "", "", "ternyata nggak sampai. Betulin rekeningnya di halaman Uang balik, nanti kami kirim ulang.")
}

// refundDropped membatalkan uang balik sebagian yang salah dicatat, selama belum dikirim.
func (t Team) refundDropped(ctx context.Context, tenant, id uuid.UUID) error {
	return t.moveRefund(ctx, tenant, id, "process", "cancelled", "", "", "nggak jadi dibalikin. Kalau kamu ngerasa ini salah, balas di sini ya.")
}

// gift membuat tagihan Rp0 yang langsung lunas, lalu memasang isinya. note adalah alasannya.
func (t Team) gift(ctx context.Context, st *state, b workspace.Business, o offer, note string) (uuid.UUID, error) {
	id := uuid.New()
	o.saved.Price, o.total, o.basis = 0, 0, nil
	if err := t.insert(ctx, st, b, id, "gift:"+id.String(), "gift", o, st.now.Add(time.Hour), nil, "", note); err != nil {
		return id, err
	}
	r, err := t.receipt(ctx, st.tenant, id, Event{Status: "paid", Method: manual, Note: note})
	if err != nil {
		return id, err
	}
	m := manual
	err = r.billing(func() error {
		if _, err := t.Q.InsertBillingEvent(ctx, r.e.row(manual, &id, "accepted")); err != nil {
			return err
		}
		if err := workspace.Changed(t.Q.MoveInvoice(ctx, dbgen.MoveInvoiceParams{TenantID: st.tenant, ID: id, Status: "paid", OldStatus: "pending", Method: &m, PaidAt: &r.now})); err != nil {
			return err
		}
		if err := r.install(o); err != nil {
			return err
		}
		return workspace.Changed(t.Q.SettleInvoice(ctx, dbgen.SettleInvoiceParams{TenantID: st.tenant, ID: id, AppliedAt: &r.now}))
	})
	return id, err
}

func days(n int) error {
	if n < 1 || n > maxGift {
		return problem.Field("days", "Isi 1 sampai 365 hari.")
	}
	return nil
}

// MovePlan mengganti paket yang jalan sekarang tanpa pembayaran. Tanggal habisnya dan nilai uang yang sudah dibayar tidak berubah.
func (t Team) MovePlan(ctx context.Context, tenant uuid.UUID, key, why string) error {
	st, b, err := t.enter(ctx, tenant)
	if err != nil {
		return err
	}
	i := slices.IndexFunc(st.cur.Plans(), func(p plan.Plan) bool { return p.Key == key && len(p.Prices) > 0 })
	if i < 0 {
		return planField("Pilih paketnya.")
	}
	p, was := st.cur.Plans()[i], st.cur.Name
	if p.Key == st.cur.Key {
		return planField("Paketnya memang udah ini.")
	}
	if err = st.fits(p.Name, p.OutletLimit, p.StaffLimit); err != nil {
		return err
	}
	switch now := st.cur.Periods[0]; {
	case now.Kind == "trial" && len(st.cur.Periods) > 1:
		return planField("Usaha ini udah bayar paket buat habis masa cobanya. Batalin tagihannya dulu.")
	case now.Kind == "trial":
		if err = db.AsBilling(ctx, t.Tx, func() error {
			return workspace.Changed(t.Q.SetTrialPlan(ctx, dbgen.SetTrialPlanParams{TenantID: tenant, PlanVersionID: p.ID}))
		}); err != nil {
			return err
		}
	case !now.EndAt.After(st.now) || st.cur.Status != plan.Active:
		return planField("Masa paketnya udah habis. Tambah harinya dulu, baru ganti paketnya.")
	default:
		if next, _ := st.cur.Next(); next != nil || len(st.cur.Periods) > 1 {
			return planField("Usaha ini udah bayar buat masa berikutnya juga. Tunggu masa itu jalan, atau balikin uangnya dulu.")
		}
		from := *now.PaidFrom
		if from.Before(st.now) {
			from = st.now
		}
		// Nilai sisanya ikut pindah, jadi waktu naik paket sendiri nanti potongannya tetap sebesar uang yang belum kepakai.
		left := leftover(*now.Price, *now.PaidFrom, now.EndAt, st.now)
		o := offer{saved: saved{Request: Request{Kind: "gift", Plan: key}}, lines: []Line{{Title: "Pindah ke paket " + p.Name, Note: why}},
			span: &span{version: p.ID, start: st.now, from: from, end: now.EndAt, price: left, anchor: int(*now.AnchorDay), replace: []uuid.UUID{now.ID}}}
		if _, err = t.gift(ctx, st, b, o, why); err != nil {
			return err
		}
	}
	return t.audit(ctx, tenant, b.ID, b.ID, "billing.team_plan", map[string]any{"name": p.Name, "was": was})
}

// AddDays menambah hari paket tanpa uang. Hari gratis tidak dihitung sebagai uang waktu nanti naik paket.
func (t Team) AddDays(ctx context.Context, tenant uuid.UUID, n int, why string) error {
	if err := days(n); err != nil {
		return err
	}
	st, b, err := t.enter(ctx, tenant)
	if err != nil {
		return err
	}
	last := st.tail()
	start := last.EndAt
	if start.Before(st.now) {
		start = st.now
	}
	end := start.AddDate(0, 0, n)
	if last.Kind == "trial" {
		if err = db.AsBilling(ctx, t.Tx, func() error {
			return workspace.Changed(t.Q.ExtendTrial(ctx, dbgen.ExtendTrialParams{TenantID: tenant, EndAt: end}))
		}); err != nil {
			return err
		}
	} else {
		o := offer{saved: saved{Request: Request{Kind: "gift", Plan: last.Plan}}, lines: []Line{{Title: "Tambahan hari", Note: why}},
			span: &span{start: start, from: start, end: end, anchor: st.day(end), offer: last.OfferID}}
		if last.OfferID != nil {
			o.span.outlets, o.span.staffs = &last.OutletLimit, &last.StaffLimit
		}
		for _, p := range st.cur.Plans() {
			if p.Key == last.Plan {
				o.span.version = p.ID
			}
		}
		if o.span.version == "" {
			return planField("Paketnya udah nggak ada. Pindahin dulu ke paket lain.")
		}
		if _, err = t.gift(ctx, st, b, o, why); err != nil {
			return err
		}
	}
	return t.audit(ctx, tenant, b.ID, b.ID, "billing.team_days", map[string]any{"days": n})
}

// GiveAddon memasang fitur tambahan tanpa uang. n kosong berarti tidak ada habisnya.
func (t Team) GiveAddon(ctx context.Context, tenant uuid.UUID, r Request, n *int, why string) (service bool, err error) {
	if n != nil {
		if err := days(*n); err != nil {
			return false, err
		}
	}
	st, b, err := t.enter(ctx, tenant)
	if err != nil {
		return false, err
	}
	r.Kind = "addon"
	r = r.clean()
	i := slices.IndexFunc(st.addons, func(a dbgen.ListAddonVersionsRow) bool { return a.Sku == r.Addon })
	if i < 0 {
		return false, problem.Field("addon", "Pilih fiturnya.")
	}
	a := st.addons[i]
	switch {
	case a.Status == "draft":
		return false, problem.Field("addon", a.Name+" masih draf. Buka dulu di Fitur dan paket.")
	case a.Status == "test" && !slices.Contains(a.Participants, tenant):
		return false, problem.Field("addon", a.Name+" masih diuji, dan usaha ini belum jadi pesertanya.")
	case st.cur.Status == plan.ReadOnly:
		return false, problem.Field("tenant", "Paket usahanya lagi nggak aktif.")
	}
	// Yang gratis tidak dibatasi masih dijual atau tidak, tapi syarat jenis usahanya sama.
	st.addons[i].Status, st.addons[i].OnSale = "public", true
	o, err := st.offer(r, nil)
	if err != nil {
		return false, err
	}
	o.span, o.lines, o.saved.Base = nil, o.lines[:1], 0
	o.saved.Remind = false
	if a.Billing == "month" {
		for i := range o.targets {
			x := &o.targets[i]
			end := x.start.Add(forever)
			if n != nil {
				end = x.start.AddDate(0, 0, *n)
			}
			x.end = &end
			if x.old == nil || !st.running(*x.old) {
				x.anchor = st.day(end)
			}
		}
	}
	if _, err = t.gift(ctx, st, b, o, why); err != nil {
		return false, err
	}
	return a.Billing == "service", t.audit(ctx, tenant, b.ID, b.ID, "billing.team_addon", map[string]any{"name": a.Name, "count": max(len(o.targets), r.Count)})
}

// AddAddonDays menambah hari satu fitur yang sudah dipunyai.
func (t Team) AddAddonDays(ctx context.Context, tenant, grant uuid.UUID, n int, why string) error {
	if err := days(n); err != nil {
		return err
	}
	st, b, err := t.enter(ctx, tenant)
	if err != nil {
		return err
	}
	i := slices.IndexFunc(st.grants, func(g dbgen.ListGrantsRow) bool { return g.ID == grant })
	if i < 0 {
		return pgx.ErrNoRows
	}
	g := st.grants[i]
	k := slices.IndexFunc(st.addons, func(a dbgen.ListAddonVersionsRow) bool { return a.Sku == g.Sku })
	if k < 0 || st.addons[k].Billing != "month" || Endless(g.EndAt, st.now) {
		return problem.Rule("NOT_ALLOWED", "Yang ini nggak ada habisnya.")
	}
	start := g.EndAt
	if start.Before(st.now) {
		start = st.now
	}
	end := start.AddDate(0, 0, n)
	o := offer{saved: saved{Request: Request{Kind: "gift", Addon: g.Sku, Grant: &grant, Remind: g.Remind}}, lines: []Line{{Title: "Tambahan hari " + st.addons[k].Name, Note: why}}, addon: &st.addons[k],
		targets: []target{{old: &g, business: g.BusinessID, outlet: g.OutletID, bought: g.BoughtAt, start: start, end: &end, anchor: st.day(end), quantity: 1, many: g.Many}}}
	if _, err = t.gift(ctx, st, b, o, why); err != nil {
		return err
	}
	return t.audit(ctx, tenant, b.ID, grant, "billing.team_days", map[string]any{"name": st.addons[k].Name, "days": n})
}

// FixCredit membetulkan kuota. Buku kuotanya cuma ditambah, jadi yang salah ditulis lawannya.
func (t Team) FixCredit(ctx context.Context, tenant uuid.UUID, sku string, n int, why string) (left int32, err error) {
	st, b, err := t.enter(ctx, tenant)
	if err != nil {
		return 0, err
	}
	i := slices.IndexFunc(st.addons, func(a dbgen.ListAddonVersionsRow) bool { return a.Sku == sku && a.Billing == "credit" })
	if i < 0 {
		return 0, pgx.ErrNoRows
	}
	if n == 0 || n > 100000 || n < -100000 {
		return 0, problem.Field("count", "Isi angkanya, bukan nol.")
	}
	left, err = t.Q.LockWallet(ctx, dbgen.LockWalletParams{TenantID: tenant, BusinessID: b.ID, Sku: sku})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return 0, err
	}
	if n < 0 && int(left)+n < 0 {
		return left, problem.Field("count", "Sisanya cuma "+money.Rupiah(left).String()+".")
	}
	if n > 0 {
		o := offer{saved: saved{Request: Request{Kind: "gift", Addon: sku, Count: n}}, lines: []Line{{Title: "Tambahan " + st.addons[i].Name, Note: why}}, addon: &st.addons[i], credits: n}
		_, err = t.gift(ctx, st, b, o, why)
	} else {
		err = db.AsBilling(ctx, t.Tx, func() error {
			if err := workspace.Changed(t.Q.TakeCredit(ctx, dbgen.TakeCreditParams{TenantID: tenant, BusinessID: b.ID, Sku: sku, Amount: int32(-n)})); err != nil {
				return err
			}
			return t.Q.InsertTeamCredit(ctx, dbgen.InsertTeamCreditParams{TenantID: tenant, BusinessID: b.ID, Sku: sku, Operation: "team:" + uuid.NewString(), Delta: int32(n), TeamName: &t.Name, Note: why})
		})
	}
	if err != nil {
		return left, err
	}
	return left + int32(n), t.audit(ctx, tenant, b.ID, b.ID, "billing.team_credit", map[string]any{"name": st.addons[i].Name, "count": n})
}

// Hold menahan atau melanjutkan satu fitur. Masanya tetap berjalan.
func (t Team) Hold(ctx context.Context, tenant, grant uuid.UUID, at *time.Time, why string) error {
	if _, _, err := t.enter(ctx, tenant); err != nil {
		return err
	}
	return db.AsBilling(ctx, t.Tx, func() error {
		return workspace.Changed(t.Q.HoldGrant(ctx, dbgen.HoldGrantParams{TenantID: tenant, ID: grant, HeldReason: why, HeldAt: at}))
	})
}

// Drop melepas satu fitur. Catatan belinya tetap ada.
func (t Team) Drop(ctx context.Context, tenant, grant uuid.UUID, why string) error {
	_, b, err := t.enter(ctx, tenant)
	if err != nil {
		return err
	}
	if err = db.AsBilling(ctx, t.Tx, func() error {
		if err := workspace.Changed(t.Q.DropGrant(ctx, dbgen.DropGrantParams{TenantID: tenant, GrantID: grant})); err != nil {
			return err
		}
		return workspace.Changed(t.Q.HoldGrant(ctx, dbgen.HoldGrantParams{TenantID: tenant, ID: grant, HeldReason: why}))
	}); err != nil {
		return err
	}
	return t.audit(ctx, tenant, b.ID, grant, "billing.team_drop", map[string]any{"reason": why})
}
