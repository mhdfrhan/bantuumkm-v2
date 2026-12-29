package backoffice

import (
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/secret"
)

/* Bantuan masuk buat pemilik yang lupa kata sandi. Semua waktunya diisi dan dijaga database. */

// restDay adalah jeda buat tim yang sendirian, buat anggota baru, buat nomor yang baru diganti, dan sesudah ditolak pemiliknya.
const restDay = 24 * time.Hour

type Rescue struct {
	State    string     `json:"keadaan"`
	Reason   string     `json:"alasan"`
	By       string     `json:"oleh"`
	Mine     bool       `json:"punyaku"`
	Asked    time.Time  `json:"diminta"`
	Ready    *time.Time `json:"siap"`
	Until    time.Time  `json:"sampai"`
	Approver *string    `json:"disetujui"`
	CodeEnds *time.Time `json:"kode_sampai"`
	Closed   *time.Time `json:"selesai"`
}

type RescueCode struct {
	Code  string    `json:"kode"`
	Until time.Time `json:"sampai"`
}

var (
	rescueNone = forbid("Nggak ada permintaan yang lagi jalan. Muat ulang, ya.")
	rescueEnds = map[string]string{"used": "dipakai", "refused": "ditolak", "declined": "nggak_disetujui", "cancelled": "batal", "changed": "ganti_nomor", "recovered": "udah_masuk"}
)

// seasoned: anggota yang baru siap kurang dari sehari belum dihitung, supaya akun yang dibajak tidak bisa mengundang penyetujunya sendiri.
func (d *Desk) seasoned(m dbgen.BackofficeMember) bool {
	return m.Active && m.ReadyAt != nil && d.now.Sub(*m.ReadyAt) >= restDay
}

// rescuePair menjawab apakah ada orang lain yang bisa menyetujui bantuan masuk.
func (d *Desk) rescuePair() (bool, error) {
	rows, err := d.ListMembers(d.ctx)
	return slices.ContainsFunc(rows, func(m dbgen.BackofficeMember) bool {
		r, ok := d.findRole(m.RoleID)
		return ok && m.ID != d.me.ID && d.seasoned(m) && r.can("usaha", "lihat") && slices.Contains(r.Specials, "data_usaha")
	}), err
}

// rescue membaca permintaan terakhir pemilik usaha ini. Nil berarti belum pernah ada.
func (d *Desk) rescue(tenant uuid.UUID) (s standing, x *dbgen.LastHelpRow, err error) {
	if s, err = d.standing(tenant); err != nil {
		return s, nil, err
	}
	if s.owner == uuid.Nil {
		return s, nil, forbid("Pemilik usahanya belum ada.")
	}
	row, err := d.LastHelp(d.ctx, s.owner)
	if errors.Is(err, pgx.ErrNoRows) {
		return s, nil, nil
	}
	return s, &row, err
}

func (d *Desk) rescueState(x *dbgen.LastHelpRow) string {
	switch {
	case x.ClosedWhy != nil:
		return rescueEnds[*x.ClosedWhy]
	case !x.EndsAt.After(d.now):
		return "lewat"
	case x.ReadyAt == nil:
		return "menunggu"
	case x.ReadyAt.After(d.now):
		return "jeda"
	}
	return "siap"
}

func (d *Desk) rescueRunning(x *dbgen.LastHelpRow) bool {
	return x != nil && slices.Contains([]string{"menunggu", "jeda", "siap"}, d.rescueState(x))
}

func (d *Desk) showRescue(tenant uuid.UUID) (any, error) {
	_, x, err := d.rescue(tenant)
	if err != nil || x == nil {
		return nil, err
	}
	return Rescue{d.rescueState(x), x.Reason, x.AskedName, x.AskedBy == d.me.ID, x.AskedAt, x.ReadyAt, x.EndsAt, x.ApprovedName, x.CodeEndsAt, x.ClosedAt}, nil
}

// noteRescue mencatatnya di admin dan di aktivitas usahanya, lalu menyuruh server pelanggan mengabari pemiliknya sekarang.
func (d *Desk) noteRescue(s standing, text, why string) error {
	if err := d.audit(s.ID, s.business, "team.account", s.business, map[string]any{"name": text}); err != nil {
		return err
	}
	if _, err := d.log(line{menu: "usaha", item: s.ID.String(), action: "ubah", text: s.Profile.Name + ": " + text, reason: why}); err != nil {
		return err
	}
	return d.WakeSweep(d.ctx, s.ID)
}

func (d *Desk) askRescue(tenant uuid.UUID, why string) (any, error) {
	if err := needReason(why); err != nil {
		return nil, err
	}
	s, x, err := d.rescue(tenant)
	if err != nil {
		return nil, err
	}
	moved, err := d.PhoneMovedAt(d.ctx, s.owner)
	if err != nil {
		return nil, err
	}
	switch {
	case s.Stopped != nil || s.Removed != nil || s.Closing != nil:
		return nil, forbid("Usahanya lagi nggak aktif, jadi akunnya belum bisa dibantu.")
	case d.rescueRunning(x):
		return nil, forbid("Udah ada permintaan yang lagi jalan.")
	case x != nil && x.ClosedWhy != nil && *x.ClosedWhy == "refused" && d.now.Sub(*x.ClosedAt) < restDay:
		return nil, forbid("Barusan ditolak sama pemiliknya. Pastiin lagi orangnya, terus coba besok.")
	case moved != nil && d.now.Sub(*moved) < restDay:
		return nil, forbid("Nomornya baru diganti tim. Tunggu sehari dari situ, biar pemilik aslinya sempat protes.")
	}
	pair, err := d.rescuePair()
	if err != nil {
		return nil, err
	}
	if err = d.CloseStaleHelps(d.ctx, s.owner); err != nil {
		return nil, err
	}
	why = cut(why, 200)
	if err = d.InsertHelp(d.ctx, dbgen.InsertHelpParams{UserID: s.owner, AskedTenant: s.ID, AskedBusiness: s.business, AskedBy: d.me.ID, AskedName: d.me.Name, Reason: why, Solo: !pair}); err != nil {
		return nil, err
	}
	if err = d.noteRescue(s, "minta bantuan masuk", why); err != nil {
		return nil, err
	}
	return d.showRescue(tenant)
}

func (d *Desk) decideRescue(tenant uuid.UUID, yes bool) (any, error) {
	s, x, err := d.rescue(tenant)
	if err != nil {
		return nil, err
	}
	if !d.rescueRunning(x) {
		return nil, rescueNone
	}
	mine := x.AskedBy == d.me.ID
	if !yes {
		why, text := "declined", "nolak bantuan masuk"
		if mine {
			why, text = "cancelled", "batalin bantuan masuk"
		}
		if n, err := d.CloseHelp(d.ctx, dbgen.CloseHelpParams{ID: x.ID, Why: why}); err != nil || n != 1 {
			return nil, errors.Join(err, rescueNone)
		}
		if err = d.noteRescue(s, text, ""); err != nil {
			return nil, err
		}
		return d.showRescue(tenant)
	}
	switch {
	case mine:
		return nil, forbid("Yang kamu minta sendiri harus disetujui orang lain.")
	case !d.seasoned(d.me):
		return nil, forbid("Akunmu masih baru. Kamu baru bisa menyetujui sehari sesudah akunmu siap.")
	case d.rescueState(x) == "siap":
		return nil, forbid("Udah boleh dibuat kodenya.")
	}
	if n, err := d.ApproveHelp(d.ctx, dbgen.ApproveHelpParams{ID: x.ID, Member: d.me.ID, Name: d.me.Name}); err != nil || n != 1 {
		return nil, errors.Join(err, rescueNone)
	}
	if err = d.noteRescue(s, "setujui bantuan masuk", ""); err != nil {
		return nil, err
	}
	return d.showRescue(tenant)
}

// rescueCode membuat kode yang cuma tampil di jawaban ini. Yang disimpan sidiknya, dan kode sebelumnya langsung mati.
func (d *Desk) rescueCode(tenant uuid.UUID) (any, error) {
	s, x, err := d.rescue(tenant)
	if err != nil {
		return nil, err
	}
	if !d.rescueRunning(x) {
		return nil, rescueNone
	}
	early := forbid("Kodenya belum boleh dibuat. Tunggu waktunya, atau minta disetujui orang lain.")
	if d.rescueState(x) != "siap" {
		return nil, early
	}
	code := secret.Code(identity.HelpCodeLength)
	ends, err := d.PutHelpCode(d.ctx, dbgen.PutHelpCodeParams{ID: x.ID, CodeHash: identity.SealHelp(d.svc.Box, x.ID, code)})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, early
	}
	if err != nil {
		return nil, err
	}
	return RescueCode{code[:5] + "-" + code[5:], ends}, d.noteRescue(s, "bikin kode bantuan masuk", "")
}
