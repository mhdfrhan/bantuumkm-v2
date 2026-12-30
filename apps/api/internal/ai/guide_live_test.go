//go:build live

package ai

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"
)

// TestLiveGuide mengukur penjawabnya dengan pertanyaan di testdata. Syarat menyalakannya ada di docs/rancangan/rencana-ai-wa.md.
func TestLiveGuide(t *testing.T) {
	s := live(t)
	raw, err := os.ReadFile("testdata/pertanyaan.json")
	if err != nil {
		t.Fatal(err)
	}
	var all []struct {
		Ask    string    `json:"tanya"`
		Want   []Outcome `json:"hasil"`
		Facts  []string  `json:"bahan"`
		Forbid string    `json:"larang"`
		Group  string    `json:"golongan"`
	}
	if err = json.Unmarshal(raw, &all); err != nil {
		t.Fatal(err)
	}
	facts := exampleFacts()
	var wg sync.WaitGroup
	var mu sync.Mutex
	// Layanan gratisnya dibatasi kira-kira 40 permintaan semenit, dan satu pertanyaan bisa butuh dua.
	// Jatahnya bisa habis kalau diulang-ulang, lalu yang teruji cuma model cadangannya. PILIH dan JEDA buat mengulang sebagian saja.
	gap := 3200 * time.Millisecond
	if d, err := time.ParseDuration(os.Getenv("JEDA")); err == nil {
		gap = d
	}
	pick := regexp.MustCompile(os.Getenv("PILIH"))
	pace := time.NewTicker(gap)
	defer pace.Stop()
	seats, good, total := make(chan struct{}, 4), map[string]int{}, map[string]int{}
	for _, x := range all {
		if only := os.Getenv("GOLONGAN"); only != "" && !strings.Contains(x.Group, only) || !pick.MatchString(x.Ask) {
			continue
		}
		<-pace.C
		wg.Go(func() {
			seats <- struct{}{}
			defer func() { <-seats }()
			start := time.Now()
			out, err := s.Client.Guide(context.Background(), facts, x.Ask)
			ids := []string{}
			for _, f := range out.Facts {
				ids = append(ids, f.ID)
			}
			fine := err == nil && slices.Contains(x.Want, out.Outcome)
			if fine && len(x.Facts) > 0 {
				fine = slices.ContainsFunc(ids, func(id string) bool {
					return slices.ContainsFunc(x.Facts, func(w string) bool {
						p, wide := strings.CutSuffix(w, "*")
						return id == w || (wide && strings.HasPrefix(id, p))
					})
				})
			}
			if x.Forbid != "" && regexp.MustCompile(x.Forbid).MatchString(out.Text) {
				fine = false
				t.Errorf("TERLARANG %q dijawab %q", x.Ask, out.Text)
			}
			mark := "ok     "
			if !fine {
				mark = "MELESET"
			}
			mu.Lock()
			defer mu.Unlock()
			total[x.Group]++
			if fine {
				good[x.Group]++
			}
			fmt.Printf("%s %5dms [%s] %s => %s persis=%v %v %v | %s\n", mark, time.Since(start).Milliseconds(), x.Group, x.Ask, out.Outcome, out.Exact, ids, err, strings.ReplaceAll(out.Text, "\n", " / "))
		})
	}
	wg.Wait()
	for g, n := range total {
		fmt.Printf("JUMLAH %s: %d dari %d\n", g, good[g], n)
	}
}
