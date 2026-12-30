package fcm

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

var secretKey = func() *rsa.PrivateKey { k, _ := rsa.GenerateKey(rand.Reader, 2048); return k }()

func account(t *testing.T, change map[string]any) string {
	t.Helper()
	der, err := x509.MarshalPKCS8PrivateKey(secretKey)
	if err != nil {
		t.Fatal(err)
	}
	x := map[string]any{"type": "service_account", "project_id": "bantu-uji", "client_email": "kirim@bantu-uji.iam.gserviceaccount.com",
		"private_key": string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der})), "token_uri": "https://jahat.test/token"}
	for k, v := range change {
		x[k] = v
	}
	raw, _ := json.Marshal(x)
	return base64.StdEncoding.EncodeToString(raw)
}

// google meniru penukar izin dan pengirimnya.
type google struct {
	*httptest.Server
	asked, sent atomic.Int32
	life        int
	answer      func(w http.ResponseWriter, body map[string]any)
	last        atomic.Pointer[string]
	bad         atomic.Pointer[string]
}

func (g *google) fault(why string) { g.bad.CompareAndSwap(nil, &why) }

func newGoogle(t *testing.T) (*google, *Client) {
	t.Helper()
	g := &google{life: 3600}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /token", func(w http.ResponseWriter, r *http.Request) {
		n := g.asked.Add(1)
		parts := strings.Split(r.FormValue("assertion"), ".")
		if len(parts) != 3 {
			g.fault("bukan tanda tangan")
			return
		}
		mark, _ := base64.RawURLEncoding.DecodeString(parts[2])
		sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
		if rsa.VerifyPKCS1v15(&secretKey.PublicKey, crypto.SHA256, sum[:], mark) != nil {
			g.fault("tanda tangannya salah")
		}
		raw, _ := base64.RawURLEncoding.DecodeString(parts[1])
		var c struct {
			Iss, Scope, Aud string
			Iat, Exp        int64
		}
		json.Unmarshal(raw, &c)
		if c.Aud != "https://oauth2.googleapis.com/token" || c.Scope != "https://www.googleapis.com/auth/firebase.messaging" || c.Exp-c.Iat != 3600 || !strings.HasPrefix(c.Iss, "kirim@") {
			g.fault("isi izinnya salah: " + string(raw))
		}
		fmt.Fprintf(w, `{"access_token":"izin-%d","expires_in":%d}`, n, g.life)
	})
	mux.HandleFunc("POST /v1/projects/bantu-uji/messages:send", func(w http.ResponseWriter, r *http.Request) {
		g.sent.Add(1)
		raw, _ := io.ReadAll(r.Body)
		s := string(raw)
		g.last.Store(&s)
		if !strings.HasPrefix(r.Header.Get("Authorization"), "Bearer izin-") {
			g.fault("tanpa izin")
		}
		var body map[string]any
		json.Unmarshal(raw, &body)
		if g.answer != nil {
			g.answer(w, body)
			return
		}
		io.WriteString(w, `{"name":"projects/bantu-uji/messages/1"}`)
	})
	g.Server = httptest.NewServer(mux)
	t.Cleanup(func() {
		g.Close()
		if x := g.bad.Load(); x != nil {
			t.Error(*x)
		}
	})
	c, err := New(account(t, nil))
	if err != nil {
		t.Fatal(err)
	}
	if err = c.Local(g.URL); err != nil {
		t.Fatal(err)
	}
	return g, c
}

func refuse(status int, code string) func(http.ResponseWriter, map[string]any) {
	return func(w http.ResponseWriter, _ map[string]any) {
		w.WriteHeader(status)
		fmt.Fprintf(w, `{"error":{"code":%d,"status":"X","message":"token-rahasia","details":[{"@type":"type.googleapis.com/google.firebase.fcm.v1.FcmError","errorCode":%q}]}}`, status, code)
	}
}

var news = Message{ID: "0193b1b0-0000-7000-8000-000000000001", Kind: "stok_menipis", Title: "Ada barang mau habis", Body: "Buka buat lihat.", Life: time.Hour}

func TestSendsOnlyWhatGoogleMaySee(t *testing.T) {
	g, c := newGoogle(t)
	if err := c.Send(t.Context(), "token-hp", news); err != nil {
		t.Fatal(err)
	}
	want := `{"message":{"android":{"notification":{"channel_id":"kabar","default_sound":true,"tag":"` + news.ID + `","visibility":"PRIVATE"},"priority":"HIGH","restricted_package_name":"id.bantuumkm.kasir","ttl":"3600s"},"data":{"id":"` + news.ID + `","kind":"stok_menipis"},"notification":{"body":"Buka buat lihat.","title":"Ada barang mau habis"},"token":"token-hp"},"validate_only":false}`
	if got := *g.last.Load(); got != want {
		t.Errorf("kirimannya\n%s\nharusnya\n%s", got, want)
	}
	short := news
	short.Life = time.Second
	c.Send(t.Context(), "token-hp", short)
	if !strings.Contains(*g.last.Load(), `"ttl":"60s"`) {
		t.Error("umurnya", *g.last.Load())
	}
}

func TestPermitIsShared(t *testing.T) {
	g, c := newGoogle(t)
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			if err := c.Send(context.Background(), "token-hp", news); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	if g.asked.Load() != 1 || g.sent.Load() != 20 {
		t.Error("izin diminta", g.asked.Load(), "kiriman", g.sent.Load())
	}
	c.until = time.Now()
	c.Send(t.Context(), "token-hp", news)
	if g.asked.Load() != 2 {
		t.Error("izin yang habis masih dipakai")
	}
}

func TestOnlyDeadPhonesAreForgotten(t *testing.T) {
	for _, x := range []struct {
		status int
		code   string
		gone   bool
		rests  bool
	}{
		{404, "UNREGISTERED", true, false}, {403, "SENDER_ID_MISMATCH", true, false}, {400, "INVALID_ARGUMENT", false, false},
		{404, "NOT_FOUND", false, true}, {403, "PERMISSION_DENIED", false, true}, {429, "QUOTA_EXCEEDED", false, true}, {500, "INTERNAL", false, true}, {503, "UNAVAILABLE", false, true}, {401, "UNAUTHENTICATED", false, true},
	} {
		t.Run(x.code, func(t *testing.T) {
			g, c := newGoogle(t)
			g.answer = refuse(x.status, x.code)
			err := c.Send(t.Context(), "token-hp", news)
			if err == nil || errors.Is(err, ErrGone) != x.gone {
				t.Fatal("jawabannya", err)
			}
			if s := err.Error(); strings.Contains(s, "token") || strings.Contains(s, "izin-") || strings.Contains(s, "http") {
				t.Error("pesannya bocor:", s)
			}
			g.answer = nil
			c.Send(t.Context(), "token-hp", news)
			if rested := g.sent.Load() == 1; rested != x.rests {
				t.Error("istirahat", rested)
			}
			c.paused = time.Time{}
			if err = c.Send(t.Context(), "token-hp", news); err != nil {
				t.Error("tidak pulih:", err)
			}
			if x.status == 401 && g.asked.Load() != 2 {
				t.Error("izin yang ditolak masih dipakai")
			}
		})
	}
}

func TestGoogleIsFixedAndSilent(t *testing.T) {
	c, err := New(account(t, nil))
	if err != nil {
		t.Fatal(err)
	}
	if c.issuer != "https://oauth2.googleapis.com/token" || c.base != "https://fcm.googleapis.com" {
		t.Error("alamatnya ikut isi berkas:", c.issuer, c.base)
	}
	for _, at := range []string{"https://jahat.test", "http://jahat.test", "http://127.0.0.1.jahat.test", "http://localhost:1", "https://127.0.0.1"} {
		if c.Local(at) == nil {
			t.Error("boleh ke", at)
		}
	}
	// Pengalihan tidak diikuti, jadi izinnya tidak ikut terbawa ke tempat lain.
	var stolen atomic.Int32
	thief := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { stolen.Add(1) }))
	defer thief.Close()
	g, c := newGoogle(t)
	g.answer = func(w http.ResponseWriter, _ map[string]any) {
		w.Header().Set("Location", thief.URL)
		w.WriteHeader(http.StatusTemporaryRedirect)
	}
	if c.Send(t.Context(), "token-hp", news) == nil || stolen.Load() != 0 {
		t.Error("pengalihannya diikuti")
	}
	g.Close()
	c.paused = time.Time{}
	c.pass = ""
	if err = c.Send(t.Context(), "token-hp", news); err == nil || strings.Contains(err.Error(), "127.0.0.1") {
		t.Error("Google mati:", err)
	}
}

func TestProbeSendsNothing(t *testing.T) {
	g, c := newGoogle(t)
	g.answer = func(w http.ResponseWriter, body map[string]any) {
		if body["validate_only"] != true {
			g.fault("pemeriksaannya beneran terkirim")
		}
		refuse(400, "INVALID_ARGUMENT")(w, body)
	}
	if err := c.Probe(t.Context()); err != nil {
		t.Error(err)
	}
	for status, code := range map[int]string{403: "PERMISSION_DENIED", 404: "NOT_FOUND", 401: "UNAUTHENTICATED", 503: "UNAVAILABLE"} {
		g.answer = refuse(status, code)
		if c.Probe(t.Context()) == nil {
			t.Error("kunci yang ditolak dianggap bisa:", code)
		}
	}
}

func TestBadAccounts(t *testing.T) {
	if c, err := New(""); c != nil || err != nil {
		t.Error("kosong", c, err)
	}
	weak, _ := rsa.GenerateKey(rand.Reader, 1024)
	der, _ := x509.MarshalPKCS8PrivateKey(weak)
	for name, x := range map[string]string{
		"bukan base64": "{}", "bukan json": base64.StdEncoding.EncodeToString([]byte("halo")),
		"jenis lain": account(t, map[string]any{"type": "authorized_user"}), "proyek aneh": account(t, map[string]any{"project_id": "../../lain"}),
		"surel orang": account(t, map[string]any{"client_email": "orang@jahat.test"}), "tanpa kunci": account(t, map[string]any{"private_key": "rahasia-sekali"}),
		"kunci lemah": account(t, map[string]any{"private_key": string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}))}),
	} {
		c, err := New(x)
		if c != nil || err == nil {
			t.Error(name, "diterima")
		} else if strings.Contains(err.Error(), "rahasia-sekali") || strings.Contains(err.Error(), "jahat") {
			t.Error(name, "pesannya bocor:", err)
		}
	}
}
