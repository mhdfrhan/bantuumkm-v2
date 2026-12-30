//go:build integration

package integration

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/contract"
	nt "bantuumkm/api/internal/notify"
)

func phoneKey(fill byte) string {
	return base64.StdEncoding.EncodeToString([]byte(strings.Repeat(string(rune(fill)), 32)))
}

// opened membuka kiriman persis seperti yang dilakukan aplikasinya di HP.
func opened(key, id, sealed string) (title, body string, err error) {
	k, _ := base64.StdEncoding.DecodeString(key)
	raw, _ := base64.StdEncoding.DecodeString(sealed)
	block, err := aes.NewCipher(k)
	if err != nil {
		return "", "", err
	}
	aead, err := cipher.NewGCM(block)
	if err != nil || len(raw) < 12 {
		return "", "", fmt.Errorf("kependekan: %v", err)
	}
	plain, err := aead.Open(nil, raw[:12], raw[12:], []byte(id))
	if err != nil {
		return "", "", err
	}
	var x struct{ T, B string }
	return x.T, x.B, func() error { e := json.Unmarshal(plain, &x); title, body = x.T, x.B; return e }()
}

// Nama dan isinya sampai ke HP yang benar, dan Google tidak pernah bisa membacanya.
func TestPushContentIsSealed(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "20", nil)
	passed(t, x.show(tea, nil))
	x.launch().own()
	n := newNews(t, x.shop)
	g := newGoogle(t)
	n.svc.Send = nt.Through(g.sender())
	mine, other := phoneKey('a'), phoneKey('b')
	p := newApp("HP pemilik").login(t, n.phone, goodPass)
	for _, bad := range []string{"pendek", strings.Repeat("a", 44), phoneKey('a') + "A"} {
		want(t, "kunci ngawur", p.do("PUT", "/v1/me/push-device", m{"token": "token-hp-android", "key": bad}), 400, "INVALID_INPUT")
	}
	enrol := func(key string) {
		ok204(t, "daftar", p.do("PUT", "/v1/me/push-device", m{"token": "token-hp-android", "key": key}))
	}
	enrol(mine)
	is(t, "kuncinya tersimpan terkunci", scalar[bool](t, `SELECT position('aaaaaaaa'::bytea IN sealed_key) = 0 FROM identity.push_devices WHERE user_id = (SELECT id FROM identity.users WHERE phone_e164 = $1)`, n.phone), true)

	chat := uuid.New()
	say := func(text string) {
		passed(t, x.buyer("POST", "/chats", m{"id": chat, "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": text}))
		n.deliver()
	}
	last := func() (id, sealed, raw string) {
		t.Helper()
		got := g.take()
		if len(got) != 1 {
			t.Fatal("harusnya satu kiriman:", got)
		}
		var v struct {
			Message struct {
				Data         map[string]string
				Notification map[string]string
			}
		}
		if err := json.Unmarshal([]byte(got[0]), &v); err != nil {
			t.Fatal(err)
		}
		if v.Message.Notification != nil {
			t.Error("Android bakal menampilkannya sendiri, jadi isinya tidak pernah dibuka:", got[0])
		}
		return v.Message.Data["id"], v.Message.Data["sealed"], got[0]
	}
	say("Kopinya masih ada kak?")
	id, sealed, raw := last()
	for _, leak := range []string{"Sari", "Kopinya", mine} {
		if strings.Contains(raw, leak) {
			t.Error("bisa dibaca Google:", leak)
		}
	}
	title, body, err := opened(mine, id, sealed)
	is(t, "isi yang tampil di HP", row(title, body, err), row("Chat dari Sari", "Kopinya masih ada kak?", nil))
	if _, _, err := opened(other, id, sealed); err == nil {
		t.Error("HP lain bisa membukanya")
	}
	if _, _, err := opened(mine, uuid.NewString(), sealed); err == nil {
		t.Error("isinya bisa ditempel ke kabar lain")
	}
	is(t, "di lonceng juga jelas", row(n.inbox(n.client).Items[0].Title, n.inbox(n.client).Items[0].Summary), row("Chat dari Sari", "Kopinya masih ada kak?"))
	say(strings.Repeat("Panjang banget ", 60))
	if _, _, raw := last(); len(raw) > 4096 {
		t.Error("kiriman lebih dari 4 KB ditolak Google:", len(raw))
	}

	x.order(storeOrder("5000", nil, want1(tea, 1)))
	n.deliver()
	id, sealed, raw = last()
	title, body, err = opened(mine, id, sealed)
	if err != nil || !strings.HasPrefix(title, "Pesanan dari ") || !strings.Contains(body, " Teh. Total Rp") {
		t.Error("pesanannya nggak jelas:", title, body, err)
	}
	if strings.Contains(raw, strings.TrimPrefix(title, "Pesanan dari ")) || strings.Contains(raw, "Teh") {
		t.Error("isi pesanan ikut ke Google")
	}

	// Kabar lain memakai kalimat yang sama dengan loncengnya, bukan kalimat umum.
	n.expense(x.hire(t, "Mira", x.role(t, "manager"), x.outlets[0]).client, "900000")
	n.deliver()
	id, sealed, raw = last()
	title, body, err = opened(mine, id, sealed)
	bell := n.inbox(n.client).Items[0]
	is(t, "sama dengan loncengnya", row(title, body, err), row(bell.Title, bell.Summary, nil))
	if strings.Contains(raw, "900") {
		t.Error("uangnya ikut ke Google")
	}

	// Aplikasi versi lama tidak mengirim kunci. Dia tetap dapat kalimat umum.
	ok204(t, "versi lama", p.do("PUT", "/v1/me/push-device", m{"token": "token-hp-android"}))
	say("Halo?")
	got := g.take()
	if len(got) != 1 || !strings.Contains(got[0], `"notification":{"body"`) || strings.Contains(got[0], "sealed") || strings.Contains(got[0], "Halo") {
		t.Error("versi lama:", got)
	}
}

// Pesanan dan chat tidak menunggu pagi dan tidak dibatasi jumlahnya. Kabar lain tetap begitu.
func TestStoreRingsAtNight(t *testing.T) {
	x := newMall(t)
	tea := x.add("Teh", "pcs", "5000", "20", nil)
	passed(t, x.show(tea, nil))
	x.launch().own()
	n := newNews(t, x.shop)
	mira := x.hire(t, "Mira", x.role(t, "manager"), x.outlets[0])
	n.register(n.client, "token-toko")
	chat := uuid.New()
	say := func() {
		passed(t, x.buyer("POST", "/chats", m{"id": chat, "key": secretKey, "name": "Sari", "message_id": uuid.New(), "text": "Halo"}))
		force(t, `UPDATE store_messages SET created_at = created_at - interval '2 minutes' WHERE tenant_id = $1`, x.tenant)
		n.deliver()
	}
	n.svc.Now = func() time.Time { return dayAt(23) }
	say()
	x.order(storeOrder("5000", nil, want1(tea, 1)))
	n.deliver()
	is(t, "chat dan pesanan jam 11 malam", n.push.count("token-toko"), 2)
	n.expense(mira.client, "900000")
	n.deliver()
	is(t, "pengeluaran nunggu pagi", n.push.count("token-toko"), 2)

	n.svc.Now = noon
	for range 25 {
		say()
	}
	is(t, "chat ke-25 tetap bunyi", n.push.count("token-toko"), 27)
	n.expense(mira.client, "950000")
	n.deliver()
	is(t, "jatah kabar lain tidak kemakan chat", n.push.count("token-toko"), 28)
}

// Yang bertubi-tubi disuruh menunggu, makin lama tiap diulang, dan tiap sisi dihitung sendiri.
func TestStoreChatSpamWaits(t *testing.T) {
	x := newMall(t)
	passed(t, x.show(x.add("Teh", "pcs", "5000", "20", nil), nil))
	x.launch().own()
	chat := uuid.New()
	ask := func(id uuid.UUID) *httptest.ResponseRecorder {
		return x.buyer("POST", "/chats", m{"id": id, "key": secretKey, "name": "Iseng", "message_id": uuid.New(), "text": "p"})
	}
	back := func() *httptest.ResponseRecorder {
		return x.do("POST", "/store/chats/"+chat.String()+"/messages", m{"id": uuid.New(), "text": "ya"})
	}
	// skip memajukan waktu percakapannya.
	skip := func(d time.Duration) {
		force(t, `UPDATE store_messages SET created_at = created_at - $2::interval WHERE tenant_id = $1`, x.tenant, d.String())
		force(t, `UPDATE store_chats SET buyer_until = buyer_until - $2::interval, staff_until = staff_until - $2::interval WHERE tenant_id = $1`, x.tenant, d.String())
	}
	spam := func(send func() *httptest.ResponseRecorder) (sent int, wait string) {
		for range 20 {
			w := send()
			if w.Code == 429 {
				return sent, w.Header().Get("Retry-After")
			}
			if w.Code >= 300 {
				t.Fatal(w.Code, w.Body)
			}
			sent++
		}
		return sent, "tidak ditahan"
	}
	buyer := func() *httptest.ResponseRecorder { return ask(chat) }
	got := []string{}
	for range 6 {
		n, wait := spam(buyer)
		got = append(got, fmt.Sprint(n, ":", wait))
		is(t, "selama nunggu tetap ditolak", buyer().Code, 429)
		sec, _ := time.ParseDuration(wait + "s")
		skip(sec + time.Second)
	}
	is(t, "makin lama", strings.Join(got, " "), "12:15 6:60 6:300 6:900 6:3600 6:3600")
	is(t, "sesudah nunggu boleh lagi", buyer().Code, 200)
	if w := func() *httptest.ResponseRecorder { spam(buyer); return buyer() }(); !strings.Contains(w.Body.String(), "menit lagi") {
		t.Error("lamanya nggak disebut:", w.Body)
	}
	is(t, "pembeli lain tidak kena", ask(uuid.New()).Code, 200)

	n, wait := spam(back)
	is(t, "penjual juga dibatasi, hitungannya sendiri", row(n, wait), row(12, "15"))
	skip(3 * time.Hour)
	n, wait = spam(back)
	is(t, "yang sudah tenang mulai dari awal", row(n, wait), row(12, "15"))
	is(t, "hukuman penjual tidak kena pembeli", buyer().Code, 200)
	is(t, "yang ditolak tidak tersimpan", len(read[contract.StoreChatMessages](t, x.do("GET", "/store/chats/"+chat.String()+"/messages", nil)).Items) > 0, true)
}
