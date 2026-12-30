//go:build integration

package integration

import (
	"context"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
)

type till struct {
	shop
	cashier worker
	device  uuid.UUID
	permit  contract.OfflinePermit
	seq     int
}

func newTill(t *testing.T) *till {
	t.Helper()
	s := newShop(t, "kelontong", 2).branch(0)
	s.zone("Asia/Makassar")
	k := &till{shop: s.open("0"), cashier: s.hire(t, "Rina", s.role(t, "cashier"), s.out), device: s.outlet(t, s.out).Devices[0].Id}
	k.allow()
	return k
}

func (k *till) allow() {
	k.t.Helper()
	k.permit, k.seq = read[contract.OfflinePermit](k.t, k.as(k.cashier.client, "POST", "/offline-permits", m{"device_id": k.device})), 0
}

// paper adalah nota yang sudah tercetak di kasir waktu internet putus.
func (k *till) paper(p contract.Product, quantity, price, total string, extra m) m {
	k.seq++
	out := m{"id": uuid.New(), "sequence": k.seq, "sold_at": time.Now(), "total": total, "received": total,
		"lines": []m{{"product_id": p.Id, "unit_id": p.Units[0].Id, "quantity": quantity, "name": p.Name, "unit": "pcs", "price": price}}}
	for a, b := range extra {
		out[a] = b
	}
	return out
}

func (k *till) send(c client, notes ...m) *httptest.ResponseRecorder {
	k.t.Helper()
	return k.as(c, "POST", "/offline-sales", m{"permit_id": k.permit.Id, "key": k.permit.Key, "items": notes})
}

func (k *till) results(w *httptest.ResponseRecorder) string {
	k.t.Helper()
	out := []string{}
	for _, x := range read[contract.OfflineResultList](k.t, w).Items {
		s := string(x.Status)
		if x.Code != nil {
			s += " " + *x.Code
		}
		out = append(out, s)
	}
	return strings.Join(out, ", ")
}

func (k *till) notes() int {
	k.t.Helper()
	return scalar[int](k.t, `SELECT count(*) FROM sales WHERE tenant_id = $1`, k.tenant)
}

// Selesainya Fase 4: nota tanpa internet masuk sekali.
func TestOfflineNoteIsPostedOnce(t *testing.T) {
	k := newTill(t)
	tea := k.add("Teh", "pcs", "5000", "100", m{"cost": "3000"})
	a, b := k.paper(tea, "2", "5000", "10000", m{"received": "20000"}), k.paper(tea, "1", "5000", "5000", nil)
	c := k.cashier.client
	c.on = busy()
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			if w := k.send(c, a, b); w.Code != 200 {
				t.Error(w.Code, w.Body)
			}
		})
	}
	wg.Wait()
	is(t, "kiriman ulang", k.results(k.send(c, a, b)), "posted, posted")
	is(t, "nota, stok, laci", row(k.notes(), k.stock("Teh"), k.drawer()), "2 97 15000")
	changed := m{}
	for x, y := range a {
		changed[x] = y
	}
	changed["total"], changed["received"] = "1", "1"
	is(t, "nomor sama isi lain", k.results(k.send(c, changed)), "conflict OFFLINE_CONFLICT")
	k.seq = 1
	is(t, "urutan yang sudah dipakai", k.results(k.send(c, k.paper(tea, "1", "5000", "5000", nil))), "conflict OFFLINE_CONFLICT")
	is(t, "tidak ada yang berubah", row(k.notes(), k.stock("Teh"), k.drawer()), "2 97 15000")
	is(t, "atas nama kasirnya", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1 AND actor_id = $2`, k.tenant, k.cashier.id), 2)
	k.balanced()

	// Izinnya terikat ke kunci, perangkat, dan cabangnya.
	good := k.permit
	k.permit.Key = strings.Repeat("A", 43)
	want(t, "kunci salah", k.send(c, k.paper(tea, "1", "5000", "5000", nil)), 403, "PERMIT_INVALID")
	k.permit = good
	other := k.shop.branch(1)
	other.open("0")
	w := other.do("POST", "/offline-sales", m{"permit_id": good.Id, "key": good.Key, "items": []m{k.paper(tea, "1", "5000", "5000", nil)}})
	want(t, "cabang lain", w, 403, "PERMIT_INVALID")
	want(t, "perangkat tidak terdaftar", k.as(k.cashier.client, "POST", "/offline-permits", m{"device_id": uuid.New()}), 400, "INVALID_INPUT")
	for name, x := range map[string]m{"kosong": {"lines": []m{}}, "uang kurang": {"received": "1"}, "total ngawur": {"total": "-5"}, "urutan nol": {"sequence": 0}} {
		want(t, name, k.send(c, k.paper(tea, "1", "5000", "5000", x)), 400, "INVALID_INPUT")
	}
	if s := scalar[string](t, `SELECT string_agg(changes::text, ' ') FROM audit_events WHERE tenant_id = $1`, k.tenant); strings.Contains(s, good.Key) {
		t.Error("kunci izin ikut tercatat")
	}
}

func TestOddOfflineNotesWaitForTheOwner(t *testing.T) {
	k := newTill(t)
	c := k.cashier.client
	tea := k.add("Teh", "pcs", "5000", "10", m{"cost": "3000"})
	is(t, "harga diturunkan kasir", k.results(k.send(c, k.paper(tea, "2", "1000", "2000", nil))), "review PRICE_CHANGED")
	is(t, "total tidak cocok", k.results(k.send(c, k.paper(tea, "2", "5000", "7000", nil))), "review PRICE_CHANGED")
	is(t, "stok kurang", k.results(k.send(c, k.paper(tea, "11", "5000", "55000", nil))), "review OUT_OF_STOCK")
	is(t, "jam mundur", k.results(k.send(c, k.paper(tea, "1", "5000", "5000", m{"sold_at": time.Now().AddDate(0, 0, -3)}))), "review TIME_ODD")
	is(t, "jam maju", k.results(k.send(c, k.paper(tea, "1", "5000", "5000", m{"sold_at": time.Now().Add(time.Hour)}))), "review TIME_ODD")
	k.seq += 2
	is(t, "ada nota yang disembunyikan", k.results(k.send(c, k.paper(tea, "1", "5000", "5000", nil))), "review SEQUENCE_GAP")
	is(t, "dikirim orang lain", k.results(k.send(k.client, k.paper(tea, "1", "5000", "5000", nil))), "review SENT_BY_OTHER")
	is(t, "lewat batas uang", k.results(k.send(c, k.paper(tea, "1", "5000", "5000001", m{"received": "5000001"}))), "review OVER_LIMIT")
	is(t, "sesudah yang ditahan tetap jalan", row(k.notes(), k.stock("Teh"), k.drawer()), "0 10 0")

	list := func(c client) []contract.Approval {
		return read[contract.ApprovalList](t, k.as(c, "GET", "/approvals", nil)).Items
	}
	find := func(total money.Rupiah) contract.Approval {
		for _, x := range list(k.client) {
			if x.Total == total {
				return x
			}
		}
		t.Fatal("tidak ada yang menunggu", total)
		return contract.Approval{}
	}
	decide := func(c client, id uuid.UUID, yes bool, note string) *httptest.ResponseRecorder {
		return k.as(c, "POST", "/approvals/"+id.String(), m{"approve": yes, "note": note})
	}
	cheap := find(2000)
	is(t, "kasir melihat tapi tidak memutuskan", row(len(list(c)), list(c)[0].CanDecide), "8 false")
	want(t, "kasir menyetujui", decide(c, cheap.Id, true, ""), 403, "FORBIDDEN")
	manager := k.hire(t, "Mira", k.role(t, "manager"), k.out)
	want(t, "manajer menyetujui", decide(manager.client, cheap.Id, true, ""), 404, "NOT_FOUND")
	want(t, "tolak tanpa alasan", decide(k.client, cheap.Id, false, ""), 400, "INVALID_INPUT")
	if w := decide(k.client, cheap.Id, true, ""); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	want(t, "disetujui dua kali", decide(k.client, cheap.Id, true, ""), 404, "NOT_FOUND")
	is(t, "masuk dengan harga yang ditagih", row(k.notes(), k.stock("Teh"), k.drawer()), "1 8 2000")
	sale := read[contract.SalePage](t, k.do("GET", "/sales", nil)).Items[0]
	is(t, "nama kasirnya tetap", sale.Actor, "Rina")

	many := find(55000)
	want(t, "stoknya memang tidak ada", decide(k.client, many.Id, true, ""), 422, "OUT_OF_STOCK")
	read[contract.Product](t, k.do("PUT", "/products/"+tea.Id.String()+"/stock", m{"quantity": "20", "expected_quantity": "8", "reason": "Salah hitung"}))
	if w := decide(k.client, many.Id, true, ""); w.Code != 204 {
		t.Fatal("sesudah stok dibetulkan:", w.Code, w.Body)
	}
	want(t, "total yang tidak cocok", decide(k.client, find(7000).Id, true, ""), 422, "PRICE_CHANGED")
	if w := decide(k.client, find(7000).Id, false, "Salah ketik"); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "yang ditolak tidak mengubah apa pun", row(k.notes(), k.stock("Teh"), k.drawer()), "2 9 57000")
	k.balanced()
	// Yang jamnya aneh masuk ke jam diterimanya, bukan tiga hari lalu.
	for _, x := range list(k.client) {
		if x.Total == 5000 {
			if w := decide(k.client, x.Id, true, ""); w.Code != 204 {
				t.Fatal(w.Code, w.Body)
			}
		}
	}
	is(t, "tidak ada nota bertanggal aneh", scalar[int](t, `SELECT count(*) FROM sales WHERE tenant_id = $1 AND (created_at < now() - interval '1 hour' OR created_at > now() + interval '2 minutes')`, k.tenant), 0)

	ctx := context.Background()
	tx, err := runtime.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	tx.Exec(ctx, `SELECT set_config('app.tenant_id', $1, true)`, k.tenant.String())
	for _, sql := range []string{`UPDATE offline_sales SET total = 1`, `DELETE FROM offline_sales`, `UPDATE offline_sales SET status = 'voided', decision_note = 'x', decided_by = sent_by, sale_id = NULL WHERE status = 'posted'`, `UPDATE offline_permits SET expires_at = expires_at + interval '1 hour'`} {
		tx.Exec(ctx, `SAVEPOINT a`)
		if _, err := tx.Exec(ctx, sql); err == nil {
			t.Error("tidak ditolak:", sql)
		}
		tx.Exec(ctx, `ROLLBACK TO a`)
	}
}

func TestOfflineAfterTheDrawerIsClosed(t *testing.T) {
	k := newTill(t)
	c := k.cashier.client
	tea := k.add("Teh", "pcs", "5000", "10", nil)
	late := k.paper(tea, "1", "5000", "5000", nil)
	// Uangnya sudah ikut dihitung waktu tutup kasir, jadi lebih 5.000.
	read[contract.Shift](t, k.do("POST", "/shifts/close", m{"counted": "5000", "reason": "Ada nota yang belum masuk"}))
	is(t, "laci sudah ditutup", k.results(k.send(c, late)), "review SHIFT_CLOSED")
	k.open("0")
	w := k.do("POST", "/approvals/"+late["id"].(uuid.UUID).String(), m{"approve": true, "note": ""})
	if w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "laci baru tidak ikut berubah", row(k.notes(), k.stock("Teh"), k.drawer()), "1 9 0")
	is(t, "masuk ke laci yang dulu", scalar[int](t, `SELECT count(*) FROM sales s JOIN cash_shifts c ON c.id = s.shift_id WHERE s.tenant_id = $1 AND c.closed_at IS NOT NULL`, k.tenant), 1)
	k.balanced()
	is(t, "uang masuk di laporan", k.report(k.client, "period=day").CashIn, 5000)

	// Perangkat yang dihapus dan izin yang sudah lewat 100 nota.
	k.allow()
	x := k.outlet(t, k.out)
	if w := k.do("PUT", "/settings", m{"timezone": x.Timezone, "opens_at": nil, "closes_at": nil, "devices": []m{}, "expected_version": x.Version}); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "perangkat dihapus", k.results(k.send(c, k.paper(tea, "1", "5000", "5000", nil))), "review DEVICE_REMOVED")
	want(t, "izin untuk perangkat yang dihapus", k.as(c, "POST", "/offline-permits", m{"device_id": k.device}), 400, "INVALID_INPUT")
	many := make([]m, 21)
	for i := range many {
		many[i] = k.paper(tea, "1", "5000", "5000", nil)
	}
	want(t, "kebanyakan sekali kirim", k.send(c, many...), 400, "INVALID_INPUT")
}

// Jawaban server hilang, lalu kasirnya mencatat nota yang sama sebagai nota tanpa internet. Atau sebaliknya. Uangnya tetap terhitung sekali.
func TestSameNoteThroughBothDoors(t *testing.T) {
	k := newTill(t)
	c := k.cashier.client
	tea := k.add("Teh", "pcs", "5000", "100", m{"cost": "3000"})
	online := func(c client, id uuid.UUID, quantity, received string) *httptest.ResponseRecorder {
		c.key = id.String()
		return k.as(c, "POST", "/sales", m{"cart": m{"lines": []m{{"product_id": tea.Id, "unit_id": tea.Units[0].Id, "quantity": quantity}}}, "method": "cash", "received": received})
	}
	a := k.paper(tea, "2", "5000", "10000", m{"received": "20000"})
	first := read[contract.SaleResult](t, online(c, a["id"].(uuid.UUID), "2", "20000"))
	is(t, "nota biasa duluan", k.results(k.send(c, a)), "posted")
	is(t, "sekali saja", row(k.notes(), k.stock("Teh"), k.drawer()), "1 98 10000")
	b := k.paper(tea, "1", "5000", "5000", m{"received": "6000"})
	is(t, "nota tanpa internet duluan", k.results(k.send(c, b)), "posted")
	second := read[contract.SaleResult](t, online(c, b["id"].(uuid.UUID), "1", "6000"))
	is(t, "dijawab nota yang sama", row(second.Change, second.Sale.Id != first.Sale.Id), "1000 true")
	is(t, "tetap sekali", row(k.notes(), k.stock("Teh"), k.drawer()), "2 97 15000")

	// Nomor sama, uangnya beda: tidak ada yang menimpa, pemilik yang memutuskan.
	odd := k.paper(tea, "3", "5000", "15000", nil)
	read[contract.SaleResult](t, online(c, odd["id"].(uuid.UUID), "1", "5000"))
	is(t, "isi beda", k.results(k.send(c, odd)), "review ALREADY_SOLD")
	// Yang masih menunggu pemilik juga menahan nota biasanya.
	wait := k.paper(tea, "1", "1000", "1000", nil)
	is(t, "harga beda", k.results(k.send(c, wait)), "review PRICE_CHANGED")
	want(t, "nota biasa selagi menunggu", online(c, wait["id"].(uuid.UUID), "1", "5000"), 409, "OFFLINE_WAITING")
	want(t, "nomor milik kasir lain", online(k.client, b["id"].(uuid.UUID), "1", "6000"), 409, "IDEMPOTENCY_CONFLICT")
	is(t, "sesudah semuanya", row(k.notes(), k.stock("Teh"), k.drawer()), "3 96 20000")

	// Dua jalur di detik yang sama.
	c.on = busy()
	for range 12 {
		x := k.paper(tea, "1", "5000", "5000", nil)
		var wg sync.WaitGroup
		for range 3 {
			wg.Go(func() {
				if w := online(c, x["id"].(uuid.UUID), "1", "5000"); w.Code != 200 && w.Code != 201 {
					t.Error("nota biasa:", w.Code, w.Body)
				}
			})
			wg.Go(func() {
				if s := k.results(k.send(c, x)); s != "posted" {
					t.Error("nota tanpa internet:", s)
				}
			})
		}
		wg.Wait()
	}
	is(t, "balapan", row(k.notes(), k.stock("Teh"), k.drawer()), "15 84 80000")
	k.balanced()
}

// Nomor kirim nota biasa dibuang sesudah 60 hari. Nota yang dikirim lagi sesudah itu tidak boleh jadi nota kedua.
func TestVeryOldOfflineNoteWaits(t *testing.T) {
	k := newTill(t)
	c := k.cashier.client
	tea := k.add("Teh", "pcs", "5000", "100", nil)
	aged := func(days int) string {
		t.Helper()
		k.allow()
		x := k.paper(tea, "1", "5000", "5000", nil)
		c.key = x["id"].(uuid.UUID).String()
		read[contract.SaleResult](t, k.as(c, "POST", "/sales", m{"cart": m{"lines": []m{{"product_id": tea.Id, "unit_id": tea.Units[0].Id, "quantity": "1"}}}, "method": "cash", "received": "5000"}))
		if _, err := admin.Exec(t.Context(), `UPDATE offline_permits SET issued_at = issued_at - make_interval(days => $3), expires_at = expires_at - make_interval(days => $3) WHERE tenant_id = $1 AND id = $2`, k.tenant, k.permit.Id, days); err != nil {
			t.Fatal(err)
		}
		if days > 60 {
			if _, err := admin.Exec(t.Context(), `DELETE FROM idempotency_keys WHERE tenant_id = $1 AND key = $2`, k.tenant, x["id"]); err != nil {
				t.Fatal(err)
			}
		}
		x["sold_at"] = time.Now().AddDate(0, 0, -days)
		return k.results(k.send(c, x))
	}
	is(t, "44 hari masih dikenali", aged(44), "posted")
	is(t, "61 hari ditahan", aged(61), "review TOO_OLD")
	is(t, "tidak dobel", row(k.notes(), k.stock("Teh"), k.drawer()), "2 98 10000")
	k.balanced()
}
