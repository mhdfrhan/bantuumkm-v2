// Package access memutuskan siapa boleh melihat dan melakukan apa di cabang mana.
package access

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
)

// ErrNotFound dipakai untuk yang tidak ada maupun yang tidak boleh diketahui.
var ErrNotFound = errors.New("tidak ditemukan")

// Assignment tanpa bisnis berlaku untuk seluruh ruang usaha, tanpa cabang berlaku untuk seluruh bisnis itu.
type Assignment struct {
	BusinessID, OutletID *uuid.UUID
	RoleID               uuid.UUID
	RoleCode             *string
	RoleName             string
	Grant                Grant
}

type Actor struct {
	UserID, TenantID, MembershipID uuid.UUID
	Name                           string
	AccessVersion                  int32
	// Ahead adalah jumlah karyawan aktif yang lebih dulu ditambahkan. Dipakai waktu jatah paketnya menyusut.
	Ahead       int64
	Assignments []Assignment
}

// Load wajib dipanggil di dalam db.InTenant, di transaksi yang sama dengan datanya.
func Load(ctx context.Context, q *dbgen.Queries, user, tenant uuid.UUID) (Actor, error) {
	m, err := q.FindActiveMembership(ctx, dbgen.FindActiveMembershipParams{TenantID: tenant, UserID: &user})
	if errors.Is(err, pgx.ErrNoRows) {
		return Actor{}, ErrNotFound
	}
	if err != nil {
		return Actor{}, err
	}
	rows, err := q.ListAssignments(ctx, dbgen.ListAssignmentsParams{TenantID: tenant, MembershipID: m.ID})
	if err != nil {
		return Actor{}, err
	}
	a := Actor{UserID: user, TenantID: tenant, MembershipID: m.ID, Name: m.DisplayName, AccessVersion: m.AccessVersion, Ahead: m.Ahead}
	for _, r := range rows {
		a.Assignments = append(a.Assignments, Assignment{r.BusinessID, r.OutletID, r.RoleID, r.Code, r.Name, ParseGrant(r.IsOwner != nil && *r.IsOwner, r.Modules, r.Specials, r.MaxDiscountPct)})
	}
	return a, nil
}

// At memilih penugasan yang paling khusus untuk cabang itu. Izin dari cabang lain tidak pernah ikut.
// ok bernilai false kalau orang itu tidak ditugaskan di sana.
func (a Actor) At(business, outlet uuid.UUID) (best Assignment, ok bool) {
	rank := -1
	for _, s := range a.Assignments {
		n := 0
		if s.BusinessID != nil {
			if *s.BusinessID != business {
				continue
			}
			n = 1
		}
		if s.OutletID != nil {
			if *s.OutletID != outlet {
				continue
			}
			n = 2
		}
		if n > rank {
			best, ok, rank = s, true, n
		}
	}
	return best, ok
}

// Owner berarti pemilik ruang usaha ini.
func (a Actor) Owner() bool {
	return slices.ContainsFunc(a.Assignments, func(s Assignment) bool { return s.Grant.Owner })
}

// In dipakai untuk hal yang milik satu usaha, bukan satu cabang. Yang ditugaskan di satu cabang tidak ikut.
func (a Actor) In(business uuid.UUID) (Assignment, bool) { return a.At(business, uuid.Nil) }

// Belongs berarti orang itu bekerja di usaha ini, di cabang mana pun.
func (a Actor) Belongs(business uuid.UUID) bool {
	for _, s := range a.Assignments {
		if s.BusinessID == nil || *s.BusinessID == business {
			return true
		}
	}
	return false
}
