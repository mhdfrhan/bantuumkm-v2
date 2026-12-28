//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/contract"
)

type backCase struct {
	ID, Status, Tujuan, Jawaban, Usaha string
	Balik_id, Jumlah, Pegang, Kedua    *string
	Sendiri, Telat, Ulang              bool
	Versi                              int
	Rekening                           *struct{ Bank, Akhir string }
}

type backOpen struct {
	Pengajuan      backCase
	Usulan         struct{ Hasil, Jumlah, Paling_banyak string }
	Fakta          []struct{ Nama, Isi string }
	Ada_orang_lain bool
}

func (s shop) returns() contract.MoneyReturns {
	s.t.Helper()
	return read[contract.MoneyReturns](s.t, s.do("GET", "~/billing/refunds", nil))
}

func askFor(p uuid.UUID, reason string) m {
	return m{"payment_id": p, "reason": reason, "story": "Ceritanya panjang dan jelas.", "target": "bank"}
}

// asked mengajukan lalu mengembalikan yang paling baru.
func (s shop) asked(p uuid.UUID, reason string) contract.MoneyReturn {
	s.t.Helper()
	r := read[contract.MoneyReturns](s.t, s.do("POST", "~/billing/refunds", askFor(p, reason)))
	for _, x := range r.Items {
		if x.PaymentId == p && x.Status == "asked" {
			return x
		}
	}
	s.t.Fatal("pengajuannya nggak ada")
	return contract.MoneyReturn{}
}

func (s shop) account(number string) {
	s.t.Helper()
	read[contract.MoneyReturns](s.t, s.do("PUT", "~/billing/account", m{"bank": "BCA", "number": number, "holder": "Bu Uji", "password": goodPass}))
}

// sendAll mengirim semua uang balik usaha ini yang masih menunggu ditransfer.
func (s shop) sendAll(a *member) {
	s.t.Helper()
	s.account("1234567890")
	for _, x := range got[[]struct{ backCase }](a, "daftarUangBalik") {
		if x.Status == "disetujui" && scalar[bool](s.t, `SELECT EXISTS (SELECT 1 FROM refund_requests WHERE id = $1 AND tenant_id = $2)`, x.ID, s.tenant) {
			got[any](a, "bukaRekening", x.ID)
			got[any](a, "kirimUangBalik", *x.Balik_id, "Transfer", "T-"+x.ID[:6])
		}
	}
}

func (a *member) case_(id string) backOpen {
	a.t.Helper()
	return got[backOpen](a, "bukaUangBalik", id)
}

func (a *member) decide(id, what, amount, why string, take bool) backCase {
	a.t.Helper()
	return got[backCase](a, "putuskanUangBalik", id, m{"apa": what, "jumlah": amount, "alasan": why, "cabut": take, "versi": a.case_(id).Pengajuan.Versi})
}

func (a *member) take(id string) backCase {
	a.t.Helper()
	return got[backCase](a, "ambilUangBalik", id, a.case_(id).Pengajuan.Versi)
}

// alone mematikan anggota tim dari uji lain, jadi yang berhak cuma yang disebut.
func alone(t *testing.T, keep ...*member) {
	t.Helper()
	ids := []string{}
	for _, a := range keep {
		ids = append(ids, a.me())
	}
	force(t, `UPDATE backoffice.members SET active = id = ANY($1::uuid[])`, ids)
}

// Uang balik: diajukan pelanggan, dicek dan diputuskan tim, baru dikirim. Tidak ada yang bisa melompat.
func TestRefundRequests(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	a.fresh()
	s := newShop(t, "kelontong", 1)
	other := newShop(t, "kelontong", 1)
	p := s.buy(wantPlan("tumbuh", 1))

	// Yang boleh cuma pemiliknya, dan alasannya harus cocok.
	want(t, "tagihan orang lain", other.do("POST", "~/billing/refunds", askFor(p.Id, "changed")), 404, "NOT_FOUND")
	want(t, "alasan alat buat paket", s.do("POST", "~/billing/refunds", askFor(p.Id, "damaged")), 400, "INVALID_INPUT")
	short := askFor(p.Id, "other")
	short["story"] = "rusak"
	want(t, "cerita kependekan", s.do("POST", "~/billing/refunds", short), 400, "INVALID_INPUT")
	saldo := askFor(p.Id, "changed")
	saldo["target"] = "balance"
	want(t, "saldo masih mati", s.do("POST", "~/billing/refunds", saldo), 400, "INVALID_INPUT")
	unpaid := s.bill(m{"kind": "addon", "addon": "brand_receipt", "count": 1})
	want(t, "belum dibayar", s.do("POST", "~/billing/refunds", askFor(unpaid.Id, "changed")), 422, "NOT_ALLOWED")
	for _, extra := range []string{"amount", "status", "answer"} {
		in := askFor(p.Id, "changed")
		in[extra] = "159000"
		want(t, "titip "+extra, s.do("POST", "~/billing/refunds", in), 400, "INVALID_INPUT")
	}

	// Ditekan berkali-kali bersamaan tetap satu pengajuan.
	c := s.client
	c.on = busy()
	together(4, func(int) *httptest.ResponseRecorder {
		return s.as(c, "POST", "~/billing/refunds", askFor(p.Id, "changed"))
	})
	is(t, "satu pengajuan", scalar[int](t, `SELECT count(*) FROM refund_requests WHERE invoice_id = $1`, p.Id), 1)
	x := s.returns().Items[0]
	id := x.Id.String()
	want(t, "pengajuan orang lain", other.do("POST", "~/billing/refunds/"+id+"/steps", m{"action": "cancel", "version": x.Version}), 404, "NOT_FOUND")

	// Server menilai dari catatannya, dan tim tetap yang memutuskan.
	open := a.case_(id)
	is(t, "usulan", open.Usulan.Hasil+" "+open.Usulan.Jumlah, "layak 159000")
	in := m{"apa": "setuju", "jumlah": "159000", "alasan": "Masih tiga hari", "cabut": true, "versi": open.Pengajuan.Versi}
	a.no("dilarang", "putuskanUangBalik", id, in)
	v := a.take(id).Versi
	a.no("sudah_berubah", "putuskanUangBalik", id, in)
	in["versi"], in["jumlah"] = v, "159001"
	a.no("isian_salah", "putuskanUangBalik", id, in)
	in["jumlah"], in["alasan"] = "159000", " "
	a.no("isian_salah", "putuskanUangBalik", id, in)
	is(t, "pelanggan lihat lagi dicek", s.returns().Items[0].Status, "checking")

	// Ditolak, minta cek ulang sekali, lalu yang kedua kalinya tidak bisa.
	is(t, "ditolak", a.decide(id, "tolak", "", "Belum cocok", false).Status, "ditolak")
	x = s.returns().Items[0]
	is(t, "alasannya sampai", string(x.Status)+" "+x.Answer, "refused Belum cocok")
	want(t, "alasan yang sama lagi", s.do("POST", "~/billing/refunds", askFor(p.Id, "changed")), 422, "NOT_ALLOWED")
	step := func(x contract.MoneyReturn, action, note string) *httptest.ResponseRecorder {
		return s.do("POST", "~/billing/refunds/"+x.Id.String()+"/steps", m{"action": action, "note": note, "target": "bank", "version": x.Version})
	}
	want(t, "cek ulang tanpa alasan", step(x, "again", ""), 400, "INVALID_INPUT")
	x = read[contract.MoneyReturns](t, step(x, "again", "Aku baru sehari pakai, cek lagi ya")).Items[0]
	is(t, "dicek lagi", string(x.Status)+" "+x.AgainNote[:7], "asked Aku bar")
	a.take(id)
	a.decide(id, "tolak", "", "Tetap belum", false)
	x = s.returns().Items[0]
	is(t, "sekali saja", x.CanAgain, false)
	want(t, "cek ulang kedua", step(x, "again", "Sekali lagi dong tolong"), 422, "NOT_ALLOWED")

	// Alasan lain: disetujui sebagian, dikirim, gagal, dibetulkan, dikirim lagi.
	x = s.asked(p.Id, "broken")
	id = x.Id.String()
	is(t, "usulan sisa hari", a.case_(id).Usulan.Hasil, "cek")
	a.take(id)
	ok := a.decide(id, "setuju", "50000", "Server mati dua hari", false)
	is(t, "disetujui", ok.Status, "disetujui")
	want(t, "udah nggak bisa dibatalin", step(s.returns().Items[0], "cancel", ""), 422, "NOT_ALLOWED")
	want(t, "tagihannya masih punya pengajuan", s.do("POST", "~/billing/refunds", askFor(p.Id, "other")), 422, "NOT_ALLOWED")
	a.no("dilarang", "batalkanTagihan", p.Id, "Lewat jalan lain", true)
	back := *ok.Balik_id
	a.no("dilarang", "kirimUangBalik", back, "Transfer BCA", "TRF-1")
	a.no("dilarang", "bukaRekening", id)
	want(t, "sandi salah", s.do("PUT", "~/billing/account", m{"bank": "BCA", "number": "1234567890", "holder": "Bu Uji", "password": "bukan sandinya"}), 400, "INVALID_INPUT")
	for _, bank := range []string{"", "Bank Karangan", "bca", "BCA ", "BANK INDONESIA", "BCA\n0000"} {
		want(t, "bank di luar daftar", s.do("PUT", "~/billing/account", m{"bank": bank, "number": "1234567890", "holder": "Bu Uji", "password": goodPass}), 400, "INVALID_INPUT")
	}
	is(t, "yang ditolak nggak tersimpan", scalar[int](t, `SELECT count(*) FROM payout_accounts WHERE tenant_id = $1`, s.tenant), 0)
	want(t, "nomor ngawur", s.do("PUT", "~/billing/account", m{"bank": "BCA", "number": "12ab", "holder": "Bu Uji", "password": goodPass}), 400, "INVALID_INPUT")
	s.account("1234-567-890")
	is(t, "cuma empat angka", s.returns().Account.Last4, "7890")
	if raw := s.do("GET", "~/billing/refunds", nil).Body.String(); strings.Contains(raw, "1234567890") {
		t.Error("nomor lengkapnya bocor ke layar")
	}
	is(t, "tidak tersimpan apa adanya", scalar[bool](t, `SELECT position('1234567890'::bytea in sealed) = 0 FROM payout_accounts WHERE tenant_id = $1`, s.tenant), true)
	a.no("dilarang", "kirimUangBalik", back, "Transfer BCA", "TRF-1")
	acc := got[struct{ Bank, Nomor, Pemilik, Jumlah string }](a, "bukaRekening", id)
	is(t, "dibuka buat kirim", acc.Nomor+" "+acc.Pemilik+" "+acc.Jumlah, "1234567890 Bu Uji 50000")
	is(t, "tercatat siapa yang buka", scalar[int](t, `SELECT count(*) FROM backoffice.log WHERE item = $1 AND action = 'buka'`, id), 1)
	is(t, "nomornya nggak ikut dicatat", scalar[int](t, `SELECT count(*) FROM backoffice.log l WHERE l::text LIKE '%1234567890%'`), 0)
	want(t, "ganti tujuan waktu lagi dikirim", step(s.returns().Items[0], "target", ""), 422, "NOT_ALLOWED")
	got[any](a, "kirimUangBalik", back, "Transfer BCA", "TRF-1")
	x = s.returns().Items[0]
	is(t, "terkirim", string(x.Status)+" "+x.Proof, "sent TRF-1")
	got[any](a, "ulangUangBalik", back)
	x = s.returns().Items[0]
	is(t, "gagal, nunggu dibetulin", string(x.Status)+" "+map[bool]string{true: "gagal", false: ""}[x.FailedAt != nil], "approved gagal")
	s.account("9998887776")
	a.no("dilarang", "bukaRekening", id) // yang diganti menunggu dulu
	force(t, `UPDATE payout_accounts SET ready_at = now() WHERE tenant_id = $1`, s.tenant)
	is(t, "nomor baru", got[struct{ Nomor string }](a, "bukaRekening", id).Nomor, "9998887776")
	got[any](a, "kirimUangBalik", back, "Transfer BCA", "TRF-2")
	is(t, "paketnya tetap", s.billing().Plan.Key, "tumbuh")

	// Yang dibatalkan pelanggannya sendiri.
	x = s.asked(p.Id, "other")
	is(t, "dibatalin", read[contract.MoneyReturns](t, step(x, "cancel", "")).Items[0].Status, "cancelled")
	a.no("dilarang", "ambilUangBalik", x.Id.String(), 2)
}

// Batas harinya dihitung dari catatan bayar, bukan dari cerita. Perpanjangan dan jatah yang sudah dipakai tidak masuk.
func TestRefundRules(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	hint := func(s shop, p uuid.UUID, reason string) string {
		t.Helper()
		x := s.asked(p, reason)
		u := a.case_(x.Id.String()).Usulan
		s.do("POST", "~/billing/refunds/"+x.Id.String()+"/steps", m{"action": "cancel", "version": x.Version})
		return u.Hasil + " " + u.Jumlah
	}
	s := newShop(t, "kelontong", 1)
	first := s.buy(wantPlan("mulai", 1))
	again := s.buy(wantPlan("mulai", 1))
	is(t, "pertama", hint(s, first.Id, "changed"), "layak 69000")
	is(t, "perpanjangan", hint(s, again.Id, "changed"), "tidak 0")
	force(t, `UPDATE billing_invoices SET paid_at = paid_at - interval '73 hours' WHERE id = $1`, first.Id)
	is(t, "lewat tiga hari", hint(s, first.Id, "changed"), "tidak 0")
	is(t, "nggak ada yang dobel", hint(s, first.Id, "double"), "tidak 0")
	is(t, "nggak ditahan", hint(s, first.Id, "held"), "tidak 0")
	is(t, "lainnya", hint(s, first.Id, "other"), "cek 0")

	seat := s.buy(m{"kind": "addon", "addon": "outlet1", "count": 1})
	is(t, "jatah belum dipakai", hint(s, seat.Id, "changed"), "layak 59000")
	s.do("POST", "~/outlets", m{"name": "Cabang dua"})
	is(t, "jatahnya kepakai", hint(s, seat.Id, "changed"), "tidak 0")

	design := s.buy(m{"kind": "addon", "addon": "brand_receipt", "count": 1})
	is(t, "desain belum dipakai", hint(s, design.Id, "changed"), "layak "+design.Total.String())
	force(t, `UPDATE businesses SET receipt_design = 'bold' WHERE tenant_id = $1`, s.tenant)
	is(t, "desainnya dipakai", hint(s, design.Id, "changed"), "tidak 0")

	// Batas per fitur dari admin mengalahkan yang umum.
	force(t, `UPDATE businesses SET receipt_design = 'standard' WHERE tenant_id = $1`, s.tenant)
	force(t, `UPDATE addon_versions SET refund_days = 0 WHERE sku = 'brand_receipt' AND is_current`)
	t.Cleanup(func() { force(t, `UPDATE addon_versions SET refund_days = NULL WHERE sku = 'brand_receipt'`) })
	is(t, "fitur yang nggak bisa balik", hint(s, design.Id, "changed"), "tidak 0")

	help := s.buy(m{"kind": "addon", "addon": "setup", "count": 2})
	is(t, "dua sesi belum jalan", hint(s, help.Id, "changed"), "layak "+help.Total.String())
	force(t, `UPDATE setup_sessions SET status = 'done', starts_at = now(), assignee_name = 'Uji' WHERE invoice_id = $1 AND number = 1`, help.Id)
	is(t, "sisa satu sesi", hint(s, help.Id, "changed"), "layak "+(help.Total/2).String())
	is(t, "belum tentu salah kami", hint(s, help.Id, "undelivered"), "cek "+(help.Total/2).String())
	x := s.asked(help.Id, "undelivered")
	a.fresh()
	a.take(x.Id.String())
	a.decide(x.Id.String(), "setuju", (help.Total / 2).String(), "Timnya nggak sempat", true)
	is(t, "sesi yang belum jalan ikut batal", scalar[string](t, `SELECT string_agg(status, ' ' ORDER BY number) FROM setup_sessions WHERE invoice_id = $1`, help.Id), "done cancelled")
}

// Yang besar perlu dua orang, dan yang mengirim bukan yang menyetujui.
func TestRefundTwoPeople(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	b, c := a.invite("utama"), a.invite("utama")
	role := got[struct{ Item struct{ ID string } }](a, "simpan", "peran", nil, m{"nama": "Pengecek Tagihan", "keterangan": "Cuma ngecek", "hak": m{"tagihan": "ubah"}, "khusus": []string{}}).Item.ID
	clerk, finance := a.invite(role), a.invite("keuangan")
	alone(t, a, b, c, clerk, finance)
	for _, x := range []*member{a, b, c, clerk, finance} {
		x.fresh()
	}
	s := newShop(t, "kelontong", 1)
	s.account("1234567890")
	p := s.buy(wantPlan("tumbuh", 6))
	x := s.asked(p.Id, "changed")
	id, total := x.Id.String(), p.Total.String()
	clerk.take(id)
	clerk.no("tidak_diizinkan", "putuskanUangBalik", id, m{"apa": "setuju", "jumlah": total, "alasan": "x", "versi": 2})
	clerk.no("tidak_diizinkan", "bukaRekening", id)
	clerk.no("tidak_diizinkan", "batalkanTagihan", p.Id, "Lewat belakang", true)
	// Keuangan boleh memutuskan, tapi yang besar tetap nggak bisa diloloskan sendirian.
	is(t, "keuangan nunggu orang kedua", finance.decide(id, "setuju", total, "Usul keuangan", true).Status, "kedua")
	finance.no("dilarang", "putuskanUangBalik", id, m{"apa": "setuju", "versi": finance.case_(id).Pengajuan.Versi})
	is(t, "uangnya masih di sini", scalar[int](t, `SELECT count(*) FROM billing_refunds WHERE invoice_id = $1`, p.Id), 0)
	is(t, "dibalikin ke pengecek", b.decide(id, "kembali", "", "Dari awal lagi", false).Status, "dicek")
	is(t, "nunggu orang kedua", a.decide(id, "setuju", total, "Masih baru", true).Status, "kedua")
	is(t, "uangnya belum balik", scalar[int](t, `SELECT count(*) FROM billing_refunds WHERE invoice_id = $1`, p.Id), 0)
	is(t, "pelanggan tetap lihat dicek", s.returns().Items[0].Status, "checking")
	v := a.case_(id).Pengajuan.Versi
	a.no("dilarang", "putuskanUangBalik", id, m{"apa": "setuju", "versi": v})
	is(t, "diminta cek lagi", b.decide(id, "kembali", "", "Jumlahnya cek lagi", false).Status, "dicek")
	a.decide(id, "setuju", total, "Udah dicek", true)
	v = a.case_(id).Pengajuan.Versi
	// Dua orang menekan bersamaan: cuma satu yang jadi.
	together(2, func(i int) *httptest.ResponseRecorder {
		[]*member{b, c}[i].call("putuskanUangBalik", id, m{"apa": "setuju", "versi": v})
		return httptest.NewRecorder()
	})
	is(t, "sekali", scalar[int](t, `SELECT count(*) FROM billing_refunds WHERE invoice_id = $1`, p.Id), 1)
	is(t, "ditutup", s.payment(p.Id).Status, "refunded")
	d := a.case_(id).Pengajuan
	a.no("dilarang", "bukaRekening", id)
	second, sender := b, c
	if scalar[string](t, `SELECT second_by::text FROM refund_requests WHERE id = $1`, x.Id) == c.me() {
		second, sender = c, b
	}
	second.no("dilarang", "bukaRekening", id)
	got[any](sender, "bukaRekening", id)
	second.no("dilarang", "kirimUangBalik", *d.Balik_id, "Transfer", "T-1")
	got[any](sender, "kirimUangBalik", *d.Balik_id, "Transfer", "T-1")

	// Kalau di tim memang cuma ada satu orang yang berhak, dia boleh sendiri dan tercatat begitu.
	alone(t, a, clerk)
	y := newShop(t, "kelontong", 1)
	y.account("1234567890")
	q := y.buy(wantPlan("tumbuh", 6))
	z := y.asked(q.Id, "changed").Id.String()
	a.take(z)
	one := a.decide(z, "setuju", q.Total.String(), "Sendirian", true)
	is(t, "sendirian", one.Status+map[bool]string{true: " sendiri", false: ""}[one.Sendiri], "disetujui sendiri")
	got[any](a, "bukaRekening", z)
	got[any](a, "kirimUangBalik", *one.Balik_id, "Transfer", "T-2")
}

func (a *member) setting(id, value string) {
	a.t.Helper()
	got[any](a, "simpan", "sistem", id, m{"nilai": value}, m{"alasan": "uji"})
}

// Saldo cuma dari uang balik, bukunya selalu cocok, dan tidak pernah bisa dipakai dua kali.
func TestBalance(t *testing.T) {
	o := newOffice(t)
	a := o.main()
	alone(t, a)
	a.fresh()
	s := newShop(t, "kelontong", 1)
	p := s.buy(wantPlan("tumbuh", 1))
	a.setting("saldo_nyala", "ya")
	book := func(name string, amount string) {
		t.Helper()
		r := s.returns()
		is(t, name, r.Balance, amount)
		is(t, name+", bukunya cocok", scalar[string](t, `SELECT coalesce(sum(amount), 0)::text FROM balance_entries WHERE tenant_id = $1`, s.tenant), amount)
	}
	in := askFor(p.Id, "changed")
	in["target"] = "balance"
	x := read[contract.MoneyReturns](t, s.do("POST", "~/billing/refunds", in)).Items[0]
	book("belum disetujui", "0")
	a.take(x.Id.String())
	ok := a.decide(x.Id.String(), "setuju", "159000", "Masih baru", true)
	is(t, "langsung terkirim", ok.Status, "dikirim")
	book("masuk", "159000")
	a.no("dilarang", "ulangUangBalik", *ok.Balik_id)
	a.no("dilarang", "kirimUangBalik", *ok.Balik_id, "Transfer", "X")

	// Dipakai bayar: harus cukup buat semuanya, dan dua layar tidak bisa memotong dua kali.
	big := s.bill(wantPlan("tumbuh", 6))
	want(t, "saldonya kurang", s.do("POST", "~/billing/payments/"+big.Id.String()+"/balance", m{"expected_total": big.Total}), 422, "NOT_ALLOWED")
	s.do("POST", "~/billing/payments/"+big.Id.String()+"/cancel", nil)
	b := s.bill(wantPlan("mulai", 1))
	path := "~/billing/payments/" + b.Id.String() + "/balance"
	want(t, "harga lain", s.do("POST", path, m{"expected_total": "1"}), 409, "PRICE_CHANGED")
	want(t, "tagihan orang", newShop(t, "kelontong", 1).do("POST", path, m{"expected_total": b.Total}), 404, "NOT_FOUND")
	c := s.client
	c.on = busy()
	together(4, func(int) *httptest.ResponseRecorder { return s.as(c, "POST", path, m{"expected_total": b.Total}) })
	is(t, "lunas dari saldo", string(s.payment(b.Id).Status)+" "+*s.payment(b.Id).Method+" "+s.billing().Plan.Key, "paid saldo mulai")
	book("terpotong sekali", "90000")
	is(t, "masanya satu", scalar[int](t, `SELECT count(*) FROM subscriptions WHERE invoice_id = $1`, b.Id), 1)

	// Dicairkan: ditahan dulu, yang batal dan gagal balik lagi.
	draw := func(amount, pass string) *httptest.ResponseRecorder {
		return s.do("POST", "~/billing/withdrawals", m{"amount": amount, "password": pass})
	}
	want(t, "belum ada rekening", draw("50000", goodPass), 422, "NOT_ALLOWED")
	s.account("1234567890")
	want(t, "sandi salah", draw("50000", "bukan sandinya"), 400, "INVALID_INPUT")
	want(t, "lebih dari isinya", draw("90001", goodPass), 400, "INVALID_INPUT")
	want(t, "terlalu kecil", draw("9999", goodPass), 400, "INVALID_INPUT")
	want(t, "minus", draw("-5", goodPass), 400, "INVALID_INPUT")
	codes := together(3, func(int) *httptest.ResponseRecorder {
		return s.as(c, "POST", "~/billing/withdrawals", m{"amount": "60000", "password": goodPass})
	})
	won := 0
	for _, w := range codes {
		if w.Code == 201 {
			won++
		}
	}
	is(t, "satu pencairan", won, 1)
	book("ditahan", "30000")
	w := s.returns().Withdrawals[0]
	want(t, "pencairan orang", newShop(t, "kelontong", 1).do("POST", "~/billing/withdrawals/"+w.Id.String()+"/cancel", nil), 404, "NOT_FOUND")
	read[contract.MoneyReturns](t, s.do("POST", "~/billing/withdrawals/"+w.Id.String()+"/cancel", nil))
	want(t, "dibatalin dua kali", s.do("POST", "~/billing/withdrawals/"+w.Id.String()+"/cancel", nil), 422, "NOT_ALLOWED")
	book("dibatalin", "90000")

	read[contract.MoneyReturns](t, draw("90000", goodPass))
	id := s.returns().Withdrawals[0].Id.String()
	a.no("dilarang", "kirimPencairan", id, m{"cara": "Transfer", "bukti": "C-1", "versi": 1})
	a.no("dilarang", "bukaRekening", id)
	got[any](a, "putuskanPencairan", id, m{"setuju": true, "versi": 1})
	want(t, "udah disetujui", s.do("POST", "~/billing/withdrawals/"+id+"/cancel", nil), 422, "NOT_ALLOWED")
	is(t, "nomornya", got[struct{ Nomor string }](a, "bukaRekening", id).Nomor, "1234567890")
	a.no("isian_salah", "kirimPencairan", id, m{"cara": "Transfer", "bukti": " ", "versi": 2})
	got[any](a, "kirimPencairan", id, m{"cara": "Transfer", "bukti": "C-1", "versi": 2})
	a.no("sudah_berubah", "kirimPencairan", id, m{"cara": "Transfer", "bukti": "C-2", "versi": 2})
	book("terkirim", "0")
	got[any](a, "gagalPencairan", id, "Rekeningnya tutup", 3)
	a.no("dilarang", "gagalPencairan", id, "Lagi", 4)
	book("balik lagi", "90000")
	a.no("dilarang", "hapusUsaha", s.tenant, "Minta dihapus")
	is(t, "tim lihat totalnya", got[struct{ Total_saldo string }](a, "daftarPencairan").Total_saldo >= "90000", true)

	// Ditutup lagi: tidak bisa nambah, tapi isinya tetap punya pelanggan.
	a.setting("saldo_nyala", "tidak")
	in = askFor(b.Id, "other")
	in["target"] = "balance"
	want(t, "nggak bisa nambah", s.do("POST", "~/billing/refunds", in), 400, "INVALID_INPUT")
	read[contract.MoneyReturns](t, draw("90000", goodPass))
	book("tetap bisa cair", "0")
	read[contract.MoneyReturns](t, s.do("POST", "~/billing/refunds", askFor(b.Id, "other")))

	// Lapisan database: tidak ada peran yang bisa menulis saldo atau persetujuan sendiri.
	ctx := context.Background()
	tenant := s.tenant.String()
	for name, sql := range map[string]string{
		"isi saldo":        `UPDATE balances SET amount = 5000000 WHERE tenant_id = '` + tenant + `'`,
		"baris karangan":   `INSERT INTO balance_entries (tenant_id, kind, amount, ref, note) VALUES ('` + tenant + `', 'refund', 5000000, gen_random_uuid(), 'x')`,
		"baris yang sama":  `INSERT INTO balance_entries (tenant_id, kind, amount, ref, note) VALUES ('` + tenant + `', 'refund', 159000, '` + *ok.Balik_id + `', 'x')`,
		"balik karangan":   `INSERT INTO balance_entries (tenant_id, kind, amount, ref, note) SELECT tenant_id, 'back', amount, id, 'x' FROM withdrawals WHERE tenant_id = '` + tenant + `' AND status = 'asked'`,
		"ubah buku":        `UPDATE balance_entries SET amount = 1 WHERE tenant_id = '` + tenant + `'`,
		"hapus buku":       `DELETE FROM balance_entries WHERE tenant_id = '` + tenant + `'`,
		"setujui sendiri":  `UPDATE refund_requests SET status = 'approved' WHERE tenant_id = '` + tenant + `' AND status = 'asked'`,
		"jumlah sendiri":   `UPDATE refund_requests SET amount = 1 WHERE tenant_id = '` + tenant + `'`,
		"cair disetujui":   `UPDATE withdrawals SET status = 'approved' WHERE tenant_id = '` + tenant + `' AND status = 'asked'`,
		"cair jumlah lain": `UPDATE withdrawals SET amount = 1 WHERE tenant_id = '` + tenant + `'`,
		"lunas karangan":   `INSERT INTO billing_events (provider, fingerprint, order_ref, invoice_id, provider_status, status, amount, outcome, note, cost, cost_exact) VALUES ('saldo', 'x', 'x', '` + big.Id.String() + `', 'paid', 'paid', ` + big.Total.String() + `, 'accepted', '', 0, false)`,
	} {
		for _, role := range []string{"bantu_app", "bantu_billing"} {
			err := pgx.BeginFunc(ctx, runtime, func(tx pgx.Tx) error {
				if _, err := tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true)`, tenant); err != nil {
					return err
				}
				if role == "bantu_billing" {
					if _, err := tx.Exec(ctx, `SET LOCAL ROLE bantu_billing`); err != nil {
						return err
					}
				}
				tag, err := tx.Exec(ctx, sql)
				if err == nil && tag.RowsAffected() == 0 {
					return pgx.ErrNoRows
				}
				return err
			})
			if err == nil {
				t.Error(role, "bisa", name)
			}
		}
	}
	book("tetap utuh", "0")
}

// Ringkasan AI: disimpan sekali, dibatasi sehari, dan tidak pernah memutuskan.
func TestRefundSummaryIsOnlyHelp(t *testing.T) {
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls++
		_ = json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"content": `{"ringkas":"Baru bayar dan minta balik.","mendukung":["Masih dalam batas hari"],"perlu_dicek":[],"tanya":[],"saran":"layak"}`}}}})
	}))
	defer srv.Close()
	o := newOffice(t)
	a := o.main()
	a.fresh()
	s := newShop(t, "kelontong", 1)
	id := s.asked(s.buy(wantPlan("tumbuh", 1)).Id, "changed").Id.String()
	type opened struct {
		Pengajuan    backCase
		Bisa_ringkas bool
		Ringkasan    *struct {
			Ringkas, Saran, Sidik string
			Basi                  bool
		}
	}
	a.no("dilarang", "ringkasUangBalik", id)
	o.svc.AI = ai.NewClient(srv.URL, "kunci")
	a.setting("balik_ai", "tidak")
	is(t, "dimatikan", got[opened](a, "bukaUangBalik", id).Bisa_ringkas, false)
	a.no("dilarang", "ringkasUangBalik", id)
	a.setting("balik_ai", "ya")
	a.setting("balik_ai_batas", "0")
	a.no("dilarang", "ringkasUangBalik", id)
	a.setting("balik_ai_batas", "50")
	x := got[opened](a, "ringkasUangBalik", id)
	is(t, "ringkasannya", []any{x.Ringkasan.Ringkas, x.Ringkasan.Saran, x.Ringkasan.Basi, x.Ringkasan.Sidik, x.Bisa_ringkas}, []any{"Baru bayar dan minta balik.", "layak", false, "", false})
	is(t, "nggak memutuskan apa pun", x.Pengajuan.Status, "diajukan")
	got[opened](a, "ringkasUangBalik", id)
	is(t, "dipakai lagi", calls, 1)
	force(t, `UPDATE refund_requests SET story = 'Ceritanya sekarang beda' WHERE id = $1`, id)
	is(t, "basi kalau berubah", got[opened](a, "bukaUangBalik", id).Ringkasan.Basi, true)
	got[opened](a, "ringkasUangBalik", id)
	is(t, "dibikin ulang", calls, 2)
	a.take(id)
	a.decide(id, "tolak", "", "Udah dibahas", false)
	force(t, `UPDATE refund_requests SET story = 'Beda lagi' WHERE id = $1`, id)
	a.no("dilarang", "ringkasUangBalik", id)
}
