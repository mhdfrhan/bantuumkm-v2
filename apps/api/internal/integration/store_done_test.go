//go:build integration

package integration

import (
	"context"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/storefront"
	"bantuumkm/api/internal/workspace"
)

func (x mall) tell(id uuid.UUID, kind, text string) (contract.ShopOrderState, int, string) {
	x.t.Helper()
	w := x.buyer("POST", "/orders/tell", m{"id": id, "key": secretKey, "kind": kind, "text": text})
	if w.Code != 200 {
		return contract.ShopOrderState{}, w.Code, w.Body.String()
	}
	return read[contract.ShopOrderState](x.t, w), 200, ""
}

func (x mall) see(id uuid.UUID) contract.ShopOrderState {
	x.t.Helper()
	return read[contract.ShopOrderState](x.t, x.buyer("POST", "/orders/status", m{"id": id, "key": secretKey}))
}

func (x mall) listed(id uuid.UUID) contract.StoreOrder {
	x.t.Helper()
	for _, o := range read[contract.StoreOrders](x.t, x.do("GET", "/store/orders", nil)).Items {
		if o.Id == id {
			return o
		}
	}
	x.t.Fatal("pesanannya nggak ada di daftar")
	return contract.StoreOrder{}
}

func (x mall) checks() int64 {
	x.t.Helper()
	return read[contract.UnreadCount](x.t, x.do("GET", "~/notifications/unread", nil)).StoreChecks
}

func (x mall) stocked(p contract.Product) string {
	x.t.Helper()
	return scalar[string](x.t, `SELECT sum(quantity)::text FROM stock_balances WHERE tenant_id = $1 AND product_id = $2`, x.tenant, p.Id)
}

func (x mall) arrivals() {
	x.t.Helper()
	d := ownDB(x.t)
	s := storefront.Service{DB: d, Box: box, Orders: orders.Service{DB: d, Box: box, Rooms: industry.NewSet(4, all.Modules)}}
	if err := s.Arrivals(context.Background(), x.tenant, time.Now()); err != nil {
		x.t.Fatal(err)
	}
}

func (x mall) lived(order uuid.UUID, d time.Duration) {
	x.t.Helper()
	force(x.t, `UPDATE order_stages SET created_at = created_at - $2::interval WHERE order_id = $1`, order, d.String())
}

func ownDB(t *testing.T) *db.DB {
	t.Helper()
	d, err := db.Open(context.Background(), appURL+"&pool_max_conns=4")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(d.Close)
	return d
}

const far = "15000"

func (x mall) sent(p contract.Product, how string, steps ...string) (contract.ShopOrderState, contract.Order) {
	x.t.Helper()
	o := x.order(storeOrder(far, m{"receive": how, "area": "Dalam kota"}, want1(p, 1)))
	passed(x.t, x.accept(o.Id, m{"total": far}))
	b := x.board("pesanan", "open")[0]
	if len(steps) > 0 {
		x.move(&b, steps...)
	}
	return o, b
}

// Pembeli cuma bisa memajukan pesanannya sendiri, cuma dari Dikirim, dan yang belum lunas berhenti di Diterima.
func TestBuyerSaysArrived(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	o, b := x.sent(tea, "courier")
	is(t, "yang boleh ditekan", x.see(o.Id).Can, "[cancel]")
	if _, code, _ := x.tell(o.Id, "received", ""); code != 422 {
		t.Error("belum dikirim udah bisa dibilang sampai", code)
	}
	x.move(&b, "Dikemas")
	is(t, "lagi dikemas", len(x.see(o.Id).Can), 0)
	x.move(&b, "Dikirim")
	s := x.see(o.Id)
	is(t, "udah dikirim", s.Can, "[received trouble]")
	is(t, "ada waktunya", s.DoneAt != nil && time.Until(*s.DoneAt) > 47*time.Hour && time.Until(*s.DoneAt) < 49*time.Hour, true)
	want(t, "kunci orang lain", x.buyer("POST", "/orders/tell", m{"id": o.Id, "key": secretKey + "x", "kind": "received", "text": ""}), 404, "NOT_FOUND")
	y, _ := openStore(t, "kelontong")
	want(t, "lewat toko lain", y.buyer("POST", "/orders/tell", m{"id": o.Id, "key": secretKey, "kind": "received", "text": ""}), 404, "NOT_FOUND")
	is(t, "orang lain nggak mengubah apa pun", *x.see(o.Id).Stage, "Dikirim")
	want(t, "tahap karangan", x.buyer("POST", "/orders/tell", m{"id": o.Id, "key": secretKey, "kind": "done", "text": ""}), 400, "INVALID_INPUT")

	s, _, why := x.tell(o.Id, "received", "")
	is(t, "berhenti di Diterima"+why, []any{*s.Stage, s.Paid}, []any{"Diterima", false})
	s, _, _ = x.tell(o.Id, "received", "")
	is(t, "ditekan dua kali", *s.Stage, "Diterima")
	is(t, "yang menekan", scalar[string](t, `SELECT string_agg(coalesce(by_whom, 'staf'), ',' ORDER BY id) FROM order_stages WHERE order_id = $1`, b.Id), "staf,staf,staf,buyer")
	is(t, "perlu dicek", string(*x.listed(o.Id).Need), "arrived")
	is(t, "angkanya", x.checks(), 1)
	x.arrivals()
	is(t, "tetap nunggu uangnya", *x.see(o.Id).Stage, "Diterima")
	b = x.board("pesanan", "open")[0]
	x.next(&b, "payments", pay(far))
	x.arrivals()
	is(t, "lunas langsung selesai", *x.see(o.Id).Stage, "Selesai")
	is(t, "nggak perlu dicek lagi", x.checks(), 0)

	o, b = x.sent(tea, "courier")
	x.next(&b, "payments", pay(far))
	x.move(&b, "Dikemas", "Dikirim")
	s, _, _ = x.tell(o.Id, "received", "")
	is(t, "yang udah lunas langsung beres", *s.Stage, "Selesai")
	x.settled()
}

// Yang didiamkan dianggap sampai sesudah waktunya, sekali saja, dan tidak pernah kalau ada masalah atau diambil sendiri.
func TestStoreArrivesItself(t *testing.T) {
	for _, c := range []struct {
		template, how string
		early, late   time.Duration
	}{{"kelontong", "courier", 47 * time.Hour, 2 * time.Hour}, {"kelontong", "parcel", 167 * time.Hour, 2 * time.Hour}, {"kafe", "courier", 2 * time.Hour, 2 * time.Hour}, {"bread", "courier", 47 * time.Hour, 2 * time.Hour}} {
		t.Run(c.template+" "+c.how, func(t *testing.T) {
			x, tea := openStore(t, c.template)
			passed(t, x.save(func(s *contract.StoreContent) { s.Receive.Parcel = true }))
			x.launch()
			body, total := m{"receive": c.how, "area": "Dalam kota", "address": "Jalan Mawar nomor 10"}, far
			if c.how == "parcel" {
				body["area"], total = "", "5000"
			}
			o := x.order(storeOrder(total, body, want1(tea, 1)))
			in := m{"total": far}
			if c.how == "parcel" {
				in["shipping"] = "10000"
			}
			passed(t, x.accept(o.Id, in))
			b := x.board("pesanan", "open")[0]
			x.next(&b, "payments", pay(far))
			x.move(&b, "Dikemas", "Dikirim")
			x.lived(b.Id, c.early)
			x.arrivals()
			is(t, "belum waktunya", *x.see(o.Id).Stage, "Dikirim")
			_, code, why := x.tell(o.Id, "trouble", "Isinya kurang satu")
			is(t, "bilang ada masalah "+why, code, 200)
			x.lived(b.Id, c.late)
			x.arrivals()
			s := x.see(o.Id)
			is(t, "masalah menghentikan hitungan", []any{*s.Stage, s.Trouble, s.DoneAt == nil}, []any{"Dikirim", true, true})
			l := x.listed(o.Id)
			is(t, "tokonya baca ceritanya", []any{string(*l.Need), *l.Trouble}, []any{"trouble", "Isinya kurang satu"})
			passed(t, x.do("POST", "/store/orders/"+o.Id.String()+"/answer", m{"answer": "settled"}))
			x.arrivals()
			is(t, "dihitung dari beresnya", *x.see(o.Id).Stage, "Dikirim")
			force(t, `UPDATE store_requests SET settled_at = settled_at - interval '10 days' WHERE id = $1`, o.Id)
			var g sync.WaitGroup
			for range 4 {
				g.Go(x.arrivals)
			}
			g.Wait()
			x.arrivals()
			is(t, "selesai", *x.see(o.Id).Stage, "Selesai")
			is(t, "sekali aja", scalar[string](t, `SELECT string_agg(stage, ',' ORDER BY id) FROM order_stages WHERE order_id = $1 AND by_whom = 'auto'`, b.Id), "Diterima,Selesai")
			x.settled()
		})
	}
	x, tea := openStore(t, "kelontong")
	o := x.order(storeOrder("5000", nil, want1(tea, 1)))
	passed(t, x.accept(o.Id, m{"total": "5000"}))
	b := x.board("pesanan", "open")[0]
	x.next(&b, "payments", pay("5000"))
	x.move(&b, "Dikemas", "Siap diambil")
	is(t, "pembelinya nggak perlu menekan apa pun", len(x.see(o.Id).Can), 0)
	x.lived(b.Id, 80*time.Hour)
	x.arrivals()
	is(t, "ambil sendiri nggak pernah otomatis", *x.see(o.Id).Stage, "Siap diambil")
	is(t, "belum diambil", string(*x.listed(o.Id).Need), "waiting")
}

// Minta batal dijawab toko. Stoknya balik sekali, dan barangnya tidak bisa disiapkan sebelum dijawab.
func TestBuyerAsksToCancel(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	full := x.stocked(tea)
	answer := func(id uuid.UUID, body m) *struct {
		Code int
		Body string
	} {
		w := x.do("POST", "/store/orders/"+id.String()+"/answer", body)
		return &struct {
			Code int
			Body string
		}{w.Code, w.Body.String()}
	}
	o, b := x.sent(tea, "courier")
	want(t, "tanpa alasan", x.buyer("POST", "/orders/tell", m{"id": o.Id, "key": secretKey, "kind": "cancel", "text": " "}), 400, "INVALID_INPUT")
	is(t, "belum diminta", answer(o.Id, m{"answer": "cancel"}).Code, 422)
	s, _, why := x.tell(o.Id, "cancel", "Salah pilih barang")
	is(t, "nunggu dijawab "+why, string(*s.Cancel), "asked")
	x.refuse("disiapin sebelum dijawab", b, "move", m{"to": "Dikemas"}, 422, "CANCEL_ASKED")
	is(t, "alasannya sampai", *x.listed(o.Id).CancelReason, "Salah pilih barang")
	is(t, "ditolak", answer(o.Id, m{"answer": "keep"}).Code, 200)
	s = x.see(o.Id)
	is(t, "pembelinya tahu", []any{string(*s.Cancel), len(s.Can)}, []any{"refused", 0})
	x.move(&b, "Dikemas")

	o, b = x.sent(tea, "courier")
	x.next(&b, "payments", pay("6000"))
	_, _, _ = x.tell(o.Id, "cancel", "Nggak jadi")
	held := x.stocked(tea)
	got := answer(o.Id, m{"answer": "cancel"})
	is(t, "uangnya mau dibalikin lewat apa", got.Code == 400 && strings.Contains(got.Body, "refund_method"), true)
	is(t, "disetujui", answer(o.Id, m{"answer": "cancel", "refund_method": "cash"}).Code, 200)
	is(t, "stoknya balik", held != x.stocked(tea), true)
	after := x.stocked(tea)
	is(t, "disetujui lagi", answer(o.Id, m{"answer": "cancel", "refund_method": "cash"}).Code, 422)
	is(t, "stoknya nggak balik dua kali", x.stocked(tea), after)
	is(t, "statusnya", string(x.see(o.Id).Status), "cancelled")

	// Ditekan bersamaan dengan Dikemas: cuma satu yang jadi, dan stoknya tidak pernah lebih.
	for range 6 {
		o, b = x.sent(tea, "courier")
		var g sync.WaitGroup
		g.Go(func() { x.tell(o.Id, "cancel", "Nggak jadi") })
		g.Go(func() {
			x.do("POST", "/orders/"+b.Id.String()+"/move", m{"version": b.Version, "to": "Dikemas"})
		})
		g.Wait()
		stage, asked := scalar[string](t, `SELECT stage FROM orders WHERE id = $1`, b.Id), scalar[bool](t, `SELECT cancel_asked_at IS NOT NULL FROM store_requests WHERE id = $1`, o.Id)
		is(t, "cuma satu yang menang", asked != (stage == "Dikemas"), true)
		if asked {
			g.Go(func() { answer(o.Id, m{"answer": "cancel"}) })
			g.Go(func() { answer(o.Id, m{"answer": "cancel"}) })
			g.Wait()
		} else {
			b = x.board("pesanan", "open")[0]
			x.next(&b, "cancel", m{"reason": "Batal", "used": false})
		}
	}
	is(t, "stok akhirnya cuma kurang yang masih jalan", x.stocked(tea), after)
	_ = full
	x.settled()
}

// Uang muka dihitung server, tidak berubah sesudah dipesan, dan menahan barangnya sebelum disiapkan.
func TestStoreDeposit(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	for _, bad := range []contract.StoreDeposit{{From: "x", Percent: 50}, {From: "0", Percent: 5}, {From: "0", Percent: 101}} {
		w := x.save(func(s *contract.StoreContent) { s.Deposit = &bad })
		want(t, "aturan ngawur", w, 400, "INVALID_INPUT")
	}
	passed(t, x.save(func(s *contract.StoreContent) { s.Deposit = &contract.StoreDeposit{From: "10000", Percent: 25} }))
	x.launch()
	small := x.order(storeOrder("5000", nil, want1(tea, 1)))
	is(t, "di bawah batas", small.Deposit.String(), "0")
	q := read[contract.ShopQuote](t, x.buyer("POST", "/quote", m{"lines": []m{want1(tea, 2)}, "receive": "pickup", "area": ""}))
	is(t, "kelihatan sebelum pesan", q.Deposit.String(), "3000")
	o := x.order(storeOrder("10000", nil, want1(tea, 2)))
	is(t, "dibulatkan ke ribuan", o.Deposit.String(), "3000")
	passed(t, x.save(func(s *contract.StoreContent) { s.Deposit = nil }))
	x.launch()
	passed(t, x.accept(o.Id, m{"total": "10000"}))
	b := x.board("pesanan", "open")[0]
	is(t, "ikut ke papan", b.DepositDue.String(), "3000")
	x.refuse("belum bayar", b, "move", m{"to": "Dikemas"}, 422, "NO_DEPOSIT")
	x.next(&b, "payments", pay("2999"))
	x.refuse("kurang seribu", b, "move", m{"to": "Dikemas"}, 422, "NO_DEPOSIT")
	x.next(&b, "payments", pay("1"))
	x.move(&b, "Dikemas")
	is(t, "pembelinya lihat yang udah masuk", x.see(o.Id).Received.String(), "3000")
	x.next(&b, "payments", pay("7000"))
	x.move(&b, "Siap diambil", "Selesai")
	x.settled()
}

// Blokir cuma berlaku di toko yang memblokir, dan tandanya cuma dari catatan toko itu.
func TestStoreBlocksBuyer(t *testing.T) {
	x, tea := openStore(t, "kelontong")
	y, coffee := openStore(t, "kelontong")
	same := m{"phone": newPhone()}
	o := x.order(storeOrder("5000", same, want1(tea, 1)))
	l := x.listed(o.Id)
	is(t, "baru pertama", []any{*l.Earlier, *l.Dropped, *l.Blocked}, []any{int64(0), int64(0), false})
	passed(t, x.buyer("POST", "/orders/cancel", m{"id": o.Id, "key": secretKey}))
	o2 := x.order(storeOrder("5000", same, want1(tea, 1)))
	l = x.listed(o2.Id)
	is(t, "pernah batal", []any{*l.Earlier, *l.Dropped}, []any{int64(1), int64(1)})
	path := "/store/orders/" + o2.Id.String() + "/block"
	want(t, "lewat toko lain", y.do("POST", path, m{"blocked": true}), 404, "NOT_FOUND")
	passed(t, x.do("POST", path, m{"blocked": true}))
	passed(t, x.do("POST", path, m{"blocked": true}))
	want(t, "yang diblokir", x.buyer("POST", "/orders", storeOrder("5000", same, want1(tea, 1))), 422, "SHOP_CLOSED")
	other := y.order(storeOrder("5000", same, want1(coffee, 1)))
	l = y.listed(other.Id)
	is(t, "toko lain nggak tahu apa-apa", []any{*l.Earlier, *l.Dropped, *l.Blocked}, []any{int64(0), int64(0), false})
	passed(t, x.do("POST", path, m{"blocked": false}))
	x.order(storeOrder("5000", same, want1(tea, 1)))
	clerk := x.hire(t, "Stok", x.role(t, "inventory"), x.outlets[0]).client
	if w := clerk.do("GET", x.at("/store/orders"), ""); strings.Contains(w.Body.String(), `"dropped"`) {
		t.Error("yang nggak menjawab pesanan lihat catatan orangnya")
	}
}

// Aktivitas biasa hilang sesudah 60 hari. Yang soal uang dan akses tidak pernah.
func TestActivityFades(t *testing.T) {
	x, _ := openStore(t, "kelontong")
	force(t, `INSERT INTO audit_events (tenant_id, actor_user_id, business_id, action, object_id, changes, request_id)
		SELECT $1, e.actor_user_id, e.business_id, a, gen_random_uuid(), '{}', 'uji' FROM (SELECT * FROM audit_events WHERE tenant_id = $1 AND actor_user_id IS NOT NULL AND business_id IS NOT NULL LIMIT 1) e,
		unnest(ARRAY['store.open', 'product.code', 'product.edit', 'sale.refund', 'cash.move', 'role.edit', 'staff.role', 'store.accept', 'store.buyer', 'salary.set', 'stock.count', 'customer.pay', 'order.cancel']) a`, x.tenant)
	force(t, `UPDATE audit_events SET occurred_at = now() - interval '59 days' WHERE tenant_id = $1`, x.tenant)
	left := func() string {
		return scalar[string](t, `SELECT string_agg(action, ',' ORDER BY action) FROM audit_events WHERE tenant_id = $1 AND request_id = 'uji'`, x.tenant)
	}
	n := newNews(t, x.shop)
	before := left()
	n.sweep(time.Now())
	is(t, "belum 60 hari", left(), before)
	force(t, `UPDATE audit_events SET occurred_at = now() - interval '900 days' WHERE tenant_id = $1`, x.tenant)
	d := ownDB(t)
	other := newShop(t, "kelontong", 1)
	if err := workspace.Behind(context.Background(), d, other.tenant, func(ctx context.Context, w *workspace.Space) error {
		gone, err := w.ForgetActivity(ctx, x.tenant)
		is(t, "lewat ruang lain", gone, int64(0))
		return err
	}); err != nil {
		t.Fatal(err)
	}
	n.sweep(time.Now())
	is(t, "yang tersisa", left(), "cash.move,customer.pay,order.cancel,product.edit,role.edit,salary.set,sale.refund,staff.role,stock.count,store.accept,store.buyer")
}
