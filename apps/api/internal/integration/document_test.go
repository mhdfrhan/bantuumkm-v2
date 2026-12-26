//go:build integration

package integration

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
)

func day(n int) string { return time.Now().AddDate(0, 0, n).Format("2006-01-02") }

func (s shop) paper(c client, order uuid.UUID, body m) *httptest.ResponseRecorder {
	return s.as(c, "POST", "/orders/"+order.String()+"/documents", body)
}

func (s shop) linked(order, id uuid.UUID) string {
	s.t.Helper()
	return read[contract.ReceiptLink](s.t, s.do("POST", fmt.Sprintf("/orders/%s/documents/%s/link", order, id), nil)).Code
}

func openPaper(path, code string) *httptest.ResponseRecorder {
	return client{ip: newIP()}.do("POST", "/v1/documents"+path, js(m{"code": code}))
}

func TestDocuments(t *testing.T) {
	s := newShop(t, "print", 1).open("0").grown()
	p := s.add("Kaos sablon", "pcs", "65000", "500", nil)
	settings := func(c client, body m) *httptest.ResponseRecorder {
		return s.as(c, "PUT", "~/document-settings", body)
	}
	set := read[contract.DocumentSettings](t, settings(s.client, m{"terms": " Uang muka  separuh.\nSisanya waktu selesai. ", "signer": "Bu Sari", "expected_version": 0}))
	is(t, "syaratnya dirapikan", []string{set.Terms, set.Signer, fmt.Sprint(set.Version)}, []string{"Uang muka separuh.\nSisanya waktu selesai.", "Bu Sari", "1"})
	want(t, "pengaturan basi", settings(s.client, m{"terms": "", "signer": "", "expected_version": 0}), 409, "VERSION_CONFLICT")

	o := s.order(m{"module": "pekerjaan", "title": "Kaos reuni", "customer": "Bu Ani Rahasia", "ends_at": time.Now().Add(72 * time.Hour), "lines": []m{line(p, 0, "100", nil)}, "discount": m{"kind": "amount", "value": "500000"}})
	list := func() []contract.BusinessDocument {
		return read[contract.BusinessDocuments](t, s.do("GET", "/orders/"+o.Id.String()+"/documents", nil)).Items
	}
	quote := m{"kind": "quote", "note": "<script>alert(1)</script>", "terms": set.Terms, "valid_until": day(7), "expected_revision": 0}
	for name, change := range map[string]m{"tanpa tanggal": {"valid_until": nil}, "tanggal lewat": {"valid_until": day(-2)}, "tanggal kejauhan": {"valid_until": day(400)}, "bukan tanggal": {"valid_until": "besok"}, "jenis karangan": {"kind": "faktur"}, "kepanjangan": {"note": strings.Repeat("a", 1001)}} {
		want(t, name, s.paper(s.client, o.Id, with(quote, change)), 400, "INVALID_INPUT")
	}
	one := read[contract.BusinessDocument](t, s.paper(s.client, o.Id, quote))
	is(t, "isi penawaran", []string{one.Number, fmt.Sprint(one.Revision), *one.Content.Recipient, one.Content.Lines[0].Value.String(), one.Content.Discount.String(), one.Content.Total.String(), one.Content.Signer}, []string{"PN-0001", "1", "Bu Ani Rahasia", "6500000", "500000", "6000000", "Bu Sari"})
	want(t, "ditekan dua kali", s.paper(s.client, o.Id, quote), 422, "DOCUMENT_CHANGED")
	handover := read[contract.BusinessDocument](t, s.paper(s.client, o.Id, m{"kind": "handover", "expected_revision": 0}))
	is(t, "serah terima tanpa harga", []string{handover.Number, handover.Content.Total.String(), handover.Content.Lines[0].Value.String()}, []string{"ST-0001", "0", "0"})

	code := s.linked(o.Id, one.Id)
	is(t, "kodenya tetap", s.linked(o.Id, one.Id), code)
	w := openPaper("", code)
	pub := read[contract.PublicDocument](t, w)
	if strings.Contains(w.Body.String(), "Rahasia") || strings.Contains(w.Body.String(), one.Id.String()) {
		t.Errorf("tautan umum memuat nama atau nomor dalam: %s", w.Body)
	}
	is(t, "versi pertama masih yang terbaru", []string{fmt.Sprint(pub.Latest), pub.Content.Total.String()}, []string{"true", "6000000"})
	want(t, "kode dokumen dibuka sebagai nota", client{ip: newIP()}.do("POST", "/v1/receipts", js(m{"code": code})), 404, "RECEIPT_NOT_FOUND")
	nota := read[contract.ReceiptLink](t, s.do("POST", "/orders/"+o.Id.String()+"/link", nil)).Code
	want(t, "kode nota dibuka sebagai dokumen", openPaper("", nota), 404, "DOCUMENT_NOT_FOUND")
	want(t, "kode nota disetujui", openPaper("/accept", nota), 404, "DOCUMENT_NOT_FOUND")

	// Pesanannya berubah. Yang sudah dikirim tetap, dan harga barunya cuma ada di versi baru.
	two := read[contract.BusinessDocument](t, s.paper(s.client, o.Id, with(quote, m{"expected_revision": 1, "note": "Harga baru"})))
	is(t, "nomornya sama, versinya naik", []string{two.Number, fmt.Sprint(two.Revision)}, []string{"PN-0001", "2"})
	old := read[contract.PublicDocument](t, openPaper("", code))
	is(t, "versi lama tetap bisa dibuka", []string{old.Content.Note, fmt.Sprint(old.Latest)}, []string{"<script>alert(1)</script>", "false"})
	want(t, "menyetujui versi lama", openPaper("/accept", code), 422, "DOCUMENT_CHANGED")
	want(t, "menyetujui serah terima", openPaper("/accept", s.linked(o.Id, handover.Id)), 404, "DOCUMENT_NOT_FOUND")

	code2 := s.linked(o.Id, two.Id)
	var wg sync.WaitGroup
	got := make([]int, 4)
	for i := range got {
		wg.Go(func() { got[i] = openPaper("/accept", code2).Code })
	}
	wg.Wait()
	is(t, "ditekan berkali-kali tetap satu persetujuan", fmt.Sprint(got), "[200 200 200 200]")
	first := list()
	is(t, "tercatat di versi dua", []string{fmt.Sprint(first[1].Revision), fmt.Sprint(first[1].AcceptedAt != nil), fmt.Sprint(first[2].AcceptedAt == nil)}, []string{"2", "true", "true"})
	read[contract.PublicDocument](t, openPaper("/accept", code2))
	is(t, "waktunya nggak berubah", first[1].AcceptedAt.Equal(*list()[1].AcceptedAt), true)

	if w := s.do("DELETE", fmt.Sprintf("/orders/%s/documents/%s/link", o.Id, one.Id), nil); w.Code != 204 {
		t.Fatal(w.Body)
	}
	want(t, "tautan yang dicabut", openPaper("", code), 404, "DOCUMENT_NOT_FOUND")
	if fresh := s.linked(o.Id, one.Id); fresh == code {
		t.Error("kode yang sudah dicabut kepakai lagi")
	}

	// Turun paket: yang sudah ada tetap terbaca dan bisa dicabut, yang baru minta naik paket.
	if w := s.do("PUT", "~/billing/trial-plan", m{"plan": "mulai"}); w.Code != 200 && w.Code != 204 {
		t.Fatal(w.Body)
	}
	want(t, "dokumen baru di paket Mulai", s.paper(s.client, o.Id, with(quote, m{"expected_revision": 2})), 403, "PLAN_REQUIRED")
	is(t, "yang lama tetap ada", len(list()), 3)
	is(t, "tautan pembeli tetap jalan", openPaper("", code2).Code, 200)
}

func TestDocumentAttacks(t *testing.T) {
	s := newShop(t, "print", 2).open("0").grown()
	p := s.add("Kaos sablon", "pcs", "65000", "500", nil)
	body := m{"module": "pekerjaan", "title": "Kaos", "customer": "Bu Ani", "ends_at": time.Now().Add(72 * time.Hour), "lines": []m{line(p, 0, "2", nil)}}
	o := s.order(body)
	quote := m{"kind": "quote", "valid_until": day(7), "expected_revision": 0}
	d := read[contract.BusinessDocument](t, s.paper(s.client, o.Id, quote))
	for _, extra := range []m{{"total": "1"}, {"lines": []m{}}, {"accepted_at": time.Now()}, {"revision": 9}} {
		want(t, "isian selundupan", s.paper(s.client, o.Id, with(quote, extra)), 400, "INVALID_INPUT")
	}
	want(t, "dokumen dari cabang lain", s.branch(1).paper(s.client, o.Id, quote), 404, "NOT_FOUND")
	want(t, "dokumen milik pesanan lain", s.do("POST", fmt.Sprintf("/orders/%s/documents/%s/link", s.order(body).Id, d.Id), nil), 404, "NOT_FOUND")
	finance := s.hire(t, "Fina", s.role(t, "finance"), s.out)
	if w := s.as(finance.client, "PUT", "~/document-settings", m{"terms": "x", "signer": "x", "expected_version": 0}); w.Code != 403 {
		t.Errorf("keuangan mengganti syarat: %d", w.Code)
	}
	stranger := newShop(t, "print", 1)
	want(t, "orang lain", s.paper(stranger.client, o.Id, quote), 404, "NOT_FOUND")
	for _, code := range []string{"", "A", strings.Repeat("A", 20), strings.Repeat("%", 20)} {
		if w := openPaper("", code); w.Code != 404 {
			t.Errorf("kode tebakan %q: %d", code, w.Code)
		}
	}

	// Database sendiri yang menolak isi yang diganti atau persetujuan yang ditarik.
	code := s.linked(o.Id, d.Id)
	for name, q := range map[string]string{"isi": `UPDATE order_documents SET sealed_content = '\x00' WHERE id = $1`, "setuju": `UPDATE order_documents SET accepted_at = now() + interval '1 day' WHERE id = $1 AND accepted_at IS NOT NULL`} {
		if name == "setuju" {
			read[contract.PublicDocument](t, openPaper("/accept", code))
		}
		if _, err := admin.Exec(t.Context(), q, d.Id); err == nil {
			t.Errorf("%s yang terkunci bisa diganti", name)
		}
	}

	// Masa berlaku habis, dibatalkan, lalu dihapus.
	late := s.order(body)
	e := read[contract.BusinessDocument](t, s.paper(s.client, late.Id, quote))
	lateCode := s.linked(late.Id, e.Id)
	force(t, `UPDATE order_documents SET valid_until = current_date - 2 WHERE id = $1`, e.Id)
	want(t, "penawaran kedaluwarsa", openPaper("/accept", lateCode), 422, "DOCUMENT_EXPIRED")
	force(t, `UPDATE order_documents SET valid_until = current_date + 5 WHERE id = $1`, e.Id)
	s.next(&late, "cancel", m{"reason": "Batal", "used": false})
	want(t, "pesanan yang batal disetujui", openPaper("/accept", lateCode), 422, "ALREADY_DONE")
	want(t, "dokumen buat pesanan yang batal", s.paper(s.client, late.Id, with(quote, m{"expected_revision": 1})), 422, "ALREADY_DONE")

	gone := s.order(body)
	g := read[contract.BusinessDocument](t, s.paper(s.client, gone.Id, quote))
	goneCode := s.linked(gone.Id, g.Id)
	if w := s.do("DELETE", fmt.Sprintf("/orders/%s?expected_version=%d", gone.Id, gone.Version), nil); w.Code != 204 {
		t.Fatal(w.Body)
	}
	want(t, "pesanan di Sampah", openPaper("", goneCode), 404, "DOCUMENT_NOT_FOUND")
	if w := s.do("DELETE", "~/trash/order/"+gone.Id.String(), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	is(t, "isinya ikut kehapus selamanya", scalar[int](t, `SELECT count(*) FROM order_documents WHERE id = $1 AND sealed_content IS NOT NULL`, g.Id), 0)
}
