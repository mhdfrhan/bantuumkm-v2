package mailer

import (
	"bufio"
	"context"
	"crypto/x509"
	"encoding/base64"
	"errors"
	"io"
	"maps"
	"mime"
	"mime/multipart"
	"net"
	"net/http"
	"net/http/httptest"
	"net/mail"
	"strings"
	"testing"
	"time"

	"crypto/tls"
)

const pass = "kunci-percobaan-yang-panjang"

// server adalah penyedia tiruan. answer menentukan jawaban tiap perintah, kosong berarti diterima.
func server(t *testing.T, answer map[string]string) (*Client, chan string) {
	t.Helper()
	web := httptest.NewUnstartedServer(http.NotFoundHandler())
	web.StartTLS()
	t.Cleanup(web.Close)
	l, err := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: web.TLS.Certificates})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { l.Close() })
	got := make(chan string, 20)
	go func() {
		for {
			conn, err := l.Accept()
			if err != nil {
				return
			}
			go serve(conn, answer, got)
		}
	}()
	c, err := New(Config{Host: l.Addr().String(), User: "api_token", Password: pass, From: "BantuUMKM <kode@akun.contoh.id>"})
	if err != nil {
		t.Fatal(err)
	}
	c.roots = x509.NewCertPool()
	c.roots.AddCert(web.Certificate())
	return c, got
}

func serve(conn net.Conn, answer map[string]string, got chan string) {
	defer conn.Close()
	r := bufio.NewReader(conn)
	say := func(cmd, ok string) bool {
		if a := answer[cmd]; a != "" {
			ok = a
		}
		io.WriteString(conn, ok+"\r\n")
		return ok[0] < '4'
	}
	say("", "220 siap")
	for {
		line, err := r.ReadString('\n')
		if err != nil {
			return
		}
		switch cmd, _, _ := strings.Cut(strings.TrimSpace(line), " "); cmd {
		case "EHLO":
			io.WriteString(conn, "250-tiruan\r\n250 AUTH PLAIN\r\n")
		case "AUTH":
			raw, _ := base64.StdEncoding.DecodeString(strings.Fields(line)[2])
			if string(raw) != "\x00api_token\x00"+pass {
				io.WriteString(conn, "535 5.7.8 salah\r\n")
				continue
			}
			say(cmd, "235 masuk")
		case "DATA":
			if !say(cmd, "354 lanjut") {
				continue
			}
			var b strings.Builder
			for {
				l, err := r.ReadString('\n')
				if err != nil || l == ".\r\n" {
					break
				}
				b.WriteString(l)
			}
			if say("ISI", "250 diterima") {
				got <- b.String()
			}
		case "QUIT":
			io.WriteString(conn, "221 dah\r\n")
			return
		default:
			say(cmd, "250 ok")
		}
	}
}

func TestSend(t *testing.T) {
	c, got := server(t, nil)
	text := "Masukkan kode ini:\n\n12345678\n\n.\nBerlaku 10 menit, café." + strings.Repeat(" panjang", 40)
	if err := c.Send(t.Context(), "siti@contoh.id", "Kode BantuUMKM é", text); err != nil {
		t.Fatal(err)
	}
	m, err := mail.ReadMessage(strings.NewReader(<-got))
	if err != nil {
		t.Fatal(err)
	}
	parts := open(t, m.Header.Get("Content-Type"), m.Body)
	raw := parts["text/plain"]
	if h := string(parts["text/html"]); !strings.Contains(h, ">12345678</p>") || strings.Contains(h, "http") || len(parts["image/png"]) < 500 {
		t.Errorf("tampilannya: %s", h)
	}
	if strings.ReplaceAll(string(raw), "\r\n", "\n") != text || m.Header.Get("To") != "<siti@contoh.id>" || !strings.HasSuffix(m.Header.Get("Message-Id"), "@akun.contoh.id>") {
		t.Errorf("isinya berubah: %v %q", m.Header, raw)
	}
	if err := c.Check(t.Context()); err != nil {
		t.Error(err)
	}
}

// open membuka semua bagian surat, yang bersarang juga.
func open(t *testing.T, kind string, r io.Reader) map[string][]byte {
	t.Helper()
	_, p, err := mime.ParseMediaType(kind)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string][]byte{}
	for m := multipart.NewReader(r, p["boundary"]); ; {
		x, err := m.NextPart()
		if err == io.EOF {
			return out
		}
		if err != nil {
			t.Fatal(err)
		}
		if k, _, _ := mime.ParseMediaType(x.Header.Get("Content-Type")); strings.HasPrefix(k, "multipart/") {
			maps.Copy(out, open(t, x.Header.Get("Content-Type"), x))
		} else if out[k], err = io.ReadAll(base64.NewDecoder(base64.StdEncoding, x)); err != nil {
			t.Fatal(err)
		}
	}
}

func TestPageIsPlain(t *testing.T) {
	if h := page("Halo <img src=x onerror=alert(1)>\n\n<script>"); strings.Contains(h, "<script") || strings.Contains(h, "<img src=x") {
		t.Errorf("isinya jadi kode: %s", h)
	}
}

// Tombolnya cuma ke halaman Kontak. Alamat lain, atau alamat kita yang dicampur tulisan orang, tetap tulisan biasa.
func TestOnlyContactIsALink(t *testing.T) {
	if h := page("Halo\n\n" + Contact + "\n\nSalam"); strings.Count(h, "<a ") != 1 || !strings.Contains(h, `href="`+Contact+`"`) {
		t.Errorf("tombolnya: %s", h)
	}
	for _, x := range []string{"https://jahat.example/kontak", Contact + ".jahat.example", "Buka " + Contact, Contact + `" onclick="x`} {
		if h := page(x); strings.Contains(h, "<a ") {
			t.Errorf("%q jadi tautan", x)
		}
	}
}

func TestNothingIsSmuggled(t *testing.T) {
	c, got := server(t, nil)
	for _, to := range []string{"a@b.id\r\nBcc: x@y.id", "a@b.id, x@y.id", "Nama <a@b.id>", "a@b.id>\r\nRCPT TO:<x@y.id", "", "a"} {
		if e := new(Error); !errors.As(c.Send(t.Context(), to, "x", "x"), &e) || !e.Letter {
			t.Errorf("diterima: %q", to)
		}
	}
	if e := new(Error); !errors.As(c.Send(t.Context(), "a@b.id", "x\r\nBcc: x@y.id", "x"), &e) || !e.Letter {
		t.Error("judul bisa menyisipkan penerima")
	}
	if err := c.Send(t.Context(), "a@b.id", "x", "\r\n.\r\nMAIL FROM:<x@y.id>\r\nBcc: x@y.id"); err != nil {
		t.Fatal(err)
	}
	if s := <-got; strings.Contains(s, "x@y.id") || len(got) != 0 {
		t.Errorf("isi surat jadi perintah: %q", s)
	}
}

func TestWhoIsAtFault(t *testing.T) {
	for _, x := range []struct {
		cmd, answer  string
		letter, full bool
	}{
		{"AUTH", "535 5.7.8 siti@contoh.id", false, false}, {"MAIL", "550 5.7.1 siti@contoh.id", false, false}, {"RCPT", "550 5.7.1 siti@contoh.id", true, false},
		{"RCPT", "450 siti@contoh.id", false, false}, {"ISI", "451 4.7.1 siti@contoh.id", false, true}, {"ISI", "552 siti@contoh.id", true, false}, {"ISI", "550 daily email Quota siti@contoh.id", false, true},
	} {
		c, got := server(t, map[string]string{x.cmd: x.answer})
		e, err := new(Error), c.Send(t.Context(), "siti@contoh.id", "x", "x")
		if !errors.As(err, &e) || e.Letter != x.letter || e.Full != x.full || len(got) != 0 {
			t.Errorf("%+v: %+v", x, err)
		}
		if err != nil && (strings.Contains(err.Error(), "siti") || strings.Contains(err.Error(), pass)) {
			t.Errorf("bocor: %v", err)
		}
	}
}

func TestOnlyTrustedServer(t *testing.T) {
	c, got := server(t, nil)
	c.roots = nil
	if err := c.Send(t.Context(), "a@b.id", "x", "x"); err == nil || len(got) != 0 {
		t.Error("sertifikat asing diterima")
	}
	l, _ := net.Listen("tcp", "127.0.0.1:0")
	defer l.Close()
	seen := make(chan string, 1)
	go func() {
		conn, err := l.Accept()
		if err != nil {
			return
		}
		io.WriteString(conn, "220 tanpa kunci\r\n")
		conn.SetReadDeadline(time.Now().Add(time.Second))
		b, _ := io.ReadAll(conn)
		conn.Close()
		seen <- string(b)
	}()
	c.cfg.Host = l.Addr().String()
	ctx, cancel := context.WithTimeout(t.Context(), 2*time.Second)
	defer cancel()
	if c.Send(ctx, "a@b.id", "x", "x") == nil || strings.Contains(<-seen, "AUTH") {
		t.Error("kata sandi dikirim tanpa sambungan terkunci")
	}
}

func TestBadSettings(t *testing.T) {
	good := Config{"smtp.contoh.id:465", "api_token", pass, "BantuUMKM <kode@contoh.id>"}
	if _, err := New(good); err != nil {
		t.Fatal(err)
	}
	for _, x := range []Config{{}, {"smtp.contoh.id", good.User, pass, good.From}, {"smtp.contoh.id:587", good.User, pass, good.From}, {"smtp.contoh.id:25", good.User, pass, good.From},
		{good.Host, "", pass, good.From}, {good.Host, good.User, "pendek", good.From}, {good.Host, good.User, pass, "kode"}, {good.Host, good.User, pass, "a@b.id\r\nBcc: x@y.id"}} {
		if _, err := New(x); err == nil || strings.Contains(err.Error(), pass) {
			t.Errorf("diterima atau bocor: %+v", x.Host)
		}
	}
}
