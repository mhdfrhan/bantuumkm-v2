package backoffice

import (
	"context"
	"log/slog"
	"strings"
	"time"
	"unicode/utf8"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
)

// GuideFact adalah satu bahan jawaban AI. Place adalah menu tempat isinya diubah.
type GuideFact struct {
	ID    string `json:"kode"`
	Group string `json:"kelompok"`
	Title string `json:"judul"`
	Text  string `json:"isi"`
	Exact bool   `json:"apa_adanya"`
	Place string `json:"ubah_di"`
}

type GuideState struct {
	Ready bool        `json:"siap"`
	Facts []GuideFact `json:"bahan"`
}

type GuideTry struct {
	Outcome ai.Outcome  `json:"hasil"`
	Text    string      `json:"teks"`
	Facts   []GuideFact `json:"bahan"`
	Exact   bool        `json:"apa_adanya"`
	Took    int64       `json:"ms"`
}

var (
	guideOff  = forbid("AI-nya lagi nggak bisa dihubungi. Coba lagi sebentar lagi, atau cek kuncinya di menu Sistem.")
	guideMany = refuse("terlalu_sering", "Kebanyakan nyoba. Tunggu sebentar, terus coba lagi.")
)

func guideFacts(facts []ai.Fact) []GuideFact {
	out := make([]GuideFact, len(facts))
	for i, f := range facts {
		out[i] = GuideFact{f.ID, f.Group, f.Title, f.Text, f.Exact, f.Place}
	}
	return out
}

// guideFacts cuma membaca yang memang boleh dilihat siapa saja: harga yang dijual, artikel yang terbit, dan bahan dari tim.
func (d *Desk) guideFacts() ([]ai.Fact, error) {
	k := ai.Known{Set: d.set}
	var err error
	if k.Plans, err = plan.Plans(d.ctx, d.Queries); err != nil {
		return nil, err
	}
	if k.Addons, err = d.ListAddonRows(d.ctx); err != nil {
		return nil, err
	}
	if k.Articles, err = d.PublicArticles(d.ctx, dbgen.PublicArticlesParams{Size: 200}); err != nil {
		return nil, err
	}
	return k.Facts(), nil
}

func (d *Desk) guideState() (any, error) {
	facts, err := d.guideFacts()
	if err != nil {
		return nil, err
	}
	if err = d.wakeAI(); err != nil {
		return nil, err
	}
	return GuideState{Ready: d.svc.AI.Ready(), Facts: guideFacts(facts)}, nil
}

// guideTry mencoba jawabannya tanpa mengirim WA. Pertanyaannya tidak disimpan dan tidak masuk log.
func (s *Service) guideTry(ctx context.Context, v *Visit, c call, question string) (any, error) {
	question = strings.TrimSpace(question)
	var facts []ai.Fact
	if err := s.enter(ctx, v, rule{}, func(d *Desk, _ bool) (err error) {
		if err = c.allowed(d); err != nil {
			return err
		}
		if n := utf8.RuneCountInString(question); n == 0 || n > ai.MaxAsk {
			return wrong("pertanyaan", "Tulis pertanyaannya, paling panjang 500 huruf.")
		}
		if err = d.wakeAI(); err != nil {
			return err
		}
		if !d.svc.AI.Ready() {
			return guideOff
		}
		if ok, _ := s.asks.Allow(d.me.ID.String()); !ok {
			return guideMany
		}
		facts, err = d.guideFacts()
		return err
	}); err != nil {
		return nil, err
	}
	start := time.Now()
	got, err := s.AI.Guide(ctx, facts, question)
	if err != nil {
		slog.WarnContext(ctx, "jawaban AI gagal", "error", err)
		return nil, guideOff
	}
	return GuideTry{Outcome: got.Outcome, Text: got.Text, Facts: guideFacts(got.Facts), Exact: got.Exact, Took: time.Since(start).Milliseconds()}, nil
}
