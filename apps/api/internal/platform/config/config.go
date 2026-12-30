// Package config membaca pengaturan server dari environment.
package config

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"net/netip"
	"net/url"
	"os"
	"regexp"
	"slices"
	"strings"

	"bantuumkm/api/internal/mailer"
	"bantuumkm/api/internal/photos"
	"bantuumkm/api/internal/platform/fcm"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/whatsapp"
)

type Config struct {
	DatabaseURL    string
	ListenAddr     string
	AllowedOrigins map[string]bool
	SiteOrigins    map[string]bool
	TrustedProxies []netip.Prefix
	Box            *secret.Box
	// AIKey kosong berarti isi otomatis dimatikan. Jangan pernah ditulis ke log.
	AIURL, AIKey string
	// Payments kosong berarti pembayaran belum dibuka. Yang dipakai buat tagihan baru dipilih dari admin.
	Payments []Payment
	// PaymentBack adalah halaman dashboard yang dibuka sesudah membayar di halaman penyedianya.
	PaymentBack string
	// StoreDomain adalah alamat bintang buat toko online, misalnya bantuumkm.id. Kosong berarti tokonya dibuka lewat Site + "/toko/".
	StoreDomain, Site, PublicAPI string
	// StoreCourier dan StorePay kosong berarti belum dibuka, jadi pilihannya tidak ditampilkan di mana pun.
	StoreCourier, StorePay, StorePayKey string
	// WhatsApp kosong berarti GOWA belum dipasang, jadi kode lewat WA tidak ditawarkan.
	WhatsApp whatsapp.Config
	// Mail berarti email benar-benar bisa dikirim. Selama kosong, kode lewat email tidak ditawarkan.
	Mail bool
	// SMTP kosong berarti memakai pengirim tiruan atau belum ada pengirim.
	SMTP *mailer.Client
	// MailReady mengikuti keadaan pengirimnya sekarang. Kosong berarti sama dengan Mail.
	MailReady func() bool
	// Push kosong berarti kabar cuma ada di dalam aplikasi, tidak sampai ke layar HP.
	Push *fcm.Client
	// Photos kosong berarti foto tetap di database. PhotoHold menahan pemindahannya selama R2 mau dilepas.
	Photos    *photos.Store
	PhotoHold bool
}

// Payment adalah satu penyedia bayar yang kuncinya sudah dipasang. Token dan Keys jangan pernah ditulis ke log.
type Payment struct {
	Name string
	// Token membuat halaman bayar di URL. Keys memeriksa tanda tangan kabarnya, boleh dua selama kuncinya lagi diganti.
	Token, URL string
	Keys       []string
	// Test berarti mode uji, dan cuma bisa menyala di komputer sendiri atau server percobaan.
	Test bool
}

// Admin adalah pengaturan server admin. App dipakai buat membantu di dalam ruang usaha, dengan akun database pelanggan.
type Admin struct {
	App         Config
	DatabaseURL string
	ListenAddr  string
	Origins     map[string]bool
	// Kosong berarti cadangan belum disiapkan. BackupKey harus beda dari SECRET_KEY, jangan pernah ditulis ke log.
	BackupURL, BackupKey, BackupDir string
	// Tempat cadangan di luar server: alamat, ember, nomor kunci, dan rahasianya. Kosong semua berarti belum dipasang.
	Outside [4]string
}

func LoadAdmin() (a Admin, err error) {
	if a.App, err = Load(); err != nil {
		return a, err
	}
	a.DatabaseURL, a.ListenAddr = os.Getenv("ADMIN_DATABASE_URL"), os.Getenv("ADMIN_LISTEN_ADDR")
	if a.DatabaseURL == "" {
		return a, errors.New("ADMIN_DATABASE_URL belum diisi")
	}
	if a.ListenAddr == "" {
		a.ListenAddr = "127.0.0.1:8081"
	}
	if a.Origins, err = origins("ADMIN_ORIGINS"); err != nil {
		return a, err
	}
	for o := range a.Origins {
		if a.App.AllowedOrigins[o] {
			return a, errors.New("alamat admin tidak boleh sama dengan alamat dashboard pelanggan")
		}
	}
	a.BackupURL, a.BackupKey, a.BackupDir = os.Getenv("BACKUP_DATABASE_URL"), strings.TrimSpace(os.Getenv("BACKUP_KEY")), os.Getenv("BACKUP_DIR")
	for i, k := range []string{"BACKUP_R2_URL", "BACKUP_R2_BUCKET", "BACKUP_R2_ID", "BACKUP_R2_SECRET"} {
		a.Outside[i] = strings.TrimSpace(os.Getenv(k))
	}
	if a.BackupKey != "" && a.BackupKey == strings.TrimSpace(os.Getenv("SECRET_KEY")) {
		return a, errors.New("BACKUP_KEY harus beda dari SECRET_KEY")
	}
	return a, nil
}

func origins(name string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, o := range split(os.Getenv(name)) {
		u, err := url.Parse(o)
		if err != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") || o != u.Scheme+"://"+u.Host {
			return nil, fmt.Errorf("%s tidak sah: %q", name, o)
		}
		if u.Scheme == "http" && u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" {
			return nil, fmt.Errorf("origin %q harus https", o)
		}
		out[o] = true
	}
	if len(out) == 0 {
		return nil, errors.New(name + " belum diisi")
	}
	return out, nil
}

func Load() (Config, error) {
	c := Config{DatabaseURL: os.Getenv("DATABASE_URL"), ListenAddr: os.Getenv("LISTEN_ADDR")}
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
	// AI_API_KEY dan AI_BASE_URL dipakai kalau pindah ke penyedia lain. Dua-duanya diganti bersamaan, supaya kunci lama tidak terkirim ke alamat baru.
	c.AIKey, c.AIURL = strings.TrimSpace(os.Getenv("NVIDIA_API_KEY")), os.Getenv("NVIDIA_BASE_URL")
	if v := os.Getenv("AI_BASE_URL"); v != "" {
		c.AIKey, c.AIURL = strings.TrimSpace(os.Getenv("AI_API_KEY")), v
	}
	if c.AIURL == "" {
		c.AIURL = "https://integrate.api.nvidia.com/v1"
	}
	if u, err := url.Parse(c.AIURL); err != nil || u.Host == "" || u.User != nil || (u.Scheme != "https" && !(u.Scheme == "http" && u.Hostname() == "127.0.0.1")) {
		return c, errors.New("NVIDIA_BASE_URL atau AI_BASE_URL harus https")
	}
	if c.AllowedOrigins, err = origins("ALLOWED_ORIGINS"); err != nil {
		return c, err
	}
	// Situs cuma boleh mengirim formulirnya, jadi alamatnya terpisah dari dashboard.
	if os.Getenv("SITE_ORIGINS") != "" {
		if c.SiteOrigins, err = origins("SITE_ORIGINS"); err != nil {
			return c, err
		}
	}
	if err := c.loadPayment(); err != nil {
		return c, err
	}
	if err := c.loadStore(); err != nil {
		return c, err
	}
	if err := c.loadWhatsApp(); err != nil {
		return c, err
	}
	if err := c.loadMail(); err != nil {
		return c, err
	}
	if c.Push, err = fcm.New(env("PUSH_ACCOUNT")); err != nil {
		return c, err
	}
	if err := c.loadPhotos(); err != nil {
		return c, err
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

// Alamat penyedia bayar ditulis di sini, bukan di environment, supaya kuncinya tidak pernah terkirim ke tempat lain.
const (
	sumoPodTest  = "https://api-pay-sandbox.sumopod.com"
	sumoPodLive  = "https://api-pay.sumopod.com"
	midtransTest = "https://api.sandbox.midtrans.com"
	midtransLive = "https://api.midtrans.com"
)

// loadPayment cuma mengizinkan penyedia tiruan di komputer sendiri atau selama MASA_UJI, dan mode uji di sana atau di server percobaan. Kalau terbawa ke penyedia asli, orang bisa melunasi tagihan tanpa uang.
func (c *Config) loadPayment() error {
	names := split(os.Getenv("PAYMENT_PROVIDER"))
	c.PaymentBack = env("PAYMENT_BACK_URL")
	if u, err := url.Parse(c.PaymentBack); c.PaymentBack != "" && (err != nil || u.User != nil || !c.AllowedOrigins[u.Scheme+"://"+u.Host]) {
		return errors.New("PAYMENT_BACK_URL harus halaman dashboard yang ada di ALLOWED_ORIGINS")
	}
	// MASA_UJI membuka simulasi bayar di server yang dipakai orang, sebelum penyedia aslinya dipasang.
	testing := env("MASA_UJI") == "ya"
	if v := env("MASA_UJI"); v != "" && !testing {
		return errors.New("MASA_UJI cuma boleh ya atau kosong")
	}
	if testing {
		if len(names) > 0 && !slices.Equal(names, []string{"fake"}) {
			return errors.New("MASA_UJI=ya tidak bisa bersama penyedia bayar asli. Kosongkan salah satunya")
		}
		names = []string{"fake"}
	}
	for _, name := range names {
		p, err := Payment{Name: name}, error(nil)
		switch name {
		case "fake":
			if len(names) > 1 {
				return errors.New("PAYMENT_PROVIDER=fake tidak bisa digabung dengan yang lain")
			}
			p.Keys, p.Test = []string{env("PAYMENT_SIGNATURE_KEY")}, true
			if testing {
				// Kabarnya cuma dibuat server ini sendiri, jadi kuncinya dibuat baru tiap menyala dan tidak pernah disimpan.
				p.Keys[0] = rand.Text() + rand.Text()
				break
			}
			if len(p.Keys[0]) < 32 {
				return errors.New("PAYMENT_SIGNATURE_KEY minimal 32 huruf")
			}
			err = c.onlyHere("PAYMENT_PROVIDER=fake")
		case "sumopod":
			err = c.loadSumoPod(&p)
		case "midtrans":
			err = c.loadMidtrans(&p)
		default:
			return fmt.Errorf("PAYMENT_PROVIDER belum dikenal: %q", name)
		}
		if err != nil {
			return err
		}
		for _, x := range c.Payments {
			if x.Name == name {
				return fmt.Errorf("PAYMENT_PROVIDER ditulis dua kali: %q", name)
			}
		}
		c.Payments = append(c.Payments, p)
	}
	return nil
}

// loadStore membaca pengaturan toko online. Bayar tiruan tidak ikut MASA_UJI, karena pembeli sungguhan bisa melunasi pesanan tanpa uang.
func (c *Config) loadStore() error {
	c.StoreDomain, c.Site, c.PublicAPI = env("TOKO_DOMAIN"), env("SITUS_URL"), env("API_URL")
	if c.StoreDomain != "" && !storeDomain.MatchString(c.StoreDomain) {
		return errors.New("TOKO_DOMAIN cuma nama domainnya, contoh bantuumkm.id")
	}
	if c.Site == "" {
		c.Site = "http://localhost:3000"
	}
	if c.PublicAPI == "" {
		c.PublicAPI = "http://localhost:8080"
	}
	for name, v := range map[string]string{"SITUS_URL": c.Site, "API_URL": c.PublicAPI} {
		if u, err := url.Parse(v); err != nil || u.Host == "" || v != u.Scheme+"://"+u.Host || (u.Scheme != "https" && u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1") {
			return fmt.Errorf("%s harus alamat https tanpa garis miring di belakang", name)
		}
	}
	switch c.StoreCourier = env("TOKO_KURIR"); c.StoreCourier {
	case "", "biteship":
	case "fake":
		if err := c.onlyHere("TOKO_KURIR=fake"); err != nil {
			return err
		}
	default:
		return fmt.Errorf("TOKO_KURIR belum dikenal: %q", c.StoreCourier)
	}
	switch c.StorePay = env("TOKO_BAYAR"); c.StorePay {
	case "":
	case "fake":
		if c.StorePayKey = env("TOKO_BAYAR_KEY"); len(c.StorePayKey) < 32 {
			return errors.New("TOKO_BAYAR_KEY minimal 32 huruf")
		}
		return c.onlyHere("TOKO_BAYAR=fake")
	default:
		return fmt.Errorf("TOKO_BAYAR belum dikenal: %q", c.StorePay)
	}
	return nil
}

// loadMail. Surat dari pengirim tiruan cuma menunggu di database, dibaca lewat cmd/mail, jadi cuma boleh di komputer sendiri.
func (c *Config) loadMail() (err error) {
	switch v := env("EMAIL_PROVIDER"); v {
	case "":
		return nil
	case "fake":
		c.Mail = true
		return c.onlyHere("EMAIL_PROVIDER=fake")
	case "smtp":
		c.Mail = true
		c.SMTP, err = mailer.New(mailer.Config{Host: env("SMTP_HOST"), User: env("SMTP_USER"), Password: env("SMTP_PASSWORD"), From: env("MAIL_FROM")})
		return err
	default:
		return errors.New("EMAIL_PROVIDER belum mengenal " + v)
	}
}

// loadPhotos. Server foto memang harus bisa menghapus, jadi embernya dan kuncinya tidak boleh sama dengan cadangan.
func (c *Config) loadPhotos() (err error) {
	if c.Photos, err = photos.NewStore(env("FOTO_R2_URL"), env("FOTO_R2_BUCKET"), env("FOTO_R2_ID"), env("FOTO_R2_SECRET")); err != nil || c.Photos == nil {
		return err
	}
	if c.Photos.Bucket == env("BACKUP_R2_BUCKET") || c.Photos.ID == env("BACKUP_R2_ID") {
		return errors.New("ember dan kunci foto harus beda dari punya cadangan")
	}
	v := env("FOTO_R2_TAHAN")
	if c.PhotoHold = v == "ya"; v != "" && !c.PhotoHold {
		return errors.New("FOTO_R2_TAHAN cuma boleh ya atau kosong")
	}
	return nil
}

// loadWhatsApp cuma menerima GOWA di jaringan dalam atau lewat https, karena kata sandinya ikut di tiap permintaan.
func (c *Config) loadWhatsApp() error {
	w := whatsapp.Config{URL: strings.TrimSuffix(env("GOWA_URL"), "/"), User: env("GOWA_USER"), Password: env("GOWA_PASSWORD"), Secret: env("GOWA_WEBHOOK_SECRET")}
	if w.URL == "" {
		return nil
	}
	u, err := url.Parse(w.URL)
	if err != nil || u.Host == "" || w.URL != u.Scheme+"://"+u.Host {
		return errors.New("GOWA_URL harus alamat tanpa nama halaman")
	}
	if inside := !strings.Contains(u.Hostname(), ".") || u.Hostname() == "127.0.0.1"; u.Scheme != "https" && (u.Scheme != "http" || !inside) {
		return errors.New("GOWA_URL harus di jaringan dalam atau https")
	}
	if w.User == "" || len(w.Password) < 24 {
		return errors.New("GOWA_USER harus diisi dan GOWA_PASSWORD minimal 24 huruf")
	}
	if len(w.Secret) < 32 || w.Secret == w.Password {
		return errors.New("GOWA_WEBHOOK_SECRET minimal 32 huruf dan beda dari GOWA_PASSWORD")
	}
	c.WhatsApp = w
	return nil
}

var storeDomain = regexp.MustCompile(`^([a-z0-9-]+\.)+[a-z]{2,}$`)

func env(name string) string { return strings.TrimSpace(os.Getenv(name)) }

func (c *Config) loadSumoPod(p *Payment) error {
	if p.Token = env("SUMOPOD_API_KEY"); len(p.Token) < 32 {
		return errors.New("SUMOPOD_API_KEY belum diisi")
	}
	p.Keys = split(os.Getenv("SUMOPOD_SIGNATURE_KEY"))
	for _, k := range p.Keys {
		if key, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(k, "whsec_")); !strings.HasPrefix(k, "whsec_") || err != nil || len(key) < 16 {
			return errors.New("SUMOPOD_SIGNATURE_KEY harus Webhook Signing Secret dari SumoPod, awalnya whsec_")
		}
	}
	if len(p.Keys) == 0 {
		return errors.New("SUMOPOD_SIGNATURE_KEY belum diisi")
	}
	return c.mode(p, "SUMOPOD_MODE", sumoPodTest, sumoPodLive)
}

func (c *Config) loadMidtrans(p *Payment) error {
	if p.Token = env("MIDTRANS_SERVER_KEY"); len(p.Token) < 20 || strings.Contains(strings.ToLower(p.Token), "client") {
		return errors.New("MIDTRANS_SERVER_KEY belum diisi, atau yang diisi Client Key")
	}
	// Sejak 28 Oktober 2026 kunci tanda tangannya terpisah. Akun lama yang belum mengganti kunci memakai isi yang sama dengan Server Key.
	// https://docs.midtrans.com/docs/access-keys
	p.Keys = split(os.Getenv("MIDTRANS_SIGNATURE_KEY"))
	for _, k := range p.Keys {
		if len(k) < 20 {
			return errors.New("MIDTRANS_SIGNATURE_KEY harus Signature Secret Key dari halaman Access Keys Midtrans")
		}
	}
	if len(p.Keys) == 0 {
		return errors.New("MIDTRANS_SIGNATURE_KEY belum diisi")
	}
	if err := c.mode(p, "MIDTRANS_MODE", midtransTest, midtransLive); err != nil {
		return err
	}
	if !p.Test && strings.HasPrefix(p.Token, "SB-") {
		return errors.New("MIDTRANS_SERVER_KEY-nya kunci uji, padahal MIDTRANS_MODE=live")
	}
	return nil
}

func (c *Config) mode(p *Payment, name, test, live string) error {
	switch os.Getenv(name) {
	case "sandbox":
		p.URL, p.Test = test, true
		if all, _ := c.trial(); all {
			return nil
		}
		return c.onlyHere(name + "=sandbox")
	case "live":
		if _, some := c.trial(); some {
			return errors.New(name + "=live tidak boleh di alamat percobaan")
		}
		p.URL = live
		return nil
	}
	return errors.New(name + " isi sandbox atau live")
}

// trial memeriksa apakah alamat dashboardnya memuat bagian "percobaan", misalnya https://app.percobaan.contoh.id.
// Yang dilihat alamatnya, bukan sakelar. Dashboard produksi tidak bisa jalan memakai alamat itu, jadi mode uji tidak bisa terbawa ke sana.
func (c *Config) trial() (all, some bool) {
	all = len(c.AllowedOrigins) > 0
	for o := range c.AllowedOrigins {
		u, err := url.Parse(o)
		if err == nil && u.Scheme == "https" && slices.Contains(strings.Split(u.Hostname(), "."), "percobaan") {
			some = true
		} else {
			all = false
		}
	}
	return all, some
}

func (c *Config) onlyHere(what string) error {
	at, err := netip.ParseAddrPort(c.ListenAddr)
	if err != nil || !at.Addr().IsLoopback() || len(split(os.Getenv("TRUSTED_PROXIES"))) > 0 {
		return errors.New(what + " cuma boleh di komputer sendiri")
	}
	for o := range c.AllowedOrigins {
		if u, err := url.Parse(o); err != nil || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1") {
			return errors.New(what + " cuma boleh di komputer sendiri")
		}
	}
	return nil
}

func split(s string) (out []string) {
	for _, x := range strings.Split(s, ",") {
		if x = strings.TrimSpace(x); x != "" {
			out = append(out, x)
		}
	}
	return out
}
