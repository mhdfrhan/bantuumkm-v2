//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/contract"
	nt "bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/storefront"
)

// postman meniru penyedia notifikasi: mencatat semuanya, dan bisa dibuat mati.
type postman struct {
	sync.Mutex
	fail error
	got  map[string][]nt.Push
}

func (p *postman) Send(_ context.Context, _, token string, x nt.Push) error {
	p.Lock()
	defer p.Unlock()
	if p.fail != nil {
		return p.fail
	}
	if p.got == nil {
		p.got = map[string][]nt.Push{}
	}
	p.got[token] = append(p.got[token], x)
	return nil
}

func (p *postman) count(token string) int { p.Lock(); defer p.Unlock(); return len(p.got[token]) }

var noon = func() time.Time { return dayAt(12) }

// dayAt adalah jam itu hari ini di cabangnya, jadi uji ini hasilnya sama kapan pun dijalankan.
func dayAt(hour int) time.Time {
	zone, _ := time.LoadLocation("Asia/Makassar")
	n := time.Now().In(zone)
	return time.Date(n.Year(), n.Month(), n.Day(), hour, 5, 0, 0, zone)
}

type news struct {
	shop
	push *postman
	svc  nt.Service
}

func newNews(t *testing.T, s shop) news {
	t.Helper()
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=4")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(d.Close)
	p := &postman{}
	return news{s, p, nt.Service{DB: d, Box: box, Send: p, Now: noon, Peeks: storefront.Service{Box: box}.Peeks()}}
}

func (n news) sweep(at time.Time) {
	n.t.Helper()
	if err := n.svc.SweepTenant(context.Background(), n.tenant, at); err != nil {
		n.t.Fatal(err)
	}
}

func (n news) deliver() {
	n.t.Helper()
	// Umurnya dihitung dari jam pura-puranya, jadi yang baru dibuat tetap baru.
	admin.Exec(context.Background(), `UPDATE identity.push_outbox SET created_at = $1, next_at = now() WHERE state = 'waiting'`, n.svc.Now())
	if err := n.svc.Deliver(context.Background()); err != nil {
		n.t.Fatal(err)
	}
}

func (n news) inbox(c client) contract.NotificationPage {
	n.t.Helper()
	return read[contract.NotificationPage](n.t, n.as(c, "GET", "~/notifications", nil))
}

func (n news) kinds(c client) string {
	n.t.Helper()
	out := []string{}
	for _, x := range n.inbox(c).Items {
		out = append(out, x.Kind)
	}
	slices.Sort(out)
	return strings.Join(slices.Compact(out), " ")
}

func (n news) register(c client, token string) {
	n.t.Helper()
	if w := c.do("PUT", "/v1/me/push-device", fmt.Sprintf(`{"token":%q}`, token)); w.Code != 204 {
		n.t.Fatal(w.Code, w.Body)
	}
}

// ending membuat masa cobanya tinggal sehari lebih.
func (n news) ending() {
	left := scalar[int](n.t, `SELECT floor(extract(epoch FROM end_at - now()) / 86400)::int FROM subscriptions WHERE tenant_id = $1`, n.tenant)
	n.later(n.t, left-1)
}

func valueOf(x contract.NotificationItem, label string) string {
	for _, d := range x.Details {
		if d.Label == label {
			return d.Value
		}
	}
	return ""
}

// expense mencatat pengeluaran besar, kejadian yang cuma sampai ke pemilik.
func (n news) expense(c client, amount string) {
	n.t.Helper()
	read[contract.Expense](n.t, n.as(c, "POST", "/expenses", m{"description": "Servis kulkas", "category": "Lainnya", "amount": amount, "method": "transfer"}))
}

// Uji 1: tiap peran cuma menerima yang ada di tabel, di cabangnya sendiri.
func TestNotifyFollowsPermissions(t *testing.T) {
	c := newCrew(t)
	n := newNews(t, c.shop)
	stock := n.hire(t, "Sari", n.role(t, "inventory"), n.outlets[0])
	n.open("10000")
	p := n.add("Kopi", "pcs", "5000", "5", m{"low_stock": "5"})

	// Kasir menutup laci dengan selisih, dan mengembalikan barang.
	sale := n.sold(sell(cart(line(p, 0, "1", nil)), "cash", "5000", nil))
	if w := n.as(c.manager.client, "POST", "/sales/"+sale.Sale.Id.String()+"/returns", m{"lines": []m{{"line": 0, "quantity": "1"}}, "reason": "Salah ambil", "sellable": true}); w.Code >= 300 {
		t.Fatal(w.Code, w.Body)
	}
	read[contract.Shift](t, n.as(c.rina.client, "POST", "/shifts/close", m{"counted": "9000", "reason": "Kembalian salah"}))
	n.expense(c.manager.client, "499999")
	is(t, "di bawah batas tidak dikabari", strings.Contains(n.kinds(n.client), nt.BigExpense), false)
	n.expense(c.manager.client, "500000")
	read[contract.AttendanceRecord](t, c.as(c.rina.client, "POST", "~/attendance/leave", m{"kind": "leave", "day": time.Now().Format("2006-01-02"), "reason": "Ada keperluan keluarga"}))
	n.ending()
	n.sweep(noon())

	is(t, "pemilik", n.kinds(n.client), "biaya_besar izin_minta kas_selisih nota_batal paket_habis stok_menipis")
	is(t, "manajer, tanpa kejadian yang dia buat sendiri", n.kinds(c.manager.client), "izin_minta kas_selisih stok_menipis")
	is(t, "staf stok", n.kinds(stock.client), "stok_menipis")
	is(t, "kasir yang menutup laci", n.kinds(c.rina.client), "")
	is(t, "kasir cabang lain", n.kinds(c.budi.client), "")

	// Izinnya dijawab, dan cuma yang meminta yang tahu.
	leave := c.month(c.manager.client).Records[0]
	if w := c.as(c.manager.client, "POST", "~/attendance/"+leave.Id.String()+"/decision", m{"approve": true}); w.Code >= 300 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "yang izinnya dijawab", n.kinds(c.rina.client), "izin_dijawab")
	is(t, "bukan urusan kasir lain", n.kinds(c.budi.client), "")

	x := n.inbox(n.client)
	i := slices.IndexFunc(x.Items, func(x contract.NotificationItem) bool { return x.Kind == nt.CashGap })
	is(t, "selisihnya", row(x.Items[i].Title, valueOf(x.Items[i], "Harusnya"), valueOf(x.Items[i], "Dihitung"), valueOf(x.Items[i], "Kasir")), row("Uang laci kurang Rp1.000", "Rp10.000", "Rp9.000", "Rina"))

	// Menu yang dimatikan ikut menyembunyikan riwayatnya.
	if w := n.do("PUT", "~/modules/absensi", m{"enabled": false}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "absensi dimatikan", strings.Contains(n.kinds(n.client), "izin"), false)
}

// Peran buatan sendiri ikut aturan yang sama, dan total uangnya tetap butuh izin uang.
func TestNotifyCustomRoleAndMoney(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 5))
	make := func(name, specials string) worker {
		id := read[contract.Created](t, n.post("/roles", fmt.Sprintf(`{"name":%q,"description":"","modules":{"laporan":"view"},"specials":[%s],"max_discount_pct":0}`, name, specials))).Id
		return n.hire(t, name, id, n.outlets[0])
	}
	blind, sees := make("Tanpa uang", ""), make("Lihat uang", `"revenue"`)
	n.open("0")
	p := n.add("Teh", "pcs", "5000", "50", nil)
	n.sold(sell(cart(line(p, 0, "2", nil)), "cash", "10000", nil))
	n.sweep(dayAt(19))
	is(t, "belum jam delapan malam", n.kinds(blind.client), "")
	n.sweep(dayAt(20))
	n.sweep(dayAt(21))
	a, b := n.inbox(blind.client), n.inbox(sees.client)
	is(t, "satu ringkasan sehari", row(len(a.Items), len(b.Items), a.Items[0].Kind, valueOf(a.Items[0], "Jumlah nota")), row(1, 1, nt.DayDone, 1))
	is(t, "uangnya", row(valueOf(a.Items[0], "Uang masuk"), valueOf(b.Items[0], "Uang masuk")), row("", "Rp10.000"))
	raw, _ := json.Marshal(a)
	is(t, "tidak bocor lewat jalan lain", strings.Contains(string(raw), "10.000"), false)
}

// Uji 2: usaha lain dan orang lain tidak bisa membaca, menandai, atau mendaftar.
func TestNotifyStaysMine(t *testing.T) {
	n, other := newNews(t, newShop(t, "kelontong", 2)), newShop(t, "kelontong", 1)
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	n.open("0")
	n.expense(mira.client, "900000")
	x := n.inbox(n.client)
	is(t, "punya pemilik", row(x.Unread, x.Items[0].Kind), row(len(x.Items), nt.BigExpense))
	id := x.Items[0].Id
	place := read[contract.NotificationPlace](t, n.client.do("GET", "/v1/me/notifications/"+id.String(), ""))
	is(t, "tempat kejadiannya", row(place.TenantId, *place.BusinessId, *place.OutletId), row(n.tenant, n.owner.business, n.outlets[0]))
	for name, c := range map[string]client{"usaha lain": other.client, "manajernya sendiri": mira.client} {
		want(t, name+" mencari nomornya", c.do("GET", "/v1/me/notifications/"+id.String(), ""), 404, "NOT_FOUND")
	}
	want(t, "usaha lain membaca", n.as(other.client, "GET", "~/notifications", nil), 404, "NOT_FOUND")
	want(t, "usaha lain menandai", n.as(other.client, "POST", "~/notifications/read", m{"ids": []uuid.UUID{id}}), 404, "NOT_FOUND")
	read[contract.UnreadCount](t, other.do("POST", "~/notifications/read", m{"ids": []uuid.UUID{id}}))
	read[contract.UnreadCount](t, n.as(mira.client, "POST", "~/notifications/read", m{"ids": []uuid.UUID{id}, "until": "2099-01-01T00:00:00Z"}))
	is(t, "tetap belum dibaca", n.inbox(n.client).Unread, x.Unread)
	want(t, "manajer mengubah batasnya", n.as(mira.client, "PUT", "~/notification-settings", m{"muted": []string{}, "big_expense": "1"}), 403, "FORBIDDEN")
	want(t, "jenis yang bukan jatahnya", n.as(mira.client, "PUT", "~/notification-settings", m{"muted": []string{"biaya_besar"}}), 400, "INVALID_INPUT")
	is(t, "sekali tandai semua", read[contract.UnreadCount](t, n.do("POST", "~/notifications/read", m{"until": x.Items[0].CreatedAt})).Unread, 0)

	// Database sendiri yang menahan, bukan cuma kodenya.
	ctx := context.Background()
	tx, err := runtime.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	var me uuid.UUID
	admin.QueryRow(ctx, `SELECT id FROM identity.users WHERE phone_e164 = $1`, mira.phone).Scan(&me)
	tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true), set_config('app.user_id', $2, true)`, n.tenant.String(), me.String())
	var seen int
	tx.QueryRow(ctx, `SELECT count(*) FROM notification_recipients WHERE user_id <> $1`, me).Scan(&seen)
	tag, err := tx.Exec(ctx, `UPDATE notification_recipients SET read_at = NULL WHERE user_id <> $1`, me)
	is(t, "baris orang lain di database", row(seen, tag.RowsAffected(), err), row(0, 0, nil))
}

// Uji 3, 4, 7: yang izinnya dicabut, keluar, atau dikeluarkan langsung berhenti menerima, dan isinya tidak memuat uang atau nama.
func TestPushStopsWithAccess(t *testing.T) {
	c := newCrew(t)
	n := newNews(t, c.shop)
	n.register(n.client, "token-pemilik")
	n.register(c.manager.client, "token-manajer")
	n.open("10000")
	gap := func(reason string) {
		read[contract.Shift](t, n.as(c.rina.client, "POST", "/shifts/close", m{"counted": "9000", "reason": reason}))
		read[contract.Shift](t, n.as(c.rina.client, "POST", "/shifts", m{"opening_cash": "10000"}))
	}
	gap("satu")
	n.deliver()
	is(t, "dua-duanya dapat", row(n.push.count("token-pemilik"), n.push.count("token-manajer")), "1 1")
	for _, x := range n.push.got["token-pemilik"] {
		if s := fmt.Sprint(x.Title, x.Body, x.Kind); strings.ContainsAny(s, "0123456789") || strings.Contains(s, "Rina") || strings.Contains(s, "Rp") {
			t.Error("isi kiriman memuat uang atau nama:", s)
		}
	}

	// Izinnya dicabut sesudah antreannya ditulis.
	gap("dua")
	s := n.staff(t, c.manager.id)
	if w := n.owner.do("PUT", n.owner.at("/staff/%s/role", c.manager.id), fmt.Sprintf(`{"role_id":%q,"expected_version":%d}`, n.role(t, "inventory"), s.Version)); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	n.deliver()
	is(t, "yang dicabut tidak dikirimi", row(n.push.count("token-pemilik"), n.push.count("token-manajer")), "2 1")
	is(t, "riwayat lamanya ikut tertutup", n.kinds(c.manager.client), "")

	// Dikeluarkan dari usaha.
	s = n.staff(t, c.manager.id)
	n.owner.do("PATCH", n.owner.at("/staff/%s", c.manager.id), updateBody(s, n.outlets[0], false))
	is(t, "perangkatnya dibuang", scalar[int](t, `SELECT count(*) FROM identity.push_devices d JOIN identity.users u ON u.id = d.user_id WHERE u.phone_e164 = $1`, c.manager.phone), 0)

	// Keluar dari akun.
	gap("tiga")
	if w := n.client.do("POST", "/v1/auth/logout", ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	n.deliver()
	is(t, "sesudah keluar", n.push.count("token-pemilik"), 2)
	is(t, "antreannya ikut hilang", scalar[int](t, `SELECT count(*) FROM identity.push_outbox WHERE tenant_id = $1 AND state = 'waiting'`, n.tenant), 0)
}

// Satu token satu orang, juga di HP yang dipakai bergantian.
func TestPushDeviceMoves(t *testing.T) {
	n, other := newNews(t, newShop(t, "kelontong", 2)), newShop(t, "kelontong", 1)
	n.register(n.client, "token-satu-hp")
	n.register(other.client, "token-satu-hp")
	is(t, "pindah, bukan dobel", scalar[string](t, `SELECT string_agg(u.phone_e164, ',') FROM identity.push_devices d JOIN identity.users u ON u.id = d.user_id WHERE d.sealed_token IS NOT NULL AND u.phone_e164 = ANY($1)`, []string{n.phone, other.phone}), other.phone)
	is(t, "tokennya terkunci", scalar[int](t, `SELECT count(*) FROM identity.push_devices WHERE position('token-satu-hp'::bytea IN sealed_token) > 0`), 0)
	is(t, "perangkat pemilik lama", read[contract.NotificationSettings](t, n.do("GET", "~/notification-settings", nil)).ThisDevice, false)
	want(t, "tanpa cookie perangkat", client{ip: newIP(), csrf: n.csrf, cookie: "__Host-bantu_session=" + cookieValue(n.client, "__Host-bantu_session")}.do("PUT", "/v1/me/push-device", `{"token":"token-orang-lain"}`), 403, "FORBIDDEN")

	// HP yang ditinggal petugasnya berhenti menerima kabarnya.
	p := newApp("HP Kasir").login(t, n.phone, goodPass)
	if w := p.do("PUT", "/v1/me/push-device", m{"token": "token-hp-kasir"}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := p.do("PUT", "/v1/auth/pin", m{"pin": pin}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	if w := p.do("POST", "/v1/auth/lock", nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "sesudah dikunci", scalar[int](t, `SELECT count(*) FROM identity.push_devices d JOIN identity.users u ON u.id = d.user_id WHERE u.phone_e164 = $1`, n.phone), 0)
}

// Uji 5: kejadian yang sama cuma satu, juga waktu dikirim bersamaan dan diperiksa berkali-kali.
func TestNotifyOnce(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	n.add("Gula", "kg", "15000", "2", m{"low_stock": "5"})
	n.add("Garam", "kg", "5000", "1", m{"low_stock": "5"})
	n.ending()
	c := mira.client
	c.on, c.key = busy(), uuid.NewString()
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			n.as(c, "POST", "/expenses", m{"description": "Sewa", "category": "", "amount": "2000000", "method": "transfer"})
		})
		wg.Go(func() {
			if err := n.svc.SweepTenant(context.Background(), n.tenant, noon()); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	count := func(kind string) int {
		return scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = $2`, n.tenant, kind)
	}
	is(t, "satu per kejadian", row(count(nt.BigExpense), count(nt.LowStock), count(nt.PlanEnding)), "1 1 1")
	x := n.inbox(mira.client)
	is(t, "digabung", row(x.Items[0].Title, valueOf(x.Items[0], "Paling sedikit")), row("2 barang mau habis", "Garam, sisa 1 kg"))

	// Diisi lagi lalu habis lagi: dikabari lagi.
	admin.Exec(context.Background(), `UPDATE products SET low_stock = 1 WHERE tenant_id = $1 AND name = 'Gula'`, n.tenant)
	n.sweep(noon())
	admin.Exec(context.Background(), `UPDATE products SET low_stock = 5 WHERE tenant_id = $1 AND name = 'Gula'`, n.tenant)
	n.sweep(noon())
	n.sweep(noon())
	is(t, "habis lagi", count(nt.LowStock), 2)
}

// Uji 6: penyedianya mati, jualan jalan terus, dan kirimannya menyusul.
func TestPushProviderDown(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	n.register(n.client, "token-down")
	n.push.fail = errors.New("penyedianya mati")
	n.expense(mira.client, "700000")
	n.deliver()
	state := func() string {
		return scalar[string](t, `SELECT string_agg(state || coalesce(':' || why, ''), ',' ORDER BY id) FROM identity.push_outbox WHERE tenant_id = $1`, n.tenant)
	}
	is(t, "menunggu dicoba lagi", row(state(), scalar[bool](t, `SELECT next_at > now() + interval '20 seconds' FROM identity.push_outbox WHERE tenant_id = $1`, n.tenant), n.inbox(n.client).Unread), row("waiting", true, 1))
	n.push.fail = nil
	n.deliver()
	is(t, "menyusul", row(state(), n.push.count("token-down")), "sent 1")

	// Yang sudah basi, jam tenang, digabung, dan dimatikan tidak dikirim, tapi tetap ada di riwayat.
	n.expense(mira.client, "700001")
	n.deliver()
	n.svc.Now = func() time.Time { return dayAt(23) }
	n.expense(mira.client, "700002")
	n.deliver()
	n.svc.Now = noon
	n.expense(mira.client, "700003")
	admin.Exec(context.Background(), `UPDATE identity.push_outbox SET created_at = $1 WHERE state = 'waiting'`, noon().Add(-2*time.Hour))
	n.svc.Deliver(context.Background())
	set := read[contract.NotificationSettings](t, n.do("PUT", "~/notification-settings", m{"muted": []string{"biaya_besar"}, "big_expense": "800000"}))
	is(t, "pilihannya tersimpan", row(set.BigExpense, set.ThisDevice, set.Items[slices.IndexFunc(set.Items, func(x contract.NotificationChoice) bool { return x.Kind == "biaya_besar" })].On), "800000 true false")
	n.expense(mira.client, "700004")
	n.expense(mira.client, "800000")
	n.deliver()
	is(t, "yang ditahan", state(), "sent,dropped:digabung,dropped:jam_tenang,dropped:basi")
	is(t, "riwayatnya lengkap", len(n.inbox(n.client).Items), 5)

	// Penyedia bilang perangkatnya sudah hilang.
	n.do("PUT", "~/notification-settings", m{"muted": []string{}})
	n.push.fail = nt.ErrGone
	admin.Exec(context.Background(), `UPDATE identity.push_outbox SET done_at = now() - interval '1 hour' WHERE tenant_id = $1 AND state = 'sent'`, n.tenant)
	n.expense(mira.client, "900000")
	n.deliver()
	is(t, "tokennya dibuang", scalar[int](t, `SELECT count(*) FROM identity.push_devices d JOIN identity.users u ON u.id = d.user_id WHERE u.phone_e164 = $1`, n.phone), 0)
}

func TestPushDailyLimit(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	n.register(n.client, "token-limit")
	for i := range 23 {
		n.expense(mira.client, fmt.Sprint(600000+i))
		n.deliver()
		// Dianggap jenis lain, supaya yang menahan batas hariannya dan bukan penggabungan sepuluh menit. Jam 1 bisa belum lewat kalau ujinya jalan tengah malam.
		sql(t, `UPDATE identity.push_outbox SET done_at = $2, kind = 'stok_menipis' WHERE tenant_id = $1 AND state = 'sent'`, n.tenant, dayAt(1))
	}
	is(t, "paling banyak dua puluh sehari", n.push.count("token-limit"), 20)
	is(t, "sisanya di riwayat", n.inbox(n.client).Unread, 23)
}

// Pesanan, tugas, kasir lupa ditutup, belanjaan telat, dan jawaban bantuan.
func TestNotifyWork(t *testing.T) {
	n := newNews(t, newShop(t, "laundry", 2))
	kasir, tukang, lain := n.hire(t, "Rina", n.role(t, "cashier"), n.outlets[0]), n.hire(t, "Doni", n.role(t, "operator"), n.outlets[0]), n.hire(t, "Tono", n.role(t, "operator"), n.outlets[0])
	n.open("0")
	p := n.add("Cuci kiloan", "kg", "7000", "", m{"kind": "service"})
	body := m{"module": "pekerjaan", "customer": "Bu Ani", "title": "Cuci", "lines": []m{line(p, 0, "2", nil)}, "ends_at": time.Now().Add(time.Hour), "assignee_id": tukang.id}
	x := read[contract.Order](t, n.as(kasir.client, "POST", "/orders", body))
	is(t, "pemilik tahu ada pesanan", n.kinds(n.client), "kerja_baru")
	is(t, "pencatatnya tidak", n.kinds(kasir.client), "")
	is(t, "yang ditugasi", row(n.kinds(tukang.client), n.kinds(lain.client)), row("kerja_untukmu", ""))
	is(t, "judulnya", n.inbox(n.client).Items[0].Title, "Pesanan baru dari Bu Ani")

	ctx := context.Background()
	admin.Exec(ctx, `UPDATE orders SET ends_at = now() - interval '3 hours' WHERE tenant_id = $1 AND id = $2`, n.tenant, x.Id)
	admin.Exec(ctx, `UPDATE cash_shifts SET opened_at = now() - interval '13 hours', opened_by = $2 WHERE tenant_id = $1`, n.tenant, kasir.id)
	n.sweep(noon())
	n.sweep(noon())
	is(t, "telat dan kasir lupa ditutup", row(n.kinds(n.client), "|", n.kinds(kasir.client), "|", n.kinds(tukang.client)), "kerja_baru kerja_telat | kas_belum_tutup kerja_telat | kerja_untukmu")
	is(t, "sekali saja", len(n.inbox(kasir.client).Items), 2)
}

func TestNotifyLatePurchaseAndHelp(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 5))
	p := n.add("Beras", "kg", "15000", "10", nil)
	if w := n.do("PUT", "/purchase-plan/products/"+p.Id.String(), m{"low_stock": "1", "unit_id": p.Units[0].Id, "lead_days": 2}); w.Code >= 300 {
		t.Fatal(w.Code, w.Body)
	}
	read[contract.Purchase](t, n.do("POST", "/purchases", m{"supplier": "Toko Sumber", "lines": []m{{"product_id": p.Id, "quantity": "5", "total": "50000"}}}))
	n.sweep(noon())
	is(t, "masih wajar", strings.Contains(n.kinds(n.client), nt.LatePurchase), false)
	ctx := context.Background()
	admin.Exec(ctx, `UPDATE purchases SET created_at = now() - interval '4 days' WHERE tenant_id = $1`, n.tenant)
	n.sweep(noon())
	n.sweep(noon())
	x := n.inbox(n.client)
	i := slices.IndexFunc(x.Items, func(x contract.NotificationItem) bool { return x.Kind == nt.LatePurchase })
	if i < 0 {
		t.Fatal("belanjaan telat tidak dikabari:", x.Items)
	}
	is(t, "dari mana", valueOf(x.Items[i], "Pemasok"), "Toko Sumber")

	ticket := read[contract.Ticket](t, n.do("POST", "~/support/tickets", m{"title": "Cara cetak struk", "category": "Cara pakai", "body": "Struknya nggak keluar, gimana ya caranya?"}))
	admin.Exec(ctx, `INSERT INTO support_messages (tenant_id, ticket_id, sender, author_name, body, internal) VALUES ($1, $2, 'team', 'Budi', 'Catatan dalam', true)`, n.tenant, ticket.Id)
	n.sweep(noon())
	is(t, "catatan dalam tim tidak bocor", strings.Contains(n.kinds(n.client), nt.HelpAnswer), false)
	admin.Exec(ctx, `INSERT INTO support_messages (tenant_id, ticket_id, sender, author_name, body) VALUES ($1, $2, 'team', 'Budi', 'Coba nyalain Bluetooth-nya dulu')`, n.tenant, ticket.Id)
	n.sweep(noon())
	is(t, "dijawab tim", strings.Contains(n.kinds(n.client), nt.HelpAnswer), true)
}

func TestNotifyNewDevice(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	is(t, "waktu daftar tidak dikabari", n.kinds(n.client), "")
	again := client{ip: newIP(), cookie: n.cookie}
	again.enter(t, again.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, n.phone, goodPass)))
	newApp("Redmi 9 <b>").login(t, n.phone, goodPass)
	fresh := client{ip: newIP()}
	fresh = fresh.enter(t, fresh.do("POST", "/v1/auth/login", fmt.Sprintf(`{"phone":%q,"password":%q}`, n.phone, goodPass)))
	x := n.inbox(fresh)
	is(t, "dua perangkat baru", row(len(x.Items), x.Items[0].Kind, x.Items[0].Summary, x.Items[1].Summary), row(2, nt.NewDevice, "Browser", "Aplikasi di Redmi 9 <b>"))
}

// Riwayat lama dibersihkan, dan catatan yang gagal tidak pernah menggagalkan kerjaannya.
func TestNotifyNeverBlocksWork(t *testing.T) {
	n := newNews(t, newShop(t, "kelontong", 2))
	mira := n.hire(t, "Mira", n.role(t, "manager"), n.outlets[0])
	n.expense(mira.client, "600000")
	ctx := context.Background()
	admin.Exec(ctx, `UPDATE notifications SET created_at = now() - interval '91 days' WHERE tenant_id = $1`, n.tenant)
	n.sweep(noon())
	is(t, "sesudah 90 hari", scalar[int](t, `SELECT count(*) FROM notification_recipients r JOIN notifications x ON x.tenant_id = r.tenant_id AND x.id = r.notification_id WHERE r.tenant_id = $1 AND x.kind = 'biaya_besar'`, n.tenant), 0)

	tx, err := admin.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		t.Fatal(err)
	}
	tx.Exec(ctx, `ALTER TABLE notification_recipients ADD CONSTRAINT rusak CHECK (false) NOT VALID`)
	tx.Commit(ctx)
	defer admin.Exec(ctx, `ALTER TABLE notification_recipients DROP CONSTRAINT rusak`)
	n.expense(mira.client, "650000")
	is(t, "pengeluarannya tetap tercatat", scalar[int](t, `SELECT count(*) FROM expenses WHERE tenant_id = $1`, n.tenant), 2)
	is(t, "tidak ada sisa setengah jadi", scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND kind = 'biaya_besar'`, n.tenant), 0)
}

// Orang menghapus notifikasinya sendiri. Punya rekannya tetap ada, dan kabar yang sama tidak lahir lagi cuma karena sudah dihapus.
func TestNotifyDelete(t *testing.T) {
	c := newCrew(t)
	n := newNews(t, c.shop)
	manager := n.hire(t, "Dewi", n.role(t, "manager"), n.outlets[0]).client
	n.open("10000")
	n.add("Kopi", "pcs", "5000", "4", m{"low_stock": "5"})
	n.sweep(noon())
	n.ending()
	n.sweep(noon())
	find := func(who client, kind string) contract.NotificationItem {
		t.Helper()
		for _, x := range n.inbox(who).Items {
			if x.Kind == kind {
				return x
			}
		}
		return contract.NotificationItem{}
	}
	low, plan := find(n.client, "stok_menipis"), find(n.client, "paket_habis")
	if low.Title == "" || plan.Title == "" || find(manager, "stok_menipis").Id != low.Id {
		t.Fatal("ujinya butuh dua notifikasi, satu di antaranya dipegang berdua", n.kinds(n.client), n.kinds(manager))
	}
	left := func(id any) int {
		return scalar[int](t, `SELECT count(*) FROM notification_recipients WHERE tenant_id = $1 AND notification_id = $2`, n.tenant, id)
	}
	body := func(id any) string {
		return scalar[string](t, `SELECT title || summary || details::text FROM notifications WHERE tenant_id = $1 AND id = $2`, n.tenant, id)
	}
	// Yang bukan miliknya tidak kena, dan jawabannya tidak membocorkan apa pun.
	passed(t, n.as(manager, "POST", "~/notifications/delete", m{"ids": []any{plan.Id}}))
	is(t, "punya pemilik tetap ada", []any{find(n.client, "paket_habis").Id, body(plan.Id) != "Dihapus[]"}, []any{plan.Id, true})
	rival := newShop(t, "kelontong", 1)
	want(t, "lewat ruang orang lain", n.as(rival.client, "POST", "~/notifications/delete", m{"ids": []any{low.Id}}), 404, "NOT_FOUND")
	holders := left(low.Id)
	is(t, "dipegang lebih dari satu orang", holders > 1, true)

	passed(t, n.do("POST", "~/notifications/delete", m{"ids": []any{low.Id}}))
	is(t, "hilang di yang menghapus", find(n.client, "stok_menipis").Title, "")
	is(t, "tetap ada di rekannya", []any{find(manager, "stok_menipis").Title, left(low.Id)}, []any{low.Title, holders - 1})
	force(t, `DELETE FROM notification_recipients r WHERE r.tenant_id = $1 AND r.notification_id = $2 AND r.user_id NOT IN (SELECT m.user_id FROM memberships m WHERE m.tenant_id = $1 AND m.display_name = 'Dewi')`, n.tenant, low.Id)
	passed(t, n.as(manager, "POST", "~/notifications/delete", m{"ids": []any{low.Id}}))
	is(t, "isinya kosong di database", []any{left(low.Id), body(low.Id)}, []any{0, "Dihapus[]"})

	// Yang belum dibaca tidak ikut kebuang oleh "hapus yang udah dibaca".
	passed(t, n.do("POST", "~/notifications/delete", m{"read": true}))
	is(t, "yang belum dibaca aman", find(n.client, "paket_habis").Id, plan.Id)
	passed(t, n.do("POST", "~/notifications/read", m{"ids": []any{plan.Id}}))
	passed(t, n.do("POST", "~/notifications/delete", m{"read": true}))
	is(t, "yang udah dibaca kehapus", []any{find(n.client, "paket_habis").Title, left(plan.Id)}, []any{"", 0})
	n.sweep(noon())
	is(t, "nggak lahir lagi", []any{find(n.client, "paket_habis").Title, find(n.client, "stok_menipis").Title}, []any{"", ""})
	force(t, `UPDATE notifications SET created_at = now() - interval '61 days' WHERE tenant_id = $1`, n.tenant)
	n.sweep(noon())
	is(t, "sisanya kebuang sesudah 60 hari", scalar[int](t, `SELECT count(*) FROM notifications WHERE tenant_id = $1 AND created_at < now() - interval '60 days'`, n.tenant), 0)
}
