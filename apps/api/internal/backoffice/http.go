package backoffice

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/limit"
	"bantuumkm/api/internal/settings"
)

const (
	cookieName = "__Host-bantu_admin"
	// AssistPath meneruskan ke server usaha, atas nama pemiliknya dan tercatat atas nama orang timnya.
	AssistPath = "/v1/admin/bantu/{tenant}"
)

// Helper adalah orang tim yang sudah terbukti boleh membantu di satu usaha.
type Helper struct {
	Owner, Tenant uuid.UUID
	Name          string
	// Done dipanggil setelah perubahannya berhasil, buat catatan admin.
	Done func(what string)
}

// Web adalah pintu server admin.
type Web struct {
	*Service
	Origins map[string]bool
	Proxies []netip.Prefix
	// ClientIP dan Assist dipasang dari server pelanggan, supaya aturannya cuma ada di satu tempat.
	ClientIP func(*http.Request, []netip.Prefix) netip.Addr
	Assist   func(w http.ResponseWriter, r *http.Request, h Helper)
}

type galat struct {
	Code    string            `json:"kode"`
	Message string            `json:"pesan"`
	Fields  map[string]string `json:"isian"`
	Request string            `json:"request_id"`
}

type answer struct {
	OK    bool   `json:"ok"`
	Data  any    `json:"data"`
	Galat *galat `json:"galat,omitempty"`
}

// refusal mencatat yang tidak terduga di log, dan yang dikirim ke layar cuma kalimat umumnya.
func refusal(r *http.Request, err error) *Refusal {
	var no *Refusal
	if errors.As(translate(err), &no) {
		return no
	}
	slog.ErrorContext(r.Context(), "admin gagal", "request_id", requestID(r), "path", r.URL.Path, "error", err)
	no = &Refusal{Status: http.StatusInternalServerError, Code: "server", Message: "Ada yang salah di server. Coba lagi sebentar."}
	if errors.Is(err, context.DeadlineExceeded) || errors.As(err, new(net.Error)) {
		no.Status, no.Message = http.StatusServiceUnavailable, "Servernya lagi sibuk. Coba lagi sebentar."
	}
	return no
}

// refuseAssist menjawab dengan bentuk server pelanggan, karena layar data usaha memakai penerjemah yang sama dengan dashboard.
func refuseAssist(w http.ResponseWriter, r *http.Request, err error) {
	no, codes := refusal(r, err), map[string]string{"belum_masuk": "LOGIN_REQUIRED", "terkunci": "LOGIN_REQUIRED", "perlu_kode": "MFA_REQUIRED", "tidak_diizinkan": "FORBIDDEN", "tidak_ada": "NOT_FOUND", "server": "UNAVAILABLE"}
	code := codes[no.Code]
	if code == "" {
		code = strings.ToUpper(no.Code)
	}
	raw, _ := json.Marshal(map[string]any{"code": code, "message": no.Message, "request_id": requestID(r)})
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(no.Status)
	_, _ = w.Write(raw)
}

func write(w http.ResponseWriter, r *http.Request, data any, err error) {
	status, out := http.StatusOK, answer{OK: true, Data: data}
	if err != nil {
		no := refusal(r, err)
		fields := no.Fields
		if fields == nil {
			fields = map[string]string{}
		}
		status, out = no.Status, answer{Galat: &galat{no.Code, no.Message, fields, requestID(r)}}
	}
	raw, bad := json.Marshal(out)
	if bad != nil {
		slog.ErrorContext(r.Context(), "jawaban admin tidak bisa ditulis", "error", bad)
		status, raw = http.StatusInternalServerError, []byte(`{"ok":false,"galat":{"kode":"server","pesan":"Ada yang salah di server.","isian":{},"request_id":""}}`)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_, _ = w.Write(raw)
}

type ctxKey int

const keyRequest ctxKey = 0

func requestID(r *http.Request) string { s, _ := r.Context().Value(keyRequest).(string); return s }

func (web Web) visit(r *http.Request) *Visit {
	v := &Visit{IP: web.ClientIP(r, web.Proxies), Request: requestID(r)}
	if c, err := r.Cookie(cookieName); err == nil && len(c.Value) == 43 {
		v.Token = identity.Token(c.Value)
	}
	return v
}

// cookie hilang waktu browser ditutup. Strict berarti halaman lain tidak pernah bisa membawanya.
func (v *Visit) cookie(w http.ResponseWriter) {
	c := &http.Cookie{Name: cookieName, Value: string(v.Give), Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode}
	switch {
	case v.Drop:
		c.MaxAge = -1
	case v.Give == "":
		return
	}
	http.SetCookie(w, c)
}

func (web Web) Handler() http.Handler {
	r := chi.NewRouter()
	r.Use(web.guard)
	r.NotFound(func(w http.ResponseWriter, r *http.Request) { write(w, r, nil, noThing) })
	r.MethodNotAllowed(func(w http.ResponseWriter, r *http.Request) { write(w, r, nil, noThing) })
	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	r.Get("/readyz", func(w http.ResponseWriter, r *http.Request) {
		status := http.StatusNoContent
		if web.DB.Ping(r.Context()) != nil {
			status = http.StatusServiceUnavailable
		}
		w.WriteHeader(status)
	})
	r.Get("/v1/admin/gambar/{id}", web.picture)
	r.HandleFunc(AssistPath+"/*", web.assist)
	r.Post("/v1/admin/{call}", web.call)
	return r
}

// guard berlaku untuk semua permintaan. Yang mengubah apa pun harus datang dari alamat admin sendiri.
func (web Web) guard(next http.Handler) http.Handler {
	perIP := limit.New(20, 200)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start, id := time.Now(), uuid.NewString()
		ctx, cancel := context.WithTimeout(context.WithValue(r.Context(), keyRequest, id), 18*time.Second)
		defer cancel()
		r = r.WithContext(ctx)
		h := w.Header()
		h.Set("X-Request-Id", id)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Strict-Transport-Security", "max-age=31536000")
		h.Set("Cache-Control", "no-store")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		h.Set("Cross-Origin-Resource-Policy", "same-site")
		h.Set("X-Robots-Tag", "noindex")
		h.Add("Vary", "Origin")
		defer func() {
			if v := recover(); v != nil {
				slog.ErrorContext(ctx, "panic", "request_id", id, "value", v)
				write(w, r, nil, errors.New("panic"))
			}
			slog.InfoContext(ctx, "http", "request_id", id, "method", r.Method, "path", r.URL.Path, "ms", time.Since(start).Milliseconds())
		}()
		origin := r.Header.Get("Origin")
		allowed := web.Origins[origin]
		if allowed {
			h.Set("Access-Control-Allow-Origin", origin)
			h.Set("Access-Control-Allow-Credentials", "true")
			h.Set("Access-Control-Expose-Headers", "X-Request-Id")
		}
		switch r.Method {
		case http.MethodOptions:
			if allowed {
				h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
				h.Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, Idempotency-Key")
				h.Set("Access-Control-Max-Age", "600")
			}
			w.WriteHeader(http.StatusNoContent)
			return
		case http.MethodGet, http.MethodHead:
		default:
			if !allowed {
				write(w, r, nil, &Refusal{Status: http.StatusForbidden, Code: "alamat_salah", Message: "Permintaan ini datang dari alamat yang nggak dikenal."})
				return
			}
		}
		if ok, _ := perIP.Allow(web.ClientIP(r, web.Proxies).String()); !ok {
			write(w, r, nil, refuse("terlalu_sering", "Kecepetan. Tunggu sebentar, terus coba lagi."))
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (web Web) call(w http.ResponseWriter, r *http.Request) {
	c, ok := calls[chi.URLParam(r, "call")]
	if !ok {
		write(w, r, nil, noThing)
		return
	}
	if kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); kind != "application/json" {
		write(w, r, nil, badArgs)
		return
	}
	var a args
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, max(c.size, smallBody)))
	if err != nil || json.Unmarshal(raw, &a.raw) != nil || len(a.raw) > 8 {
		write(w, r, nil, badArgs)
		return
	}
	v := web.visit(r)
	var out any
	if c.open != nil {
		if f := c.open(&a); a.err == nil {
			out, err = f(r.Context(), web.Service, v, c)
		}
	} else if f := c.run(&a); a.err == nil {
		err = web.enter(r.Context(), v, rule{write: c.write}, func(d *Desk, _ bool) (err error) {
			if err = c.allowed(d); err == nil {
				out, err = f(d)
			}
			return err
		})
	}
	if err = errors.Join(a.err, err); err != nil {
		// Cookie langkah pertama dibuang kalau masuknya gagal, selebihnya dibiarkan.
		if !v.Drop {
			v.Give = ""
		}
		out = nil
	}
	v.cookie(w)
	write(w, r, out, err)
}

func (web Web) picture(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		write(w, r, nil, noThing)
		return
	}
	var raw []byte
	if err = web.enter(r.Context(), web.visit(r), rule{passive: true}, func(d *Desk, _ bool) (err error) {
		if !d.can("artikel", "lihat") && !d.can("tulisan", "lihat") {
			return noAccess
		}
		raw, err = d.FindImage(d.ctx, id)
		return err
	}); err != nil {
		write(w, r, nil, err)
		return
	}
	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", "private, max-age=3600")
	_, _ = w.Write(raw)
}

// assist membuktikan orang timnya dulu, baru meneruskan ke server usaha. Izinnya dibaca ulang di tiap permintaan.
func (web Web) assist(w http.ResponseWriter, r *http.Request) {
	tenant, err := uuid.Parse(chi.URLParam(r, "tenant"))
	if err != nil || web.Assist == nil {
		refuseAssist(w, r, noThing)
		return
	}
	v, h, name := web.visit(r), Helper{Tenant: tenant}, ""
	if err = web.enter(r.Context(), v, rule{}, func(d *Desk, _ bool) error {
		if err := (call{menu: "usaha", need: "lihat", special: "data_usaha", code: true}).allowed(d); err != nil {
			return err
		}
		b, err := d.opened(tenant)
		h.Owner, h.Name, name = b.OwnerID, d.me.Name, b.Name
		return err
	}); err != nil {
		refuseAssist(w, r, err)
		return
	}
	h.Done = func(what string) {
		if err := web.enter(r.Context(), v, rule{}, func(d *Desk, _ bool) error {
			_, err := d.log(line{menu: "usaha", item: tenant.String(), action: "ubah", text: name + ": " + what})
			return err
		}); err != nil {
			slog.ErrorContext(r.Context(), "bantuan tim tidak tercatat di admin", "request_id", requestID(r), "error", err)
		}
	}
	http.StripPrefix(strings.Replace(AssistPath, "{tenant}", chi.URLParam(r, "tenant"), 1), http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { web.Assist(w, r, h) })).ServeHTTP(w, r)
}

// Prepare membaca pengaturan sebelum melayani siapa pun.
func (s *Service) Prepare(ctx context.Context) error {
	d := &Desk{svc: s, ctx: ctx, now: s.Now()}
	s.sums, s.asks = limit.New(1.0/60, 3), limit.New(10.0/60, 15)
	return s.DB.Team(ctx, func(tx pgx.Tx, q *dbgen.Queries) error {
		d.tx, d.Queries = tx, q
		err := d.reload()
		settings.Use(d.edits)
		return err
	})
}
