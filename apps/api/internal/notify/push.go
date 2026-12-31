package notify

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/fcm"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	perDay     = 20
	quietFrom  = 21
	quietUntil = 7
	stale      = time.Hour // kabar yang sudah basi tidak dikirim, riwayatnya tetap ada
	staleAlert = 6 * time.Hour
)

// Push adalah semua yang sampai ke penyedia. Title dan Body bisa dibaca penyedianya, jadi tidak boleh ada uang, nama, atau nomor orang. Yang seperti itu cuma boleh di Sealed.
type Push struct {
	ID          uuid.UUID
	Kind        string
	Title, Body string
	// Sealed isi sebenarnya, cuma bisa dibuka HP tujuannya. Kosong berarti HP-nya belum punya kunci.
	Sealed string
	// Life sisa umur kabarnya. Sesudah itu penyedia harus membuangnya, supaya HP yang baru nyala tidak memunculkan kabar basi.
	Life time.Duration
}

// Sender mengantar satu kiriman. ErrGone berarti perangkatnya sudah tidak ada, jadi tokennya dibuang.
type Sender interface {
	Send(ctx context.Context, platform, token string, p Push) error
}

var ErrGone = errors.New("perangkatnya sudah tidak menerima")

// Peek membaca judul dan isi satu kejadian. key adalah Event.Key. Judul kosong berarti barangnya sudah tidak ada.
type Peek func(ctx context.Context, s *workspace.Space, key string) (title, body string, err error)

func (s Service) peek(ctx context.Context, w *workspace.Space, kind, eventKey, title, body string) (string, string, error) {
	read, ok := s.Peeks[kind]
	if !ok {
		return title, body, nil
	}
	t, b, err := read(ctx, w, strings.TrimPrefix(eventKey, kind+":"))
	if err != nil || t == "" {
		return title, body, err
	}
	return t, b, nil
}

// Reveal mengganti kalimat umum di riwayat dengan isi yang sebenarnya. Izinnya sudah diperiksa List.
func (s Service) Reveal(ctx context.Context, w *workspace.Space, rows []Item) (err error) {
	for i := range rows {
		if rows[i].Title, rows[i].Summary, err = s.peek(ctx, w, rows[i].Kind.Key, rows[i].EventKey, rows[i].Title, rows[i].Summary); err != nil {
			return err
		}
	}
	return nil
}

const (
	keySize  = 32
	longText = 600 // batas kirimannya 4 KB
)

// seal mengunci isinya dengan kunci HP itu. Nomor kabarnya ikut diikat, jadi isi kabar lain tidak bisa ditukar.
func seal(key []byte, id uuid.UUID, title, body string) (string, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	raw, err := json.Marshal(map[string]string{"t": clip(title, 160), "b": clip(body, longText)})
	if err != nil {
		return "", err
	}
	nonce := make([]byte, aead.NonceSize())
	rand.Read(nonce)
	return base64.StdEncoding.EncodeToString(aead.Seal(nonce, nonce, raw, []byte(id.String()))), nil
}

// urgent tidak menunggu pagi dan tidak dibatasi jumlahnya: ada pembeli yang lagi menunggu. Yang iseng ditahan di chatnya sendiri.
var urgent = []string{StoreOrder, StoreChat}

func text(kind string, id uuid.UUID) Push {
	p := Push{ID: id, Kind: kind, Title: "BantuUMKM", Body: "Ada kabar baru di usahamu."}
	if k, ok := find(kind); ok {
		p.Title = k.Name
	}
	switch kind {
	case LowStock:
		p.Body = "Ada barang yang stoknya tinggal sedikit. Tekan buat lihat barangnya."
	case LatePurchase:
		p.Body = "Ada belanjaan yang harusnya udah sampai. Tekan buat lihat."
	case NewOrder:
		p.Body = "Ada pesanan yang baru masuk. Tekan buat lihat isinya."
	case LateOrder:
		p.Body = "Ada pesanan yang lewat waktunya. Tekan buat lihat yang mana."
	case YourOrder:
		p.Body = "Ada tugas yang dikasih ke kamu. Tekan buat lihat."
	case CashGap:
		p.Body = "Uang di laci beda sama catatannya. Tekan buat lihat selisihnya."
	case ShiftOpen:
		p.Body = "Kasir yang kamu buka belum ditutup. Tekan buat nutup."
	case Returned:
		p.Body = "Ada barang yang dikembaliin pelanggan. Tekan buat lihat notanya."
	case DebtDue:
		p.Body = "Ada bon pelanggan yang waktunya dibayar. Tekan buat lihat."
	case BigExpense:
		p.Body = "Ada pengeluaran besar yang baru dicatat. Tekan buat lihat."
	case DayDone:
		p.Body = "Hasil jualan hari ini udah dirangkum. Tekan buat lihat."
	case LateStaff:
		p.Body = "Ada karyawan yang datang telat. Tekan buat lihat siapa."
	case LeaveAsked:
		p.Body = "Ada karyawan yang minta izin. Tekan buat jawab."
	case LeaveDecided:
		p.Body = "Izin yang kamu ajukan udah dijawab. Tekan buat lihat."
	case PlanEnding:
		p.Body = "Masa paketmu sebentar lagi habis. Tekan buat lihat."
	case PriceRise:
		p.Body = "Harga paketmu bakal naik. Tekan buat lihat mulai kapan."
	case HelpAnswer:
		p.Body = "Tim BantuUMKM udah ngebales pertanyaanmu. Tekan buat baca."
	case StoreOrder:
		p.Body = "Ada pesanan online yang nunggu dijawab. Buka sekarang, ya."
	case StoreChat:
		p.Body = "Ada chat pembeli yang nunggu dibalas."
	case StoreTeam:
		p.Body = "Tim kami udah ngecek toko online-mu. Tekan buat lihat hasilnya."
	case NewDevice:
		p.Body = "Akunmu masuk di perangkat baru. Cek sekarang, ya."
	case HelpAsked:
		p.Body = "Ada yang minta dibantu masuk ke akunmu. Kalau bukan kamu, tolak sekarang."
	case WrongPass:
		p.Body = "Ada yang beberapa kali salah kata sandi di akunmu. Cek sekarang, ya."
	}
	return p
}

// Phones mengantar lewat Google ke aplikasi Android. Perangkat lain belum punya jalan, jadi pendaftarannya dibuang.
type Phones struct{ *fcm.Client }

const android = "android"

// Through memasang pengirimnya. Yang kosong harus benar-benar kosong, supaya "belum dipasang" tetap terbaca.
func Through(c *fcm.Client) Sender {
	if c == nil {
		return nil
	}
	return Phones{c}
}

// Reaches bilang perangkat jenis ini memang bisa menerima, supaya layarnya tidak meminta izin yang belum ada gunanya.
func (s Service) Reaches(platform string) bool { return s.Send != nil && platform == android }

func (p Phones) Send(ctx context.Context, platform, token string, x Push) error {
	if platform != android {
		return ErrGone
	}
	err := p.Client.Send(ctx, token, fcm.Message{ID: x.ID.String(), Kind: x.Kind, Title: x.Title, Body: x.Body, Sealed: x.Sealed, Life: x.Life})
	if errors.Is(err, fcm.ErrGone) {
		return ErrGone
	}
	return err
}

// lifeOf adalah umur kabar sebelum dianggap basi.
func lifeOf(kind string) time.Duration {
	if kind == NewDevice {
		return staleAlert
	}
	return stale
}

func pushPurpose(user uuid.UUID) string { return "push." + user.String() }
func keyPurpose(user uuid.UUID) string  { return "push.key." + user.String() }

var errKey = problem.Field("key", "Kuncinya nggak kebaca.")

// Register mendaftarkan perangkat yang sedang dipakai orang ini. Kalau tokennya dulu punya orang lain, tokennya pindah.
func (s Service) Register(ctx context.Context, user uuid.UUID, device []byte, platform, token, key string) error {
	var sealed []byte
	if key != "" {
		raw, err := base64.StdEncoding.DecodeString(key)
		if err != nil || len(raw) != keySize {
			return errKey
		}
		sealed = s.Box.Seal(keyPurpose(user), raw)
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if err := q.SavePushDevice(ctx, dbgen.SavePushDeviceParams{UserID: user, DeviceHash: device, Platform: platform, TokenHash: s.Box.Fingerprint("push.token", token), SealedToken: s.Box.Seal(pushPurpose(user), []byte(token)), SealedKey: sealed}); err != nil {
			return err
		}
		return q.TrimPushDevices(ctx, user)
	})
}

func (s Service) Unregister(ctx context.Context, user uuid.UUID, device []byte) error {
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		return q.DropPushDevice(ctx, dbgen.DropPushDeviceParams{UserID: user, DeviceHash: device})
	})
}

// Deliver mengantar yang sudah waktunya. Penyedia yang mati tidak menahan apa pun, kirimannya dicoba lagi dengan jeda yang makin panjang.
func (s Service) Deliver(ctx context.Context) error {
	for ctx.Err() == nil {
		var due []dbgen.ClaimPushesRow
		if err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
			due, err = q.ClaimPushes(ctx, batchSize)
			return err
		}); err != nil {
			return err
		}
		for _, x := range due {
			if err := s.deliver(ctx, x); err != nil && ctx.Err() == nil {
				slog.WarnContext(ctx, "notifikasi belum terkirim", "nomor", x.ID, "jenis", x.Kind, "percobaan", x.Attempts, "error", err)
			}
		}
		if len(due) < batchSize {
			break
		}
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { _, err := q.SweepPushes(ctx); return err })
}

func (s Service) deliver(ctx context.Context, x dbgen.ClaimPushesRow) error {
	title, body, why, err := s.held(ctx, x, s.now())
	if err != nil {
		return err
	}
	if why != "" {
		return s.finish(ctx, x.ID, "dropped", why)
	}
	token, err := s.Box.Open(pushPurpose(x.UserID), x.SealedToken)
	if err != nil {
		return s.finish(ctx, x.ID, "dropped", "token")
	}
	sending, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	p := text(x.Kind, x.NotificationID)
	if x.SealedKey != nil {
		// Kunci yang tidak terbaca tidak menahan kabarnya, cuma isinya jadi umum.
		if key, err := s.Box.Open(keyPurpose(x.UserID), x.SealedKey); err != nil {
			slog.WarnContext(ctx, "kunci notifikasi HP tidak terbaca", "nomor", x.ID)
		} else if p.Sealed, err = seal(key, x.NotificationID, title, body); err != nil {
			return err
		}
	}
	p.Life = lifeOf(x.Kind) - s.now().Sub(x.CreatedAt)
	err = s.Send.Send(sending, x.Platform, string(token), p)
	switch {
	case errors.Is(err, ErrGone):
		return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.ForgetPushDevice(ctx, x.DeviceID) })
	case err != nil:
		return err // dicoba lagi sampai basi, dan yang basi dibuang di held
	}
	return s.finish(ctx, x.ID, "sent", "")
}

func (s Service) finish(ctx context.Context, id int64, state, why string) error {
	p := dbgen.FinishPushParams{ID: id, State: state}
	if why != "" {
		p.Why = &why
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.FinishPush(ctx, p) })
}

// held memeriksa lagi semuanya tepat sebelum dikirim: orangnya masih di sana, izinnya masih ada, dan bukan jam tenang. why berisi alasan kalau ditahan.
func (s Service) held(ctx context.Context, x dbgen.ClaimPushesRow, now time.Time) (title, body, why string, err error) {
	if s.Send == nil {
		return "", "", "belum_dipasang", nil
	}
	if x.Holder != x.UserID {
		return "", "", "ganti_orang", nil
	}
	if now.Sub(x.CreatedAt) >= lifeOf(x.Kind) {
		return "", "", "basi", nil
	}
	err = workspace.Open(ctx, s.DB, workspace.Caller{User: x.UserID}, x.TenantID, func(ctx context.Context, w *workspace.Space) error {
		outlets, err := w.ListOutlets(ctx, w.Tenant)
		if err != nil {
			return err
		}
		at, err := w.FindMyNotification(ctx, dbgen.FindMyNotificationParams{TenantID: w.Tenant, UserID: x.UserID, ID: x.NotificationID})
		if workspace.None(err) {
			why = "terhapus"
			return nil
		}
		if err != nil {
			return err
		}
		if at.ReadAt != nil {
			why = "udah_dibaca"
			return nil
		}
		k, _ := find(x.Kind)
		if at.BusinessID != nil {
			b, err := w.Business(ctx, *at.BusinessID)
			if err != nil {
				return err
			}
			if _, _, ok := visible(w, b, x.Kind, at.OutletID, at.Module); !ok {
				why = "tanpa_izin"
				return nil
			}
			muted, err := w.ListMutedKinds(ctx, dbgen.ListMutedKindsParams{TenantID: w.Tenant, BusinessID: b.ID, UserID: x.UserID})
			if err != nil {
				return err
			}
			if slices.Contains(muted, x.Kind) {
				why = "dimatiin"
				return nil
			}
		} else if k.Who == owners && !w.Actor.Owner() {
			why = "tanpa_izin"
			return nil
		}
		if title, body, err = s.peek(ctx, w, x.Kind, at.EventKey, at.Title, at.Summary); err != nil {
			return err
		}
		if x.Kind == NewDevice || slices.Contains(urgent, x.Kind) {
			return nil
		}
		local := now.In(zoneOf(outlets, at.BusinessID, at.OutletID))
		if local.Hour() >= quietFrom || local.Hour() < quietUntil {
			why = "jam_tenang"
			return nil
		}
		day := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, local.Location())
		sent, err := w.PushedSince(ctx, dbgen.PushedSinceParams{UserID: x.UserID, DeviceID: x.DeviceID, Kind: x.Kind, Since: day, Urgent: urgent})
		if err != nil {
			return err
		}
		switch {
		case sent.Total >= perDay:
			why = "batas_harian"
		case sent.Recent && !k.Important:
			why = "digabung"
		}
		return nil
	})
	if errors.Is(err, access.ErrNotFound) {
		return "", "", "tanpa_izin", nil
	}
	return title, body, why, err
}
