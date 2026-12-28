//go:build integration

package integration

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/contract"
)

// traces mencari kata di semua kolom semua tabel milik satu ruang usaha, jadi kolom baru yang lupa dibersihkan ikut ketahuan.
func traces(t *testing.T, s shop, words ...string) (found []string) {
	t.Helper()
	ctx := context.Background()
	rows, err := admin.Query(ctx, `SELECT format('%I.%I', n.nspname, c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
		WHERE c.relkind = 'r' AND n.nspname NOT LIKE 'pg_%' AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)`)
	if err != nil {
		t.Fatal(err)
	}
	tables, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		t.Fatal(err)
	}
	for _, x := range tables {
		for _, w := range words {
			if n := scalar[int](t, `SELECT count(*) FROM `+x+` x WHERE x.tenant_id = $1 AND x::text ILIKE '%' || $2 || '%'`, s.tenant, w); n > 0 {
				found = append(found, fmt.Sprintf("%s: %s (%d)", x, w, n))
			}
		}
	}
	return found
}

func (s shop) closeIt(c client, name, pass string) (int, string) {
	w := c.do("POST", "/v1/me/closing", js(m{"tenant_id": s.tenant, "name": name, "password": pass}))
	return w.Code, w.Body.String()
}

func TestCloseBusiness(t *testing.T) {
	ctx := context.Background()
	s, other := newShop(t, "laundry", 1).open("0").turnOn("uang_muka"), newShop(t, "kelontong", 1).open("0")
	kasir := s.hire(t, "Zulaikha Kasir", s.role(t, "cashier"), s.out)
	kilo := s.add("Cuci kiloan", "kg", "7000", "", m{"kind": "service"})
	s.customer("Zulaikha Pelanggan", m{"phone": newPhone(), "note": "Rumah Zulaikha"})
	s.do("POST", "~/suppliers", m{"name": "Zulaikha Sabun", "note": "Zulaikha"})
	s.do("POST", "/expenses", m{"description": "Gaji Zulaikha", "category": "", "amount": "1000", "method": "transfer"})
	s.do("POST", "~/support/tickets", m{"category": "Cara pakai", "title": "Zulaikha tanya", "body": "Zulaikha mau tanya sesuatu"})
	o := s.order(m{"module": "pekerjaan", "customer": "Zulaikha Lagi", "title": "", "lines": []m{line(kilo, 0, "3.5", nil)}, "paid": "10000", "method": "cash", "ends_at": slot(2, 17, 0)})
	total := scalar[string](t, `SELECT concat(count(*), ' ', sum(total)) FROM sales WHERE tenant_id = $1`, s.tenant)
	code := read[contract.ReceiptLink](t, s.do("POST", "/orders/"+o.Id.String()+"/link", nil)).Code
	receipt := func() int { return (client{ip: newIP()}).do("POST", "/v1/receipts", js(m{"code": code})).Code }
	is(t, "nota sebelum ditutup", receipt(), 200)
	other.customer("Zulaikha Tetangga", nil)

	state := func() contract.ClosingBusiness {
		t.Helper()
		return read[contract.ClosingState](t, s.client.do("GET", "/v1/me/closing", "")).Businesses[0]
	}
	refuse := func(name string, c client, shopName, pass string, status int, why string) {
		t.Helper()
		if code, body := s.closeIt(c, shopName, pass); code != status || !strings.Contains(body, why) {
			t.Errorf("%s: %d %s", name, code, body)
		}
	}
	is(t, "kasir masih buka", state().OpenTills, 1)
	refuse("karyawan", kasir.client, "Warung Uji", otherPass, 403, "FORBIDDEN")
	refuse("orang lain", other.client, "Warung Uji", goodPass, 404, "NOT_FOUND")
	refuse("nama lain", s.client, "Warung Sebelah", goodPass, 400, "INVALID_INPUT")
	refuse("kasir buka", s.client, "Warung Uji", goodPass, 422, "TILL_OPEN")
	read[contract.Shift](t, s.do("POST", "/shifts/close", m{"counted": "0", "reason": "Dibawa Zulaikha"}))
	refuse("sandi salah", s.client, "Warung Uji", "salah semua 1", 400, "INVALID_INPUT")
	want(t, "akunnya dulu", s.client.do("POST", "/v1/me/closing", js(m{"password": goodPass})), 422, "OWNS_BUSINESS")
	bill := s.bill(wantPlan("mulai", 1))
	is(t, "belum ada yang tertutup", state().ClosesAt == nil, true)

	refuse("tutup", s.client, " warung  uji ", goodPass, 200, "closes_at")
	refuse("tutup dua kali", s.client, "Warung Uji", goodPass, 200, "closes_at")
	is(t, "tiga puluh hari", time.Until(*state().ClosesAt) > 29*24*time.Hour, true)
	is(t, "tagihan yang menunggu", scalar[string](t, `SELECT status FROM billing_invoices WHERE id = $1`, bill.Id), "cancelled")
	is(t, "nota sesudah ditutup", receipt(), 404)
	is(t, "karyawan", len(read[contract.Me](t, kasir.client.do("GET", "/v1/me", "")).Memberships), 0)
	want(t, "karyawan membuka", s.as(kasir.client, "GET", "~/customers", nil), 404, "NOT_FOUND")
	is(t, "pemilik masih bisa lihat", s.do("GET", "~/customers", nil).Code, 200)
	is(t, "tanggalnya kelihatan", read[contract.Me](t, s.client.do("GET", "/v1/me", "")).Memberships[0].ClosesAt != nil, true)
	want(t, "mencatat", s.do("POST", "/shifts", m{"opening_cash": "0"}), 403, "BUSINESS_CLOSING")
	want(t, "membeli", s.do("POST", "~/billing/payments", m{"request": wantPlan("mulai", 1), "expected_total": bill.Total}), 403, "BUSINESS_CLOSING")

	// Masa berubah pikirannya tidak bisa dipendekkan, juga lewat akun database servernya.
	app, err := pgx.Connect(ctx, appURL)
	if err != nil {
		t.Fatal(err)
	}
	defer app.Close(ctx)
	if _, err = app.Exec(ctx, `SELECT set_config('app.tenant_id', $1, false)`, s.tenant.String()); err != nil {
		t.Fatal(err)
	}
	for name, sql := range map[string]string{"mundurkan tanggal": `UPDATE tenants SET closing_at = now()`, "langsung hapus": `UPDATE tenants SET erased_at = now()`} {
		if _, err = app.Exec(ctx, sql); err == nil {
			t.Error(name, "lolos")
		}
	}
	erase := func(at shop) (done bool) {
		if err := app.QueryRow(ctx, `SELECT erase_tenant($1)`, at.tenant).Scan(&done); err != nil {
			t.Fatal(err)
		}
		return done
	}
	is(t, "hapus sebelum waktunya", erase(s), false)
	is(t, "hapus yang tidak ditutup", erase(other), false)
	want(t, "karyawan membatalkan", kasir.client.do("DELETE", "/v1/me/closing/"+s.tenant.String(), ""), 404, "NOT_FOUND")
	want(t, "orang lain membatalkan", other.client.do("DELETE", "/v1/me/closing/"+s.tenant.String(), ""), 404, "NOT_FOUND")

	// Hari ke-29 masih bisa batal, dan semuanya balik seperti semula.
	force(t, `UPDATE tenants SET closing_at = now() + interval '1 day' WHERE id = $1`, s.tenant)
	back := read[contract.ClosingState](t, s.client.do("DELETE", "/v1/me/closing/"+s.tenant.String(), ""))
	is(t, "batal", back.Businesses[0].ClosesAt == nil, true)
	is(t, "nota hidup lagi", receipt(), 200)
	is(t, "karyawan masuk lagi", s.as(kasir.client, "GET", "/context", nil).Code, 200)

	refuse("tutup lagi", s.client, "Warung Uji", goodPass, 200, "closes_at")
	if len(traces(t, s, "zulaikha")) < 8 {
		t.Fatal("bahan ujinya kurang:", traces(t, s, "zulaikha"))
	}
	force(t, `UPDATE tenants SET closing_at = now() - interval '1 minute' WHERE id = $1`, s.tenant)
	n := newNews(t, s)
	n.sweep(time.Now())
	for _, x := range traces(t, s, "zulaikha", "warung uji", "bu uji", s.phone, s.phone[1:], kasir.phone[1:]) {
		t.Error("masih tertinggal di", x)
	}
	is(t, "catatan uangnya tetap", scalar[string](t, `SELECT concat(count(*), ' ', sum(total)) FROM sales WHERE tenant_id = $1`, s.tenant), total)
	is(t, "nama usahanya", scalar[string](t, `SELECT concat(name, ' ', status) FROM tenants WHERE id = $1`, s.tenant), "Usaha yang udah ditutup closed")
	is(t, "sesi pemilik", s.client.do("GET", "/v1/me", "").Code, 401)
	is(t, "akun karyawan tetap ada", kasir.client.do("GET", "/v1/me", "").Code, 200)
	is(t, "tetangganya masih utuh", len(traces(t, other, "zulaikha")) > 0, true)
	is(t, "hapus dua kali", erase(s), false)
	w := (client{ip: newIP()}).do("POST", "/v1/auth/register", registerBody(s.phone, goodPass, "kelontong", 1))
	is(t, "nomornya bisa dipakai daftar lagi", w.Code, 200)
}

// Karyawan menutup akunnya sendiri. Catatan kerjanya tetap milik usahanya.
func TestCloseOwnAccount(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	k := s.hire(t, "Rina", s.role(t, "cashier"), s.out)
	p := newApp("HP Rina").login(t, k.phone, otherPass)
	want(t, "sandi salah", k.client.do("POST", "/v1/me/closing", `{"password":"salah semua 1"}`), 400, "INVALID_INPUT")
	want(t, "tanpa masuk", (client{ip: newIP()}).do("POST", "/v1/me/closing", js(m{"password": otherPass})), 401, "LOGIN_REQUIRED")
	is(t, "tutup", k.client.do("POST", "/v1/me/closing", js(m{"password": otherPass})).Code, 204)
	is(t, "sesi browser", k.client.do("GET", "/v1/me", "").Code, 401)
	is(t, "sesi HP", p.do("GET", "/v1/me", nil).Code, 401)
	is(t, "masuk lagi", (client{ip: newIP()}).do("POST", "/v1/auth/login", js(m{"phone": k.phone, "password": otherPass})).Code, 401)
	is(t, "di daftar karyawan", s.staff(t, k.id).Name, "Rina")
	is(t, "statusnya", scalar[string](t, `SELECT status FROM memberships WHERE tenant_id = $1 AND id = $2`, s.tenant, k.id), "inactive")
	is(t, "pemilik tidak tersentuh", s.do("GET", "~/customers", nil).Code, 200)
	is(t, "nomornya bebas", (client{ip: newIP()}).do("POST", "/v1/auth/register", registerBody(k.phone, goodPass, "kelontong", 1)).Code, 200)
}

// Usaha yang dihentikan tim tidak punya pintu samping.
func TestStoppedShopHasNoSideDoor(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	sold := s.sold(sell(cart(line(s.add("Gula", "kg", "15000", "5", nil), 0, "1", nil)), "cash", "15000", nil))
	code := read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+sold.Sale.Id.String()+"/link", nil)).Code
	open := func() int { return (client{ip: newIP()}).do("POST", "/v1/receipts", js(m{"code": code})).Code }
	is(t, "sebelum dihentikan", open(), 200)
	force(t, `UPDATE tenants SET status = 'suspended' WHERE id = $1`, s.tenant)
	is(t, "sesudah dihentikan", open(), 404)
}
