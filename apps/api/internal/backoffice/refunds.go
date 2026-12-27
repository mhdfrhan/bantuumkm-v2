package backoffice

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
)

/* Uang balik: semuanya lewat satu daftar, juga yang dimulai tim sendiri. */

type BackAccount struct {
	Bank    string    `json:"bank"`
	Last4   string    `json:"akhir"`
	Ready   bool      `json:"siap"`
	ReadyAt time.Time `json:"siap_pada"`
}

type BackCase struct {
	ID         uuid.UUID    `json:"id"`
	Tenant     uuid.UUID    `json:"usaha_id"`
	TenantName string       `json:"usaha"`
	Invoice    uuid.UUID    `json:"tagihan_id"`
	Number     string       `json:"nomor"`
	Title      string       `json:"judul"`
	Total      money.Rupiah `json:"total"`
	Reason     string       `json:"alasan"`
	Story      string       `json:"cerita"`
	Target     string       `json:"tujuan"`
	Status     string       `json:"status"`
	ByTeam     bool         `json:"oleh_tim"`
	Created    time.Time    `json:"dibuat"`
	// Due adalah batas yang dijanjikan ke pelanggan.
	Due    time.Time     `json:"batas"`
	Late   bool          `json:"telat"`
	Taken  *string       `json:"pegang"`
	Amount *money.Rupiah `json:"jumlah"`
	// Fee adalah biaya nyata dari pemasok yang dipotong dari uang baliknya.
	Fee         money.Rupiah `json:"potongan"`
	Keep        bool         `json:"biarkan"`
	Answer      string       `json:"jawaban"`
	Decided     *Mark        `json:"diputus"`
	Second      *string      `json:"kedua"`
	Mine        bool         `json:"olehku"`
	Alone       bool         `json:"sendiri"`
	Refund      *uuid.UUID   `json:"balik_id"`
	Method      string       `json:"cara"`
	Proof       string       `json:"bukti"`
	Sent        *time.Time   `json:"dikirim"`
	SentTo      string       `json:"dibuka_ke"`
	Failed      *time.Time   `json:"gagal"`
	Again       bool         `json:"ulang"`
	AgainNote   string       `json:"catatan_ulang"`
	Account     *BackAccount `json:"rekening"`
	Version     int32        `json:"versi"`
	hasDeciders []uuid.UUID
}

var (
	backTarget = map[string]string{"bank": "rekening", "balance": "saldo"}
	backStatus = map[string]string{"asked": "diajukan", "checking": "dicek", "second": "kedua", "approved": "disetujui", "refused": "ditolak", "cancelled": "dibatalin"}
	backReason = map[string]string{"double": "dobel", "held": "ditahan", "changed": "berubah", "cancel_order": "batal_alat", "damaged": "alat_rusak", "broken": "nggak_bisa", "undelivered": "nggak_jadi", "other": "lain"}
)

func waitingBack(status string) bool {
	return status == "asked" || status == "checking" || status == "second"
}

func (d *Desk) backs(id *uuid.UUID) ([]BackCase, error) {
	rows, err := d.ListRefundRequests(d.ctx, dbgen.ListRefundRequestsParams{ID: id})
	if err != nil || len(rows) == 0 {
		return []BackCase{}, err
	}
	names, err := d.tenantNames()
	if err != nil {
		return nil, err
	}
	accounts, err := d.accounts()
	if err != nil {
		return nil, err
	}
	out := make([]BackCase, 0, len(rows))
	for _, r := range rows {
		q := r.RefundRequest
		var lines []billing.Line
		if err := json.Unmarshal(r.Lines, &lines); err != nil {
			return nil, err
		}
		x := BackCase{ID: q.ID, Tenant: q.TenantID, TenantName: names[q.TenantID], Invoice: q.InvoiceID, Number: r.Number, Total: r.Total, Reason: backReason[q.Reason], Story: q.Story, Target: backTarget[q.Target], Status: backStatus[q.Status], ByTeam: q.ByTeam,
			Created: q.CreatedAt, Due: q.CreatedAt.Add(d.set.Days("balik_cek_hari")), Taken: pointer(q.TakenName), Amount: q.Amount, Fee: q.Fee, Keep: q.Keep, Answer: q.Answer, Second: pointer(q.SecondName), Alone: q.Alone, Refund: q.RefundID, Method: r.Method, Proof: r.Proof, Sent: r.SentAt, SentTo: q.SentTo,
			Failed: q.FailedAt, Again: q.Again > 0, AgainNote: q.AgainNote, Account: accounts[q.TenantID], Version: q.Version}
		if len(lines) > 0 {
			x.Title = lines[0].Title
		}
		if r.RefundStatus == "sent" && q.Status == "approved" {
			x.Status = "dikirim"
		}
		x.Late = waitingBack(q.Status) && d.now.After(x.Due)
		if q.DecidedAt != nil {
			x.Decided = &Mark{*q.DecidedAt, q.DecidedName}
		}
		for _, who := range []*uuid.UUID{q.DecidedBy, q.SecondBy} {
			if who != nil {
				x.hasDeciders = append(x.hasDeciders, *who)
				x.Mine = x.Mine || *who == d.me.ID
			}
		}
		out = append(out, x)
	}
	return out, nil
}

func (d *Desk) tenantNames() (map[uuid.UUID]string, error) {
	rows, err := d.TeamTenants(d.ctx, nil)
	out := map[uuid.UUID]string{}
	for _, r := range rows {
		out[r.ID] = r.Name
	}
	return out, err
}

func (d *Desk) accounts() (map[uuid.UUID]*BackAccount, error) {
	rows, err := d.ListPayouts(d.ctx, nil)
	out := map[uuid.UUID]*BackAccount{}
	for _, r := range rows {
		out[r.TenantID] = &BackAccount{r.Bank, r.Last4, !r.ReadyAt.After(d.now), r.ReadyAt}
	}
	return out, err
}

func (d *Desk) backCase(id uuid.UUID) (BackCase, error) {
	rows, err := d.backs(&id)
	if err == nil && len(rows) != 1 {
		err = noThing
	}
	if err != nil {
		return BackCase{}, err
	}
	return rows[0], nil
}

type BackFact struct {
	Name  string `json:"nama"`
	Value string `json:"isi"`
	Good  *bool  `json:"cocok"`
}

type BackHint struct {
	Verdict string       `json:"hasil"`
	Amount  money.Rupiah `json:"jumlah"`
	Left    money.Rupiah `json:"paling_banyak"`
}

type BackOpen struct {
	Case  BackCase   `json:"pengajuan"`
	Hint  BackHint   `json:"usulan"`
	Facts []BackFact `json:"fakta"`
	// Pair berarti jumlah yang diusulkan butuh orang kedua, dan orangnya memang ada.
	Pair  bool         `json:"ada_orang_lain"`
	Limit money.Rupiah `json:"batas_dua_orang"`
	// Note kosong berarti belum pernah diringkas. CanSum berarti tombolnya ada gunanya ditekan.
	Note   *BackNote `json:"ringkasan"`
	CanSum bool      `json:"bisa_ringkas"`
}

// BackNote adalah ringkasan AI yang disimpan. Old berarti fakta atau ceritanya sudah berubah sesudah diringkas.
type BackNote struct {
	ai.RefundSummary
	At   time.Time `json:"dibuat"`
	Old  bool      `json:"basi"`
	Mark string    `json:"sidik,omitempty"`
}

func hint(c billing.Case) (BackHint, []BackFact) {
	facts := make([]BackFact, 0, len(c.Facts))
	for _, f := range c.Facts {
		facts = append(facts, BackFact(f))
	}
	return BackHint{map[string]string{billing.Fits: "layak", billing.Look: "cek", billing.Misses: "tidak"}[c.Verdict], c.Amount, c.Left}, facts
}

func (d *Desk) openBack(id uuid.UUID) (any, error) {
	x, err := d.backCase(id)
	if err != nil {
		return nil, err
	}
	out := BackOpen{Case: x, Limit: d.money().Limit(), Facts: []BackFact{}}
	if out.Pair, err = d.another("tagihan", "atur"); err != nil {
		return nil, err
	}
	rows, err := d.ListRefundRequests(d.ctx, dbgen.ListRefundRequestsParams{ID: &id})
	if err != nil {
		return nil, err
	}
	c, err := d.money().Case(d.ctx, rows[0].RefundRequest)
	if err != nil {
		return nil, err
	}
	out.Hint, out.Facts = hint(c)
	q := rows[0].RefundRequest
	if len(q.Summary) > 0 {
		n := BackNote{}
		if err = json.Unmarshal(q.Summary, &n); err != nil {
			return nil, err
		}
		n.Old, n.Mark = n.Mark != caseMark(q, c), ""
		if q.SummaryAt != nil {
			n.At = *q.SummaryAt
		}
		out.Note = &n
	}
	if err = d.wakeAI(); err != nil {
		return nil, err
	}
	out.CanSum = d.set.On("balik_ai") && d.svc.AI.Ready() && waitingBack(q.Status) && (out.Note == nil || out.Note.Old)
	return out, nil
}

// wakeAI memasang kunci yang diisi dari halaman Sistem, sama dengan yang dipakai server pelanggan.
func (d *Desk) wakeAI() error {
	if d.svc.AI == nil {
		return nil
	}
	sealed, err := d.FindSecret(d.ctx, "ai")
	if errors.Is(err, pgx.ErrNoRows) {
		d.svc.AI.SetKey("")
		return nil
	}
	if err != nil {
		return err
	}
	raw, err := d.svc.Box.Open(SecretPurpose, sealed)
	if err != nil {
		return err
	}
	d.svc.AI.SetKey(string(raw))
	return nil
}

var reasonWords = map[string]string{"double": "Kebayar dobel", "held": "Uang masuk tapi belum kepasang", "changed": "Berubah pikiran", "cancel_order": "Batal pesan alat", "damaged": "Alat datang rusak, salah, atau kurang", "broken": "Nggak bisa dipakai", "undelivered": "Yang dibeli nggak jadi dikerjakan", "other": "Lainnya"}

// caseMark berubah kalau yang dibaca AI berubah, jadi ringkasan yang sama tidak dibikin dua kali.
func caseMark(q dbgen.RefundRequest, c billing.Case) string {
	raw, _ := json.Marshal([]any{q.Reason, q.Story, q.AgainNote, c.Facts})
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:12])
}

var (
	sumOff  = forbid("Ringkasan AI lagi nggak bisa dipakai. Faktanya tetap lengkap, jadi bisa diputuskan tanpa ringkasan.")
	sumUsed = forbid("Jatah ringkasan hari ini udah habis. Faktanya tetap lengkap, jadi bisa diputuskan tanpa ringkasan.")
)

// sumUp meringkas satu pengajuan. Yang keluar dari server cuma fakta, alasan, dan cerita yang sudah disaring, tanpa nama dan rekening.
func (s *Service) sumUp(ctx context.Context, v *Visit, c call, id uuid.UUID) (out any, err error) {
	var in ai.RefundCase
	mark, done := "", false
	if err = s.enter(ctx, v, rule{}, func(d *Desk, _ bool) error {
		if err := c.allowed(d); err != nil {
			return err
		}
		x, err := d.openBack(id)
		if err != nil {
			return err
		}
		o := x.(BackOpen)
		if o.Note != nil && !o.Note.Old {
			out, done = o, true
			return nil
		}
		if !waitingBack(reversed(backStatus, o.Case.Status)) {
			return forbid("Pengajuannya udah diputuskan.")
		}
		if !o.CanSum {
			return sumOff
		}
		n, err := d.CountRefundSummaries(d.ctx)
		if err != nil {
			return err
		}
		if n >= int64(d.set.Int("balik_ai_batas")) {
			return sumUsed
		}
		rows, err := d.ListRefundRequests(d.ctx, dbgen.ListRefundRequestsParams{ID: &id})
		if err != nil {
			return err
		}
		q := rows[0].RefundRequest
		k, err := d.money().Case(d.ctx, q)
		if err != nil {
			return err
		}
		mark = caseMark(q, k)
		in = ai.RefundCase{Reason: reasonWords[q.Reason], Story: q.Story, Again: q.AgainNote}
		for _, f := range k.Facts {
			in.Facts = append(in.Facts, ai.RefundFact(f))
		}
		return nil
	}); err != nil || done {
		return out, err
	}
	// Yang gagal terus tidak boleh memakai AI tanpa batas.
	if ok, _ := s.sums.Allow(id.String()); !ok {
		return nil, sumOff
	}
	sum, err := s.AI.Refund(ctx, in)
	if err != nil {
		return nil, sumOff
	}
	raw, err := json.Marshal(BackNote{RefundSummary: sum, Mark: mark})
	if err != nil {
		return nil, err
	}
	err = s.enter(ctx, v, rule{write: true}, func(d *Desk, _ bool) error {
		if err := c.allowed(d); err != nil {
			return err
		}
		x, err := d.backCase(id)
		if err != nil {
			return err
		}
		if err = d.SaveRefundSummary(d.ctx, dbgen.SaveRefundSummaryParams{TenantID: x.Tenant, ID: id, Summary: raw}); err != nil {
			return err
		}
		if _, err = d.log(line{menu: "tagihan", collection: "uang_balik", item: id.String(), action: "buka", text: "Ringkas pengajuan uang balik " + x.Number + " pakai AI"}); err != nil {
			return err
		}
		out, err = d.openBack(id)
		return err
	})
	return out, err
}

// stepBack menjalankan satu langkah pengajuan, lalu mencatat sebelum dan sesudahnya.
func (d *Desk) stepBack(id uuid.UUID, version int32, text, why string, fn func(*dbgen.RefundRequest, BackCase) error) (any, error) {
	was, err := d.backCase(id)
	if err != nil {
		return nil, err
	}
	q, err := d.money().Request(d.ctx, was.Tenant, id, version)
	if err != nil {
		return nil, err
	}
	if err = fn(&q, was); err != nil {
		return nil, err
	}
	now, err := d.backCase(id)
	if err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "tagihan", collection: "uang_balik", item: id.String(), action: "ubah", text: text + " " + was.Number + " " + was.TenantName, reason: why, before: was, after: now})
	return now, err
}

func (d *Desk) takeBack(id uuid.UUID, version int32) (any, error) {
	return d.stepBack(id, version, "Ambil pengajuan uang balik", "", func(q *dbgen.RefundRequest, _ BackCase) error {
		if q.Status != "asked" && q.Status != "checking" {
			return forbid("Pengajuan ini nggak nunggu diambil.")
		}
		d.hold(q)
		return d.money().Save(d.ctx, q)
	})
}

func (d *Desk) hold(q *dbgen.RefundRequest) {
	q.Status, q.TakenBy, q.TakenName = "checking", &d.me.ID, d.me.Name
	q.DecidedBy, q.DecidedName, q.DecidedAt, q.SecondBy, q.SecondName, q.Alone, q.Amount, q.Fee, q.Answer = nil, "", nil, nil, "", false, nil, 0, ""
}

type backVerdict struct {
	What    string `json:"apa"`
	Amount  string `json:"jumlah"`
	Fee     string `json:"potongan"`
	Why     string `json:"alasan"`
	Take    bool   `json:"cabut"`
	Version int32  `json:"versi"`
}

func (d *Desk) decideBack(id uuid.UUID, in backVerdict) (any, error) {
	why := cut(in.Why, 200)
	switch in.What {
	case "setuju":
		return d.stepBack(id, in.Version, "Setujui uang balik", why, func(q *dbgen.RefundRequest, _ BackCase) error {
			if q.Status == "second" {
				return d.second(q)
			}
			if q.Status != "checking" {
				return forbid("Ambil dulu pengajuannya, baru diputuskan.")
			}
			if err := needReason(why); err != nil {
				return err
			}
			amount, err := money.ParseRupiah(in.Amount)
			if err != nil || amount < 1 {
				return wrong("jumlah", "Isi pakai angka, tanpa titik atau koma.")
			}
			fee := money.Rupiah(0)
			if in.Fee != "" {
				if fee, err = money.ParseRupiah(in.Fee); err != nil || fee < 0 {
					return wrong("potongan", "Isi pakai angka, tanpa titik atau koma.")
				}
			}
			return d.approve(q, amount, fee, why, in.Take)
		})
	case "tolak":
		return d.stepBack(id, in.Version, "Tolak uang balik", why, func(q *dbgen.RefundRequest, was BackCase) error {
			if q.Status != "checking" && q.Status != "second" {
				return forbid("Ambil dulu pengajuannya, baru diputuskan.")
			}
			if err := needReason(why); err != nil {
				return err
			}
			if q.Status == "second" && *q.DecidedBy != d.me.ID {
				q.SecondBy, q.SecondName = &d.me.ID, d.me.Name
			} else {
				q.DecidedBy, q.DecidedName = &d.me.ID, d.me.Name
			}
			q.DecidedAt, q.Answer, q.Amount = &d.now, why, nil
			return d.money().Refuse(d.ctx, q, was.Number)
		})
	case "kembali":
		return d.stepBack(id, in.Version, "Minta dicek lagi uang balik", why, func(q *dbgen.RefundRequest, _ BackCase) error {
			if q.Status != "second" {
				return forbid("Yang bisa dibalikin cuma yang nunggu orang kedua.")
			}
			if err := needReason(why); err != nil {
				return err
			}
			d.hold(q)
			return d.money().Save(d.ctx, q)
		})
	}
	return nil, badArgs
}

// approve memeriksa jumlahnya dan barangnya. Di atas batas, uangnya baru jadi balik sesudah orang kedua ikut setuju.
func (d *Desk) approve(q *dbgen.RefundRequest, amount, fee money.Rupiah, why string, take bool) error {
	x, err := d.invoice(q.InvoiceID)
	if err != nil {
		return err
	}
	if x.Left <= 0 {
		return forbid("Uangnya udah pernah dibalikin.")
	}
	if amount == 0 {
		amount = x.Left
	}
	if amount > x.Left {
		return wrong("jumlah", "Paling banyak "+x.Left.Text()+".")
	}
	if fee > 0 {
		if x.Gets.Order == nil || x.Held != nil {
			return wrong("potongan", "Potongan cuma buat alat yang udah dibeli ke pemasok.")
		}
		o, err := d.order(*x.Gets.Order)
		if err != nil {
			return err
		}
		if o.Supplier == "" || (o.Status != "dibeli" && o.Status != "disiapkan") {
			return wrong("potongan", "Potongan cuma buat alat yang udah dibeli ke pemasok dan belum dikirim.")
		}
		if amount+fee != x.Left {
			return wrong("potongan", "Uang balik ditambah potongannya harus pas "+x.Left.Text()+".")
		}
	}
	if err = d.cameBack(x, amount, take); err != nil {
		return err
	}
	q.Amount, q.Fee, q.Answer, q.Keep = &amount, fee, why, !take && x.Gets.Order == nil
	q.DecidedBy, q.DecidedName, q.DecidedAt = &d.me.ID, d.me.Name, &d.now
	if amount >= d.money().Limit() {
		other, err := d.another("tagihan", "atur")
		if err != nil {
			return err
		}
		if other {
			q.Status = "second"
			return d.money().Save(d.ctx, q)
		}
		q.Alone = true
	}
	return d.finish(q, x)
}

// cameBack: barang yang sudah dikirim cuma bisa balik uang penuh sesudah barangnya kembali.
func (d *Desk) cameBack(x Invoice, amount money.Rupiah, take bool) error {
	if x.Gets.Order == nil || amount != x.Left || take {
		return nil
	}
	o, err := d.order(*x.Gets.Order)
	if err == nil && slices.Contains([]string{"dikirim", "diterima", "selesai"}, o.Status) {
		err = wrong("cabut", "Barangnya udah dikirim. Tandai dulu kalau udah balik ke kamu.")
	}
	return err
}

func (d *Desk) second(q *dbgen.RefundRequest) error {
	if *q.DecidedBy == d.me.ID {
		other, err := d.another("tagihan", "atur")
		if err != nil {
			return err
		}
		if other {
			return forbid("Kamu yang menyetujui pertama, jadi yang kedua harus orang lain.")
		}
		q.Alone = true
	} else {
		q.SecondBy, q.SecondName = &d.me.ID, d.me.Name
	}
	x, err := d.invoice(q.InvoiceID)
	if err != nil {
		return err
	}
	if *q.Amount+q.Fee > x.Left {
		return forbid("Yang bisa dibalikin tinggal " + x.Left.Text() + ". Minta dicek lagi jumlahnya.")
	}
	return d.finish(q, x)
}

func (d *Desk) finish(q *dbgen.RefundRequest, x Invoice) error {
	if err := d.money().Approve(d.ctx, q); err != nil {
		return err
	}
	if x.Gets.Order != nil && x.Held == nil && *q.Amount+q.Fee == x.Left && x.Status == "lunas" {
		return d.cancelOrder(*x.Gets.Order, q.Fee, q.Answer)
	}
	return nil
}

// others menjawab apakah ada anggota lain yang bisa mengerjakannya, di luar yang disebut.
func (d *Desk) others(menu, level string, except ...uuid.UUID) (bool, error) {
	rows, err := d.ListMembers(d.ctx)
	if err != nil {
		return false, err
	}
	for _, m := range rows {
		if r, ok := d.findRole(m.RoleID); ok && !slices.Contains(except, m.ID) && m.Active && m.ReadyAt != nil && r.can(menu, level) {
			return true, nil
		}
	}
	return false, nil
}

// maySend: di atas batas, yang mengirim bukan yang menyetujui. Kalau memang tidak ada orang lain, penyetuju pertama yang mengirim.
func (d *Desk) maySend(amount money.Rupiah, deciders []uuid.UUID) error {
	i := slices.Index(deciders, d.me.ID)
	if amount < d.money().Limit() || i < 0 {
		return nil
	}
	other, err := d.others("tagihan", "atur", deciders...)
	if err != nil {
		return err
	}
	if other || i > 0 {
		return forbid("Jumlahnya besar dan kamu yang menyetujui, jadi yang mengirim harus orang lain.")
	}
	return nil
}

type OpenedAccount struct {
	Bank   string       `json:"bank"`
	Number string       `json:"nomor"`
	Holder string       `json:"pemilik"`
	Amount money.Rupiah `json:"jumlah"`
}

// openAccount membuka nomor lengkapnya buat satu pengiriman, bukan buat dilihat-lihat. Yang tercatat cuma siapa dan buat apa.
func (d *Desk) openAccount(id uuid.UUID) (any, error) {
	out := OpenedAccount{}
	var tenant uuid.UUID
	var text string
	if x, err := d.backCase(id); err == nil {
		if x.Amount == nil || x.Refund == nil {
			return nil, forbid("Pengajuannya belum disetujui.")
		}
		if err = d.maySend(*x.Amount, x.hasDeciders); err != nil {
			return nil, err
		}
		q, err := d.money().Request(d.ctx, x.Tenant, id, x.Version)
		if err != nil {
			return nil, err
		}
		bank, a, err := d.money().Unlock(d.ctx, &q)
		if err != nil {
			return nil, err
		}
		out, tenant, text = OpenedAccount{bank, a.Number, a.Holder, *x.Amount}, x.Tenant, "uang balik "+x.Number
	} else {
		w, err := d.withdrawal(id)
		if err != nil {
			return nil, err
		}
		if w.Status != "approved" {
			return nil, forbid("Pencairannya nggak nunggu dikirim.")
		}
		if err = d.maySend(w.Amount, []uuid.UUID{*w.DecidedBy}); err != nil {
			return nil, err
		}
		a, err := d.money().OpenAccount(w.Sealed)
		if err != nil {
			return nil, err
		}
		out, tenant, text = OpenedAccount{w.Bank, a.Number, a.Holder, w.Amount}, w.TenantID, "pencairan "+w.Amount.Text()
	}
	b, err := d.business(tenant)
	if err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "tagihan", collection: "rekening", item: id.String(), action: "buka", text: "Buka nomor rekening " + b.Name + " buat " + text})
	return out, err
}

/* Pencairan Saldo */

type Payout struct {
	ID         uuid.UUID    `json:"id"`
	Tenant     uuid.UUID    `json:"usaha_id"`
	TenantName string       `json:"usaha"`
	Amount     money.Rupiah `json:"jumlah"`
	Status     string       `json:"status"`
	Bank       string       `json:"bank"`
	Last4      string       `json:"akhir"`
	Created    time.Time    `json:"dibuat"`
	Decided    *Mark        `json:"diputus"`
	Sent       *Mark        `json:"dikirim"`
	Method     string       `json:"cara"`
	Proof      string       `json:"bukti"`
	Answer     string       `json:"jawaban"`
	Alone      bool         `json:"sendiri"`
	Mine       bool         `json:"olehku"`
	Version    int32        `json:"versi"`
}

type Payouts struct {
	Rows []Payout     `json:"daftar"`
	Held money.Rupiah `json:"total_saldo"`
	Warn money.Rupiah `json:"awas"`
	On   bool         `json:"nyala"`
}

var payoutStatus = map[string]string{"asked": "diminta", "approved": "disetujui", "sent": "dikirim", "refused": "ditolak", "failed": "gagal", "cancelled": "dibatalin"}

func (d *Desk) payout(w dbgen.Withdrawal, name string) Payout {
	x := Payout{ID: w.ID, Tenant: w.TenantID, TenantName: name, Amount: w.Amount, Status: payoutStatus[w.Status], Bank: w.Bank, Last4: w.Last4, Created: w.CreatedAt, Method: w.Method, Proof: w.Proof, Answer: w.Answer, Alone: w.Alone, Mine: w.DecidedBy != nil && *w.DecidedBy == d.me.ID, Version: w.Version}
	if w.DecidedAt != nil {
		x.Decided = &Mark{*w.DecidedAt, w.DecidedName}
	}
	if w.SentAt != nil {
		x.Sent = &Mark{*w.SentAt, w.SentName}
	}
	return x
}

func (d *Desk) payouts() (Payouts, error) {
	out := Payouts{Rows: []Payout{}, Warn: money.Rupiah(d.set.Int("saldo_awas")), On: d.set.On("saldo_nyala")}
	rows, err := d.ListWithdrawals(d.ctx, dbgen.ListWithdrawalsParams{})
	if err != nil {
		return out, err
	}
	names, err := d.tenantNames()
	if err != nil {
		return out, err
	}
	for _, w := range rows {
		out.Rows = append(out.Rows, d.payout(w, names[w.TenantID]))
	}
	out.Held, err = d.BalanceTotal(d.ctx)
	return out, err
}

func (d *Desk) withdrawal(id uuid.UUID) (dbgen.Withdrawal, error) {
	rows, err := d.ListWithdrawals(d.ctx, dbgen.ListWithdrawalsParams{ID: &id})
	if err == nil && len(rows) != 1 {
		err = noThing
	}
	if err != nil {
		return dbgen.Withdrawal{}, err
	}
	return rows[0], nil
}

func (d *Desk) stepPayout(id uuid.UUID, version int32, text, why string, fn func(*dbgen.Withdrawal) error) (any, error) {
	was, err := d.withdrawal(id)
	if err != nil {
		return nil, err
	}
	b, err := d.business(was.TenantID)
	if err != nil {
		return nil, err
	}
	x, err := d.money().Withdrawal(d.ctx, was.TenantID, id, version)
	if err != nil {
		return nil, err
	}
	if err = fn(&x); err != nil {
		return nil, err
	}
	if err = d.money().SaveWithdrawal(d.ctx, b.BusinessID, x); err != nil {
		return nil, err
	}
	now, err := d.withdrawal(id)
	if err != nil {
		return nil, err
	}
	before, after := d.payout(was, b.Name), d.payout(now, b.Name)
	_, err = d.log(line{menu: "tagihan", collection: "pencairan", item: id.String(), action: "ubah", text: text + " " + was.Amount.Text() + " " + b.Name, reason: why, before: before, after: after})
	return after, err
}

type payoutVerdict struct {
	Yes     bool   `json:"setuju"`
	Why     string `json:"alasan"`
	Version int32  `json:"versi"`
}

func (d *Desk) decidePayout(id uuid.UUID, in payoutVerdict) (any, error) {
	why := cut(in.Why, 200)
	text := map[bool]string{true: "Setujui pencairan", false: "Tolak pencairan"}[in.Yes]
	return d.stepPayout(id, in.Version, text, why, func(x *dbgen.Withdrawal) error {
		if x.Status != "asked" && (in.Yes || x.Status != "approved") {
			return forbid("Pencairannya udah diputuskan.")
		}
		x.DecidedBy, x.DecidedName, x.DecidedAt = &d.me.ID, d.me.Name, &d.now
		if in.Yes {
			x.Status = "approved"
			return nil
		}
		x.Status, x.Answer = "refused", why
		return needReason(why)
	})
}

type sentInput struct {
	How     string `json:"cara"`
	Proof   string `json:"bukti"`
	Version int32  `json:"versi"`
}

func (d *Desk) sendPayout(id uuid.UUID, in sentInput) (any, error) {
	how, proof := cut(in.How, 40), cut(in.Proof, 60)
	return d.stepPayout(id, in.Version, "Kirim pencairan", "", func(x *dbgen.Withdrawal) error {
		if x.Status != "approved" {
			return forbid("Pencairannya nggak nunggu dikirim.")
		}
		if err := sentRight(how, proof); err != nil {
			return err
		}
		if err := d.maySend(x.Amount, []uuid.UUID{*x.DecidedBy}); err != nil {
			return err
		}
		x.Alone = x.Amount >= d.money().Limit() && *x.DecidedBy == d.me.ID
		x.Status, x.Method, x.Proof, x.SentBy, x.SentName, x.SentAt = "sent", how, proof, &d.me.ID, d.me.Name, &d.now
		return nil
	})
}

func (d *Desk) failPayout(id uuid.UUID, why string, version int32) (any, error) {
	why = cut(why, 200)
	return d.stepPayout(id, version, "Pencairan gagal terkirim", why, func(x *dbgen.Withdrawal) error {
		if x.Status != "sent" {
			return forbid("Pencairannya belum dikirim.")
		}
		x.Status, x.Answer = "failed", why
		return needReason(why)
	})
}

func sentRight(how, proof string) error {
	f := faults{}
	if how == "" {
		f["cara"] = "Isi uangnya dikirim lewat apa."
	}
	if proof == "" {
		f["bukti"] = "Isi nomor bukti transfernya."
	}
	return wrongs(f)
}
