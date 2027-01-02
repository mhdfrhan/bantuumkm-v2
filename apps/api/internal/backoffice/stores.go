package backoffice

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

// Shop adalah toko online yang dilihat tim. Pesanan, chat, dan data pembeli tidak pernah ikut, dan akun database tim memang tidak bisa membacanya.
type Shop struct {
	ID       uuid.UUID       `json:"id"`
	Tenant   uuid.UUID       `json:"usaha_id"`
	Business string          `json:"nama_usaha"`
	Slug     string          `json:"alamat"`
	Status   string          `json:"status"`
	Note     string          `json:"catatan"`
	Sent     *time.Time      `json:"dikirim"`
	Live     *time.Time      `json:"tampil_sejak"`
	Next     json.RawMessage `json:"diajukan"`
	Shown    json.RawMessage `json:"tampil"`
	Reports  []ShopReport    `json:"laporan"`
	Version  int32           `json:"versi"`
}

// ShopReport adalah laporan pembeli. Kontaknya cuma ada kalau pelapornya mau dikabari.
type ShopReport struct {
	ID      uuid.UUID `json:"id"`
	Reason  string    `json:"alasan"`
	Note    string    `json:"catatan"`
	At      time.Time `json:"waktu"`
	Contact *string   `json:"kontak"`
}

// reportPurpose sama dengan storefront.reportPurpose. Dijaga sama oleh uji.
func reportPurpose(tenant, id uuid.UUID) string {
	return "store.report:" + tenant.String() + ":" + id.String()
}

func (d *Desk) shopReports(tenant uuid.UUID, raw []byte) ([]ShopReport, error) {
	out := []ShopReport{}
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	for i, r := range out {
		if r.Contact == nil {
			continue
		}
		sealed, err := base64.StdEncoding.DecodeString(*r.Contact)
		if err != nil {
			return nil, err
		}
		plain, err := d.svc.Box.Open(reportPurpose(tenant, r.ID), sealed)
		if err != nil {
			return nil, err
		}
		text := string(plain)
		out[i].Contact = &text
	}
	return out, nil
}

func (d *Desk) shops(id *uuid.UUID) ([]Shop, error) {
	rows, err := d.TeamStores(d.ctx, id)
	if err != nil {
		return nil, err
	}
	out := make([]Shop, len(rows))
	for i, r := range rows {
		reports, err := d.shopReports(r.TenantID, r.Reports)
		if err != nil {
			return nil, err
		}
		x := Shop{ID: r.BusinessID, Tenant: r.TenantID, Business: r.Business, Slug: r.Slug, Status: "tampil", Note: r.ReviewNote, Sent: r.SentAt, Live: r.PublishedAt, Next: r.Next, Shown: r.Live, Reports: reports, Version: r.Version}
		switch {
		case r.BlockedAt != nil:
			x.Status = "ditutup"
		case r.Next != nil:
			x.Status = "menunggu"
		}
		out[i] = x
	}
	return out, nil
}

type shopDecision struct {
	What    string `json:"putusan"`
	Reason  string `json:"alasan"`
	Version int32  `json:"versi"`
}

// decideShop menyetujui persis susunan yang dilihat tim. Kalau pemiliknya barusan mengubahnya, versinya beda dan tim harus melihat lagi.
func (d *Desk) decideShop(id uuid.UUID, in shopDecision) (any, error) {
	rows, err := d.shops(&id)
	if err != nil {
		return nil, err
	}
	if len(rows) != 1 {
		return nil, noThing
	}
	x := rows[0]
	reason := []rune(workspace.Tidy(in.Reason))
	if len(reason) > 300 || in.What != "setuju" && in.What != "buka" && len(reason) < 5 {
		return nil, wrong("alasan", "Tulis alasannya, 5 sampai 300 huruf. Pemiliknya bakal baca.")
	}
	n, text := int64(0), ""
	switch in.What {
	case "setuju":
		text = "Setujui toko online "
		n, err = d.TeamApproveStore(d.ctx, dbgen.TeamApproveStoreParams{TenantID: x.Tenant, BusinessID: id, Was: in.Version})
	case "tolak":
		text = "Minta perbaikan toko online "
		n, err = d.TeamRefuseStore(d.ctx, dbgen.TeamRefuseStoreParams{TenantID: x.Tenant, BusinessID: id, ReviewNote: string(reason), Was: in.Version})
	case "tutup":
		text = "Tutup toko online "
		n, err = d.TeamBlockStore(d.ctx, dbgen.TeamBlockStoreParams{TenantID: x.Tenant, BusinessID: id, ReviewNote: string(reason), Was: in.Version, Block: true})
	case "buka":
		text = "Buka lagi toko online "
		n, err = d.TeamBlockStore(d.ctx, dbgen.TeamBlockStoreParams{TenantID: x.Tenant, BusinessID: id, Was: in.Version})
	default:
		return nil, badArgs
	}
	if err != nil {
		return nil, err
	}
	if n == 0 {
		return nil, refuse("sudah_berubah", "Tokonya barusan berubah. Muat ulang, terus lihat lagi isinya.")
	}
	if err := d.TeamSettleStoreReports(d.ctx, dbgen.TeamSettleStoreReportsParams{TenantID: x.Tenant, BusinessID: id}); err != nil {
		return nil, err
	}
	if err := d.audit(x.Tenant, id, "store.team", id, map[string]any{"decision": in.What, "reason": string(reason)}); err != nil {
		return nil, err
	}
	if _, err := d.log(line{menu: "usaha", action: "ubah", item: x.Tenant.String(), text: text + x.Business, reason: string(reason)}); err != nil {
		return nil, err
	}
	if rows, err = d.shops(&id); err != nil || len(rows) != 1 {
		// Yang ditolak sebelum pernah tampil memang hilang dari daftar tim.
		return nil, err
	}
	return rows[0], nil
}

// ignoreReports menandai laporannya sudah dicek tanpa mengubah tokonya.
func (d *Desk) ignoreReports(id uuid.UUID) (any, error) {
	rows, err := d.shops(&id)
	if err != nil {
		return nil, err
	}
	if len(rows) != 1 {
		return nil, noThing
	}
	if err := d.TeamSettleStoreReports(d.ctx, dbgen.TeamSettleStoreReportsParams{TenantID: rows[0].Tenant, BusinessID: id, Replied: true}); err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "usaha", action: "ubah", item: rows[0].Tenant.String(), text: "Tandai laporan toko online " + rows[0].Business + " sudah dicek"})
	return nil, err
}

// ShopItem adalah barang yang dipajang di toko, seperti yang dilihat pembeli. Modal dan stoknya tidak ikut.
type ShopItem struct {
	ID       uuid.UUID       `json:"id"`
	Name     string          `json:"name"`
	Category string          `json:"category"`
	Story    string          `json:"story"`
	Images   []uuid.UUID     `json:"images"`
	Featured bool            `json:"featured"`
	Links    json.RawMessage `json:"links"`
	Units    json.RawMessage `json:"units"`
}

func (d *Desk) shopItems(id uuid.UUID) ([]ShopItem, error) {
	rows, err := d.TeamStoreItems(d.ctx, id)
	if err != nil {
		return nil, err
	}
	out := make([]ShopItem, len(rows))
	for i, r := range rows {
		out[i] = ShopItem{ID: r.ID, Name: r.Name, Category: r.Category, Story: r.Story, Images: append([]uuid.UUID{}, r.Images...), Featured: r.IsFeatured, Links: r.Ways, Units: r.Units}
	}
	return out, nil
}

func (d *Desk) shopPicture(id, image uuid.UUID) (any, error) {
	raw, err := d.TeamStoreImage(d.ctx, dbgen.TeamStoreImageParams{BusinessID: id, ID: image})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, noThing
	}
	return map[string]string{"jpeg": base64.StdEncoding.EncodeToString(raw)}, err
}
