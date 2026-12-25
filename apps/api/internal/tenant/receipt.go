package tenant

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"regexp"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/picture"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	needsBrand       = "Ini butuh Desain nota premium."
	logoMin, logoMax = 32, 400
)

var (
	handle = regexp.MustCompile(`^[a-z0-9._]{2,30}$`)
	site   = regexp.MustCompile(`^[a-z0-9-]+(\.[a-z0-9-]+)+(/[A-Za-z0-9._/-]*)?$`)
)

// account menerima nama akun atau tautan yang disalin dari aplikasinya, lalu menyimpan nama akunnya saja.
// Tautan di nota disusun sendiri dari nama ini, jadi halaman nota tidak bisa dipakai menyebar alamat sembarangan.
func account(s, host string) string {
	s = strings.ToLower(workspace.Tidy(s))
	s = strings.TrimPrefix(strings.TrimPrefix(strings.TrimPrefix(s, "https://"), "http://"), "www.")
	s = strings.TrimPrefix(s, host+"/")
	s, _, _ = strings.Cut(s, "?")
	return strings.TrimPrefix(strings.TrimSuffix(s, "/"), "@")
}

func tidyIdentity(in contract.ReceiptIdentity, fields map[string]string) contract.ReceiptIdentity {
	var m string
	if in.Tagline, m = workspace.Text(in.Tagline, 80, "", "Paling panjang 80 huruf."); m != "" {
		fields["tagline"] = m
	}
	if in.Facebook, m = workspace.Text(in.Facebook, 50, "", "Paling panjang 50 huruf."); m != "" {
		fields["facebook"] = m
	}
	for _, f := range []struct {
		to        *string
		key, host string
	}{{&in.Instagram, "instagram", "instagram.com"}, {&in.Tiktok, "tiktok", "tiktok.com"}} {
		if *f.to = account(*f.to, f.host); *f.to != "" && !handle.MatchString(*f.to) {
			fields[f.key] = "Tulis nama akunnya aja, contohnya tokobusari."
		}
	}
	in.Website = strings.TrimSuffix(strings.TrimPrefix(strings.TrimPrefix(workspace.Tidy(in.Website), "https://"), "http://"), "/")
	if in.Website != "" && (len(in.Website) > 60 || !site.MatchString(in.Website)) {
		fields["website"] = "Alamat webnya belum pas. Contohnya tokobusari.com."
	}
	if !in.Shape.Valid() {
		fields["shape"] = "Bentuknya nggak ada."
	}
	return in
}

// SetLogo mengganti logo usaha. Gambarnya digambar ulang dulu di server.
func (s Service) SetLogo(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.Logo) error {
	return s.change(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if !b.Brands(w.Plan) {
			return problem.Field("jpeg", needsBrand)
		}
		jpeg, err := picture.Clean(in.Jpeg, logoMin, logoMax)
		if errors.Is(err, picture.ErrBad) {
			return problem.Field("jpeg", "Gambarnya nggak kebaca. Coba gambar lain, ya.")
		}
		if err != nil {
			return err
		}
		sum := sha256.Sum256(jpeg)
		if err := w.SaveLogo(ctx, dbgen.SaveLogoParams{TenantID: tenant, BusinessID: business, Jpeg: jpeg, Tag: hex.EncodeToString(sum[:8])}); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "logo.set", Object: business, Business: &business})
	})
}

// DropLogo tetap boleh tanpa lisensi, supaya pemiliknya selalu bisa menarik gambarnya sendiri.
func (s Service) DropLogo(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) error {
	return s.change(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		n, err := w.Queries.DropLogo(ctx, dbgen.DropLogoParams{TenantID: tenant, BusinessID: business})
		if err != nil || n == 0 {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "logo.drop", Object: business, Business: &business})
	})
}

// Logo bisa dibaca semua yang bekerja di usahanya, karena kasir ikut mencetaknya.
func (s Service) Logo(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out contract.Logo, err error) {
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		if _, tag := b.Identity(w.Plan); tag == "" {
			return access.ErrNotFound
		}
		jpeg, err := w.FindLogo(ctx, dbgen.FindLogoParams{TenantID: tenant, BusinessID: business})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		out.Jpeg = base64.StdEncoding.EncodeToString(jpeg)
		return err
	})
	return out, err
}
