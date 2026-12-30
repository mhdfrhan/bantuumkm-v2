package notify

import (
	"context"
	"errors"
	"log/slog"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/fcm"
	"bantuumkm/api/internal/workspace"
)

const (
	perDay     = 20
	quietFrom  = 21
	quietUntil = 7
	stale      = time.Hour // kabar yang sudah basi tidak dikirim, riwayatnya tetap ada
	staleAlert = 6 * time.Hour
)

// Push adalah semua yang sampai ke penyedia dan layar terkunci. Tidak boleh ada uang, nama, atau nomor orang di sini.
type Push struct {
	ID          uuid.UUID
	Kind        string
	Title, Body string
	// Life sisa umur kabarnya. Sesudah itu penyedia harus membuangnya, supaya HP yang baru nyala tidak memunculkan kabar basi.
	Life time.Duration
}

// Sender mengantar satu kiriman. ErrGone berarti perangkatnya sudah tidak ada, jadi tokennya dibuang.
type Sender interface {
	Send(ctx context.Context, platform, token string, p Push) error
}

var ErrGone = errors.New("perangkatnya sudah tidak menerima")

func text(kind string, id uuid.UUID) Push {
	p := Push{ID: id, Kind: kind, Title: "BantuUMKM", Body: "Ada yang perlu dicek di usahamu."}
	switch kind {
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
	err := p.Client.Send(ctx, token, fcm.Message{ID: x.ID.String(), Kind: x.Kind, Title: x.Title, Body: x.Body, Life: x.Life})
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

// Register mendaftarkan perangkat yang sedang dipakai orang ini. Kalau tokennya dulu punya orang lain, tokennya pindah.
func (s Service) Register(ctx context.Context, user uuid.UUID, device []byte, platform, token string) error {
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if err := q.SavePushDevice(ctx, dbgen.SavePushDeviceParams{UserID: user, DeviceHash: device, Platform: platform, TokenHash: s.Box.Fingerprint("push.token", token), SealedToken: s.Box.Seal(pushPurpose(user), []byte(token))}); err != nil {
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
	why, err := s.held(ctx, x, s.now())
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

// held memeriksa lagi semuanya tepat sebelum dikirim: orangnya masih di sana, izinnya masih ada, dan bukan jam tenang. Isinya alasan kalau ditahan.
func (s Service) held(ctx context.Context, x dbgen.ClaimPushesRow, now time.Time) (why string, err error) {
	if s.Send == nil {
		return "belum_dipasang", nil
	}
	if x.Holder != x.UserID {
		return "ganti_orang", nil
	}
	if now.Sub(x.CreatedAt) >= lifeOf(x.Kind) {
		return "basi", nil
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
		if x.Kind == NewDevice {
			return nil
		}
		local := now.In(zoneOf(outlets, at.BusinessID, at.OutletID))
		if local.Hour() >= quietFrom || local.Hour() < quietUntil {
			why = "jam_tenang"
			return nil
		}
		day := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, local.Location())
		sent, err := w.PushedSince(ctx, dbgen.PushedSinceParams{UserID: x.UserID, DeviceID: x.DeviceID, Kind: x.Kind, Since: day})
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
		return "tanpa_izin", nil
	}
	return why, err
}
