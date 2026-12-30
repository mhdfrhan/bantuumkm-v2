package photos

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/secret"
)

// Mover memindahkan foto ke R2 di belakang layar dan menghapus yang waktunya sudah lewat. Tidak ada permintaan orang yang menunggunya.
type Mover struct {
	DB  *db.DB
	Box *secret.Box
	*Store
	// Hold menahan pemindahannya, dipakai selama foto lagi ditarik balik ke database. Penghapusannya tetap jalan.
	Hold bool
}

const pause = 20 * time.Second

func (m Mover) Watch(ctx context.Context) {
	tick := time.NewTicker(pause)
	defer tick.Stop()
	for {
		if err := m.Pass(ctx); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "foto belum selesai dipindah atau dihapus", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

// Pass mengerjakan semua yang gilirannya sudah sampai. Berhenti di kegagalan pertama, karena R2 yang mati menggagalkan semuanya.
func (m Mover) Pass(ctx context.Context) error {
	return errors.Join(m.all(ctx, func(ctx context.Context) (bool, error) {
		if m.Hold {
			return false, nil
		}
		return m.move(ctx)
	}), m.all(ctx, m.clear))
}

func (m Mover) all(ctx context.Context, one func(context.Context) (bool, error)) error {
	for ctx.Err() == nil {
		if more, err := one(ctx); err != nil || !more {
			return err
		}
	}
	return ctx.Err()
}

func in(ctx context.Context, d *db.DB, tenant uuid.UUID, fn func(*dbgen.Queries) error) error {
	return d.InTenant(ctx, uuid.Nil, tenant, fn)
}

// note memotong alasannya sesuai batas kolomnya. Pesan dari sambungan R2 tidak pernah memuat kunci atau isi jawaban.
func note(err error) string {
	s := err.Error()
	return strings.ToUpper(s[:1]) + s[1:min(len(s), 200)]
}

func (m Mover) move(ctx context.Context) (more bool, err error) {
	var x dbgen.ClaimPhotoMoveRow
	err = m.DB.Identity(ctx, func(q *dbgen.Queries) (err error) { x, err = q.ClaimPhotoMove(ctx); return err })
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if err = m.carry(ctx, x); err != nil && ctx.Err() == nil {
		return false, errors.Join(err, m.DB.Identity(ctx, func(q *dbgen.Queries) error {
			return q.MissPhotoMove(ctx, dbgen.MissPhotoMoveParams{TenantID: x.TenantID, Photo: x.Photo, Item: x.Item, Moment: x.Moment, Problem: note(err)})
		}))
	}
	return err == nil, err
}

// errLate berarti berkasnya kelamaan di jalan sampai mungkin sudah dibuang. Fotonya masih utuh di database dan dicoba lagi dengan nama baru.
var errLate = errors.New("pemindahan fotonya kelamaan, jadi diulang")

func (m Mover) carry(ctx context.Context, x dbgen.ClaimPhotoMoveRow) error {
	end := dbgen.EndPhotoMoveParams{TenantID: x.TenantID, Photo: x.Photo, Item: x.Item, Moment: x.Moment}
	name, raw := newName(x.Photo), []byte(nil)
	err := in(ctx, m.DB, x.TenantID, func(q *dbgen.Queries) (err error) {
		if x.Photo == clock {
			raw, err = q.AttendancePhotoToMove(ctx, dbgen.AttendancePhotoToMoveParams{TenantID: x.TenantID, RecordID: x.Item, Moment: x.Moment})
		} else {
			raw, err = q.StoreImageToMove(ctx, dbgen.StoreImageToMoveParams{TenantID: x.TenantID, ID: x.Item})
		}
		if errors.Is(err, pgx.ErrNoRows) {
			raw = nil
			return q.EndPhotoMove(ctx, end)
		}
		if err != nil {
			return err
		}
		return q.ExpectPhoto(ctx, dbgen.ExpectPhotoParams{Name: name, Place: x.TenantID})
	})
	if err != nil || raw == nil {
		return err
	}
	// Foto absen sudah terkunci sejak disimpan.
	if x.Photo == shop {
		raw = m.Box.Seal(ShopPurpose(x.TenantID, x.Item), raw)
	}
	slow, cancel := context.WithTimeout(ctx, sendTime)
	defer cancel()
	if err = m.send(slow, name, raw); err != nil {
		return err
	}
	return in(ctx, m.DB, x.TenantID, func(q *dbgen.Queries) error {
		var n int64
		var err error
		if x.Photo == clock {
			n, err = q.MoveAttendancePhoto(ctx, dbgen.MoveAttendancePhotoParams{TenantID: x.TenantID, RecordID: x.Item, Moment: x.Moment, Stored: name})
		} else {
			n, err = q.MoveStoreImage(ctx, dbgen.MoveStoreImageParams{TenantID: x.TenantID, ID: x.Item, Stored: name})
		}
		if err != nil {
			return err
		}
		if n == 0 {
			// Fotonya dihapus orang selagi dikirim, jadi berkasnya ikut dibuang.
			return errors.Join(q.DropPhoto(ctx, dbgen.DropPhotoParams{Name: name, Place: x.TenantID}), q.EndPhotoMove(ctx, end))
		}
		if n, err = q.KeepPhoto(ctx, name); err != nil {
			return err
		}
		if n == 0 {
			return errLate
		}
		return q.EndPhotoMove(ctx, end)
	})
}

func (m Mover) clear(ctx context.Context) (more bool, err error) {
	var name string
	err = m.DB.Identity(ctx, func(q *dbgen.Queries) (err error) { name, err = q.ClaimPhotoDrop(ctx); return err })
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	slow, cancel := context.WithTimeout(ctx, sendTime)
	defer cancel()
	gone := m.drop(slow, name)
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	return gone == nil, errors.Join(gone, m.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if gone != nil {
			return q.MissPhotoDrop(ctx, dbgen.MissPhotoDropParams{Name: name, Problem: note(gone)})
		}
		return q.EndPhotoDrop(ctx, name)
	}))
}

// Back adalah hasil menarik foto balik ke database.
type Back struct{ Returned, Lost int }

// Return menarik semua foto balik ke database, lalu menghapus semua berkas yang tersisa di R2. Dipakai sebelum R2 dilepas.
// Yang berkasnya hilang membuatnya berhenti di akhir tanpa menghapus apa pun, kecuali skip: foto toko memakai versi kecilnya, dan foto absennya dibuang.
func (m Mover) Return(ctx context.Context, skip bool) (b Back, err error) {
	var places []uuid.UUID
	if err = m.DB.Identity(ctx, func(q *dbgen.Queries) (err error) { places, err = q.PhotoPlaces(ctx); return err }); err != nil {
		return b, err
	}
	for _, t := range places {
		var faces []dbgen.StoredAttendancePhotosRow
		var goods []dbgen.StoredStoreImagesRow
		if err = in(ctx, m.DB, t, func(q *dbgen.Queries) (err error) {
			if err = q.DropOldPhotos(ctx, t); err != nil {
				return err
			}
			if faces, err = q.StoredAttendancePhotos(ctx, t); err != nil {
				return err
			}
			goods, err = q.StoredStoreImages(ctx, t)
			return err
		}); err != nil {
			return b, err
		}
		for _, x := range faces {
			if err = m.fetch(ctx, t, *x.Stored, skip, &b, func(q *dbgen.Queries, raw []byte) error {
				if raw == nil {
					return q.DropAttendancePhoto(ctx, dbgen.DropAttendancePhotoParams{TenantID: t, RecordID: x.RecordID, Moment: x.Moment})
				}
				n, err := q.ReturnAttendancePhoto(ctx, dbgen.ReturnAttendancePhotoParams{TenantID: t, RecordID: x.RecordID, Moment: x.Moment, Sealed: raw, Stored: *x.Stored})
				if err != nil || n == 0 {
					return err
				}
				return q.WaitPhotoMove(ctx, dbgen.WaitPhotoMoveParams{TenantID: t, Photo: clock, Item: x.RecordID, Moment: x.Moment})
			}); err != nil {
				return b, err
			}
		}
		for _, x := range goods {
			if err = m.fetch(ctx, t, *x.Stored, skip, &b, func(q *dbgen.Queries, raw []byte) (err error) {
				if raw != nil {
					if raw, err = m.Box.Open(ShopPurpose(t, x.ID), raw); err != nil {
						return errors.New("foto toko di R2 tidak bisa dibuka dengan SECRET_KEY yang sekarang")
					}
				}
				n, err := q.ReturnStoreImage(ctx, dbgen.ReturnStoreImageParams{TenantID: t, ID: x.ID, Large: raw, Stored: *x.Stored})
				if err != nil || n == 0 {
					return err
				}
				return q.WaitPhotoMove(ctx, dbgen.WaitPhotoMoveParams{TenantID: t, Photo: shop, Item: x.ID})
			}); err != nil {
				return b, err
			}
		}
	}
	if b.Lost > 0 && !skip {
		return b, nil
	}
	if err = m.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.HurryPhotoDrops(ctx) }); err != nil {
		return b, err
	}
	return b, m.all(ctx, m.clear)
}

func (m Mover) fetch(ctx context.Context, tenant uuid.UUID, name string, skip bool, b *Back, keep func(*dbgen.Queries, []byte) error) error {
	slow, cancel := context.WithTimeout(ctx, sendTime)
	defer cancel()
	raw, err := m.get(slow, name)
	lost := errors.Is(err, Gone)
	if err != nil && !lost {
		return err
	}
	if lost {
		if b.Lost++; !skip {
			return nil
		}
		raw = nil
	} else {
		b.Returned++
	}
	return in(ctx, m.DB, tenant, func(q *dbgen.Queries) error {
		if err := keep(q, raw); err != nil {
			return err
		}
		return q.DropPhoto(ctx, dbgen.DropPhotoParams{Name: name, Place: tenant})
	})
}
