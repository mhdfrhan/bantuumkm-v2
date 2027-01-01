package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"

	. "bantuumkm/api/internal/contract"
)

// connectionPurpose sama dengan backoffice.SecretPurpose. Dijaga sama oleh uji.
const connectionPurpose = "team.connection"

// published adalah jalur situs yang alamatnya memuat nama artikel atau nomor gambarnya.
func published(r *http.Request) bool {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		return false
	}
	for _, p := range []string{"/v1/articles/", "/v1/article-images/"} {
		if rest, ok := strings.CutPrefix(r.URL.Path, p); ok && rest != "" && !strings.Contains(rest, "/") {
			return true
		}
	}
	return false
}

// readTeam membaca suntingan admin dan kunci AI. Yang boleh dilihatnya dibatasi database.
func (s server) readTeam(ctx context.Context) (out []settings.Edit, err error) {
	err = s.db.Identity(ctx, func(q *dbgen.Queries) error {
		rows, err := q.LoadEdits(ctx)
		if err != nil {
			return err
		}
		for _, r := range rows {
			out = append(out, settings.Edit{Collection: r.Collection, ID: r.ID, Body: r.Body, Deleted: r.Deleted})
		}
		shut, err := q.UpkeepClosed(ctx)
		if err != nil {
			return err
		}
		if shut {
			out = append(out, settings.Edit{Collection: "sistem", ID: "rawat", Body: []byte(`{"nilai":"ya"}`)})
		}
		key := ""
		sealed, err := q.FindSecret(ctx, "ai")
		if err == nil {
			var raw []byte
			if raw, err = s.cfg.Box.Open(connectionPurpose, sealed); err != nil {
				slog.ErrorContext(ctx, "kunci AI dari admin tidak bisa dibuka", "error", err)
			}
			key = string(raw)
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		s.ai.Client.SetKey(key)
		return nil
	})
	return out, err
}

// team memasang yang diatur dari admin sebelum melayani: harga, fitur, aturan, dan mode perawatan.
func (s server) team(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.db != nil {
			settings.Refresh(r.Context(), s.readTeam)
		}
		set := settings.Now()
		// Kabar bayar tetap diterima, supaya uang yang masuk waktu perawatan tidak hilang.
		if set.On("rawat") && r.URL.Path != "/v1/config" && !webhook(r) && !waNotice(r) && !shopNotice(r) && !published(r) && r.URL.Path != "/v1/articles" {
			w.Header().Set("Retry-After", "60")
			fail(w, r, http.StatusServiceUnavailable, "MAINTENANCE", set.Text("rawat_kabar"), nil)
			return
		}
		if v := r.Header.Get("X-App-Version"); v != "" && settings.Older(v, set.Text("aplikasi_min")) {
			fail(w, r, http.StatusUpgradeRequired, "APP_TOO_OLD", "Aplikasimu udah versi lama. Perbarui dulu, ya.", nil)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// Yang boleh dilihat semua orang. Aturan lain, stok gudang, dan daftar usaha yang ikut coba tidak pernah keluar.
var (
	openSettings = []string{"daftar_buka", "trial_hari", "coba_cepat", "ajukan_jenis", "kode_kirim", "kode_menit", "diskon_kasir", "diskon_manajer", "penutup_nota", "ingat_hari", "tenggang_hari", "khusus_dari", "khusus_tawar_hari", "khusus_coba_hari", "khusus_min_bulan", "syarat_versi", "balik_hari", "balik_cek_hari", "saldo_nyala", "saldo_cair_min", "saldo_rekening_jam", "alat_lapor_hari", "alat_sampai_hari", "alat_garansi_hari", "ai_nyala", "ai_batas", "rawat", "rawat_kabar", "aplikasi_min", "kuota_tipis", "kontak_wa", "kontak_email", "kontak_jam", "kontak_alamat"}
	openChanges  = []string{"kategori", "jenis", "pola", "modul", "fitur_paket", "tambahan", "perangkat", "set", "tulisan", "tanya"}
	hiddenFields = []string{"stok", "pemasok", "sertifikat", "uji", "peserta", "hanya", "catatan"}
)

type madeConfig struct {
	from *settings.Snapshot
	raw  []byte
}

var lastConfig atomic.Pointer[madeConfig]

func (s server) config(ctx context.Context) ([]byte, error) {
	set := settings.Now()
	if m := lastConfig.Load(); m != nil && m.from == set {
		return m.raw, nil
	}
	out := PublicConfig{Settings: map[string]string{}, Changes: map[string][]map[string]any{}}
	for _, k := range openSettings {
		out.Settings[k] = set.Text(k)
	}
	for c, rows := range set.Changes(openChanges...) {
		for _, r := range rows {
			var x map[string]any
			if err := json.Unmarshal(r, &x); err != nil {
				return nil, err
			}
			// Jasa buatan tim yang masih draf belum boleh ketahuan orang luar.
			if c == "tambahan" && x["rilis"] == "draf" && settings.Default(c, fmt.Sprint(x["id"])) == nil {
				continue
			}
			for _, k := range hiddenFields {
				delete(x, k)
			}
			if len(x) > 1 {
				out.Changes[c] = append(out.Changes[c], x)
			}
		}
	}
	out.Posters = make([]struct {
		Alt   string                   `json:"alt"`
		Id    string                   `json:"id"`
		Image uuid.UUID                `json:"image"`
		Link  string                   `json:"link"`
		Place PublicConfigPostersPlace `json:"place"`
	}, 0)
	places := map[string]PublicConfigPostersPlace{"situs": "site", "dashboard": "dashboard", "dua": "both"}
	for _, p := range set.Posters(time.Now().In(settings.Jakarta).Format(time.DateOnly)) {
		id, err := uuid.Parse(p.Image)
		if err != nil || places[p.Place] == "" {
			continue
		}
		out.Posters = append(out.Posters, struct {
			Alt   string                   `json:"alt"`
			Id    string                   `json:"id"`
			Image uuid.UUID                `json:"image"`
			Link  string                   `json:"link"`
			Place PublicConfigPostersPlace `json:"place"`
		}{p.Alt, p.ID, id, p.Link, places[p.Place]})
	}
	for c, ids := range set.Removed(openChanges...) {
		for _, id := range ids {
			out.Changes[c] = append(out.Changes[c], map[string]any{"id": id, "hapus": true})
		}
	}
	if err := s.db.Identity(ctx, func(q *dbgen.Queries) error {
		plans, err := plan.Plans(ctx, q)
		if err != nil {
			return err
		}
		notices, err := q.ListPriceNotices(ctx)
		if err != nil {
			return err
		}
		planNext, addonNext := map[string]*PlanNotice{}, map[string]*AddonNotice{}
		for _, n := range notices {
			if n.Kind == "addon" {
				addonNext[n.Item] = &AddonNotice{Price: n.Price1.String(), StartsAt: n.StartsAt}
			} else if n.Price6 != nil && n.Price12 != nil {
				planNext[n.Item] = &PlanNotice{Price1: n.Price1.String(), Price6: n.Price6.String(), Price12: n.Price12.String(), StartsAt: n.StartsAt}
			}
		}
		for _, p := range plans {
			if p.Key == plan.Custom {
				continue
			}
			out.Plans = append(out.Plans, struct {
				Id      string      `json:"id"`
				Name    string      `json:"name"`
				Next    *PlanNotice `json:"next,omitempty"`
				OnSale  bool        `json:"on_sale"`
				Outlets int         `json:"outlets"`
				Price1  string      `json:"price_1"`
				Price12 string      `json:"price_12"`
				Price6  string      `json:"price_6"`
				Staff   int         `json:"staff"`
			}{p.Key, p.Name, planNext[p.Key], p.OnSale, int(p.OutletLimit), p.Prices[1].String(), p.Prices[12].String(), p.Prices[6].String(), int(p.StaffLimit)})
		}
		addons, err := q.ListAddonRows(ctx)
		for _, a := range addons {
			out.Addons = append(out.Addons, struct {
				Id     string       `json:"id"`
				Name   string       `json:"name"`
				Next   *AddonNotice `json:"next,omitempty"`
				OnSale bool         `json:"on_sale"`
				Price  string       `json:"price"`
			}{a.Sku, a.Name, addonNext[a.Sku], a.OnSale && a.Status == "public", a.Price.String()})
		}
		return err
	}); err != nil {
		return nil, err
	}
	raw, err := json.Marshal(out)
	if err == nil {
		lastConfig.Store(&madeConfig{set, raw})
	}
	return raw, err
}

func (s server) GetConfig(w http.ResponseWriter, r *http.Request) {
	raw, err := s.config(r.Context())
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=15")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_, _ = w.Write(raw)
}

const articlesPerPage = 24

func (s server) ListArticles(w http.ResponseWriter, r *http.Request, params ListArticlesParams) {
	page, topic := 1, ""
	if params.Page != nil {
		page = min(max(*params.Page, 1), 500)
	}
	if params.Topic != nil {
		topic = *params.Topic
	}
	out := ArticleList{Articles: []ArticleCard{}}
	err := s.db.Identity(r.Context(), func(q *dbgen.Queries) error {
		rows, err := q.PublicArticles(r.Context(), dbgen.PublicArticlesParams{Topic: topic, Size: articlesPerPage + 1, Skip: int32((page - 1) * articlesPerPage)})
		if out.More = len(rows) > articlesPerPage; out.More {
			rows = rows[:articlesPerPage]
		}
		for _, a := range rows {
			out.Articles = append(out.Articles, ArticleCard{Slug: a.Slug, Title: a.Title, Summary: a.Summary, Topic: a.Topic, Cover: a.Cover, CoverAlt: a.CoverAlt, Minutes: int(a.Minutes), Author: a.AuthorName, PublishedAt: *a.PublishedAt})
		}
		return err
	})
	w.Header().Set("Cache-Control", "public, max-age=60")
	respond(w, r, err, out)
}

func (s server) GetArticle(w http.ResponseWriter, r *http.Request, slug string) {
	var out Article
	err := s.db.Identity(r.Context(), func(q *dbgen.Queries) error {
		a, err := q.PublicArticle(r.Context(), slug)
		if err != nil {
			return err
		}
		out = Article{Card: ArticleCard{Slug: a.Slug, Title: a.Title, Summary: a.Summary, Topic: a.Topic, Cover: a.Cover, CoverAlt: a.CoverAlt, Minutes: int(a.Minutes), Author: a.AuthorName, PublishedAt: *a.PublishedAt}, UpdatedAt: a.UpdatedAt}
		return json.Unmarshal(a.Body, &out.Body)
	})
	if errors.Is(err, pgx.ErrNoRows) {
		err = access.ErrNotFound
	}
	respond(w, r, err, out)
}

func (s server) GetArticleImage(w http.ResponseWriter, r *http.Request, imageID uuid.UUID) {
	var raw []byte
	err := s.db.Identity(r.Context(), func(q *dbgen.Queries) (err error) { raw, err = q.FindImage(r.Context(), imageID); return err })
	if errors.Is(err, pgx.ErrNoRows) {
		err = access.ErrNotFound
	}
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	// Isinya tidak pernah berubah buat nomor yang sama, tapi artikelnya bisa ditarik, jadi jangan disimpan terlalu lama.
	w.Header().Set("Cache-Control", "public, max-age=86400")
	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cross-Origin-Resource-Policy", "cross-origin")
	_, _ = w.Write(raw)
}
