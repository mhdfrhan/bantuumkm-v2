package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	neturl "net/url"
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
	perModel = 8 * time.Second
	overall  = 15 * time.Second
	restTime = time.Minute
	// busyTime buat model yang cuma kebanyakan permintaan. Cadangannya lebih sering salah paham, jadi yang utama cepat dicoba lagi.
	busyTime  = 15 * time.Second
	maxAnswer = 256 << 10
	maxTokens = 3000
)

var (
	errDown  = errors.New("semua model AI gagal")
	errShape = errors.New("jawaban AI tidak sesuai bentuknya")
)

// Client memanggil model lewat NVIDIA NIM, atau penyedia lain yang bentuknya sama seperti OpenAI kalau alamatnya diganti. Model yang gagal diistirahatkan sebentar, jadi orang berikutnya langsung ke cadangannya.
type Client struct {
	url, key string
	nim      bool
	fromTeam atomic.Pointer[string] // kunci yang dipasang dari admin
	http     *http.Client
	mu       sync.Mutex
	resting  map[string]time.Time
	now      func() time.Time
}

// NewClient boleh tanpa kunci. Selama belum ada kuncinya, dari server atau dari admin, isi otomatis dimatikan.
func NewClient(url, key string) *Client {
	host := ""
	if u, err := neturl.Parse(url); err == nil {
		host = u.Hostname()
	}
	return &Client{
		nim: host == "127.0.0.1" || host == "nvidia.com" || strings.HasSuffix(host, ".nvidia.com"),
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

func (c *Client) ready() bool { return c.secret() != "" && len(c.order()) > 0 }

// order menaruh model pilihan admin paling depan. Cadangannya tetap jalan kalau model itu gagal. Penyedia lain tidak punya cadangan bawaan, jadi nama modelnya wajib diisi di admin.
func (c *Client) order() []string {
	first := strings.TrimSpace(settings.Now().Text("ai_model"))
	if !c.nim {
		return slices.DeleteFunc([]string{first}, func(m string) bool { return m == "" })
	}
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
func (c *Client) ask(ctx context.Context, system string, data any, schema json.RawMessage, read func([]byte) error) (backup bool, err error) {
	ctx, cancel := context.WithTimeout(ctx, overall)
	defer cancel()
	for i, model := range c.order() {
		if c.isResting(model) {
			continue
		}
		start := c.now()
		answer, status, err := c.call(ctx, model, system, data, schema)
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
			c.rest(model, status)
		}
	}
	return false, errDown
}

func (c *Client) call(ctx context.Context, model, system string, input any, schema json.RawMessage) ([]byte, int, error) {
	ctx, cancel := context.WithTimeout(ctx, perModel)
	defer cancel()
	// Tulisan orang dibungkus sebagai data JSON, terpisah dari perintahnya.
	data, err := json.Marshal(input)
	if err != nil {
		return nil, 0, err
	}
	request := map[string]any{
		"model": model, "messages": []message{{"system", system}, {"user", string(data)}}, "stream": false,
		"response_format": map[string]any{"type": "json_schema", "json_schema": map[string]any{"name": "isian", "strict": true, "schema": schema}},
	}
	if c.nim {
		request["temperature"], request["max_tokens"], request["chat_template_kwargs"] = 0, maxTokens, map[string]bool{"enable_thinking": false}
	} else {
		request["max_completion_tokens"] = maxTokens
	}
	body, err := json.Marshal(request)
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

func (c *Client) rest(model string, status int) {
	long := restTime
	if status == http.StatusTooManyRequests {
		long = busyTime
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.resting[model] = c.now().Add(long)
}
