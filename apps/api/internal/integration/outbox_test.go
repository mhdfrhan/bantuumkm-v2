//go:build integration

package integration

import (
	"context"
	"strings"
	"testing"
	"time"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/mailer"
	"bantuumkm/api/internal/platform/db"
)

type courier struct {
	check, send error
	sent        []string
}

func (p *courier) Check(context.Context) error { return p.check }
func (p *courier) Send(_ context.Context, to, _, text string) error {
	if p.send == nil {
		p.sent = append(p.sent, to+text)
	}
	return p.send
}

func TestOutbox(t *testing.T) {
	ctx := t.Context()
	d, err := db.Open(ctx, appURL)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	force(t, `DELETE FROM identity.mail_outbox`)
	put := func(to, left string) {
		force(t, `INSERT INTO identity.mail_outbox (sealed_message, expires_at) VALUES ($1, now() + $2::interval)`, box.Seal("mail", []byte(`{"To":"`+to+`","Subject":"x","Text":" 12345678"}`)), left)
	}
	count := func(where string) int {
		return scalar[int](t, `SELECT count(*) FROM identity.mail_outbox WHERE `+where)
	}
	p := &courier{check: &mailer.Error{Step: "masuk", Code: 535}}
	s, now := &identity.Sender{DB: d, Box: box, Post: p}, time.Now()
	work := func(at time.Time) {
		t.Helper()
		if err := s.Work(ctx, at); err != nil {
			t.Fatal(err)
		}
	}
	put("a@contoh.id", "10 minutes")
	put("mati@contoh.id", "-1 second")

	work(now)
	is(t, "pengirim salah kunci tidak ditawarkan", s.Ready(), false)
	p.check = nil
	work(now.Add(time.Second))
	is(t, "belum waktunya dicek lagi", s.Ready(), false)

	p.send = &mailer.Error{Step: "isi", Code: 451, Full: true}
	now = now.Add(time.Minute)
	work(now)
	is(t, "jatah habis berarti berhenti", s.Ready(), false)
	is(t, "suratnya tetap menunggu", count(`sent_at IS NULL AND failed_at IS NULL AND octet_length(sealed_message) > 0`), 2)
	p.send = nil
	work(now.Add(time.Minute))
	is(t, "jatah habis menunggu lebih lama", s.Ready(), false)
	now = now.Add(11 * time.Minute)
	work(now)
	is(t, "siap lagi", s.Ready(), true)
	is(t, "yang barusan diambil belum diulang", len(p.sent), 0)
	force(t, `UPDATE identity.mail_outbox SET next_at = now()`)
	work(now)
	work(now)
	is(t, "terkirim sekali, yang kedaluwarsa tidak", strings.Join(p.sent, "|"), "a@contoh.id 12345678")
	is(t, "isinya dibuang", count(`sent_at IS NOT NULL AND octet_length(sealed_message) = 0`), 1)

	p.send = &mailer.Error{Letter: true, Step: "penerima", Code: 550}
	put("salah@contoh.id", "10 minutes")
	force(t, `INSERT INTO identity.mail_outbox (sealed_message) VALUES ('rusak')`)
	work(now)
	is(t, "surat yang ditolak tidak menghentikan pengirimnya", s.Ready(), true)
	is(t, "ditandai gagal dan isinya dibuang", count(`failed_at IS NOT NULL AND octet_length(sealed_message) = 0`), 2)

	for name, q := range map[string]string{"baca": `SELECT id FROM identity.mail_outbox`, "ubah": `UPDATE identity.mail_outbox SET next_at = now()`, "hapus": `DELETE FROM identity.mail_outbox`} {
		if _, err := runtime.Exec(ctx, q); err == nil || !strings.Contains(err.Error(), "permission denied") {
			t.Errorf("%s antrean surat: %v", name, err)
		}
	}
	for _, role := range []string{"bantu_admin", "bantu_backup"} {
		is(t, role+" tidak bisa mengambil surat", scalar[bool](t, `SELECT has_function_privilege($1, 'identity.claim_mail(integer)', 'EXECUTE')`, role), false)
	}
}
