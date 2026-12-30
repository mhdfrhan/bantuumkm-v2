package backoffice

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

// Dibuat dari docs/rancangan/poster-masa-uji.html.
//
//go:embed masa-uji.jpg
var trialPoster []byte

const trialID = "masa-uji"

// OpenTrial membuka pendaftaran dan Saldo, lalu memasang poster masa uji. Cuma lewat perintah di server.
// Yang sudah pernah diatur atau dihapus tim tidak ditimpa, jadi aman dijalankan lagi.
func (s *Service) OpenTrial(ctx context.Context) (done []string, err error) {
	if s.Pay.For("fake") == nil {
		return nil, errors.New("server ini tidak di masa uji. Isi MASA_UJI=ya dulu")
	}
	err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error {
		if err := q.LockTeam(ctx); err != nil {
			return err
		}
		people, err := q.ListMembers(ctx)
		if err != nil {
			return err
		}
		i := slices.IndexFunc(people, func(m dbgen.BackofficeMember) bool { return m.RoleID == Main && m.Active })
		if i < 0 {
			return errors.New("belum ada Admin Utama. Jalankan admin-pertama dulu")
		}
		rows, err := q.LoadEdits(ctx)
		if err != nil {
			return err
		}
		put := func(menu, collection, id, text string, body any) error {
			raw, err := json.Marshal(body)
			if err != nil {
				return err
			}
			_, err = q.InsertLog(ctx, dbgen.InsertLogParams{MemberName: "Perintah server", Menu: menu, Collection: &collection, Item: &id, Action: "ubah", Body: text, RequestID: "masa-uji"})
			done = append(done, text)
			return errors.Join(err, q.SaveDocument(ctx, dbgen.SaveDocumentParams{Collection: collection, ID: id, Body: raw}))
		}
		set := func(collection, id string) bool {
			return slices.ContainsFunc(rows, func(r dbgen.LoadEditsRow) bool { return r.Collection == collection && r.ID == id })
		}
		for id, text := range map[string]string{"daftar_buka": "Buka pendaftaran buat masa uji", "saldo_nyala": "Buka Saldo buat masa uji"} {
			if !set("sistem", id) {
				if err = put("sistem", "sistem", id, text, map[string]string{"nilai": "ya"}); err != nil {
					return err
				}
			}
		}
		if set("poster", trialID) {
			return nil
		}
		image, err := q.InsertImage(ctx, dbgen.InsertImageParams{Jpeg: trialPoster, Width: 1080, Height: 1350, MemberID: people[i].ID})
		if err != nil {
			return err
		}
		return put("tulisan", "poster", trialID, "Pasang poster masa uji", settings.Poster{ID: trialID, Name: "Masa uji", Image: image.String(), Place: "dua", On: true, From: s.Now().In(jakarta).Format(time.DateOnly),
			Alt: "BantuUMKM masih tahap uji coba. Semua fitur boleh dicoba dan pembayarannya cuma simulasi. Data yang kamu daftarkan bisa dihapus sewaktu-waktu, jadi jangan masukkan data penting."})
	})
	return done, err
}

// EndTrial mematikan poster masa uji dan Saldo. Pendaftaran tidak disentuh, itu keputusan tim.
func (s *Service) EndTrial(ctx context.Context) error {
	if s.Pay.For("fake") != nil {
		return errors.New("server ini masih di masa uji. Kosongkan MASA_UJI dulu")
	}
	return s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error {
		if err := q.LockTeam(ctx); err != nil {
			return err
		}
		rows, err := q.LoadEdits(ctx)
		if err != nil {
			return err
		}
		save := func(menu, collection, id, text string, body any) error {
			raw, err := json.Marshal(body)
			if err != nil {
				return err
			}
			_, err = q.InsertLog(ctx, dbgen.InsertLogParams{MemberName: "Perintah server", Menu: menu, Collection: &collection, Item: &id, Action: "ubah", Body: text, RequestID: "masa-uji"})
			return errors.Join(err, q.SaveDocument(ctx, dbgen.SaveDocumentParams{Collection: collection, ID: id, Body: raw}))
		}
		if err = save("sistem", "sistem", "saldo_nyala", "Tutup Saldo sesudah masa uji", map[string]string{"nilai": "tidak"}); err != nil {
			return err
		}
		for _, r := range rows {
			if r.Collection != "poster" || r.ID != trialID || r.Deleted {
				continue
			}
			var p settings.Poster
			if err = json.Unmarshal(r.Body, &p); err != nil {
				return err
			}
			p.On = false
			return save("tulisan", "poster", trialID, "Matikan poster masa uji", p)
		}
		return nil
	})
}
