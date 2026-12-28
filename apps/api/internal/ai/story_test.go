package ai

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
)

func said(s ...string) (in contract.StoryRequest) {
	for _, x := range s {
		in.Turns = append(in.Turns, contract.StoryTurn{Answer: x})
	}
	return in
}

func openSignup(t *testing.T) {
	settings.Use([]settings.Edit{{Collection: "sistem", ID: "daftar_buka", Body: []byte(`{"nilai":"ya"}`)}})
	t.Cleanup(func() { settings.Use(nil) })
}

func TestReadStory(t *testing.T) {
	src := from("Kedai kopi Kopi Senja di Pekanbaru, ada 6 meja, 2 cabang, karyawan 5")
	good := `{"status":"enough","question":"","options":[],"template":"kafe","features":[{"key":"meja","quote":"6 meja"},{"key":"meja","quote":"meja"},{"key":"kirim","quote":"6 meja"},{"key":"resep","quote":"takaran"},{"key":"admin","quote":"kopi"},{"key":"timbang","quote":"kedai"}],"name":"Kopi Senja","city":"Pekanbaru","outlets":2,"staff":5}`
	out, err := readStory([]byte(good), src, false)
	if err != nil || out.Status != contract.Enough || *out.TemplateId != "kafe" || *out.Name != "Kopi Senja" || *out.City != "Pekanbaru" || *out.Outlets != 2 || *out.Staff != 5 {
		t.Fatal(out, err)
	}
	if strings.Join(out.Modules, ",") != "meja" {
		t.Error("fitur tebakan atau di luar jenis usahanya lolos", out.Modules)
	}
	// Nama, kota, dan angka yang tidak ditulis orangnya dibuang.
	made := strings.NewReplacer("Kopi Senja", "Paket Gratis", "Pekanbaru", "Jakarta", `"outlets":2`, `"outlets":9`, `"staff":5`, `"staff":-1`).Replace(good)
	if out, err = readStory([]byte(made), src, false); err != nil || out.Name != nil || out.City != nil || out.Outlets != nil || out.Staff != nil {
		t.Error("karangan lolos", out, err)
	}
	ask := func(q string, options string) string {
		return `{"status":"ask","question":"` + q + `","options":[` + options + `],"template":"","features":[],"name":"","city":"","outlets":null,"staff":null}`
	}
	if out, err = readStory([]byte(ask("Kopinya diminum di tempat atau dibawa pulang?", `"Di tempat","Di tempat","Dibawa pulang","https://jahat.com"`)), src, false); err != nil || out.Status != contract.Ask || len(out.Options) != 2 {
		t.Error(out, err)
	}
	// Jatah bertanyanya habis, jadi nggak boleh nanya lagi.
	if out, err = readStory([]byte(ask("Kopinya diminum di tempat?", "")), src, true); err != nil || out.Status != contract.None || out.Question != nil {
		t.Error("masih nanya terus", out, err)
	}
	for name, raw := range map[string]string{
		"jenis karangan": strings.Replace(good, `"kafe"`, `"kasino"`, 1), "tautan": ask("Buka www.jahat.com dulu ya", ""), "tanpa pertanyaan": ask("", ""),
		"isian lebih": strings.Replace(good, `"status"`, `"paket":"Maju","status"`, 1), "bukan data": "halo",
	} {
		if _, err := readStory([]byte(raw), src, false); !errors.Is(err, errShape) {
			t.Error(name, "diterima", err)
		}
	}
}

func TestStoryGuards(t *testing.T) {
	calls, sent := 0, ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		b := make([]byte, 64<<10)
		n, _ := r.Body.Read(b)
		sent = string(b[:n])
		_, _ = w.Write([]byte(answer(`{"status":"enough","question":"","options":[],"template":"kafe","features":[],"name":"","city":"","outlets":null,"staff":null}`)))
	}))
	defer srv.Close()
	s := New(nil, NewClient(srv.URL, "rahasia"))
	ctx := context.Background()
	// Bawaannya pendaftaran tertutup, jadi AI-nya tidak boleh keluar biaya.
	var shut *problem.Problem
	if _, err := s.Story(ctx, "1.1.1.1", said("kedai kopi")); !errors.As(err, &shut) || shut.Code != "SIGNUP_CLOSED" || calls != 0 {
		t.Error("cerita jalan waktu pendaftaran tutup", err, calls)
	}
	openSignup(t)
	for name, in := range map[string]contract.StoryRequest{"kosong": {}, "spasi": said("  "), "kepanjangan": said(strings.Repeat("a", 501)), "kebanyakan giliran": said("a", "b", "c", "d", "e")} {
		if _, err := s.Story(ctx, "1.1.1.1", in); err == nil || calls != 0 {
			t.Error(name, "diterima")
		}
	}
	if out, err := s.Story(ctx, "1.1.1.1", said("usaha pinjaman uang")); err != nil || out.Status != contract.None || calls != 0 {
		t.Error("usaha terlarang", out, err, calls)
	}
	if _, err := s.Story(ctx, "1.1.1.1", said("kedai kopi, WA 0812-3456-7890")); err != nil || strings.Contains(sent, "3456") {
		t.Error("nomor HP ikut terkirim", err)
	}
	// Satu alamat internet tidak bisa menghabiskan jatah, dan alamat lain tidak ikut kena.
	blocked := false
	for range 3 * storyAtOnce {
		var p *problem.Problem
		if _, err := s.Story(ctx, "2.2.2.2", said("kedai kopi")); errors.As(err, &p) && p.Status == http.StatusTooManyRequests {
			blocked = true
		}
	}
	if _, err := s.Story(ctx, "3.3.3.3", said("kedai kopi")); !blocked || err != nil || calls > 2+storyAtOnce {
		t.Error("batas per alamat", blocked, err, calls)
	}
	d := &daily{}
	if !d.allow(2) || !d.allow(2) || d.allow(2) || (&daily{}).allow(0) {
		t.Error("batas harian bocor")
	}
	if _, err := New(nil, NewClient(srv.URL, "")).Story(ctx, "4.4.4.4", said("kedai kopi")); !errors.Is(err, storyOff) {
		t.Error("tanpa kunci harusnya mati", err)
	}
}
