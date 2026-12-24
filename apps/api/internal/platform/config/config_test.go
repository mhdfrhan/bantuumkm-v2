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
	for _, key := range []string{"", "rahasia-pendek", base64.StdEncoding.EncodeToString(make([]byte, 16))} {
		t.Setenv("SECRET_KEY", key)
		if _, err := Load(); err == nil || (key != "" && strings.Contains(err.Error(), key)) {
			t.Errorf("kunci %q: %v", key, err)
		}
	}
}
