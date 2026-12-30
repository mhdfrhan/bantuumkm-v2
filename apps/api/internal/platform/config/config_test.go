package config

import (
	"encoding/base64"
	"strings"
	"testing"
)

func TestLoad(t *testing.T) {
	set := func(db, origins, proxies string) {
		t.Setenv("DATABASE_URL", db)
		t.Setenv("ALLOWED_ORIGINS", origins)
		t.Setenv("TRUSTED_PROXIES", proxies)
	}
	t.Setenv("SECRET_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
	set("postgres://x", "http://localhost:3001, https://app.contoh.id", "10.0.0.0/8")
	if c, err := Load(); err != nil || !c.AllowedOrigins["https://app.contoh.id"] || len(c.TrustedProxies) != 1 || c.ListenAddr != "127.0.0.1:8080" || c.Box == nil {
		t.Error(c, err)
	}
	for _, x := range [][3]string{{"", "http://localhost:3001", ""}, {"x", "", ""}, {"x", "*", ""}, {"x", "http://app.contoh.id", ""}, {"x", "https://app.contoh.id/", ""}, {"x", "null", ""}, {"x", "http://localhost:3001", "semua"}} {
		set(x[0], x[1], x[2])
		if _, err := Load(); err == nil {
			t.Errorf("diterima: %v", x)
		}
	}
	set("x", "http://localhost:3001", "")
	for _, x := range []string{"http://contoh.id/v1", "ftp://contoh.id", "https://a:b@contoh.id", "bukan alamat"} {
		t.Setenv("NVIDIA_BASE_URL", x)
		if _, err := Load(); err == nil {
			t.Errorf("alamat AI diterima: %q", x)
		}
	}
	t.Setenv("NVIDIA_BASE_URL", "")
	if c, err := Load(); err != nil || c.AIURL != "https://integrate.api.nvidia.com/v1" {
		t.Error(c.AIURL, err)
	}
	for _, key := range []string{"", "rahasia-pendek", base64.StdEncoding.EncodeToString(make([]byte, 16))} {
		t.Setenv("SECRET_KEY", key)
		if _, err := Load(); err == nil || (key != "" && strings.Contains(err.Error(), key)) {
			t.Errorf("kunci %q: %v", key, err)
		}
	}
}

// Penyedia bayar tiruan tidak boleh bisa menyala di server yang dipakai orang.
func TestFakePaymentStaysLocal(t *testing.T) {
	key := strings.Repeat("k", 32)
	try := func(provider, key, listen, origins, proxies string) (Config, error) {
		for k, v := range map[string]string{"SECRET_KEY": base64.StdEncoding.EncodeToString(make([]byte, 32)), "DATABASE_URL": "x", "PAYMENT_PROVIDER": provider, "PAYMENT_SIGNATURE_KEY": key, "LISTEN_ADDR": listen, "ALLOWED_ORIGINS": origins, "TRUSTED_PROXIES": proxies} {
			t.Setenv(k, v)
		}
		return Load()
	}
	if c, err := try("", "sisa", "0.0.0.0:8080", "https://app.contoh.id", ""); err != nil || len(c.Payments) != 0 {
		t.Error("bawaannya harus tertutup:", err)
	}
	if c, err := try("fake", key, "127.0.0.1:8080", "http://localhost:3001", ""); err != nil || len(c.Payments) != 1 || c.Payments[0].Name != "fake" {
		t.Error(err)
	}
	for _, x := range [][5]string{
		{"fake", "pendek", "127.0.0.1:8080", "http://localhost:3001", ""}, {"fake", key, "0.0.0.0:8080", "http://localhost:3001", ""}, {"fake", key, ":8080", "http://localhost:3001", ""},
		{"fake", key, "127.0.0.1:8080", "https://app.contoh.id", ""}, {"fake", key, "127.0.0.1:8080", "http://localhost:3001,https://app.contoh.id", ""}, {"fake", key, "127.0.0.1:8080", "http://localhost:3001", "10.0.0.0/8"},
		{"fake,sumopod", key, "127.0.0.1:8080", "http://localhost:3001", ""}, {"xendit", key, "127.0.0.1:8080", "http://localhost:3001", ""}, {"FAKE", key, "127.0.0.1:8080", "http://localhost:3001", ""},
		{"fake", key, "0.0.0.0:8080", "https://app.percobaan.contoh.id", ""}, {"fake", key, "127.0.0.1:8080", "https://app.percobaan.contoh.id", ""},
	} {
		if _, err := try(x[0], x[1], x[2], x[3], x[4]); err == nil || strings.Contains(err.Error(), key) {
			t.Errorf("diterima: %v %v", x, err)
		}
	}

	// Masa uji membuka simulasi di server yang dipakai orang, tapi tidak pernah bersama penyedia asli.
	t.Setenv("MASA_UJI", "ya")
	c, err := try("fake", "", "0.0.0.0:8080", "https://app.contoh.id", "10.0.0.0/8")
	if err != nil || len(c.Payments) != 1 || !c.Payments[0].Test || len(c.Payments[0].Keys[0]) < 32 {
		t.Fatal("masa uji:", err)
	}
	if again, _ := try("fake", "", "0.0.0.0:8080", "https://app.contoh.id", ""); again.Payments[0].Keys[0] == c.Payments[0].Keys[0] {
		t.Error("kunci simulasinya bisa ditebak")
	}
	if c, err := try("", "", "0.0.0.0:8080", "https://app.contoh.id", ""); err != nil || len(c.Payments) != 1 {
		t.Error("MASA_UJI saja harus cukup:", err)
	}
	for _, provider := range []string{"sumopod", "midtrans", "fake,midtrans", "midtrans,fake"} {
		if _, err := try(provider, key, "0.0.0.0:8080", "https://app.contoh.id", ""); err == nil {
			t.Errorf("masa uji diterima dengan %q", provider)
		}
	}
	t.Setenv("MASA_UJI", "true")
	if _, err := try("fake", key, "0.0.0.0:8080", "https://app.contoh.id", ""); err == nil {
		t.Error("MASA_UJI selain ya diterima")
	}
	t.Setenv("MASA_UJI", "")

	// SumoPod: mode uji ikut aturan yang sama, dan kuncinya tidak pernah muncul di pesan kesalahan.
	secret, token := "whsec_"+base64.StdEncoding.EncodeToString([]byte(strings.Repeat("s", 24))), strings.Repeat("t", 40)
	const here, away, trial = "http://localhost:3001", "https://app.contoh.id", "https://app.percobaan.contoh.id"
	for _, x := range []struct {
		mode, token, secret, listen, origins, back string
		ok                                         bool
	}{
		{"sandbox", token, secret, "127.0.0.1:8080", here, here + "/paket", true},
		{"live", token, secret, "0.0.0.0:8080", away, away + "/paket", true},
		{"live", token, secret, "0.0.0.0:8080", away, "", true},
		{"sandbox", token, secret, "0.0.0.0:8080", here, "", false},
		{"sandbox", token, secret, "127.0.0.1:8080", away, "", false},
		{"", token, secret, "127.0.0.1:8080", here, "", false},
		{"LIVE", token, secret, "127.0.0.1:8080", here, "", false},
		{"live", "", secret, "0.0.0.0:8080", away, "", false},
		{"live", token, key, "0.0.0.0:8080", away, "", false},
		{"live", token, "whsec_bukan base64 yang benar!!!!!!!!", "0.0.0.0:8080", away, "", false},
		{"live", token, secret, "0.0.0.0:8080", away, "https://jahat.example/paket", false},
		{"sandbox", token, secret, "0.0.0.0:8080", trial, trial + "/paket", true},
		{"live", token, secret, "0.0.0.0:8080", trial, "", false},
		{"live", token, secret, "0.0.0.0:8080", away + "," + trial, "", false},
		{"sandbox", token, secret, "0.0.0.0:8080", away + "," + trial, "", false},
		{"sandbox", token, secret, "0.0.0.0:8080", "https://app.bukanpercobaan.id", "", false},
		{"sandbox", token, secret, "0.0.0.0:8080", "https://percobaan-app.contoh.id", "", false},
	} {
		t.Setenv("SUMOPOD_MODE", x.mode)
		t.Setenv("SUMOPOD_API_KEY", x.token)
		t.Setenv("PAYMENT_BACK_URL", x.back)
		t.Setenv("SUMOPOD_SIGNATURE_KEY", x.secret)
		c, err := try("sumopod", "", x.listen, x.origins, "")
		if (err == nil) != x.ok || (err != nil && (strings.Contains(err.Error(), token) || strings.Contains(err.Error(), x.secret))) {
			t.Errorf("sumopod %s %s %s: %v", x.mode, x.listen, x.origins, err)
		}
		if err == nil && (c.Payments[0].URL == sumoPodLive) != (x.mode == "live") {
			t.Error("alamatnya tertukar:", x.mode, c.Payments[0].URL)
		}
	}

	// Midtrans ikut aturan yang sama, dan dua penyedia bisa dipasang bersamaan.
	server, sign := "SB-Mid-server-"+strings.Repeat("a", 20), strings.Repeat("g", 24)
	t.Setenv("PAYMENT_BACK_URL", "")
	t.Setenv("SUMOPOD_MODE", "sandbox")
	t.Setenv("SUMOPOD_API_KEY", token)
	t.Setenv("SUMOPOD_SIGNATURE_KEY", secret)
	for _, x := range []struct {
		names, mode, key, sign, listen, origins string
		ok                                      bool
	}{
		{"midtrans", "sandbox", server, sign, "127.0.0.1:8080", here, true},
		{"midtrans", "live", "Mid-server-" + strings.Repeat("a", 20), sign + "," + sign + "2", "0.0.0.0:8080", away, true},
		{"sumopod,midtrans", "sandbox", server, sign, "127.0.0.1:8080", here, true},
		{"midtrans", "sandbox", server, sign, "0.0.0.0:8080", here, false},
		{"midtrans", "sandbox", server, sign, "127.0.0.1:8080", away, false},
		{"midtrans", "live", server, sign, "0.0.0.0:8080", away, false},
		{"midtrans", "sandbox", server, sign, "0.0.0.0:8080", trial, true},
		{"midtrans", "live", "Mid-server-" + strings.Repeat("a", 20), sign, "0.0.0.0:8080", trial, false},
		{"midtrans", "", server, sign, "127.0.0.1:8080", here, false},
		{"midtrans", "sandbox", "", sign, "127.0.0.1:8080", here, false},
		{"midtrans", "sandbox", "SB-Mid-client-" + strings.Repeat("a", 20), sign, "127.0.0.1:8080", here, false},
		{"midtrans", "sandbox", server, "", "127.0.0.1:8080", here, false},
		{"midtrans", "sandbox", server, "pendek", "127.0.0.1:8080", here, false},
		{"midtrans,midtrans", "sandbox", server, sign, "127.0.0.1:8080", here, false},
	} {
		t.Setenv("MIDTRANS_MODE", x.mode)
		t.Setenv("MIDTRANS_SERVER_KEY", x.key)
		t.Setenv("MIDTRANS_SIGNATURE_KEY", x.sign)
		c, err := try(x.names, "", x.listen, x.origins, "")
		if (err == nil) != x.ok || (err != nil && strings.Contains(err.Error(), "aaaa")) {
			t.Errorf("midtrans %s %s %s: %v", x.names, x.mode, x.listen, err)
		}
		if err == nil && (len(c.Payments) != len(strings.Split(x.names, ",")) || (c.Payments[len(c.Payments)-1].URL == midtransLive) != (x.mode == "live")) {
			t.Error("penyedianya salah:", x.names, x.mode)
		}
	}
}

// Bayar dan kurir toko yang tiruan tidak boleh menyala di server yang dipakai orang, walau lagi masa uji.
func TestStoreSettings(t *testing.T) {
	key := strings.Repeat("k", 32)
	try := func(listen, origins string, more map[string]string) (Config, error) {
		for _, k := range []string{"TOKO_DOMAIN", "SITUS_URL", "API_URL", "TOKO_KURIR", "TOKO_BAYAR", "TOKO_BAYAR_KEY", "PAYMENT_PROVIDER", "TRUSTED_PROXIES", "MASA_UJI"} {
			t.Setenv(k, more[k])
		}
		t.Setenv("SECRET_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
		t.Setenv("DATABASE_URL", "x")
		t.Setenv("LISTEN_ADDR", listen)
		t.Setenv("ALLOWED_ORIGINS", origins)
		return Load()
	}
	const here, local, out, live = "127.0.0.1:8080", "http://localhost:3001", "0.0.0.0:8080", "https://app.contoh.id"
	if c, err := try(out, live, nil); err != nil || c.StorePay != "" || c.StoreCourier != "" || c.StoreDomain != "" {
		t.Error("bawaannya harus tertutup:", err)
	}
	if c, err := try(out, live, map[string]string{"TOKO_DOMAIN": "contoh.id", "SITUS_URL": "https://contoh.id", "API_URL": "https://api.contoh.id", "TOKO_KURIR": "biteship"}); err != nil || c.StoreDomain != "contoh.id" || c.StoreCourier != "biteship" {
		t.Error(err)
	}
	if _, err := try(here, local, map[string]string{"TOKO_BAYAR": "fake", "TOKO_BAYAR_KEY": key, "TOKO_KURIR": "fake"}); err != nil {
		t.Error(err)
	}
	for _, x := range []struct {
		listen, origins string
		more            map[string]string
	}{
		{out, live, map[string]string{"TOKO_BAYAR": "fake", "TOKO_BAYAR_KEY": key}},
		{out, live, map[string]string{"TOKO_BAYAR": "fake", "TOKO_BAYAR_KEY": key, "MASA_UJI": "ya"}},
		{out, live, map[string]string{"TOKO_KURIR": "fake"}},
		{out, live, map[string]string{"TOKO_KURIR": "fake", "MASA_UJI": "ya"}},
		{here, local, map[string]string{"TOKO_BAYAR": "fake", "TOKO_BAYAR_KEY": "pendek"}},
		{here, local, map[string]string{"TOKO_BAYAR": "midtrans", "TOKO_BAYAR_KEY": key}},
		{here, local, map[string]string{"TOKO_KURIR": "lain"}},
		{here, local, map[string]string{"TOKO_DOMAIN": "https://contoh.id"}},
		{here, local, map[string]string{"TOKO_DOMAIN": "*.contoh.id"}},
		{here, local, map[string]string{"SITUS_URL": "http://contoh.id"}},
		{here, local, map[string]string{"API_URL": "https://contoh.id/v1"}},
	} {
		if _, err := try(x.listen, x.origins, x.more); err == nil || strings.Contains(err.Error(), key) {
			t.Errorf("diterima: %v %v", x, err)
		}
	}
}

func TestWhatsApp(t *testing.T) {
	t.Setenv("DATABASE_URL", "x")
	t.Setenv("ALLOWED_ORIGINS", "http://localhost:3001")
	t.Setenv("SECRET_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
	pass, secret := strings.Repeat("s", 24), strings.Repeat("r", 32)
	set := func(x ...string) {
		for i, k := range []string{"GOWA_URL", "GOWA_USER", "GOWA_PASSWORD", "GOWA_WEBHOOK_SECRET"} {
			t.Setenv(k, x[i])
		}
	}
	set("", "", "", "")
	if c, err := Load(); err != nil || c.WhatsApp.URL != "" {
		t.Error("kosong:", err)
	}
	for _, x := range []string{"http://gowa:3000", "https://gowa.contoh.id", "http://127.0.0.1:3000/"} {
		set(x, "bantu", pass, secret)
		if c, err := Load(); err != nil || c.WhatsApp.URL != strings.TrimSuffix(x, "/") {
			t.Error(x, err)
		}
	}
	for _, x := range [][4]string{
		{"http://gowa.contoh.id", "bantu", pass, secret}, {"https://a:b@gowa.contoh.id", "bantu", pass, secret}, {"http://gowa:3000/send", "bantu", pass, secret},
		{"http://gowa:3000", "", pass, secret}, {"http://gowa:3000", "bantu", "pendek", secret}, {"http://gowa:3000", "bantu", pass, "pendek"}, {"http://gowa:3000", "bantu", secret, secret},
	} {
		set(x[:]...)
		if _, err := Load(); err == nil || strings.Contains(err.Error(), pass) || strings.Contains(err.Error(), secret) {
			t.Errorf("diterima atau membocorkan: %v %v", x[0], err)
		}
	}
}

func TestRealMail(t *testing.T) {
	const pass = "kunci-percobaan-yang-panjang"
	for k, v := range map[string]string{"DATABASE_URL": "x", "SECRET_KEY": base64.StdEncoding.EncodeToString(make([]byte, 32)), "ALLOWED_ORIGINS": "https://app.contoh.id",
		"EMAIL_PROVIDER": "smtp", "SMTP_HOST": "smtp.contoh.id:465", "SMTP_USER": "api_token", "SMTP_PASSWORD": pass, "MAIL_FROM": "BantuUMKM <kode@akun.contoh.id>"} {
		t.Setenv(k, v)
	}
	if c, err := Load(); err != nil || !c.Mail || c.SMTP == nil {
		t.Fatal(err)
	}
	t.Setenv("SMTP_HOST", "smtp.contoh.id:587")
	if _, err := Load(); err == nil || strings.Contains(err.Error(), pass) {
		t.Errorf("diterima atau bocor: %v", err)
	}
}

func TestMail(t *testing.T) {
	t.Setenv("DATABASE_URL", "x")
	t.Setenv("SECRET_KEY", base64.StdEncoding.EncodeToString(make([]byte, 32)))
	for _, x := range []struct {
		name, origin string
		on, ok       bool
	}{
		{"", "https://app.contoh.id", false, true}, {"fake", "http://localhost:3001", true, true},
		{"fake", "https://app.contoh.id", false, false}, {"asal", "http://localhost:3001", false, false},
	} {
		t.Setenv("EMAIL_PROVIDER", x.name)
		t.Setenv("ALLOWED_ORIGINS", x.origin)
		if c, err := Load(); (err == nil) != x.ok || (x.ok && c.Mail != x.on) {
			t.Errorf("%+v: %v %v", x, c.Mail, err)
		}
	}
}

// Server foto bisa menghapus, jadi tidak boleh memegang ember atau kunci milik cadangan.
func TestPhotosStayApartFromBackups(t *testing.T) {
	account := "https://" + strings.Repeat("a", 32) + ".r2.cloudflarestorage.com"
	for k, v := range map[string]string{"DATABASE_URL": "x", "ALLOWED_ORIGINS": "http://localhost:3001", "SECRET_KEY": base64.StdEncoding.EncodeToString(make([]byte, 32)), "BACKUP_R2_BUCKET": "cadangan", "BACKUP_R2_ID": "kunci-cadangan"} {
		t.Setenv(k, v)
	}
	for _, x := range []struct {
		url, bucket, id, secret, hold string
		on, ok                        bool
	}{
		{ok: true},
		{account, "foto", "kunci-foto", "s", "", true, true},
		{account, "foto", "kunci-foto", "s", "ya", true, true},
		{account, "foto", "kunci-foto", "s", "mungkin", true, false},
		{account, "cadangan", "kunci-foto", "s", "", true, false},
		{account, "foto", "kunci-cadangan", "s", "", true, false},
		{account, "foto", "kunci-foto", "", "", false, false},
		{"https://jahat.test", "foto", "kunci-foto", "s", "", false, false},
	} {
		t.Setenv("FOTO_R2_URL", x.url)
		t.Setenv("FOTO_R2_BUCKET", x.bucket)
		t.Setenv("FOTO_R2_ID", x.id)
		t.Setenv("FOTO_R2_SECRET", x.secret)
		t.Setenv("FOTO_R2_TAHAN", x.hold)
		c, err := Load()
		if (err == nil) != x.ok || (c.Photos != nil) != x.on || (x.ok && c.PhotoHold != (x.hold == "ya")) {
			t.Error(x.bucket, x.id, x.hold, err)
		}
	}
}

// Kunci notifikasi yang rusak menghentikan server waktu dinyalakan, bukan diam-diam tidak mengirim.
func TestBrokenPushAccount(t *testing.T) {
	for k, v := range map[string]string{"DATABASE_URL": "x", "ALLOWED_ORIGINS": "http://localhost:3001", "SECRET_KEY": base64.StdEncoding.EncodeToString(make([]byte, 32))} {
		t.Setenv(k, v)
	}
	if c, err := Load(); err != nil || c.Push != nil {
		t.Error("tanpa kunci:", c.Push, err)
	}
	for _, x := range []string{"rahasia-sekali", base64.StdEncoding.EncodeToString([]byte(`{"type":"service_account","private_key":"rahasia-sekali"}`))} {
		t.Setenv("PUSH_ACCOUNT", x)
		if c, err := Load(); err == nil || c.Push != nil || strings.Contains(err.Error(), "rahasia-sekali") || !strings.Contains(err.Error(), "PUSH_ACCOUNT") {
			t.Error("kunci rusak:", err)
		}
	}
}
