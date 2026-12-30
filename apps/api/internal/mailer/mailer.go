// Package mailer mengirim surat lewat SMTP. Sambungannya selalu terkunci sejak awal, tidak pernah turun ke yang terbuka.
package mailer

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	_ "embed"
	"encoding/base64"
	"errors"
	"fmt"
	"html"
	"mime"
	"mime/multipart"
	"net"
	"net/mail"
	"net/smtp"
	"net/textproto"
	"regexp"
	"strings"
	"time"
)

// limit membatasi satu kali menyambung sampai suratnya diterima.
const limit = 20 * time.Second

// Config kosong berarti pengirimnya belum dipasang. Password jangan pernah ditulis ke log.
type Config struct{ Host, User, Password, From string }

// Error membawa kodenya saja. Pesan dari penyedia tidak ikut, karena bisa memuat alamat orang.
type Error struct {
	// Letter berarti suratnya yang ditolak selamanya. Kalau tidak, pengirimnya yang bermasalah dan suratnya boleh dicoba lagi.
	Letter bool
	// Full berarti jatah kirimnya habis.
	Full bool
	Step string
	Code int
}

func (e *Error) Error() string {
	return fmt.Sprintf("surat berhenti di langkah %s, kode %d", e.Step, e.Code)
}

type Client struct {
	cfg  Config
	from *mail.Address
	// roots cuma diisi waktu uji. Kosong berarti sertifikatnya diperiksa memakai daftar resmi komputernya.
	roots *x509.CertPool
}

func New(cfg Config) (*Client, error) {
	host, port, err := net.SplitHostPort(cfg.Host)
	if err != nil || host == "" || port == "" || port == "25" || port == "587" {
		return nil, errors.New("SMTP_HOST harus alamat dan port yang terkunci sejak awal, misalnya smtp.contoh.id:465")
	}
	from, err := mail.ParseAddress(cfg.From)
	if err != nil || !strings.Contains(from.Address, "@") || strings.ContainsAny(cfg.From, "\r\n") {
		return nil, errors.New("MAIL_FROM harus seperti BantuUMKM <kode@contoh.id>")
	}
	if cfg.User == "" || len(cfg.Password) < 16 || strings.ContainsAny(cfg.User+cfg.Password, "\r\n\x00") {
		return nil, errors.New("SMTP_USER harus diisi dan SMTP_PASSWORD minimal 16 huruf")
	}
	return &Client{cfg: cfg, from: from}, nil
}

func fail(step string, err error, letter bool) error {
	e := &Error{Step: step}
	if p := new(textproto.Error); errors.As(err, &p) {
		e.Code = p.Code
	}
	// Kode buat jatah habis beda-beda tiap penyedia, jadi kata quota di jawabannya ikut dibaca. Suratnya tidak salah.
	e.Full = step != "masuk" && (e.Code == 451 || e.Code == 452 || (e.Code > 0 && strings.Contains(strings.ToLower(err.Error()), "quota")))
	e.Letter = letter && e.Code >= 500 && !e.Full
	return e
}

func (c *Client) open(ctx context.Context) (*smtp.Client, error) {
	host, _, _ := net.SplitHostPort(c.cfg.Host)
	d := tls.Dialer{Config: &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12, RootCAs: c.roots}}
	conn, err := d.DialContext(ctx, "tcp", c.cfg.Host)
	if err != nil {
		return nil, fail("sambung", err, false)
	}
	if at, ok := ctx.Deadline(); ok {
		conn.SetDeadline(at)
	}
	s, err := smtp.NewClient(conn, host)
	if err != nil {
		conn.Close()
		return nil, fail("sambung", err, false)
	}
	if err = s.Hello(c.from.Address[strings.LastIndexByte(c.from.Address, '@')+1:]); err == nil {
		err = s.Auth(smtp.PlainAuth("", c.cfg.User, c.cfg.Password, host))
	}
	if err != nil {
		s.Close()
		return nil, fail("masuk", err, false)
	}
	return s, nil
}

// Check cuma menyambung dan masuk, tanpa mengirim apa pun.
func (c *Client) Check(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	s, err := c.open(ctx)
	if err != nil {
		return err
	}
	s.Quit()
	return nil
}

func (c *Client) Send(ctx context.Context, to, subject, text string) error {
	body, addr, err := c.letter(to, subject, text, time.Now())
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	s, err := c.open(ctx)
	if err != nil {
		return err
	}
	defer s.Close()
	// Yang ditolak di sini alamat pengirimnya, jadi suratnya tidak salah.
	if err = s.Mail(c.from.Address); err != nil {
		return fail("pengirim", err, false)
	}
	if err = s.Rcpt(addr); err != nil {
		return fail("penerima", err, true)
	}
	w, err := s.Data()
	if err != nil {
		return fail("isi", err, true)
	}
	if _, err = w.Write(body); err == nil {
		err = w.Close()
	}
	if err != nil {
		return fail("isi", err, true)
	}
	s.Quit()
	return nil
}

//go:embed logo.png
var logo []byte

var codeLine = regexp.MustCompile(`^[0-9]{4,10}$`)

// Contact ditulis di paragrafnya sendiri, lalu tampil sebagai tombol. Cuma alamat ini yang bisa ditekan, jadi tulisan dari orang tidak pernah jadi tautan.
const Contact = "https://bantuumkm.id/kontak"

// page menyusun tampilan suratnya dari tulisan biasa, jadi isinya tidak pernah beda. Tautannya cuma ke halaman Kontak, dan tanpa gambar dari luar.
func page(text string) string {
	var b strings.Builder
	b.WriteString(`<!doctype html><html lang="id"><body style="margin:0;background:#eff4f0;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#14261f">` +
		`<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:20px;padding:28px">` +
		`<p style="margin:0 0 20px;font-size:18px;font-weight:bold;color:#005c3d"><img src="cid:logo" width="40" height="40" alt="" style="vertical-align:middle;margin-right:10px;border-radius:10px">BantuUMKM</p>`)
	for _, p := range strings.Split(text, "\n\n") {
		if p = strings.TrimSpace(p); codeLine.MatchString(p) {
			b.WriteString(`<p style="margin:0 0 16px;padding:16px;background:#dcf7e7;border-radius:14px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:4px;color:#005c3d">` + p + `</p>`)
		} else if p == Contact {
			b.WriteString(`<p style="margin:0 0 20px"><a href="` + Contact + `" style="display:inline-block;padding:14px 22px;background:#005c3d;border-radius:999px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">Hubungi tim BantuUMKM</a></p>`)
		} else if p != "" {
			b.WriteString(`<p style="margin:0 0 16px;font-size:16px;line-height:1.6">` + strings.ReplaceAll(html.EscapeString(p), "\n", "<br>") + `</p>`)
		}
	}
	return b.String() + `</div></body></html>`
}

func lines(raw []byte) []byte {
	s, out := base64.StdEncoding.EncodeToString(raw), bytes.Buffer{}
	for len(s) > 76 {
		out.WriteString(s[:76] + "\r\n")
		s = s[76:]
	}
	out.WriteString(s + "\r\n")
	return out.Bytes()
}

// letter menyusun suratnya. Semua yang bisa diisi orang dibungkus, supaya tidak bisa menyisipkan penerima atau judul lain.
func (c *Client) letter(to, subject, text string, now time.Time) ([]byte, string, error) {
	a, err := mail.ParseAddress(to)
	if err != nil || a.Address != to || strings.ContainsAny(to+subject, "\r\n\x00") {
		return nil, "", &Error{Letter: true, Step: "alamat"}
	}
	id := make([]byte, 16)
	rand.Read(id)
	domain := c.from.Address[strings.LastIndexByte(c.from.Address, '@')+1:]
	var b, both, all bytes.Buffer
	// Tulisan biasanya tetap ikut, buat yang tidak menampilkan surat bergaya. Menulis ke memori tidak bisa gagal.
	inner, outer := multipart.NewWriter(&both), multipart.NewWriter(&all)
	add := func(w *multipart.Writer, kind string, body []byte, more ...string) {
		h := textproto.MIMEHeader{"Content-Type": {kind}, "Content-Transfer-Encoding": {"base64"}}
		if len(more) == 2 {
			h.Set("Content-ID", more[0])
			h.Set("Content-Disposition", more[1])
		}
		p, _ := w.CreatePart(h)
		p.Write(lines(body))
	}
	add(inner, "text/plain; charset=utf-8", []byte(strings.ReplaceAll(text, "\n", "\r\n")))
	add(inner, "text/html; charset=utf-8", []byte(page(text)))
	inner.Close()
	p, _ := outer.CreatePart(textproto.MIMEHeader{"Content-Type": {`multipart/alternative; boundary="` + inner.Boundary() + `"`}})
	p.Write(both.Bytes())
	add(outer, "image/png", logo, "<logo>", `inline; filename="logo.png"`)
	outer.Close()
	for _, h := range [][2]string{
		{"From", c.from.String()}, {"To", (&mail.Address{Address: to}).String()}, {"Subject", mime.QEncoding.Encode("utf-8", subject)},
		{"Date", now.Format(time.RFC1123Z)}, {"Message-ID", fmt.Sprintf("<%x@%s>", id, domain)}, {"Auto-Submitted", "auto-generated"},
		{"MIME-Version", "1.0"}, {"Content-Type", `multipart/related; type="multipart/alternative"; boundary="` + outer.Boundary() + `"`},
	} {
		b.WriteString(h[0] + ": " + h[1] + "\r\n")
	}
	b.WriteString("\r\n")
	b.Write(all.Bytes())
	return b.Bytes(), to, nil
}
