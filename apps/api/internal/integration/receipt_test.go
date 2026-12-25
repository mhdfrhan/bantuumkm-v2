//go:build integration

package integration

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"net/http/httptest"
	"strings"
	"testing"

	"bantuumkm/api/internal/contract"
)

func drawing(side int) string {
	img := image.NewRGBA(image.Rect(0, 0, side, side))
	for i := range side {
		img.Set(i, i, color.RGBA{0, 92, 61, 255})
	}
	var b bytes.Buffer
	jpeg.Encode(&b, img, nil)
	return base64.StdEncoding.EncodeToString(b.Bytes())
}

// Logo, tagline, sosmed, dan bentuk nota: butuh lisensi, cuma pemilik yang mengubah, dan tidak bisa membawa isi lain.
func TestReceiptIdentity(t *testing.T) {
	s := newShop(t, "kelontong", 1).open("0")
	look := m{"tagline": "Sembako murah", "instagram": "https://www.instagram.com/Toko.Sari/?igsh=x", "tiktok": "@tokosari", "facebook": "Toko Bu Sari", "website": "https://tokosari.com/", "shape": "torn"}
	save := func(s shop, extra m) *httptest.ResponseRecorder {
		return s.do("PATCH", "~", with(m{"name": "Toko", "receipt_address": "", "receipt_phone": "", "receipt_footer": "", "expected_version": s.business().Version}, extra))
	}
	logo := func(s shop, jpeg string) *httptest.ResponseRecorder {
		return s.do("PUT", "~/logo", m{"jpeg": jpeg})
	}
	want(t, "hiasan tanpa lisensi", save(s, m{"receipt_identity": look}), 400, "INVALID_INPUT")
	want(t, "logo tanpa lisensi", logo(s, drawing(64)), 400, "INVALID_INPUT")
	s.buy(m{"kind": "addon", "addon": "brand_receipt", "count": 1})
	is(t, "pasang", save(s, m{"receipt_identity": look}).Code, 204)
	got := s.business().ReceiptIdentity
	is(t, "rapi", got, "{Toko Bu Sari toko.sari torn Sembako murah tokosari tokosari.com}")
	is(t, "isian lama tidak menghapus", save(s, nil).Code, 204)
	is(t, "masih ada", s.business().ReceiptIdentity, got)
	for name, bad := range map[string]m{
		"akun berisi alamat lain": {"instagram": "evil.com/x"}, "akun berisi skrip": {"tiktok": "a\"><script>"},
		"web javascript": {"website": "javascript:alert(1)"}, "web berisi akun": {"website": "bank.co.id@evil.com"}, "bentuk ngawur": {"shape": "bulat"},
		"tagline kepanjangan": {"tagline": strings.Repeat("a", 81)},
	} {
		want(t, name, save(s, m{"receipt_identity": with(look, bad)}), 400, "INVALID_INPUT")
	}

	var p bytes.Buffer
	png.Encode(&p, image.NewRGBA(image.Rect(0, 0, 64, 64)))
	for name, bad := range map[string]string{
		"bukan gambar": base64.StdEncoding.EncodeToString([]byte("<svg onload=alert(1)>")), "png": base64.StdEncoding.EncodeToString(p.Bytes()),
		"bukan base64": "***", "kekecilan": drawing(16), "kebesaran": drawing(401), "kosong": "",
	} {
		want(t, name, logo(s, bad), 400, "INVALID_INPUT")
	}
	raw, _ := base64.StdEncoding.DecodeString(drawing(64))
	is(t, "pasang logo", logo(s, base64.StdEncoding.EncodeToString(append(raw, []byte("RAHASIA-LOKASI")...))).Code, 204)
	stored := scalar[[]byte](t, `SELECT jpeg FROM business_logos WHERE tenant_id = $1`, s.tenant)
	is(t, "isi tempelan dibuang", bytes.Contains(stored, []byte("RAHASIA")), false)
	tag := s.business().ReceiptLogo
	is(t, "sidik logo", len(tag), 16)

	item := s.add("Kopi", "pcs", "5000", "10", nil)
	sold := s.sold(sell(cart(line(item, 0, "1", nil)), "cash", "5000", nil))
	code := read[contract.ReceiptLink](t, s.do("PUT", "/sales/"+sold.Sale.Id.String()+"/link", nil)).Code
	open := func() contract.PublicReceipt {
		return read[contract.PublicReceipt](t, client{ip: newIP()}.do("POST", "/v1/receipts", `{"code":"`+code+`"}`))
	}
	r := open()
	is(t, "nota pembeli", *r.Identity, got)
	is(t, "logo pembeli", *r.Logo, base64.StdEncoding.EncodeToString(stored))

	other := newShop(t, "kelontong", 1)
	want(t, "logo usaha lain", other.client.do("GET", "/v1/tenants/"+s.tenant.String()+"/businesses/"+s.business().Id.String()+"/logo", ""), 404, "NOT_FOUND")
	want(t, "ganti logo usaha lain", other.client.do("PUT", "/v1/tenants/"+s.tenant.String()+"/businesses/"+s.business().Id.String()+"/logo", `{"jpeg":"`+drawing(64)+`"}`), 404, "NOT_FOUND")
	is(t, "logonya tidak berubah", s.business().ReceiptLogo, tag)

	s.later(t, 90)
	is(t, "paket habis, polos lagi", []any{s.business().ReceiptIdentity.Tagline, s.business().ReceiptLogo, open().Logo == nil, open().Identity.Shape}, "[  true soft]")
	want(t, "logo tidak dikirim", s.do("GET", "~/logo", nil), 404, "NOT_FOUND")
	s.buy(wantPlan("mulai", 1))
	is(t, "balik sendiri", s.business().ReceiptLogo, tag)
	is(t, "lepas logo", s.do("DELETE", "~/logo", nil).Code, 204)
	is(t, "tanpa logo", []any{s.business().ReceiptLogo, open().Logo == nil}, "[ true]")
}
