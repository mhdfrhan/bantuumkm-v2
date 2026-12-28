package identity

import (
	"context"
	"crypto/sha256"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
)

// meet mengenali perangkatnya, dan mengabari orangnya kalau akunnya baru pertama kali masuk di sana.
func (s Service) meet(ctx context.Context, q *dbgen.Queries, user uuid.UUID, device Token, b Browser) error {
	known, err := q.KnowsDevice(ctx, dbgen.KnowsDeviceParams{UserID: user, TokenHash: device.Hash()})
	if err != nil {
		return err
	}
	if err := q.SaveKnownDevice(ctx, dbgen.SaveKnownDeviceParams{TokenHash: device.Hash(), UserID: user}); err != nil {
		return err
	}
	if known.ThisDevice || !known.AnyDevice {
		return nil
	}
	name := browserName(b.Agent)
	if b.App != nil {
		name = "Aplikasi di " + b.App.Name
	}
	return notify.Account(ctx, q, user, notify.Event{Kind: notify.NewDevice, Key: uuid.NewString(), Title: "Akunmu masuk di perangkat baru", Summary: name,
		Details: []notify.Detail{{Label: "Perangkat", Value: name}, {Label: "Kalau bukan kamu", Value: "Ganti kata sandimu sekarang"}}})
}

// browserName cuma memilih dari daftar tetap, jadi tulisan dari pengirimnya tidak pernah ikut tampil.
func browserName(agent string) string {
	name, at := "Browser", ""
	for _, x := range [][2]string{{"Edg", "Edge"}, {"OPR/", "Opera"}, {"SamsungBrowser", "Samsung Internet"}, {"Firefox", "Firefox"}, {"FxiOS", "Firefox"}, {"CriOS", "Chrome"}, {"Chrome", "Chrome"}, {"Safari", "Safari"}} {
		if strings.Contains(agent, x[0]) {
			name = x[1]
			break
		}
	}
	for _, x := range [][2]string{{"Android", "HP Android"}, {"iPhone", "iPhone"}, {"iPad", "iPad"}, {"Windows", "Windows"}, {"Macintosh", "Mac"}, {"Linux", "Linux"}} {
		if strings.Contains(agent, x[0]) {
			at = " di " + x[1]
			break
		}
	}
	return name + at
}

// maxMisses adalah salah sandi berturut-turut yang bikin pemilik akunnya dikabari. Akunnya tetap terbuka, supaya orang iseng tidak bisa mengunci akun orang lain.
const maxMisses = 5

func (s Service) warn(ctx context.Context, user uuid.UUID, account string) error {
	key := sha256.Sum256([]byte(account))
	return s.DB.AsUser(ctx, user, func(q *dbgen.Queries) error {
		n, err := q.CountMisses(ctx, key[:])
		if err != nil || n < maxMisses {
			return err
		}
		return notify.Account(ctx, q, user, notify.Event{Kind: notify.WrongPass, Key: user.String() + ":" + s.Now().UTC().Format(time.DateOnly), Title: "Ada yang 5 kali salah kata sandi", Summary: "Akunmu masih aman",
			Details: []notify.Detail{{Label: "Hasilnya", Value: "Belum ada yang berhasil masuk"}, {Label: "Kalau bukan kamu", Value: "Ganti kata sandimu, dan jangan kasih tahu siapa pun"}}})
	})
}
