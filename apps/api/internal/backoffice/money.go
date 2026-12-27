package backoffice

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/support"
)

/* Tagihan */

var gatewayNames = map[string]string{"sumopod": "SumoPod", "midtrans": "Midtrans", "fake": "Simulasi", "saldo": "Saldo"}

// payWays selalu memuat dua pilihannya, juga yang kuncinya belum terpasang, supaya jelas apa yang kurang.
func (d *Desk) payWays() (any, error) {
	names := []string{"sumopod", "midtrans"}
	if d.svc.Pay.For("fake") != nil {
		names = []string{"fake"}
	}
	rows, err := d.PayWays(d.ctx, names)
	if err != nil {
		return nil, err
	}
	now, out := d.svc.Pay.Now(), []PayWay{}
	for _, id := range names {
		x := PayWay{ID: id, Name: gatewayNames[id], Hook: "/v1/webhooks/payments/" + id, Used: now != nil && now.Name() == id}
		if g := d.svc.Pay.For(id); g != nil {
			x.Ready, x.Test, x.SelfCheck = true, g.Trial(), g.Watched()
		}
		for _, r := range rows {
			if r.Provider == id {
				x.Waiting = r.Waiting
				if r.News.Unix() > 0 {
					x.News = &r.News
				}
			}
		}
		out = append(out, x)
	}
	return out, nil
}

var gatewayStatus = map[string]string{"pending": "menunggu", "review": "ditinjau", "paid": "berhasil", "refunded": "berhasil"}

func (d *Desk) invoices(id *uuid.UUID) ([]Invoice, error) {
	rows, err := d.TeamInvoices(d.ctx, id)
	if err != nil {
		return nil, err
	}
	refunds, err := d.TeamRefunds(d.ctx, id)
	if err != nil {
		return nil, err
	}
	backs := map[uuid.UUID][]dbgen.BillingRefund{}
	for _, x := range refunds {
		if x.Status != "cancelled" {
			backs[x.InvoiceID] = append(backs[x.InvoiceID], x)
		}
	}
	asks := map[uuid.UUID]*AskRef{}
	waiting, err := d.WaitingRequests(d.ctx, id)
	if err != nil {
		return nil, err
	}
	for _, w := range waiting {
		asks[w.InvoiceID] = &AskRef{w.ID, backStatus[w.Status]}
	}
	packs := map[string]int{}
	addons, err := d.ListAddonRows(d.ctx)
	if err != nil {
		return nil, err
	}
	for _, a := range addons {
		packs[a.Sku] = int(a.Pack)
	}
	out := make([]Invoice, 0, len(rows))
	for _, r := range rows {
		i := r.BillingInvoice
		x := Invoice{ID: i.ID.String(), Number: i.Number, Tenant: i.TenantID, Issued: i.CreatedAt, Due: i.ExpiresAt.Add(-time.Second).In(jakarta).Format(time.DateOnly), Total: i.Total, Income: i.Total, Promo: i.Promo, Status: "belum", Lines: []InvoiceLine{}, Ask: asks[i.ID]}
		held := billing.Deposit(i)
		if x.Deposit = held && i.Status == "paid"; held {
			x.Income = 0
		}
		if i.DueOn != nil {
			x.Due = string(*i.DueOn)
		}
		var lines []billing.Line
		var ask struct {
			billing.Request
			Credit money.Rupiah `json:"credit"`
		}
		if err = errors.Join(json.Unmarshal(i.Lines, &lines), json.Unmarshal(i.Request, &ask)); err != nil {
			return nil, err
		}
		for _, l := range lines {
			x.Lines = append(x.Lines, InvoiceLine{l.Title, l.Amount})
		}
		x.Gets = gets(ask.Request, ask.Credit, packs)
		if err = x.detail(i.Request, lines); err != nil {
			return nil, err
		}
		status := billing.Shown(i, d.now)
		byHand := i.Method != nil && *i.Method == "manual"
		if !byHand && (i.PayUrl != nil || i.Method != nil || status == "review") {
			x.gate = r.PaidVia
			p := Provider{Cost: r.Cost, Estimate: r.Cost > 0 && !r.CostExact, Name: gatewayNames[r.PaidVia], Status: gatewayStatus[status], Ref: i.OrderRef, At: i.CreatedAt}
			if i.PayRef != nil {
				p.Ref = *i.PayRef
			}
			if i.PayFee != nil {
				p.Fee = *i.PayFee
			}
			if g := d.svc.Pay.For(r.PaidVia); g != nil {
				p.Check = g.Watched() && p.Status == "menunggu"
			}
			if p.Status == "" {
				p.Status = "gagal"
			}
			if i.Method != nil {
				p.Method = *i.Method
			}
			if i.PaidAt != nil {
				p.At = *i.PaidAt
			}
			x.Provider = &p
		}
		if i.PaidAt != nil {
			x.Status, x.Paid = "lunas", &Paid{At: *i.PaidAt, How: r.PaidNote, By: r.PaidBy}
			if x.earned = *i.PaidAt; i.Kind == "custom" && i.AppliedAt != nil {
				x.earned = *i.AppliedAt
			}
			if !byHand {
				x.Paid.How, x.Paid.By = strings.TrimSuffix(x.Provider.Name+", "+x.Provider.Method, ", "), x.Provider.Name
			}
			if i.AppliedAt == nil && i.HeldReason != nil && i.Status == "paid" {
				x.Held = i.HeldReason
			}
		} else if status != "pending" && status != "review" {
			x.Status, x.Void = "batal", &Voided{At: i.ExpiresAt, Reason: i.Note}
			if i.ClosedAt != nil {
				x.Void.At = *i.ClosedAt
			}
			if x.Void.Reason == "" {
				x.Void.Reason = map[string]string{"expired": "Lewat waktunya, jadi ketutup sendiri.", "failed": "Pembayarannya gagal."}[status]
			}
		}
		var gone money.Rupiah
		mine := []Invoice{}
		for n, back := range backs[i.ID] {
			b := returned(x, back, n)
			if b.Income = -(max(gone+back.Amount-r.Extra, 0) - max(gone-r.Extra, 0)); held {
				b.Income = 0 // Titipannya belum pernah jadi pemasukan.
			}
			gone += back.Amount
			mine = append(mine, b)
		}
		if i.PaidAt != nil {
			x.Left, x.Extra = i.Total+r.Extra-gone, max(r.Extra-gone, 0)
		}
		slices.Reverse(mine)
		out = append(out, mine...)
		out = append(out, x)
	}
	return out, nil
}

// returned: uang balik tampil sebagai catatan lawan. Catatan aslinya tidak pernah berubah.
func returned(x Invoice, b dbgen.BillingRefund, n int) Invoice {
	suffix := "-B"
	if n > 0 {
		suffix += strconv.Itoa(n + 1)
	}
	out := Invoice{ID: b.ID.String(), Number: x.Number + suffix, Tenant: x.Tenant, Issued: b.CreatedAt, Due: b.CreatedAt.In(jakarta).Format(time.DateOnly), Total: -b.Amount, Gets: Gets{Kind: "lain"}, Status: "lunas", earned: b.CreatedAt,
		Paid: &Paid{b.CreatedAt, "Dibalikin", b.TeamName}, Void: &Voided{b.CreatedAt, b.Reason, b.TeamName}, Against: &x.ID, Lines: []InvoiceLine{},
		Return: &Return{ID: b.ID, Status: map[string]string{"process": "proses", "sent": "dikirim"}[b.Status], Whole: b.Whole, Method: b.Method, Proof: b.Proof, By: b.SentBy, At: b.SentAt}}
	if b.Amount != x.Total {
		out.Lines = append(out.Lines, InvoiceLine{"Dibalikin dari " + x.Number, -b.Amount})
		return out
	}
	for _, l := range x.Lines {
		out.Lines = append(out.Lines, InvoiceLine{"Dibalikin: " + l.Name, -l.Amount})
	}
	return out
}

func gets(r billing.Request, credit money.Rupiah, packs map[string]int) Gets {
	g := Gets{Kind: "lain"}
	if credit > 0 {
		g.Credit = &credit
	}
	switch r.Kind {
	case "plan":
		g.Kind, g.Plan, g.Cycle = "paket", r.Plan, strconv.Itoa(r.Months)
	case "custom":
		g.Kind, g.Offer = "khusus", r.Ticket
	case "addon":
		outlets := r.Outlets
		if outlets == nil {
			outlets = []uuid.UUID{}
		}
		g.Kind, g.Addon, g.Outlets, g.Count, g.Pack, g.Grant = "tambahan", r.Addon, &outlets, max(r.Count, 1), packs[r.Addon], r.Grant
	case "hardware":
		g.Kind, g.Order = "perangkat", r.Order
	}
	return g
}

func (d *Desk) invoice(id uuid.UUID) (Invoice, error) {
	rows, err := d.invoices(&id)
	if err != nil {
		return Invoice{}, err
	}
	for _, x := range rows {
		if x.ID == id.String() {
			return x, nil
		}
	}
	return Invoice{}, noThing
}

// charge menjalankan satu tombol uang, lalu mencatat keadaan sebelum dan sesudahnya. Uang tidak punya tombol balikin, koreksinya selalu catatan baru.
func (d *Desk) charge(id uuid.UUID, why string, text func(Invoice) string, fn func(uuid.UUID, Invoice) error) (any, error) {
	was, err := d.invoice(id)
	if err != nil {
		return nil, err
	}
	if err = fn(was.Tenant, was); err != nil {
		return nil, err
	}
	now, err := d.invoice(id)
	if err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "tagihan", collection: "tagihan", item: id.String(), action: "ubah", text: text(was), reason: why, before: was, after: now})
	return now, err
}

type newInvoice struct {
	Tenant  uuid.UUID       `json:"usaha_id"`
	Due     string          `json:"jatuh_tempo"`
	Promo   string          `json:"promo"`
	Kind    string          `json:"jenis"`
	Plan    string          `json:"paket"`
	Cycle   string          `json:"siklus"`
	Offer   uuid.UUID       `json:"khusus"`
	Addon   string          `json:"tambahan"`
	Outlets []uuid.UUID     `json:"cabang"`
	Count   json.RawMessage `json:"jumlah"` // banyaknya buat fitur tambahan, atau rupiahnya buat tagihan lain
	Grant   *uuid.UUID      `json:"punya"`
	Name    string          `json:"nama"`
}

// discount menghitung potongan kode promo dari harga barangnya.
func (d *Desk) discount(code, plan string) (func(money.Rupiah) (money.Rupiah, error), error) {
	var p *Promo
	for _, x := range settings.Items[Promo](d.set, "promo") {
		if x.ID == code {
			p = &x
		}
	}
	today := d.today()
	if p == nil || !p.On || today < p.From || today > p.Until {
		return nil, wrong("promo", "Kodenya nggak berlaku.")
	}
	if len(p.Plans) > 0 && !slices.Contains(p.Plans, plan) {
		return nil, wrong("promo", "Kodenya bukan buat pilihan ini.")
	}
	if p.Quota != nil {
		n, err := d.CountPromo(d.ctx, code)
		if err != nil {
			return nil, err
		}
		if n >= int64(*p.Quota) {
			return nil, wrong("promo", "Jatah kodenya udah habis.")
		}
	}
	return func(total money.Rupiah) (money.Rupiah, error) {
		if p.Kind == "persen" {
			return (total*p.Value + 50) / 100, nil
		}
		return min(total, p.Value), nil
	}, nil
}

func (d *Desk) issue(in newInvoice) (any, error) {
	s, err := d.standing(in.Tenant)
	if errors.Is(err, noThing) || (err == nil && s.Removed != nil) {
		return nil, wrong("usaha_id", "Pilih usahanya.")
	}
	if err != nil {
		return nil, err
	}
	if in.Due < d.today() {
		return nil, wrong("jatuh_tempo", "Pilih hari ini atau setelahnya.")
	}
	b := billing.Issue{Due: money.Day(in.Due), Promo: strings.ToUpper(cut(in.Promo, 20))}
	switch in.Kind {
	case "paket":
		months, _ := strconv.Atoi(in.Cycle)
		b.Request = billing.Request{Kind: "plan", Plan: in.Plan, Months: months, Now: in.Plan != s.Plan}
	case "khusus":
		b.Request = billing.Request{Kind: "custom", Ticket: &in.Offer}
	case "tambahan":
		n := 1
		if len(in.Count) > 0 && json.Unmarshal(in.Count, &n) != nil {
			return nil, wrong("jumlah", "Isi 1 sampai 50.")
		}
		b.Request = billing.Request{Kind: "addon", Addon: in.Addon, Outlets: in.Outlets, Count: n, Grant: in.Grant}
	case "lain":
		if b.Title = cut(in.Name, 80); b.Title == "" {
			return nil, wrong("nama", "Tulis buat apa.")
		}
		if json.Unmarshal(in.Count, &b.Amount) != nil || b.Amount < 1 || b.Amount > 1_000_000_000 {
			return nil, wrong("jumlah", "Isi pakai angka.")
		}
		b.Request.Kind = "other"
	default:
		return nil, badArgs
	}
	if b.Promo != "" {
		if b.Cut, err = d.discount(b.Promo, in.Plan); err != nil {
			return nil, err
		}
	}
	id, err := d.money().Issue(d.ctx, in.Tenant, b)
	if err != nil {
		return nil, err
	}
	return d.issued(id, s.Profile.Name)
}

func (d *Desk) issued(id uuid.UUID, name string) (any, error) {
	x, err := d.invoice(id)
	if err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "tagihan", collection: "tagihan", item: x.ID, action: "tambah", text: "Bikin tagihan " + x.Number + " buat " + name, after: x})
	return x, err
}

func (d *Desk) paid(id uuid.UUID, how string) (any, error) {
	if how = cut(how, 40); how == "" {
		return nil, wrong("cara", "Isi uangnya masuk lewat apa.")
	}
	return d.charge(id, "", func(x Invoice) string { return "Tandai lunas " + x.Number }, func(tenant uuid.UUID, x Invoice) error {
		if x.Gets.Order != nil {
			if err := d.enoughFor(*x.Gets.Order); err != nil {
				return err
			}
		}
		return d.money().Paid(d.ctx, tenant, id, how)
	})
}

func (d *Desk) settle(id uuid.UUID) (any, error) {
	return d.charge(id, "", func(x Invoice) string { return "Pasang uang yang ditahan " + x.Number }, func(tenant uuid.UUID, _ Invoice) error { return d.money().Retry(d.ctx, tenant, id) })
}

// void menutup tagihan yang belum dibayar, atau memutuskan uangnya dibalikin. amount nol berarti semua sisanya.
func (d *Desk) void(id uuid.UUID, why string, take bool, amount money.Rupiah) (any, error) {
	if err := needReason(why); err != nil {
		return nil, err
	}
	why = cut(why, 200)
	was, err := d.invoice(id)
	if err != nil {
		return nil, err
	}
	if was.Status == "belum" {
		return d.charge(id, why, func(x Invoice) string { return "Batalin tagihan " + x.Number }, func(tenant uuid.UUID, x Invoice) error {
			if err := d.money().Close(d.ctx, tenant, id, why); err != nil {
				return err
			}
			// Ditutup juga di penyedia bayar, supaya tidak ada uang masuk ke tagihan yang sudah batal.
			d.after = append(d.after, func(ctx context.Context) { d.svc.billing().Shut(ctx, tenant, id, "") })
			if x.Gets.Order != nil {
				return d.cancelOrder(*x.Gets.Order, 0, why)
			}
			return nil
		})
	}
	if was.Status == "batal" {
		return nil, forbid("Yang ini udah nggak bisa dibatalin.")
	}
	// Mulai dari sini uangnya sudah masuk, jadi jalannya sama dengan pengajuan pelanggan.
	if !d.can("tagihan", "atur") {
		return nil, noAccess
	}
	if amount > was.Left && was.Left > 0 {
		return nil, wrong("jumlah", "Paling banyak "+was.Left.Text()+".")
	}
	open, err := d.money().OpenOn(d.ctx, was.Tenant, id)
	if err != nil {
		return nil, err
	}
	if open != nil {
		return nil, forbid("Tagihan ini masih punya pengajuan uang balik yang jalan. Beresin dari tab Uang balik.")
	}
	x, err := d.charge(id, why, func(x Invoice) string { return "Balikin uang " + x.Number }, func(tenant uuid.UUID, x Invoice) error {
		reason := "other"
		if x.Extra > 0 && amount > 0 && amount <= x.Extra {
			reason = "double"
		} else if x.Held != nil {
			reason = "held"
		}
		q, err := d.money().Begin(d.ctx, tenant, id, reason, why)
		if err != nil {
			return err
		}
		d.hold(&q)
		if err = d.money().Save(d.ctx, &q); err != nil {
			return err
		}
		return d.approve(&q, amount, 0, why, take)
	})
	if err != nil {
		return nil, err
	}
	rows, err := d.invoices(&id)
	if err != nil {
		return nil, err
	}
	if now, ok := x.(Invoice); ok && now.Ask != nil {
		return now, nil // Jumlahnya besar, jadi masih menunggu orang kedua.
	}
	if i := slices.IndexFunc(rows, func(r Invoice) bool { return r.Against != nil }); i >= 0 {
		return rows[i], nil
	}
	return x, nil
}

// moveBack menjalankan satu langkah uang balik: terkirim, gagal terkirim, atau tidak jadi.
func (d *Desk) moveBack(id uuid.UUID, text string, fn func(billing.Team, *dbgen.RefundRequest, uuid.UUID) error) (any, error) {
	at, err := d.FindRefundInvoice(d.ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, noThing
	}
	if err != nil {
		return nil, err
	}
	find := func() (Invoice, error) {
		rows, err := d.invoices(&at.InvoiceID)
		for _, x := range rows {
			if x.Return != nil && x.Return.ID == id {
				return x, err
			}
		}
		return Invoice{}, err
	}
	was, err := find()
	if err != nil {
		return nil, err
	}
	if was.Return == nil {
		return nil, forbid("Uang balik ini udah dibatalin.")
	}
	q, err := d.money().RequestOf(d.ctx, at.TenantID, id)
	if err != nil {
		return nil, err
	}
	if err = fn(d.money(), q, at.TenantID); err != nil {
		return nil, err
	}
	now, err := find()
	if err != nil {
		return nil, err
	}
	if now.Return == nil { // Dibatalkan, jadi yang ditampilkan tagihan aslinya.
		if now, err = d.invoice(at.InvoiceID); err != nil {
			return nil, err
		}
	}
	_, err = d.log(line{menu: "tagihan", collection: "tagihan", item: id.String(), action: "ubah", text: text + " " + was.Number, before: was, after: now})
	return now, err
}

func (d *Desk) backSent(id uuid.UUID, how, proof string) (any, error) {
	how, proof = cut(how, 40), cut(proof, 60)
	return d.moveBack(id, "Kirim uang balik", func(t billing.Team, q *dbgen.RefundRequest, tenant uuid.UUID) error {
		// Yang ke Saldo tidak butuh bukti transfer, karena uangnya tidak keluar lewat bank.
		if q == nil || q.Target == "bank" {
			if err := sentRight(how, proof); err != nil {
				return err
			}
		}
		if q != nil {
			deciders := []uuid.UUID{*q.DecidedBy}
			if q.SecondBy != nil {
				deciders = append(deciders, *q.SecondBy)
			}
			if err := d.maySend(*q.Amount, deciders); err != nil {
				return err
			}
		}
		return t.Send(d.ctx, q, tenant, id, how, proof)
	})
}

// checkPay bertanya ke penyedia bayar. Bertanyanya di luar transaksi, jadi penyedia yang lambat tidak menahan orang tim yang lain.
func (s *Service) checkPay(ctx context.Context, v *Visit, c call, id uuid.UUID) (out any, err error) {
	var ref string
	var gate billing.Gateway
	if err = s.enter(ctx, v, rule{}, func(d *Desk, _ bool) error {
		if err := c.allowed(d); err != nil {
			return err
		}
		x, err := d.invoice(id)
		if err != nil {
			return err
		}
		if x.Status != "belum" || x.Provider == nil {
			return forbid("Nggak ada pembayaran yang lagi ditunggu.")
		}
		if gate, ref = s.Pay.For(x.gate), x.Provider.Ref; gate == nil {
			return forbid("Penyedia bayarnya belum disambungin.")
		}
		return nil
	}); err != nil {
		return nil, err
	}
	e, err := gate.Check(ctx, ref)
	if errors.Is(err, billing.ErrNoCheck) {
		return nil, forbid(gatewayNames[gate.Name()] + " belum bisa ditanya dari sini. Lihat di halaman Payments mereka. Kalau udah lunas, kirim ulang kabarnya dari tab Webhooks.")
	}
	if err != nil {
		return nil, forbid("Penyedia bayarnya lagi nggak bisa dihubungi. Coba lagi sebentar.")
	}
	if e.Status == "" || e.Status == "pending" {
		return nil, forbid("Belum ada uang yang masuk buat tagihan ini.")
	}
	err = s.enter(ctx, v, rule{write: true}, func(d *Desk, _ bool) (err error) {
		if err = c.allowed(d); err != nil {
			return err
		}
		out, err = d.charge(id, "", func(x Invoice) string { return "Cek pembayaran " + x.Number }, func(tenant uuid.UUID, _ Invoice) error { return d.money().Heard(d.ctx, tenant, id, gate.Name(), e) })
		return err
	})
	return out, err
}

/* Modul khusus */

type offerWork struct {
	Built []int32 `json:"jadi"`
	News  string  `json:"kabar"`
	Due   string  `json:"tanggal_jadi"`
	Why   string  `json:"alasan"`
}

// workOffer mencatat isi mana yang sudah jadi. Tanggalnya boleh digeser asal alasannya sampai ke pelanggan.
func (d *Desk) workOffer(id uuid.UUID, in offerWork) (any, error) {
	k, err := d.offer(id)
	if err != nil {
		return nil, err
	}
	if k.Status != "dibuat" || !k.Prepaid {
		return nil, forbid("Kemajuannya cuma bisa dicatat waktu modulnya lagi dibikin.")
	}
	was := k
	slices.Sort(in.Built)
	in.Built = slices.Compact(in.Built)
	for _, n := range in.Built {
		if n < 0 || int(n) >= len(k.Items) {
			return nil, badArgs
		}
	}
	k.Built = append([]int32{}, in.Built...)
	told := []string{}
	if in.Due != orDay(k.Due) {
		at, m := d.ahead(in.Due)
		if m != "" {
			return nil, wrong("tanggal_jadi", m)
		}
		if err = needReason(in.Why); err != nil {
			return nil, err
		}
		k.Due = &at
		told = append(told, "Tanggal jadinya geser ke "+string(at)+". "+cut(in.Why, 200))
	}
	if news := cut(in.News, 500); news != k.News {
		k.News, k.NewsAt = news, &d.now
		if news != "" {
			told = append(told, news)
		}
	}
	if n, err := d.WorkOffer(d.ctx, dbgen.WorkOfferParams{TenantID: k.Tenant, TicketID: id, Built: k.Built, News: k.News, NewsAt: k.NewsAt, DueOn: k.Due}); err != nil || n != 1 {
		return nil, errors.Join(err, noThing)
	}
	if len(told) > 0 {
		if err = d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: k.Tenant, TicketID: id, AuthorName: d.me.Name, Body: strings.Join(told, "\n")}); err != nil {
			return nil, err
		}
	}
	_, err = d.log(line{menu: "paket", collection: "khusus", item: id.String(), action: "ubah", text: "Catat kemajuan modul khusus " + k.Name, reason: in.Why, before: was, after: k})
	return k, err
}

func (d *Desk) offer(id uuid.UUID) (Offer, error) {
	all, err := d.offers()
	if err != nil {
		return Offer{}, err
	}
	i := slices.IndexFunc(all, func(o Offer) bool { return o.ID == id })
	if i < 0 {
		return Offer{}, noThing
	}
	return all[i], nil
}

func (d *Desk) moveOffer(id uuid.UUID, to, why string) (any, error) {
	k, err := d.offer(id)
	if err != nil {
		return nil, err
	}
	from := map[string][]string{"ditawarkan": {"baru", "ditolak"}, "menunggu": {"ditawarkan"}, "dibuat": {"ditawarkan"}, "dicoba": {"dibuat"}, "ditolak": {"baru", "ditawarkan", "menunggu"}, "siap": {"dibuat"}, "gagal": {"dibuat", "dicoba", "siap"}}
	switch {
	case to == "ditawarkan" && k.Late:
	case !slices.Contains(from[to], k.Status), (to == "dibuat" || to == "siap") && k.Prepaid, (to == "menunggu" || to == "dicoba") && !k.Prepaid:
		return nil, forbid("Langkahnya udah lewat. Muat ulang halamannya ya.")
	case to == "menunggu" && k.Late:
		return nil, forbid("Tawarannya udah lewat waktunya. Kirim lagi dulu.")
	case to == "dicoba" && len(k.Built) < len(k.Items):
		return nil, forbid(fmt.Sprintf("Masih ada %d isi yang belum jadi. Centang semuanya dulu.", len(k.Items)-len(k.Built)))
	}
	if to == "ditolak" && k.Status == "menunggu" {
		open, err := d.invoices(nil)
		if err != nil {
			return nil, err
		}
		if slices.ContainsFunc(open, func(x Invoice) bool { return x.Status == "belum" && x.Gets.Offer != nil && *x.Gets.Offer == id }) {
			return nil, forbid("Tagihannya masih kebuka. Batalin dulu tagihannya dari halaman Tagihan.")
		}
	}
	if to == "gagal" {
		if err = needReason(why); err != nil {
			return nil, err
		}
	}
	tickets, err := d.tickets(&id)
	if err != nil || len(tickets) != 1 {
		return nil, errors.Join(err, noThing)
	}
	t, was := tickets[0], k
	note := ""
	switch to {
	case "ditawarkan":
		f := faults{}
		if err = checkOffer(d, &k, &k, f); err != nil {
			return nil, err
		}
		if least := money.Rupiah(d.set.Int("khusus_dari")); k.Rent < least {
			f["sewa"] = "Paling sedikit " + rupiahText(least) + " per bulan."
		}
		// Yang tidak ditulis di sini nanti jadi rebutan, jadi semuanya wajib jelas sebelum ditawarkan.
		f.must("alur", k.Flow)
		if len(k.Excludes) == 0 {
			f["tidak_termasuk"] = "Tulis minimal satu yang nggak termasuk."
		}
		if _, m := d.ahead(orDay(k.Due)); m != "" {
			f["tanggal_jadi"] = m
		}
		if err = wrongs(f); err != nil {
			return nil, err
		}
		note = "Udah kami pelajari. Tawarannya " + k.Name + ", sewanya " + rupiahText(k.Rent) + " per bulan. Cek dan setujui dari obrolan ini ya. Berlaku " + d.set.Text("khusus_tawar_hari") + " hari."
	case "menunggu":
		note = "Udah kami catat setujunya. Tinggal bayar bulan pertama, terus langsung kami bikin."
	case "dicoba":
		note = k.Name + " udah bisa dicoba " + d.set.Text("khusus_coba_hari") + " hari. Kalau udah pas, tekan Udah pas. Kalau belum, ceritain yang kurang."
	case "gagal":
		note = "Maaf, modul ini nggak bisa kami lanjutin. " + cut(why, 200)
		if k.Deposit != nil {
			note += " Uangmu kami balikin penuh. Cek rekeningmu di halaman Uang balik, ya."
		}
	case "siap":
		note = "Modulnya udah siap. Tinggal bayar bulan pertama buat mulai pakai."
	case "ditolak":
		note = "Permintaan modul khusus ini kami tutup dulu, ya. Kalau masih butuh, bilang aja di sini."
	}
	// Permintaan yang belum pernah ditawar belum punya baris tawaran, jadi cukup obrolannya yang ditutup.
	if len(k.Items) > 0 {
		var n int64
		switch to {
		case "ditawarkan":
			until := d.now.Add(d.set.Days("khusus_tawar_hari"))
			k.Expires, k.Prepaid, k.Least, k.Late = &until, true, d.set.Int("khusus_min_bulan"), false
			n, err = d.SendOffer(d.ctx, dbgen.SendOfferParams{TenantID: k.Tenant, TicketID: id, ExpiresAt: &until, MinMonths: int32(k.Least)})
		case "dicoba":
			until := d.now.Add(d.set.Days("khusus_coba_hari"))
			k.Trial = &until
			n, err = d.TryOffer(d.ctx, dbgen.TryOfferParams{TenantID: k.Tenant, TicketID: id, TrialUntil: &until})
		default:
			n, err = d.MoveOffer(d.ctx, dbgen.MoveOfferParams{TenantID: k.Tenant, TicketID: id, Status: reversed(offerStatus, to)})
		}
		if err != nil || n != 1 {
			return nil, errors.Join(err, noThing)
		}
		if to == "gagal" && k.Deposit != nil {
			open, err := d.money().OpenOn(d.ctx, k.Tenant, *k.Deposit)
			if err != nil {
				return nil, err
			}
			if open == nil {
				if _, err = d.money().Begin(d.ctx, k.Tenant, *k.Deposit, "undelivered", cut("Modul "+k.Name+" nggak bisa dilanjutin. "+why, 500)); err != nil {
					return nil, err
				}
			}
		}
	}
	if note != "" {
		status := "waiting"
		if to == "ditolak" || to == "gagal" {
			status = "done"
		}
		who := t.Assignee
		if who == nil {
			who = &d.me.ID
		}
		if err = errors.Join(d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: k.Tenant, TicketID: id, AuthorName: d.me.Name, Body: note}),
			d.UpdateTicket(d.ctx, dbgen.UpdateTicketParams{TenantID: k.Tenant, ID: id, Title: t.Title, Category: t.Group, Status: status, Important: t.Level == "penting", Assignee: who})); err != nil {
			return nil, err
		}
	}
	k.Status = to
	b, err := d.business(k.Tenant)
	if err != nil {
		return nil, err
	}
	word := map[string]string{"ditawarkan": "Kirim tawaran", "dibuat": "Catat setuju", "ditolak": "Tutup tawaran", "siap": "Siapin", "menunggu": "Catat setuju", "dicoba": "Minta dicoba", "gagal": "Nggak bisa dilanjutin"}[to]
	_, err = d.log(line{menu: "paket", collection: "khusus", item: id.String(), action: "ubah", text: word + " modul khusus " + k.Name + " buat " + b.Name, reason: why, before: was, after: k})
	return k, err
}

/* Fitur tambahan */

func timeOf(x any) *time.Time {
	if t, ok := x.(time.Time); ok {
		return &t
	}
	return nil
}

type grant struct {
	Owned
	outlet string
}

// grants tidak memuat jasa, karena jasa dikerjakan sekali lewat tiket dan tidak dimiliki.
func (d *Desk) grants(tenant *uuid.UUID) ([]grant, error) {
	rows, err := d.TeamGrants(d.ctx, tenant)
	if err != nil {
		return nil, err
	}
	addons, err := d.ListAddonRows(d.ctx)
	if err != nil {
		return nil, err
	}
	out := []grant{}
	for _, r := range rows {
		if slices.ContainsFunc(addons, func(a dbgen.AddonVersion) bool { return a.Sku == r.Sku && a.Billing == "service" }) {
			continue
		}
		price, _ := strconv.ParseInt(r.Price, 10, 64)
		x := Owned{ID: r.ID, Tenant: r.TenantID, Addon: r.Sku, Outlet: r.OutletID, Since: r.Since, Anchor: int(r.AnchorDay), Free: r.Free, Price: money.Rupiah(price), Invoices: r.Invoices}
		if !r.Endless {
			x.Until = timeOf(r.UntilAt)
		}
		if t := timeOf(r.GoneAt); r.Gone && t != nil {
			x.Dropped, x.Until = &Mark{*t, r.HeldReason}, nil
		} else if r.HeldAt != nil {
			x.Held = &Mark{*r.HeldAt, r.HeldReason}
		}
		out = append(out, grant{x, r.OutletName})
	}
	return out, nil
}

func (d *Desk) owned(tenant *uuid.UUID) ([]Owned, error) {
	rows, err := d.grants(tenant)
	out := make([]Owned, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.Owned)
	}
	return out, err
}

func (d *Desk) credits() ([]CreditLine, error) {
	lines, _, err := d.wallets()
	return lines, err
}

func (d *Desk) wallets() ([]CreditLine, map[string]int32, error) {
	rows, err := d.TeamCredits(d.ctx)
	if err != nil {
		return nil, nil, err
	}
	out, left := []CreditLine{}, map[string]int32{}
	for _, r := range rows {
		x := CreditLine{ID: r.TenantID.String() + "|" + r.Sku + "|" + r.Operation, Tenant: r.TenantID, Addon: r.Sku, At: r.CreatedAt, Kind: "pakai", Amount: r.Delta, By: r.TeamName, Note: r.Note, Invoice: r.InvoiceID}
		switch {
		case strings.HasPrefix(r.Operation, "refund:"):
			x.Kind = "balik"
		case r.TeamName != "" || r.Note != "":
			x.Kind = "koreksi"
		case strings.HasPrefix(r.Operation, "buy:"):
			x.Kind = "masuk"
		}
		if x.By == "" {
			x.By = "Sistem"
		}
		out = append(out, x)
		left[r.TenantID.String()+"|"+r.Sku] = r.Balance
	}
	return out, left, nil
}

// watch memeriksa semua fitur tambahan yang dimiliki pelanggan dan apakah benar-benar bisa dipakai.
func (d *Desk) watch(all []standing) (out AddonWatch, err error) {
	out = AddonWatch{Owned: []OwnedRow{}, Wallets: []Wallet{}, Money: map[string]money.Rupiah{}, Prices: map[string][]PriceChange{}}
	rows, err := d.grants(nil)
	if err != nil {
		return out, err
	}
	find := func(id uuid.UUID) *standing {
		if i := slices.IndexFunc(all, func(s standing) bool { return s.ID == id }); i >= 0 {
			return &all[i]
		}
		return nil
	}
	for _, r := range rows {
		s := find(r.Tenant)
		if s == nil {
			continue
		}
		x := OwnedRow{Owned: r.Owned, TenantName: s.Profile.Name, Status: "beku"}
		if r.Outlet != nil {
			x.OutletName = &r.outlet
		}
		switch {
		case r.Dropped != nil:
			x.Status = "lepas"
		case r.Until != nil && !r.Until.After(d.now):
			x.Status = "habis"
		case r.Held != nil:
			x.Status = "tahan"
		case s.running() && s.cur.Owns(r.Addon, s.business, r.Outlet, s.template):
			x.Status = "aktif"
		}
		out.Owned = append(out.Owned, x)
	}
	lines, left, err := d.wallets()
	if err != nil {
		return out, err
	}
	for _, l := range lines {
		s := find(l.Tenant)
		if s == nil {
			continue
		}
		i := slices.IndexFunc(out.Wallets, func(w Wallet) bool { return w.Tenant == l.Tenant && w.Addon == l.Addon })
		if i < 0 {
			i = len(out.Wallets)
			out.Wallets = append(out.Wallets, Wallet{Tenant: l.Tenant, TenantName: s.Profile.Name, Addon: l.Addon, Balance: left[l.Tenant.String()+"|"+l.Addon], Frozen: !s.running(), Lines: []CreditLine{}})
		}
		out.Wallets[i].Lines = append(out.Wallets[i].Lines, l)
	}
	return out, nil
}

func (d *Desk) watchAddons() (any, error) {
	all, err := d.standings(nil)
	if err != nil {
		return nil, err
	}
	out, err := d.watch(all)
	if err != nil {
		return nil, err
	}
	if d.can("tagihan", "lihat") {
		rows, err := d.invoices(nil)
		if err != nil {
			return nil, err
		}
		kinds := map[string]string{}
		for _, x := range rows {
			kinds[x.ID] = x.Gets.Addon
		}
		for _, x := range rows {
			sku := x.Gets.Addon
			if x.Against != nil {
				sku = kinds[*x.Against]
			}
			if x.Paid != nil && sku != "" {
				out.Money[sku] += x.Income
			}
		}
	}
	prices, err := d.AddonPriceLog(d.ctx)
	if err != nil {
		return nil, err
	}
	for _, p := range prices {
		from, a := money.ParseRupiah(p.Was)
		to, b := money.ParseRupiah(p.Becomes)
		if p.Item != nil && a == nil && b == nil {
			out.Prices[*p.Item] = append(out.Prices[*p.Item], PriceChange{p.At, p.MemberName, from, to})
		}
	}
	return out, nil
}

func (d *Desk) addonName(sku string) (Addon, error) {
	rows, err := d.addons()
	if err != nil {
		return Addon{}, err
	}
	i := slices.IndexFunc(rows, func(a Addon) bool { return a.ID == sku })
	if i < 0 {
		return Addon{}, wrong("tambahan", "Pilih fiturnya.")
	}
	return rows[i], nil
}

type gift struct {
	Addon   string      `json:"tambahan"`
	Outlets []uuid.UUID `json:"cabang"`
	Count   int         `json:"jumlah"`
	Days    *int        `json:"hari"`
	Reason  string      `json:"alasan"`
}

func (d *Desk) give(id uuid.UUID, in gift) (any, error) {
	b, err := d.business(id)
	if err != nil {
		return nil, err
	}
	a, err := d.addonName(in.Addon)
	if err != nil {
		return nil, err
	}
	if err = needReason(in.Reason); err != nil {
		return nil, err
	}
	service, err := d.money().GiveAddon(d.ctx, id, billing.Request{Kind: "addon", Addon: in.Addon, Outlets: in.Outlets, Count: max(in.Count, 1)}, in.Days, cut(in.Reason, 200))
	if err != nil {
		return nil, err
	}
	if service {
		ticket := uuid.New()
		if err = errors.Join(d.newTicket(id, ticket, "Jasa", a.Name+" buat "+b.Name),
			d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: id, TicketID: ticket, AuthorName: d.me.Name, Body: fmt.Sprintf("%s Jumlah %d. Gratis.", a.Use, max(in.Count, 1)*a.Pack), Internal: true})); err != nil {
			return nil, err
		}
		if in.Addon == support.SetupSKU {
			if err = errors.Join(d.InsertSetups(d.ctx, dbgen.InsertSetupsParams{TenantID: id, BusinessID: b.BusinessID, TicketID: ticket, Count: int32(max(in.Count, 1))}),
				d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: id, TicketID: ticket, AuthorName: d.me.Name, Body: "Ini gratis dari kami. Pilih tiga waktu yang cocok di sini, nanti kami ambil salah satunya."})); err != nil {
				return nil, err
			}
		}
	}
	many := ""
	if n := max(in.Count, len(in.Outlets)); n > 1 {
		many = fmt.Sprintf(" x %d", n)
	}
	_, err = d.log(line{menu: "usaha", item: id.String(), action: "tambah", text: "Kasih " + a.Name + many + " gratis ke " + b.Name, reason: in.Reason})
	return nil, err
}

func (d *Desk) manageGrant(id uuid.UUID, what string, why string, days int) (any, error) {
	tenant, err := d.FindGrantTenant(d.ctx, id)
	if err != nil {
		return nil, err
	}
	find := func() (Owned, error) {
		rows, err := d.owned(&tenant)
		if err != nil {
			return Owned{}, err
		}
		i := slices.IndexFunc(rows, func(o Owned) bool { return o.ID == id })
		if i < 0 {
			return Owned{}, noThing
		}
		return rows[i], nil
	}
	was, err := find()
	if err != nil {
		return nil, err
	}
	a, err := d.addonName(was.Addon)
	if err != nil {
		return nil, err
	}
	b, err := d.business(tenant)
	if err != nil {
		return nil, err
	}
	if err = needReason(why); err != nil {
		return nil, err
	}
	why = cut(why, 200)
	word, m := "", d.money()
	switch {
	case was.Dropped != nil:
		return nil, forbid("Fiturnya udah dilepas. Kasih lagi kalau masih perlu.")
	case what == "tahan" && was.Held != nil:
		return nil, forbid("Fiturnya memang lagi ditahan.")
	case what == "lanjut" && was.Held == nil:
		return nil, forbid("Fiturnya nggak lagi ditahan.")
	case what == "tambah_hari" && was.Until == nil:
		return nil, forbid("Yang ini nggak ada habisnya.")
	case what == "tahan":
		word, err = "Tahan", m.Hold(d.ctx, tenant, id, &d.now, why)
	case what == "lanjut":
		word, err = "Lanjutin", m.Hold(d.ctx, tenant, id, nil, why)
	case what == "lepas":
		word, err = "Lepas", m.Drop(d.ctx, tenant, id, why)
	case what == "tambah_hari":
		word, err = fmt.Sprintf("Tambah %d hari", days), m.AddAddonDays(d.ctx, tenant, id, days, why)
	default:
		return nil, badArgs
	}
	if err != nil {
		return nil, err
	}
	now, err := find()
	if err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "usaha", collection: "punya", item: id.String(), action: "ubah", text: word + " " + a.Name + " di " + b.Name, reason: why, before: was, after: now})
	return now, err
}

func (d *Desk) fixCredit(id uuid.UUID, sku string, n int, why string) (any, error) {
	b, err := d.business(id)
	if err != nil {
		return nil, err
	}
	a, err := d.addonName(sku)
	if err != nil {
		return nil, err
	}
	if err = needReason(why); err != nil {
		return nil, err
	}
	left, err := d.money().FixCredit(d.ctx, id, sku, n, cut(why, 200))
	if err != nil {
		return nil, err
	}
	word := "ditambah"
	if n < 0 {
		word = "dikurangi"
	}
	_, err = d.log(line{menu: "usaha", item: id.String(), action: "ubah", text: fmt.Sprintf("Kuota %s %s %s %d, sisa %d", a.Name, b.Name, word, max(n, -n), left), reason: why})
	return nil, err
}

// suggest mengatur jenis usaha mana yang ditawari satu fitur tambahan.
func (d *Desk) suggest(sku string, kinds []string) (any, error) {
	a, err := d.addonName(sku)
	if err != nil {
		return nil, noThing
	}
	full, changed := []string{}, []Kind{}
	for _, k := range settings.Items[Kind](d.set, "jenis") {
		want, now := slices.Contains(kinds, k.ID), slices.Contains(k.Suggested, sku)
		if want == now {
			continue
		}
		if want && len(k.Suggested) >= 3 {
			full = append(full, k.Name)
			continue
		}
		if want && !fits(a, k) {
			return nil, wrong("jenis", k.Name+" nggak memenuhi syarat fitur ini.")
		}
		if want {
			k.Suggested = append(slices.Clone(k.Suggested), sku)
		} else {
			k.Suggested = slices.DeleteFunc(slices.Clone(k.Suggested), func(s string) bool { return s == sku })
		}
		changed = append(changed, k)
	}
	if n := len(full); n > 0 {
		more := ""
		if n > 3 {
			full, more = full[:3], fmt.Sprintf(" dan %d lainnya", n-3)
		}
		return nil, wrong("jenis", strings.Join(full, ", ")+more+" udah punya tiga tawaran. Kurangin dulu.")
	}
	if len(changed) == 0 {
		return nil, nil
	}
	for i := range changed {
		if err = d.store("jenis", changed[i].ID, &changed[i]); err != nil {
			return nil, err
		}
	}
	_, err = d.log(line{menu: "jenis", item: sku, action: "ubah", text: fmt.Sprintf("Atur tawaran %s, %d jenis usaha berubah", a.Name, len(changed))})
	return nil, err
}

func fits(a Addon, k Kind) bool {
	if len(a.Templates) > 0 {
		return slices.Contains(a.Templates, k.ID)
	}
	return slices.ContainsFunc(a.Needs, func(n string) bool { return n == "support" || slices.Contains(k.Abilities, n) || !isAbility(n) })
}

/* Pendapatan */

type MonthMoney struct {
	Month string                  `json:"bulan"`
	Money map[string]money.Rupiah `json:"uang"`
}

type PlanMoney struct {
	Name    string       `json:"nama"`
	Tenants int          `json:"usaha"`
	Monthly money.Rupiah `json:"berulang"`
}

type Left struct {
	Name    string `json:"nama"`
	Balance int64  `json:"saldo"`
}

type Income struct {
	Monthly struct {
		Plans  money.Rupiah `json:"paket"`
		Addons money.Rupiah `json:"tambahan"`
	} `json:"berulang"`
	Months  []MonthMoney `json:"bulan"`
	Plans   []PlanMoney  `json:"per_paket"`
	Paying  int          `json:"pelanggan_bayar"`
	Ending  int          `json:"mau_habis"`
	Late    int          `json:"lewat"`
	Unpaid  money.Rupiah `json:"belum_dibayar"`
	Credits []Left       `json:"kuota_sisa"`
	Tickets int          `json:"tiket_30_hari"`
	Outlets int          `json:"cabang"`
	// Held adalah isi Saldo semua pelanggan. Itu utang, jadi tidak pernah dijumlah ke pemasukan.
	Held money.Rupiah `json:"saldo"`
	// Deposits adalah uang Paket Khusus yang modulnya belum jalan.
	Deposits money.Rupiah `json:"titipan"`
}

func (d *Desk) income() (any, error) {
	all, err := d.standings(nil)
	if err != nil {
		return nil, err
	}
	plans, err := d.plans()
	if err != nil {
		return nil, err
	}
	out := Income{Credits: []Left{}, Plans: []PlanMoney{}}
	rows := map[string]*PlanMoney{}
	for _, s := range all {
		if s.running() {
			out.Outlets += int(s.Outlets)
		}
		switch {
		case s.Trial:
		case s.Status == "aktif" || s.Status == "tenggang":
			out.Paying++
			out.Monthly.Plans += s.monthly
			if rows[s.Plan] == nil {
				rows[s.Plan] = &PlanMoney{}
			}
			rows[s.Plan].Tenants++
			rows[s.Plan].Monthly += s.monthly
			if s.EndAt.Sub(d.now) < d.set.Days("ingat_hari") {
				out.Ending++
			}
		case s.Status == "baca_saja":
			out.Late++
		}
	}
	for _, p := range append(plans, Plan{ID: plan.Custom, Name: "Khusus"}) {
		if r := rows[p.ID]; r != nil {
			r.Name = p.Name
			out.Plans = append(out.Plans, *r)
		} else if p.ID != plan.Custom {
			out.Plans = append(out.Plans, PlanMoney{Name: p.Name})
		}
	}
	watch, err := d.watch(all)
	if err != nil {
		return nil, err
	}
	for _, x := range watch.Owned {
		if !x.Free && x.Until != nil && x.Status == "aktif" {
			out.Monthly.Addons += x.Price
		}
	}
	for _, w := range watch.Wallets {
		i := slices.IndexFunc(out.Credits, func(l Left) bool { return l.Name == w.Addon })
		if i < 0 {
			i = len(out.Credits)
			out.Credits = append(out.Credits, Left{Name: w.Addon})
		}
		out.Credits[i].Balance += int64(w.Balance)
	}
	for i := range out.Credits {
		if a, err := d.addonName(out.Credits[i].Name); err == nil {
			out.Credits[i].Name = a.Name
		}
	}
	first := d.now.In(jakarta)
	first = time.Date(first.Year(), first.Month(), 1, 0, 0, 0, 0, jakarta)
	for n := -5; n <= 0; n++ {
		out.Months = append(out.Months, MonthMoney{first.AddDate(0, n, 0).Format("2006-01"), map[string]money.Rupiah{"paket": 0, "khusus": 0, "tambahan": 0, "perangkat": 0, "lain": 0}})
	}
	invoices, err := d.invoices(nil)
	if err != nil {
		return nil, err
	}
	kinds := map[string]string{}
	for _, x := range invoices {
		kinds[x.ID] = x.Gets.Kind
	}
	for _, x := range invoices {
		if x.Status == "belum" {
			out.Unpaid += x.Total
		}
		if x.Paid == nil {
			continue
		}
		// Uang balik dihitung ke jenis yang sama dengan tagihan aslinya.
		kind := x.Gets.Kind
		if x.Against != nil {
			kind = kinds[*x.Against]
		}
		if x.Deposit {
			out.Deposits += x.Left
		}
		month := x.earned.In(jakarta).Format("2006-01")
		if i := slices.IndexFunc(out.Months, func(m MonthMoney) bool { return m.Month == month }); i >= 0 {
			out.Months[i].Money[kind] += x.Income
		}
	}
	if out.Held, err = d.BalanceTotal(d.ctx); err != nil {
		return nil, err
	}
	tickets, err := d.tickets(nil)
	for _, t := range tickets {
		if d.now.Sub(t.Created) < 30*day {
			out.Tickets++
		}
	}
	return out, err
}
