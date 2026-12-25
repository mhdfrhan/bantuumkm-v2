package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"bantuumkm/api/internal/settings"
)

// models dicoba berurutan. Urutannya dari docs/rancangan/pendaftaran.md.
var models = []string{
	"nvidia/nemotron-3.5-super-vl-120b-a12b",
	"nvidia/nemotron-3.5-lightning-30b-a3b",
	"nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
}

const (
	perModel  = 8 * time.Second
	overall   = 15 * time.Second
	restTime  = time.Minute
	maxAnswer = 256 << 10
	maxTokens = 3000
)

var (
	errDown  = errors.New("semua model AI gagal")
	errShape = errors.New("jawaban AI tidak sesuai bentuknya")
)

// Client memanggil model lewat NVIDIA NIM. Model yang gagal diistirahatkan sebentar, jadi orang berikutnya langsung ke cadangannya.
type Client struct {
	url, key string
	fromTeam atomic.Pointer[string] // kunci yang dipasang dari admin
	http     *http.Client
	mu       sync.Mutex
	resting  map[string]time.Time
	now      func() time.Time
}

// NewClient boleh tanpa kunci. Selama belum ada kuncinya, dari server atau dari admin, isi otomatis dimatikan.
func NewClient(url, key string) *Client {
	return &Client{
		url: strings.TrimRight(url, "/") + "/chat/completions", key: key, resting: map[string]time.Time{}, now: time.Now,
		// Dialihkan ke alamat lain berarti kuncinya ikut terkirim ke sana, jadi ditolak.
		http: &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }},
	}
}

// SetKey memasang kunci dari admin. Kosong berarti balik ke kunci dari server.
func (c *Client) SetKey(key string) {
	if c == nil {
		return
	}
	if key == "" {
		c.fromTeam.Store(nil)
	} else {
		c.fromTeam.Store(&key)
	}
}

func (c *Client) secret() string {
	if k := c.fromTeam.Load(); k != nil {
		return *k
	}
	return c.key
}

func (c *Client) ready() bool { return c.secret() != "" }

// order menaruh model pilihan admin paling depan. Cadangannya tetap jalan kalau model itu gagal.
func order() []string {
	first := strings.TrimSpace(settings.Now().Text("ai_model"))
	if first == "" {
		return models
	}
	return append([]string{first}, slices.DeleteFunc(slices.Clone(models), func(m string) bool { return m == first })...)
}

type message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// ask mencoba tiap model sampai ada jawaban yang diterima read. Jawabannya menyebut apakah memakai cadangan.
func (c *Client) ask(ctx context.Context, system, text string, schema json.RawMessage, read func([]byte) error) (backup bool, err error) {
	ctx, cancel := context.WithTimeout(ctx, overall)
	defer cancel()
	for i, model := range order() {
		if c.isResting(model) {
			continue
		}
		start := c.now()
		answer, status, err := c.call(ctx, model, system, text, schema)
		if err == nil {
			err = read(answer)
		}
		if err == nil {
			slog.InfoContext(ctx, "ai", "model", model, "ms", c.now().Sub(start).Milliseconds())
			return i > 0, nil
		}
		// Isi tulisan dan jawabannya tidak pernah masuk log.
		slog.WarnContext(ctx, "ai gagal", "model", model, "status", status, "ms", c.now().Sub(start).Milliseconds(), "bentuk", errors.Is(err, errShape))
		if status == http.StatusUnauthorized || status == http.StatusForbidden {
			return false, errDown
		}
		if ctx.Err() != nil && c.now().Sub(start) < perModel/2 {
			return false, errDown // Kehabisan waktu, bukan salah modelnya.
		}
		if !errors.Is(err, errShape) {
			c.rest(model)
		}
	}
	return false, errDown
}

func (c *Client) call(ctx context.Context, model, system, text string, schema json.RawMessage) ([]byte, int, error) {
	ctx, cancel := context.WithTimeout(ctx, perModel)
	defer cancel()
	// Tulisan orang dibungkus sebagai data JSON, terpisah dari perintahnya.
	data, err := json.Marshal(map[string]string{"tulisan": text})
	if err != nil {
		return nil, 0, err
	}
	body, err := json.Marshal(map[string]any{
		"model": model, "messages": []message{{"system", system}, {"user", string(data)}},
		"temperature": 0, "max_tokens": maxTokens, "stream": false,
		"chat_template_kwargs": map[string]bool{"enable_thinking": false},
		"response_format":      map[string]any{"type": "json_schema", "json_schema": map[string]any{"name": "isian", "strict": true, "schema": schema}},
	})
	if err != nil {
		return nil, 0, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.url, bytes.NewReader(body))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Authorization", "Bearer "+c.secret())
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, res.StatusCode, errors.New("status bukan 200")
	}
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxAnswer))
	if err != nil {
		return nil, res.StatusCode, err
	}
	var out struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
			Finish string `json:"finish_reason"`
		} `json:"choices"`
	}
	if json.Unmarshal(raw, &out) != nil || len(out.Choices) == 0 || out.Choices[0].Finish == "length" {
		return nil, res.StatusCode, errShape
	}
	answer := strings.TrimSpace(out.Choices[0].Message.Content)
	answer = strings.TrimSuffix(strings.TrimPrefix(strings.TrimPrefix(answer, "```json"), "```"), "```")
	return []byte(strings.TrimSpace(answer)), res.StatusCode, nil
}

func (c *Client) isResting(model string) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.now().Before(c.resting[model])
}

func (c *Client) rest(model string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.resting[model] = c.now().Add(restTime)
}
