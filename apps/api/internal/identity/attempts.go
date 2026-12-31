package identity

import (
	"context"
	"crypto/sha256"
	"net/netip"
	"time"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
)

// allowance adalah jatah percobaan dalam satu jendela waktu. Nol berarti tidak dibatasi lewat hitungan itu.
type allowance struct {
	window                                   time.Duration
	accountAll, accountFailed, ipAll, ipFail int64
}

const quarter = 15 * time.Minute

// Batas per IP lebih longgar karena satu warung atau satu operator seluler bisa berbagi alamat.
var allowances = map[string]allowance{
	"login":          {quarter, 0, 10, 0, 50},
	"signup":         {time.Hour, 0, 0, 30, 0},
	"email_code":     {time.Hour, 5, 0, 20, 0},
	"reset_password": {time.Hour, 0, 10, 0, 100},
	// Balasan WA dibatasi per nomor, dan sehari buat semuanya. Batas sehari diatur dari admin.
	"wa_request": {time.Hour, 5, 0, 20, 0},
	"wa_reply":   {time.Hour, 3, 0, 0, 0},
	"wa_day":     {24 * time.Hour, 0, 0, 0, 0},
	// Balasan AI di nomor obrolan. Dua-duanya diatur dari admin.
	"chat_reply":     {time.Hour, 8, 0, 0, 0},
	"chat_day":       {24 * time.Hour, 0, 0, 0, 0},
	"invitation":     {quarter, 0, 10, 0, 20},
	"attendance_pin": {quarter, 0, 5, 0, 60},
	"app_pin":        {quarter, 0, 5, 0, 60},
	"app_key":        {quarter, 30, 10, 0, 50},
	"screen_ask":     {time.Hour, 0, 0, 40, 0},
	// Satu kafe biasanya satu alamat internet, jadi batas alamatnya lebih longgar daripada batas mejanya.
	"table_order": {quarter, 30, 0, 150, 0},
	"booking":     {time.Hour, 200, 0, 20, 0},
	"screen_code": {quarter, 0, 10, 0, 30},
	// Akunnya satu alamat internet di satu toko. Satu operator seluler dipakai banyak pembeli di banyak toko, jadi batas alamatnya longgar.
	// Yang menahan banjir pesanan ke satu toko adalah batas pesanan yang menunggu, per nomor dan per toko.
	"store_order":  {time.Hour, 40, 0, 400, 0},
	"store_chat":   {time.Hour, 30, 0, 300, 0},
	"store_report": {time.Hour, 50, 0, 5, 0},
	// Akunnya kosong, jadi batas pertama dihitung dari semua kiriman situs.
	"letter": {time.Hour, 200, 0, 5, 0},
}

// tooMany menyebut lama tunggunya supaya layar bisa memberi tahu.
func tooMany(window time.Duration) error {
	p := problem.New(429, "TOO_MANY_ATTEMPTS", "Terlalu banyak percobaan. Coba lagi nanti, ya.")
	p.RetryAfter = window
	if window == quarter {
		p.Message = "Terlalu banyak percobaan. Coba lagi 15 menit lagi."
	}
	return p
}

// Attempt dipakai modul lain yang juga menebak-nebak kode, misalnya undangan. Panggil succeed kalau tebakannya benar.
func (s Service) Attempt(ctx context.Context, purpose, account string, ip netip.Addr) (succeed func(context.Context, *dbgen.Queries) error, err error) {
	id, err := s.attempt(ctx, purpose, account, ip)
	return func(ctx context.Context, q *dbgen.Queries) error { return q.MarkLoginSucceeded(ctx, id) }, err
}

// attempt mencatat percobaan sebelum hasilnya diketahui, jadi permintaan bersamaan ikut terhitung. Yang berhasil ditandai lewat MarkLoginSucceeded.
func (s Service) attempt(ctx context.Context, purpose, account string, ip netip.Addr) (id int64, err error) {
	a := allowances[purpose]
	if purpose == "login" {
		a.accountFailed = int64(settings.Now().Int("coba_masuk"))
	}
	if id := map[string]string{"wa_day": "wa_hari", "chat_day": "obrolan_hari", "chat_reply": "obrolan_orang"}[purpose]; id != "" {
		a.accountAll = int64(settings.Now().Int(id))
	}
	key := sha256.Sum256([]byte(account))
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if err := q.LockLoginKeys(ctx, dbgen.LockLoginKeysParams{Purpose: purpose, AccountKey: key[:], Ip: ip}); err != nil {
			return err
		}
		n, err := q.CountAttempts(ctx, dbgen.CountAttemptsParams{Purpose: purpose, AccountKey: key[:], Ip: ip, WindowSeconds: int32(a.window.Seconds())})
		if err != nil {
			return err
		}
		for _, c := range [][2]int64{{n.AccountAll, a.accountAll}, {n.AccountFailed, a.accountFailed}, {n.IpAll, a.ipAll}, {n.IpFailed, a.ipFail}} {
			if c[1] > 0 && c[0] >= c[1] {
				return tooMany(a.window)
			}
		}
		id, err = q.InsertLoginAttempt(ctx, dbgen.InsertLoginAttemptParams{Purpose: purpose, AccountKey: key[:], Ip: ip})
		return err
	})
	return id, err
}
