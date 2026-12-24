// Package config membaca pengaturan server dari environment.
package config

import (
	"errors"
	"fmt"
	"net/netip"
	"net/url"
	"os"
	"strings"

	"bantuumkm/api/internal/platform/secret"
)

type Config struct {
	DatabaseURL    string
	ListenAddr     string
	AllowedOrigins map[string]bool
	TrustedProxies []netip.Prefix
	Box            *secret.Box
}

func Load() (Config, error) {
	c := Config{DatabaseURL: os.Getenv("DATABASE_URL"), ListenAddr: os.Getenv("LISTEN_ADDR"), AllowedOrigins: map[string]bool{}}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL belum diisi")
	}
	box, err := secret.New(os.Getenv("SECRET_KEY"))
	if err != nil {
		return c, err
	}
	c.Box = box
	if c.ListenAddr == "" {
		c.ListenAddr = "127.0.0.1:8080"
	}
	for _, o := range split(os.Getenv("ALLOWED_ORIGINS")) {
		u, err := url.Parse(o)
		if err != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") || o != u.Scheme+"://"+u.Host {
			return c, fmt.Errorf("ALLOWED_ORIGINS tidak sah: %q", o)
		}
		if u.Scheme == "http" && u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" {
			return c, fmt.Errorf("origin %q harus https", o)
		}
		c.AllowedOrigins[o] = true
	}
	if len(c.AllowedOrigins) == 0 {
		return c, errors.New("ALLOWED_ORIGINS belum diisi")
	}
	for _, p := range split(os.Getenv("TRUSTED_PROXIES")) {
		prefix, err := netip.ParsePrefix(p)
		if err != nil {
			return c, fmt.Errorf("TRUSTED_PROXIES tidak sah: %w", err)
		}
		c.TrustedProxies = append(c.TrustedProxies, prefix)
	}
	return c, nil
}

func split(s string) (out []string) {
	for _, x := range strings.Split(s, ",") {
		if x = strings.TrimSpace(x); x != "" {
			out = append(out, x)
		}
	}
	return out
}
