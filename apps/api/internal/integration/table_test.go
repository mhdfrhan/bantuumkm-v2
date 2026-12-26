//go:build integration

package integration

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func encode(body m) string {
	b, _ := json.Marshal(body)
	return string(b)
}

func guest(method, path string, body m) *httptest.ResponseRecorder {
	return client{ip: newIP()}.do(method, path, encode(body))
}

func (s shop) tableCodes(tables ...int) map[int]string {
	s.t.Helper()
	out := map[int]string{}
	for _, x := range read[contract.TableCodes](s.t, s.do("POST", "/table-codes", m{"tables": tables})).Items {
		if x.Code != nil {
			out[int(x.Table)] = *x.Code
		}
	}
	return out
}

func tableOrder(code string, id uuid.UUID, total string, lines ...m) m {
	return m{"code": code, "id": id, "total": total, "lines": lines}
}

func dish(p contract.Product, n int, note string) m {
	return m{"product_id": p.Id, "unit_id": p.Units[0].Id, "quantity": n, "note": note}
}

func (s shop) tables() contract.TableOrders {
	s.t.Helper()
	return read[contract.TableOrders](s.t, s.do("GET", "/table-orders", nil))
}

func (s shop) answer(c client, id uuid.UUID, total string) *httptest.ResponseRecorder {
	return s.as(c, "POST", "/table-orders/"+id.String()+"/approve", m{"total": total})
}

func TestTableOrders(t *testing.T) {
	s := newShop(t, "restoran", 1).open("0")
	passed(t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	want(t, "paket Mulai", s.do("POST", "/table-codes", m{"tables": []int{1}}), 403, "PLAN_REQUIRED")
	s = s.grown()
	rice, tea := s.add("Nasi goreng", "porsi", "20000", "10", nil), s.add("Es teh", "gelas", "5000", "3", nil)
	gone := s.add("Sate", "porsi", "30000", "0", nil)
	want(t, "meja yang nggak ada", s.do("POST", "/table-codes", m{"tables": []int{1, 99}}), 400, "INVALID_INPUT")
	code := s.tableCodes(1, 2, 3)
	is(t, "tiap meja kodenya beda", []any{len(code), code[1] != code[2]}, []any{3, true})
	open := func(c string) *httptest.ResponseRecorder { return guest("POST", "/v1/table-menu", m{"code": c}) }
	want(t, "belum dibuka", open(code[1]), 422, "TABLE_CLOSED")
	passed(t, s.do("PUT", "/table-orders/open", m{"open": true}))
	menu := read[contract.TableMenu](t, open(strings.ToLower(code[1])))
	names := []string{}
	for _, x := range menu.Items {
		names = append(names, x.Name)
	}
	is(t, "yang habis nggak ada", []any{menu.Table, strings.Join(names, ", ")}, []any{1, "Es teh, Nasi goreng"})
	want(t, "kode asal", open(strings.Repeat("A", 26)), 404, "TABLE_NOT_FOUND")

	send := func(b m) *httptest.ResponseRecorder { return guest("POST", "/v1/table-orders", b) }
	id := uuid.New()
	for name, b := range map[string]m{
		"nol":          tableOrder(code[1], id, "0", dish(rice, 0, "")),
		"minus":        tableOrder(code[1], id, "0", dish(rice, -1, "")),
		"kebanyakan":   tableOrder(code[1], id, "2000000", dish(rice, 100, "")),
		"kosong":       tableOrder(code[1], id, "0"),
		"catatan lama": tableOrder(code[1], id, "20000", dish(rice, 1, strings.Repeat("x", 101))),
	} {
		want(t, name, send(b), 400, "INVALID_INPUT")
	}
	want(t, "harga dari pembeli", send(tableOrder(code[1], id, "1", dish(rice, 1, ""))), 422, "TOTAL_CHANGED")
	want(t, "yang habis", send(tableOrder(code[1], id, "30000", dish(gone, 1, ""))), 422, "OUT_OF_STOCK")
	want(t, "lebih dari stok", send(tableOrder(code[1], id, "20000", dish(tea, 4, ""))), 422, "OUT_OF_STOCK")
	want(t, "dua baris melebihi stok", send(tableOrder(code[1], id, "20000", dish(tea, 2, "a"), dish(tea, 2, "b"))), 422, "OUT_OF_STOCK")
	if w := (client{ip: newIP()}).do("POST", "/v1/table-orders", fmt.Sprintf(`{"code":%q,"id":%q,"total":"1","lines":[{"product_id":%q,"unit_id":%q,"quantity":1,"note":"","price":"1"}]}`, code[1], id, rice.Id, rice.Units[0].Id)); w.Code != 400 {
		t.Error("harga ikut diterima:", w.Code, w.Body)
	}
	other := newShop(t, "restoran", 1).open("0").grown()
	alien := other.add("Racun", "porsi", "1", "10", nil)
	if w := send(tableOrder(code[1], id, "1", dish(alien, 1, ""))); w.Code < 400 {
		t.Error("menu usaha lain diterima:", w.Body)
	}

	first := tableOrder(code[1], id, "45000", dish(rice, 2, "<b>pedas</b>"), dish(tea, 1, ""))
	for _, w := range together(4, func(int) *httptest.ResponseRecorder { return send(first) }) {
		is(t, "kiriman yang sama", read[contract.TableOrderState](t, w).Id, id)
	}
	x := s.tables()
	is(t, "tetap satu permintaan", []any{len(x.Items), x.Items[0].Table, x.Items[0].Total, *x.Items[0].CurrentTotal}, []any{1, 1, "45000", "45000"})
	is(t, "belum masuk dapur dan stoknya utuh", []any{scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, s.tenant), s.stock("Nasi goreng")}, []any{0, "10"})
	status := func(c string, id uuid.UUID) *httptest.ResponseRecorder {
		return guest("POST", "/v1/table-orders/status", m{"code": c, "id": id})
	}
	is(t, "pembeli lihat menunggu", read[contract.TableOrderState](t, status(code[1], id)).Status, "pending")
	want(t, "meja lain mengintip", status(code[2], id), 404, "NOT_FOUND")
	want(t, "nomor ditebak", status(code[1], uuid.New()), 404, "NOT_FOUND")

	// Harganya naik sebelum disetujui.
	passed(t, s.edit(rice, m{"price": "25000"}))
	is(t, "staf lihat harga baru", *s.tables().Items[0].CurrentTotal, "55000")
	want(t, "menyetujui harga lama", s.answer(s.client, id, "45000"), 422, "TOTAL_CHANGED")
	want(t, "usaha lain menyetujui", other.answer(other.client, id, "55000"), 404, "NOT_FOUND")
	stocker := s.hire(t, "Tono", s.role(t, "inventory"), s.out)
	want(t, "orang gudang menyetujui", s.answer(stocker.client, id, "55000"), 403, "FORBIDDEN")
	cashier := s.hire(t, "Kiki", s.role(t, "cashier"), s.out)
	done := map[int]int{}
	var got contract.TableOrderResult
	for _, w := range together(4, func(i int) *httptest.ResponseRecorder {
		if i%2 == 0 {
			return s.answer(s.client, id, "55000")
		}
		return s.answer(cashier.client, id, "55000")
	}) {
		done[w.Code]++
		if w.Code == 200 {
			got = read[contract.TableOrderResult](t, w)
		}
	}
	is(t, "disetujui bersamaan", done, map[int]int{200: 1, 422: 3})
	o := read[contract.Order](t, s.do("GET", "/orders/"+got.OrderId.String(), nil))
	is(t, "masuk dapur dengan harga baru", []any{o.Total, o.Details["meja"], *o.Lines[0].Note}, []any{"55000", "Meja 1", "<b>pedas</b>"})

	more := uuid.New()
	read[any](t, send(tableOrder(code[1], more, "5000", dish(tea, 1, ""))))
	is(t, "ditambah ke pesanan yang sama", *read[contract.TableOrderResult](t, s.answer(s.client, more, "5000")).OrderId, *got.OrderId)
	is(t, "totalnya nambah", read[contract.Order](t, s.do("GET", "/orders/"+got.OrderId.String(), nil)).Total, "60000")

	no := uuid.New()
	read[any](t, send(tableOrder(code[2], no, "25000", dish(rice, 1, ""))))
	want(t, "tolak tanpa alasan", s.do("POST", "/table-orders/"+no.String()+"/reject", m{"note": ""}), 400, "INVALID_INPUT")
	passed(t, s.do("POST", "/table-orders/"+no.String()+"/reject", m{"note": "Dapurnya tutup"}))
	r := read[contract.TableOrderState](t, status(code[2], no))
	is(t, "pembeli baca alasannya", []any{r.Status, *r.Reason}, []any{"rejected", "Dapurnya tutup"})
	want(t, "disetujui sesudah ditolak", s.answer(s.client, no, "25000"), 422, "ALREADY_DONE")

	codes := map[string]int{}
	for _, w := range together(8, func(int) *httptest.ResponseRecorder {
		return send(tableOrder(code[3], uuid.New(), "25000", dish(rice, 1, "")))
	}) {
		codes[fmt.Sprint(w.Code)]++
	}
	is(t, "paling banyak 5 menunggu", codes, map[string]int{"200": 5, "422": 3})
	old := s.tables().Items[0].Id
	force(t, `UPDATE table_requests SET created_at = now() - interval '121 minutes' WHERE tenant_id = $1 AND id = $2`, s.tenant, old)
	want(t, "kelamaan", s.answer(s.client, old, "25000"), 422, "TOO_LATE")
	is(t, "pembeli lihat lewat", read[contract.TableOrderState](t, status(code[3], old)).Status, "expired")

	fresh := s.tableCodes(1)
	want(t, "kode lama mati", open(code[1]), 404, "TABLE_NOT_FOUND")
	want(t, "kirim pakai kode lama", send(tableOrder(code[1], uuid.New(), "5000", dish(tea, 1, ""))), 404, "TABLE_NOT_FOUND")
	is(t, "meja lain tetap", []int{open(fresh[1]).Code, open(code[2]).Code}, []int{200, 200})
	if n := scalar[int](t, `SELECT count(*) FROM identity.table_links WHERE encode(code_hash, 'escape') LIKE '%' || $1 || '%'`, code[2]); n != 0 {
		t.Error("kodenya tersimpan apa adanya")
	}

	passed(t, s.do("PUT", "/table-orders/open", m{"open": false}))
	want(t, "ditutup staf", open(code[2]), 422, "TABLE_CLOSED")
	passed(t, s.do("PUT", "/table-orders/open", m{"open": true}))
	passed(t, s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}))
	want(t, "turun paket", open(code[2]), 422, "TABLE_CLOSED")
	passed(t, s.do("PUT", "/table-orders/open", m{"open": false}))
	s.balanced()
}

// Kafe yang bayar dulu: permintaannya masuk keranjang tersimpan, bukan langsung dimasak.
func TestTableOrdersPaidFirst(t *testing.T) {
	s := newShop(t, "kafe", 1).open("0").grown().turnOn("meja")
	coffee := s.add("Kopi susu", "gelas", "18000", "10", nil)
	passed(t, s.do("PUT", "~/flows", m{"flows": []string{"M1"}, "outlet_id": nil, "expected_version": s.business().Version}))
	code := s.tableCodes(1)[1]
	passed(t, s.do("PUT", "/table-orders/open", m{"open": true}))
	id := uuid.New()
	read[any](t, guest("POST", "/v1/table-orders", tableOrder(code, id, "36000", dish(coffee, 2, "less sugar"))))
	got := read[contract.TableOrderResult](t, s.answer(s.client, id, "36000"))
	held := read[contract.HeldCartList](t, s.do("GET", "/held-carts", nil)).Items
	is(t, "masuk keranjang kasir", []any{got.OrderId == nil, len(held), held[0].Name, held[0].Total}, []any{true, 1, "Meja 1", "36000"})
	is(t, "belum dimasak", scalar[int](t, `SELECT count(*) FROM orders WHERE tenant_id = $1`, s.tenant), 0)

	// Satu alamat yang membanjiri satu meja berhenti sendiri.
	flood := client{ip: newIP()}
	last := 0
	for range 31 {
		last = flood.do("POST", "/v1/table-orders", encode(tableOrder(code, uuid.New(), "1", dish(coffee, 1, "")))).Code
	}
	is(t, "banjir ditahan", last, 429)
}
