package backoffice

import (
	"context"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

/* Nomor WA buat kode lupa kata sandi */

type WAStop struct {
	Reason string     `json:"sebab"`
	At     time.Time  `json:"waktu"`
	Until  *time.Time `json:"sampai"`
}

type WAState struct {
	Installed bool       `json:"terpasang"`
	On        bool       `json:"nyala"`
	Link      string     `json:"sambungan"`
	Phone     *string    `json:"nomor"`
	Since     time.Time  `json:"sejak"`
	Stop      *WAStop    `json:"berhenti"`
	Used      int64      `json:"terpakai"`
	Limit     int        `json:"jatah"`
	LastReply *time.Time `json:"balasan_terakhir"`
	LastTest  *time.Time `json:"tes_terakhir"`
	Proven    int64      `json:"akun_dicek"`
	Accounts  int64      `json:"akun_semua"`
	Mail      bool       `json:"email_siap"`
}

type WAPair struct {
	Image *string `json:"gambar"`
	Code  *string `json:"kode"`
	Life  int     `json:"detik"`
}

type WATest struct {
	To      string `json:"nomor"`
	Message string `json:"pesan"`
}

var (
	waLinks   = map[string]string{"empty": "kosong", "up": "jalan", "down": "putus"}
	waReasons = map[string]string{"ban": "diblokir", "limited": "dibatasi", "logged_out": "keluar", "replaced": "berganti", "refused": "ditolak"}
	waMissing = forbid("Penghubung WA-nya belum dipasang di server.")
	waHeld    = forbid("Nomornya masih dibatasi WhatsApp. Tunggu sampai batasnya habis.")
	waSilent  = refuse("gangguan", "Penghubung WA-nya nggak jawab. Coba lagi sebentar, ya.")
)

func waStop(c dbgen.IdentityWaChannel) *WAStop {
	if c.StopReason == nil || c.StoppedAt == nil {
		return nil
	}
	return &WAStop{waReasons[*c.StopReason], *c.StoppedAt, c.StopUntil}
}

func (d *Desk) waState() (out WAState, err error) {
	c, err := d.ReadWa(d.ctx)
	if err != nil {
		return out, err
	}
	n, err := d.WaCounts(d.ctx)
	if err != nil {
		return out, err
	}
	used, err := d.CountWaDay(d.ctx)
	if err != nil {
		return out, err
	}
	last, err := d.LastWaReplies(d.ctx)
	out = WAState{
		Installed: d.svc.WA != nil, On: c.Enabled, Link: waLinks[c.Link], Phone: c.PhoneE164, Since: c.LinkAt, Stop: waStop(c), Used: used, Limit: d.set.Int("wa_hari"),
		Proven: n.Proven, Accounts: n.Accounts, Mail: d.svc.Mail,
	}
	for _, r := range last {
		if r.Test {
			out.LastTest = r.RepliedAt
		} else {
			out.LastReply = r.RepliedAt
		}
	}
	return out, err
}

// syncWA mencocokkan catatan dengan keadaan aslinya, karena kabar dari GOWA bisa saja tidak pernah sampai.
func (s *Service) syncWA(ctx context.Context) error {
	if s.WA == nil {
		return nil
	}
	now, err := s.WA.State(ctx)
	if err != nil {
		slog.WarnContext(ctx, "penghubung WA tidak menjawab", "error", err)
		return s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error { return q.WaDown(ctx) })
	}
	in := dbgen.LinkWaParams{Link: "empty"}
	if now.Phone != "" {
		if in.Phone, in.Link = &now.Phone, "down"; now.Up {
			in.Link = "up"
		}
	}
	return s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error { return q.LinkWa(ctx, in) })
}

// waAllowed memeriksa izinnya dulu, sebelum server ini bicara ke GOWA.
func (s *Service) waAllowed(ctx context.Context, v *Visit, c call, passive bool) error {
	return s.enter(ctx, v, rule{passive: passive}, func(d *Desk, _ bool) error { return c.allowed(d) })
}

func (s *Service) waShow(ctx context.Context, v *Visit, c call) (any, error) {
	if err := s.waAllowed(ctx, v, c, true); err != nil {
		return nil, err
	}
	if err := s.syncWA(ctx); err != nil {
		return nil, err
	}
	var out WAState
	err := s.enter(ctx, v, rule{passive: true}, func(d *Desk, _ bool) (err error) { out, err = d.waState(); return err })
	return out, err
}

// waPair memulai penyambungan. Nomor kosong berarti lewat QR.
func (s *Service) waPair(ctx context.Context, v *Visit, c call, phone string) (any, error) {
	if err := s.waAllowed(ctx, v, c, false); err != nil {
		return nil, err
	}
	if s.WA == nil {
		return nil, waMissing
	}
	if phone != "" {
		p, err := identity.NormalizePhone(phone)
		if err != nil {
			return nil, wrong("nomor", "Nomor WA-nya belum benar.")
		}
		phone = p
	}
	now, err := s.WA.State(ctx)
	if err != nil {
		return nil, s.waFailed(ctx, err)
	}
	if now.Phone != "" {
		return nil, forbid("Masih ada nomor yang tersambung. Lepas dulu nomornya.")
	}
	var out WAPair
	if phone == "" {
		image, life, err := s.WA.QR(ctx)
		if err != nil {
			return nil, s.waFailed(ctx, err)
		}
		out.Image, out.Life = &image, life
	} else {
		code, err := s.WA.PairCode(ctx, phone)
		if err != nil {
			return nil, s.waFailed(ctx, err)
		}
		out.Code, out.Life = &code, 120
	}
	return out, s.waLog(ctx, v, c, "Mulai menyambungkan nomor WA", nil)
}

func (s *Service) waFailed(ctx context.Context, err error) error {
	slog.ErrorContext(ctx, "perintah ke penghubung WA gagal", "error", err)
	return waSilent
}

// waLog memeriksa izinnya sekali lagi di transaksi yang sama dengan perubahannya.
func (s *Service) waLog(ctx context.Context, v *Visit, c call, text string, change func(*Desk) error) error {
	return s.enter(ctx, v, rule{write: true}, func(d *Desk, _ bool) error {
		if err := c.allowed(d); err != nil {
			return err
		}
		if change != nil {
			if err := change(d); err != nil {
				return err
			}
		}
		_, err := d.log(line{menu: "sistem", item: "wa", action: "ubah", text: text})
		return err
	})
}

// waLeave mematikan kodenya dulu, baru melepas nomornya. Kalau GOWA gagal, kodenya tetap sudah mati.
func (s *Service) waLeave(ctx context.Context, v *Visit, c call) (any, error) {
	if err := s.waAllowed(ctx, v, c, false); err != nil {
		return nil, err
	}
	if s.WA == nil {
		return nil, waMissing
	}
	if err := s.waLog(ctx, v, c, "Lepas nomor WA", func(d *Desk) error {
		_, err := d.SwitchWa(ctx, false)
		return err
	}); err != nil {
		return nil, err
	}
	if err := s.WA.Logout(ctx); err != nil {
		return nil, s.waFailed(ctx, err)
	}
	return nil, s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error { return q.UnlinkWa(ctx) })
}

func (s *Service) waSwitch(ctx context.Context, v *Visit, c call, on bool) (any, error) {
	if err := s.waAllowed(ctx, v, c, false); err != nil {
		return nil, err
	}
	text := "Matikan kode lewat WA"
	if on {
		if s.WA == nil {
			return nil, waMissing
		}
		if err := s.syncWA(ctx); err != nil {
			return nil, err
		}
		text = "Nyalakan kode lewat WA"
	}
	return nil, s.waLog(ctx, v, c, text, func(d *Desk) error {
		if on {
			// Larangan dari WhatsApp yang belum habis jangan dilawan, karena itu yang membuat nomornya diblokir selamanya.
			now, err := d.ReadWa(ctx)
			if err != nil {
				return err
			}
			if now.StopUntil != nil && now.StopUntil.After(d.now) {
				return waHeld
			}
		}
		n, err := d.SwitchWa(ctx, on)
		if err == nil && n != 1 {
			return forbid("Sambungin dulu nomornya.")
		}
		return err
	})
}

// waTry dicoba dengan cara yang sama seperti pelanggan: timnya mengirim pesan, lalu dibalas.
func (s *Service) waTry(ctx context.Context, v *Visit, c call) (any, error) {
	if s.WA == nil {
		return nil, waMissing
	}
	var out WATest
	err := s.enter(ctx, v, rule{write: true}, func(d *Desk, _ bool) error {
		if err := c.allowed(d); err != nil {
			return err
		}
		now, err := d.ReadWa(ctx)
		if err != nil {
			return err
		}
		if now.Link != "up" || now.PhoneE164 == nil {
			return forbid("Sambungin dulu nomornya.")
		}
		if now.StopUntil != nil && now.StopUntil.After(d.now) {
			return waHeld
		}
		var id uuid.UUID
		if id, err = d.InsertWaTest(ctx); err != nil {
			return err
		}
		out = WATest{*now.PhoneE164, identity.Service{Box: s.Box}.TestMessage(id)}
		return nil
	})
	return out, err
}

// waTodo memberi tahu di Beranda kalau kodenya berhenti sendiri.
func (d *Desk) waTodo() (note string, err error) {
	c, err := d.ReadWa(d.ctx)
	if err != nil {
		return "", err
	}
	if stop := waStop(c); stop != nil {
		return map[string]string{
			"diblokir": "Nomornya diblokir sementara sama WhatsApp", "dibatasi": "Nomornya lagi dibatasi WhatsApp", "keluar": "Nomornya keluar dari sambungan",
			"berganti": "Nomor yang tersambung berganti", "ditolak": "WhatsApp menolak sambungannya",
		}[stop.Reason], nil
	}
	if c.Enabled && c.Link == "down" && d.now.Sub(c.LinkAt) > 10*time.Minute {
		return "Sambungannya putus lebih dari 10 menit", nil
	}
	if c.Enabled {
		if used, err := d.CountWaDay(d.ctx); err != nil || used >= int64(settings.Now().Int("wa_hari")) {
			return "Jatah kode hari ini udah habis", err
		}
	}
	return "", nil
}
