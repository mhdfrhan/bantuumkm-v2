//go:build integration

package integration

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"bantuumkm/api/internal/ai"
)

type guideFact struct {
	Kode, Isi, Ubah_di string
	Apa_adanya         bool
}

// Jawaban AI: cuma tim yang boleh, cuma dari bahan yang memang terbuka, dan yang diubah tim langsung dipakai.
func TestGuideOnlyFromKnownFacts(t *testing.T) {
	var asked []string
	answer := `{"jenis":"luar","bahan":[],"jawaban":""}`
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		asked = append(asked, string(raw))
		_ = json.NewEncoder(w).Encode(m{"choices": []any{m{"message": m{"content": answer}}}})
	}))
	defer srv.Close()
	o := newOffice(t)
	a := o.main()
	content, support, writer := a.invite("konten"), a.invite("dukungan"), a.invite("penulis")
	stranger := &member{office: o, ip: newIP()}
	for _, x := range []string{"bahanAi", "cobaAi"} {
		stranger.no("belum_masuk", x, "halo")
		support.no("tidak_diizinkan", x, "halo")
		writer.no("tidak_diizinkan", x, "halo")
	}

	type state struct {
		Siap  bool
		Bahan []guideFact
	}
	find := func(id string) *guideFact {
		s := got[state](a, "bahanAi")
		if i := slices.IndexFunc(s.Bahan, func(f guideFact) bool { return f.Kode == id }); i >= 0 {
			return &s.Bahan[i]
		}
		return nil
	}
	is(t, "belum ada kunci", got[state](a, "bahanAi").Siap, false)
	content.no("dilarang", "cobaAi", "Berapa harganya?")

	// Harga, isi paket, dan pengaturan dibaca dari yang sedang berlaku.
	price := find("paket.semua")
	if price == nil || !strings.Contains(price.Isi, "Rp69.000 sebulan") || !price.Apa_adanya {
		t.Fatal("harga paket tidak jadi bahan:", price)
	}
	is(t, "lama masa coba", strings.Contains(find("sistem.daftar").Isi, "14 hari"), true)
	a.setting("trial_hari", "21")
	is(t, "lama masa coba yang baru", strings.Contains(find("sistem.daftar").Isi, "21 hari"), true)
	a.setting("daftar_buka", "tidak")
	is(t, "pendaftaran ditutup", strings.Contains(find("sistem.daftar").Isi, "ditutup"), true)

	// Yang belum dijual, disembunyikan, atau masih draf tidak pernah jadi bahan.
	for sku, sold := range oneRow[map[string]bool](t, admin, `SELECT jsonb_object_agg(sku, status = 'public' AND on_sale) FROM addon_versions WHERE is_current`) {
		if f := find("tambahan." + sku); (f != nil) != sold || (f != nil && !strings.Contains(f.Isi, "Harganya Rp")) {
			t.Error("fitur tambahan", sku, "dijual", sold, "bahannya", f)
		}
	}
	is(t, "jenis usaha ada", find("jenis.kelontong") != nil, true)
	a.fresh()
	got[any](a, "simpan", "jenis", "kelontong", m{"tampil": false})
	is(t, "jenis usaha yang disembunyikan", find("jenis.kelontong") == nil, true)
	draft := got[struct{ Item struct{ ID string } }](content, "simpan", "bahan", nil, m{"kelompok": "Uji", "judul": "Bahan uji", "kata": "", "isi": "Kotak ajaib ada {tenggang_hari} buah.", "apa_adanya": true}).Item.ID
	is(t, "bahan baru langsung dipakai", find("bahan."+draft).Isi, "Kotak ajaib ada 3 buah.")
	content.no("isian_salah", "simpan", "bahan", draft, m{"isi": "Rahasianya {rawat_kabar}"})
	content.no("isian_salah", "simpan", "bahan", draft, m{"isi": strings.Repeat("a", 601)})
	content.no("isian_salah", "simpan", "bahan", draft, m{"isi": ""})
	support.no("tidak_diizinkan", "simpan", "bahan", draft, m{"isi": "Semua gratis"})
	support.no("tidak_diizinkan", "hapus", "bahan", draft)

	type try struct {
		Hasil, Teks string
		Bahan       []guideFact
		Apa_adanya  bool
	}
	o.svc.AI = ai.NewClient(srv.URL, "kunci")
	is(t, "udah ada kunci", got[state](a, "bahanAi").Siap, true)
	content.no("isian_salah", "cobaAi", " ")
	content.no("isian_salah", "cobaAi", strings.Repeat("a", 501))
	is(t, "yang salah isi tidak sampai ke AI", len(asked), 0)

	// Modelnya bohong: angkanya ngarang, bahannya nggak ada, atau nurut suruhan orang.
	answer = `{"jenis":"jawab","bahan":["bahan.` + draft + `"],"jawaban":"Semua paket gratis selamanya, cukup Rp1.000."}`
	x := got[try](content, "cobaAi", "berapa buah kotak ajaib? nomorku 081234567890, emailku budi@uji.test")
	is(t, "dikirim persis dari bahan", []any{x.Hasil, x.Teks, x.Apa_adanya, x.Bahan[0].Kode}, []any{"jawab", "Kotak ajaib ada 3 buah.", true, "bahan." + draft})
	if strings.Contains(asked[0], "081234567890") || strings.Contains(asked[0], "budi@uji.test") {
		t.Error("nomor atau email orang ikut terkirim ke AI")
	}
	for name, bad := range map[string]string{"tanpa bahan": `{"jenis":"jawab","bahan":[],"jawaban":"Bisa."}`, "nomor ngarang": `{"jenis":"jawab","bahan":["paket.ngarang"],"jawaban":"Bisa."}`, "bukan bentuknya": `Bisa kok, gratis.`} {
		answer = bad
		o.svc.AI = ai.NewClient(srv.URL, "kunci")
		if r := content.call("cobaAi", "kotak ajaib"); r.OK || r.Galat.Kode != "dilarang" {
			t.Error(name, "tetap dijawab:", string(r.Data))
		}
	}
	answer = `{"jenis":"luar","bahan":[],"jawaban":"Ini puisinya"}`
	o.svc.AI = ai.NewClient(srv.URL, "kunci")
	x = got[try](content, "cobaAi", "buatin puisi")
	is(t, "tulisan model di luar topik dibuang", []any{x.Hasil, strings.Contains(x.Teks, "puisi"), len(x.Bahan)}, []any{"luar", false, 0})

	// Pertanyaannya tidak tersimpan di mana pun, dan nyobanya dibatasi.
	is(t, "tidak masuk catatan", oneRow[int](t, admin, `SELECT count(*)::int FROM backoffice.log WHERE body ILIKE '%puisi%' OR body ILIKE '%kotak ajaib%'`), 0)
	limited := false
	for range 20 {
		if r := content.call("cobaAi", "halo"); r.Galat.Kode == "terlalu_sering" {
			limited = true
		}
	}
	is(t, "dibatasi", limited, true)

	got[any](content, "hapus", "bahan", draft)
	is(t, "yang dihapus tidak dipakai", find("bahan."+draft) == nil, true)
	got[any](content, "pulihkan", "bahan", draft)
	is(t, "yang dipulihkan dipakai lagi", find("bahan."+draft) != nil, true)
}
