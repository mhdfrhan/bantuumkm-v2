package billing

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/support"
)

// Usulan server buat satu pengajuan. Yang memutuskan tetap orang.
const (
	Fits   = "ok"
	Look   = "look"
	Misses = "no"
)

// Fact adalah satu hal yang dibaca dari catatan, bukan dari cerita. Good kosong berarti cuma keterangan.
type Fact struct {
	Name, Value string
	Good        *bool
}

type Case struct {
	Verdict string
	// Amount adalah usulan jumlahnya. Nol berarti tim yang menentukan.
	Amount money.Rupiah
	// Left adalah jumlah paling besar yang masih bisa dibalikin.
	Left  money.Rupiah
	Facts []Fact
}

func (c *Case) note(name, value string) { c.Facts = append(c.Facts, Fact{Name: name, Value: value}) }

func (c *Case) test(name, value string, good bool) bool {
	c.Facts = append(c.Facts, Fact{name, value, &good})
	return good
}

func (c *Case) say(verdict string, amount money.Rupiah) {
	c.Verdict, c.Amount = verdict, max(min(amount, c.Left), 0)
	if verdict == Misses {
		c.Amount = 0
	}
}

// Case menyusun faktanya. Dihitung ulang tiap dibuka dan tiap diputuskan, jadi yang berubah sesudah diajukan ikut kelihatan.
func (t Team) Case(ctx context.Context, q dbgen.RefundRequest) (c Case, err error) {
	st, _, err := t.read(ctx, q.TenantID)
	if err != nil {
		return c, err
	}
	i, err := t.Q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: q.TenantID, ID: q.InvoiceID})
	if err != nil {
		return c, err
	}
	room, err := t.Q.RefundRoom(ctx, dbgen.RefundRoomParams{TenantID: q.TenantID, InvoiceID: q.InvoiceID})
	if err != nil {
		return c, err
	}
	var was saved
	if err = json.Unmarshal(i.Request, &was); err != nil {
		return c, err
	}
	c.Verdict = Look
	if i.PaidAt == nil {
		c.test("Uangnya", "Belum ada yang masuk", false)
		c.Verdict = Misses
		return c, nil
	}
	c.Left = max(i.Total+room.Extra-room.Back, 0)
	x := inquiry{t, ctx, st, q, i, was, &c}
	c.note("Dibayar", st.date(*i.PaidAt)+", "+i.Total.Text())
	if room.Extra > 0 {
		c.note("Kebayar dobel", room.Extra.Text())
	}
	if room.Back > 0 {
		c.note("Udah dibalikin", room.Back.Text())
	}
	if i.HeldReason != nil && i.AppliedAt == nil {
		c.note("Uangnya ditahan", *i.HeldReason)
	}
	if i.DisputedAt != nil {
		c.note("Disanggah ke bank", st.date(*i.DisputedAt))
	}
	if i.Terms != "" {
		c.note("Syarat waktu beli", i.Terms)
	}
	before, err := t.Q.CountRefunds(ctx, q.TenantID)
	if err != nil {
		return c, err
	}
	if before > 0 {
		c.note("Pernah dapat uang balik", fmt.Sprintf("%d kali", before))
	}
	if c.Left == 0 {
		c.test("Sisa yang bisa dibalikin", "Rp0", false)
		c.Verdict = Misses
		return c, nil
	}
	switch q.Reason {
	case "double":
		double := max(room.Extra-room.Back, 0)
		if x.test("Uang kedua", map[bool]string{true: double.Text(), false: "Nggak ada"}[double > 0], double > 0) {
			c.say(Fits, double)
		} else {
			c.say(Misses, 0)
		}
	case "held":
		if x.test("Lagi ditahan", map[bool]string{true: "Ya", false: "Nggak"}[i.HeldReason != nil && i.AppliedAt == nil], i.HeldReason != nil && i.AppliedAt == nil) {
			c.say(Fits, c.Left)
		} else {
			c.say(Misses, 0)
		}
	case "changed":
		err = x.changed()
	case "cancel_order":
		err = x.cancelled()
	case "damaged":
		err = x.damaged()
	case "broken":
		err = x.broken()
	case "undelivered":
		err = x.undelivered()
	}
	return c, err
}

type inquiry struct {
	Team
	ctx context.Context
	st  *state
	q   dbgen.RefundRequest
	i   dbgen.BillingInvoice
	was saved
	*Case
}

// window memeriksa batas harinya memakai waktu diajukan, jadi pelanggan tidak rugi kalau timnya lama mengecek.
func (x inquiry) window(days int) bool {
	if days == 0 {
		return x.test("Batas berubah pikiran", "Yang ini nggak bisa balik karena berubah pikiran", false)
	}
	day := int(x.q.CreatedAt.Sub(*x.i.PaidAt)/(24*time.Hour)) + 1
	return x.test("Batas berubah pikiran", fmt.Sprintf("%d hari, diajukan hari ke-%d", days, day), !x.q.CreatedAt.After(x.i.PaidAt.Add(time.Duration(days)*24*time.Hour)))
}

func (x inquiry) judge(ok bool, amount money.Rupiah) {
	if ok {
		x.say(Fits, amount)
	} else {
		x.say(Misses, 0)
	}
}

func (x inquiry) first() (bool, error) {
	n, err := x.Q.PaidBefore(x.ctx, dbgen.PaidBeforeParams{TenantID: x.q.TenantID, ID: x.i.ID, PaidAt: *x.i.PaidAt})
	return n == 0, err
}

func (x inquiry) changed() error {
	days := settings.Now().Int("balik_hari")
	switch x.i.Kind {
	case "plan":
		in := x.window(days)
		first, err := x.first()
		if err != nil {
			return err
		}
		x.judge(x.test("Bayar paket pertama kali", map[bool]string{true: "Ya", false: "Bukan, ini perpanjangan"}[first], first) && in, x.Left)
	case "custom":
		return x.custom(x.window(days))
	case "hardware":
		return x.cancelled()
	case "addon":
		return x.addon(days)
	default:
		x.window(days)
		x.say(Look, 0)
	}
	return nil
}

func (x inquiry) addon(days int) error {
	k := slices.IndexFunc(x.st.addons, func(a dbgen.ListAddonVersionsRow) bool { return a.Sku == x.was.Addon })
	if k < 0 {
		x.say(Look, 0)
		return nil
	}
	a := x.st.addons[k]
	if a.RefundDays != nil {
		days = int(*a.RefundDays)
	}
	in := x.window(days)
	if x.was.Base > 0 {
		// Satu bayaran berisi paket juga. Yang paketnya ikut aturan paket.
		x.note("Isinya", fmt.Sprintf("%s dan paket %d bulan", a.Name, x.was.Base))
		x.say(map[bool]string{true: Look, false: Misses}[in], 0)
		return nil
	}
	switch {
	case a.Quota != nil:
		if x.was.Grant != nil {
			x.note("Yang dibayar", "Perpanjangan")
			x.say(map[bool]string{true: Look, false: Misses}[in], 0)
			return nil
		}
		gives := int64(max(x.was.Count, 1)) * int64(max(x.was.Pack, 1))
		used, limit, word := x.st.staff, int64(x.st.cur.StaffLimit), "karyawan"
		if *a.Quota == "outlet" {
			used, limit, word = x.st.outlets, int64(x.st.cur.OutletLimit), "cabang"
		}
		free := x.test("Jatahnya", fmt.Sprintf("Dipakai %d dari %d %s, yang dibeli ini %d", used, limit, word, gives), used <= limit-gives)
		x.judge(free && in, x.Left)
	case a.Sku == "brand_receipt":
		n, err := x.Q.ReceiptDesigns(x.ctx, dbgen.ReceiptDesignsParams{TenantID: x.q.TenantID, ID: x.i.BusinessID})
		if err != nil {
			return err
		}
		x.judge(x.test("Desain notanya", map[bool]string{true: "Masih yang biasa", false: "Udah pakai desain sendiri"}[n == 0], n == 0) && in, x.Left)
	case a.Sku == support.SetupSKU:
		amount, _, err := x.sessions(24 * time.Hour)
		if err != nil {
			return err
		}
		x.judge(amount > 0 && in, amount)
	case a.Billing == "credit":
		rows, err := x.Q.CreditsOfInvoice(x.ctx, dbgen.CreditsOfInvoiceParams{TenantID: x.q.TenantID, InvoiceID: x.i.ID})
		if err != nil {
			return err
		}
		whole := len(rows) > 0
		for _, r := range rows {
			whole = whole && r.Balance >= r.Delta
		}
		x.judge(x.test("Kuotanya", map[bool]string{true: "Belum dipakai", false: "Udah ada yang kepakai"}[whole], whole) && in, x.Left)
	default:
		// Dipakai atau belumnya tidak bisa dibaca dari catatan.
		x.say(map[bool]string{true: Look, false: Misses}[in], 0)
	}
	return nil
}

// sessions menghitung nilai sesi yang belum jalan. lead adalah jarak paling dekat ke jadwalnya supaya masih dihitung belum jalan.
func (x inquiry) sessions(lead time.Duration) (amount money.Rupiah, late bool, err error) {
	rows, err := x.Q.SetupsOfInvoice(x.ctx, dbgen.SetupsOfInvoiceParams{TenantID: x.q.TenantID, InvoiceID: &x.i.ID})
	if err != nil || len(rows) == 0 {
		return 0, false, err
	}
	open, ran := 0, 0
	for _, r := range rows {
		switch r.Status {
		case "choosing", "proposed", "offered":
			open++
		case "set":
			missed := r.StartsAt.Add(support.Late).Before(x.q.CreatedAt) || r.RefundAt != nil
			if late = late || missed; missed || r.StartsAt.After(x.q.CreatedAt.Add(lead)) {
				open++
			}
		case "running", "checking", "done":
			ran++
		}
	}
	x.test("Sesinya", fmt.Sprintf("%d sesi, %d udah jalan, %d masih bisa dibalikin", len(rows), ran, open), open > 0)
	if late {
		x.note("Tim nggak datang", "Ada sesi yang lewat jamnya dan belum dimulai")
	}
	return x.i.Total * money.Rupiah(open) / money.Rupiah(len(rows)), late, nil
}

func (x inquiry) order() (o dbgen.HardwareOrder, at map[string]time.Time, err error) {
	if x.was.Order == nil {
		return o, nil, pgx.ErrNoRows
	}
	if o, err = x.Q.FindHardwareOrder(x.ctx, dbgen.FindHardwareOrderParams{TenantID: x.q.TenantID, BusinessID: x.i.BusinessID, ID: *x.was.Order}); err != nil {
		return o, nil, err
	}
	rows, err := x.Q.ListHardwareHistory(x.ctx, dbgen.ListHardwareHistoryParams{TenantID: x.q.TenantID, Orders: []uuid.UUID{o.ID}})
	at = map[string]time.Time{}
	for _, r := range rows {
		at[r.Status] = r.CreatedAt
	}
	return o, at, err
}

var orderWords = map[string]string{"requested": "Diminta", "quoted": "Nunggu dibayar", "paid": "Dibayar, belum dibeli", "ordered": "Udah dibeli ke pemasok", "preparing": "Lagi disetel", "shipped": "Udah dikirim", "received": "Udah sampai", "done": "Udah dipakai", "cancelled": "Batal"}

func (x inquiry) cancelled() error {
	o, _, err := x.order()
	if errors.Is(err, pgx.ErrNoRows) {
		x.say(Look, 0)
		return nil
	}
	if err != nil {
		return err
	}
	switch o.Status {
	case "quoted", "paid":
		x.test("Pesanannya", orderWords[o.Status], true)
		x.say(Fits, x.Left)
	case "ordered", "preparing":
		x.note("Pesanannya", orderWords[o.Status])
		if o.Cost != nil {
			x.note("Dibeli dari", o.Supplier+", "+o.Cost.Text())
		}
		x.say(Look, x.Left)
	default:
		x.test("Pesanannya", orderWords[o.Status], false)
		x.say(Misses, 0)
	}
	return nil
}

func (x inquiry) damaged() error {
	o, at, err := x.order()
	if errors.Is(err, pgx.ErrNoRows) {
		x.say(Look, 0)
		return nil
	}
	if err != nil {
		return err
	}
	days, came := settings.Now().Int("alat_lapor_hari"), at["received"]
	switch {
	case came.IsZero() && o.Status != "shipped":
		x.test("Pesanannya", orderWords[o.Status], false)
		x.say(Misses, 0)
	case came.IsZero():
		x.note("Pesanannya", orderWords[o.Status])
		x.say(Look, 0)
	default:
		in := x.test("Batas lapor", fmt.Sprintf("%d hari, diajukan hari ke-%d sejak sampai", days, int(x.q.CreatedAt.Sub(came)/(24*time.Hour))+1), !x.q.CreatedAt.After(came.Add(time.Duration(days)*24*time.Hour)))
		x.say(map[bool]string{true: Look, false: Misses}[in], 0)
	}
	return nil
}

// broken mengusulkan nilai sisa harinya, dihitung sama dengan potongan waktu naik paket.
func (x inquiry) broken() error {
	var left money.Rupiah
	for _, p := range x.st.cur.Periods {
		if p.InvoiceID != nil && *p.InvoiceID == x.i.ID && p.Kind == "paid" && p.Price != nil && p.EndAt.After(x.q.CreatedAt) {
			left += leftover(*p.Price, *p.PaidFrom, p.EndAt, x.q.CreatedAt)
		}
	}
	if x.i.Kind == "addon" && x.was.Base == 0 {
		s, err := x.Q.AddonSpan(x.ctx, dbgen.AddonSpanParams{TenantID: x.q.TenantID, InvoiceID: x.i.ID})
		if err != nil {
			return err
		}
		if s.EndAt.Unix() > 0 && !Endless(s.EndAt, x.q.CreatedAt) {
			left = leftover(x.i.Total, s.StartAt, s.EndAt, x.q.CreatedAt)
		}
	}
	if left > 0 {
		x.note("Nilai sisa harinya", left.Text())
	}
	x.say(Look, left)
	return nil
}

func (x inquiry) undelivered() error {
	if x.i.Kind == "custom" {
		return x.custom(false)
	}
	if x.was.Addon == support.SetupSKU {
		amount, late, err := x.sessions(0)
		x.say(map[bool]string{true: Fits, false: Look}[amount > 0 && (late || x.q.ByTeam)], amount)
		return err
	}
	x.say(Look, 0)
	return nil
}

// custom: selama modulnya belum jalan karena kami, uangnya balik penuh. soon berarti masih dalam batas berubah pikiran.
func (x inquiry) custom(soon bool) error {
	if x.was.Ticket == nil {
		x.say(Look, 0)
		return nil
	}
	k, err := x.Q.FindOffer(x.ctx, dbgen.FindOfferParams{TenantID: x.q.TenantID, TicketID: *x.was.Ticket})
	if err != nil {
		return err
	}
	running := k.Status == "running"
	x.test("Modulnya", map[bool]string{true: "Udah jalan", false: "Belum jalan"}[running], !running)
	late := false
	if k.DueOn != nil && !running {
		day := string(*k.DueOn)
		late = x.q.CreatedAt.In(wib).Format(time.DateOnly) > day
		x.note("Janji jadi", day+map[bool]string{true: ", udah lewat"}[late])
	}
	if k.Prepaid && !running {
		x.note("Isi yang udah jadi", fmt.Sprintf("%d dari %d", len(k.Built), len(k.Items)))
	}
	if k.Prepaid && running && k.MinMonths > 0 {
		x.note("Minimal sewa yang disetujui", fmt.Sprintf("%d bulan", k.MinMonths))
	}
	switch {
	case running && x.q.Reason == "changed":
		first, err := x.first()
		x.judge(first && soon && err == nil, x.Left)
		return err
	case running:
		x.say(Look, 0)
	case soon || late || x.q.ByTeam || k.Status == "failed":
		x.say(Fits, x.Left)
	default:
		x.say(Look, x.Left)
	}
	return nil
}
