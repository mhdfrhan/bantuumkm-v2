package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"math"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"reflect"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/attendance"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/chat"
	"bantuumkm/api/internal/closing"
	"bantuumkm/api/internal/commission"
	"bantuumkm/api/internal/customer"
	"bantuumkm/api/internal/hardware"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/inventory"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/payroll"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/limit"
	"bantuumkm/api/internal/platform/live"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/purchasing"
	"bantuumkm/api/internal/reporting"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/staff"
	"bantuumkm/api/internal/storefront"
	"bantuumkm/api/internal/support"
	"bantuumkm/api/internal/tenant"
	"bantuumkm/api/internal/whatsapp"
	"bantuumkm/api/internal/workspace"

	. "bantuumkm/api/internal/contract"
)

const (
	cookieName   = "__Host-bantu_session"
	deviceCookie = "__Host-bantu_device"
	maxBody      = 64 << 10
	maxImport    = 1 << 20 // 500 barang sekali kirim
	maxInFlight  = 256
)

// public adalah satu-satunya jalur yang boleh lewat tanpa sesi. Jalur baru di luar daftar ini otomatis tertutup.
var public = map[string]bool{
	"POST /v1/auth/login":                     true,
	"POST /v1/auth/register":                  true,
	"POST /v1/auth/refresh":                   true,
	"POST /v1/auth/key/challenge":             true,
	"POST /v1/auth/key/login":                 true,
	"POST /v1/auth/recovery":                  true,
	"POST /v1/auth/recovery/confirm":          true,
	"GET /v1/auth/recovery/options":           true,
	"POST /v1/auth/recovery/whatsapp":         true,
	"POST /v1/auth/recovery/whatsapp/confirm": true,
	"POST /v1/auth/recovery/help":             true,
	"POST /v1/auth/recovery/check":            true,
	"POST /v1/onboarding/assist":              true,
	"POST " + waNoticePath:                    true,
	"POST /v1/invitations/preview":            true,
	"POST /v1/invitations/accept":             true,
	"GET /v1/templates":                       true,
	"GET /v1/config":                          true,
	"GET /v1/articles":                        true,
	"POST /v1/receipts":                       true,
	"POST /v1/contact":                        true,
	"POST /v1/documents":                      true,
	"POST /v1/documents/accept":               true,
	"POST /v1/kitchen-screen/code":            true,
	"GET /v1/kitchen-screen/changes":          true,
	"POST /v1/table-menu":                     true,
	"POST /v1/table-orders":                   true,
	"POST /v1/table-orders/status":            true,
	"POST /v1/booking-page":                   true,
	"POST /v1/booking-slots":                  true,
	"POST /v1/bookings":                       true,
	"POST /v1/bookings/status":                true,
	"GET /v1/kitchen-screen":                  true,
	"PUT /v1/kitchen-screen/ticket":           true,
}

type ctxKey int

const (
	keyRequestID ctxKey = iota
	keyUser
	keyHeld
)

func newServer(cfg config.Config, d *db.DB, industries *industry.Set) server {
	if cfg.MailReady == nil {
		cfg.MailReady = func() bool { return cfg.Mail }
	}
	accounts := identity.Service{DB: d, Box: cfg.Box, Now: time.Now, WA: whatsapp.New(cfg.WhatsApp), Mail: cfg.MailReady}
	till := sales.Service{DB: d, Box: cfg.Box}
	board := orders.Service{DB: d, Rooms: industries, Sales: till, Box: cfg.Box, Guard: accounts}
	till.Kitchen = board
	bills := billing.Service{DB: d, Pay: billing.NewGateways(cfg), HardwareNote: hardware.Note, Box: cfg.Box}
	shops := storefront.Service{DB: d, Box: cfg.Box, Guard: accounts, Orders: board, Domain: cfg.StoreDomain, Site: cfg.Site, API: cfg.PublicAPI, Photos: cfg.Photos}
	switch cfg.StoreCourier {
	case "biteship":
		shops.Courier = storefront.NewBiteship()
	case "fake":
		shops.Courier = storefront.FakeCourier{}
	}
	if cfg.StorePay == "fake" {
		shops.Pay = storefront.FakePayer{Key: cfg.StorePayKey}
	}
	brain := ai.NewClient(cfg.AIURL, cfg.AIKey)
	return server{
		chat:    chat.New(chat.Service{DB: d, Box: cfg.Box, WA: accounts.WA.Chat(), AI: brain, Guard: accounts, Now: time.Now}),
		shops:   storefront.New(shops),
		closing: closing.Service{DB: d, Identity: accounts, Billing: bills},
		ai:      ai.New(d, brain), cfg: cfg, db: d, identity: accounts, staff: staff.Service{DB: d, Identity: accounts}, tenants: tenant.Service{DB: d}, industries: industries,
		notify: notify.Service{DB: d, Box: cfg.Box, Send: notify.Through(cfg.Push), Peeks: shops.Peeks()}, products: product.Service{DB: d}, inventory: inventory.Service{DB: d}, purchasing: purchasing.Service{DB: d}, cash: cash.Service{DB: d},
		sales: till, orders: board, customers: customer.Service{DB: d, Box: cfg.Box}, reports: reporting.Service{DB: d}, commissions: commission.Service{DB: d}, payroll: payroll.Service{DB: d}, attendance: attendance.Service{DB: d, Box: cfg.Box, Guard: accounts, Photos: cfg.Photos},
		billing: bills, support: support.Service{DB: d}, hardware: hardware.Service{DB: d, Box: cfg.Box},
		perIP: limit.New(30, 150), perUser: limit.New(10, 60), perTenant: limit.New(60, 300), live: live.New(), slots: make(chan struct{}, maxInFlight),
	}
}

// routes adalah semua jalur di kontrak, tanpa penjaga pintunya.
func (s server) routes() http.Handler {
	return HandlerWithOptions(s, ChiServerOptions{ErrorHandlerFunc: badParameter})
}

func NewHandler(cfg config.Config, d *db.DB, industries *industry.Set, hub *live.Hub) http.Handler {
	s := newServer(cfg, d, industries)
	if hub != nil {
		s.live = hub
	}
	r := chi.NewRouter()
	r.Use(s.baseline)
	r.NotFound(func(w http.ResponseWriter, r *http.Request) { notFound(w, r) })
	r.MethodNotAllowed(func(w http.ResponseWriter, r *http.Request) {
		fail(w, r, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Cara memanggilnya belum pas.", nil)
	})
	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	r.Get("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if d == nil || d.Ping(r.Context()) != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	r.Group(func(r chi.Router) {
		r.Use(s.team, s.authenticate)
		HandlerWithOptions(s, ChiServerOptions{BaseRouter: r, ErrorHandlerFunc: badParameter})
	})
	return r
}

// baseline berlaku untuk semua permintaan: ID, log, header, batas waktu, dan pemeriksaan Origin.
func (s server) baseline(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start, id, patience, conn := time.Now(), uuid.NewString(), 10*time.Second, r.Context()
		if strings.HasSuffix(r.URL.Path, "/assist") {
			patience = 18 * time.Second // Menunggu model AI dan cadangannya, tapi tetap di bawah WriteTimeout.
		}
		ctx, cancel := context.WithTimeout(context.WithValue(r.Context(), keyRequestID, id), patience)
		defer cancel()
		r = r.WithContext(ctx)
		rec := &recorder{ResponseWriter: w}
		h := rec.Header()
		h.Set("X-Request-Id", id)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Strict-Transport-Security", "max-age=31536000")
		h.Set("Cache-Control", "no-store")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		h.Add("Vary", "Origin")
		defer func() {
			if v := recover(); v != nil {
				slog.ErrorContext(ctx, "panic", "request_id", id, "value", v)
				if rec.status == 0 {
					fail(rec, r, http.StatusInternalServerError, "INTERNAL", "Ada yang salah di server. Coba lagi sebentar.", nil)
				}
			}
			slog.InfoContext(ctx, "http", "request_id", id, "method", r.Method, "path", r.URL.Path, "status", rec.status, "ms", time.Since(start).Milliseconds())
		}()

		origin := r.Header.Get("Origin")
		letter := r.URL.Path == "/v1/contact" && s.cfg.SiteOrigins[origin]
		visitor := letter || s.shopOrigin(r, origin)
		allowed := s.cfg.AllowedOrigins[origin] || visitor
		if allowed {
			h.Set("Access-Control-Allow-Origin", origin)
			if !visitor {
				h.Set("Access-Control-Allow-Credentials", "true")
			}
			h.Set("Access-Control-Expose-Headers", "X-Request-Id, Retry-After")
		}
		switch r.Method {
		case http.MethodOptions:
			if allowed {
				h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
				h.Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, Idempotency-Key")
				h.Set("Access-Control-Max-Age", "600")
			}
			rec.WriteHeader(http.StatusNoContent)
			return
		case http.MethodGet, http.MethodHead:
		default:
			// Browser selalu mengirim Origin, jadi halaman orang lain tetap tidak bisa menembak jalur kabar bayar.
			if !allowed && !(origin == "" && (webhook(r) || waNotice(r) || shopNotice(r) || fromApp(r))) {
				fail(rec, r, http.StatusForbidden, "BAD_ORIGIN", "Permintaan ini datang dari alamat yang tidak dikenal.", nil)
				return
			}
		}
		if ok, wait := s.perIP.Allow(ClientIP(r, s.cfg.TrustedProxies).String()); !ok {
			respond(rec, r, problem.TooFast(wait), nil)
			return
		}
		select {
		case s.slots <- struct{}{}:
			release := sync.OnceFunc(func() { <-s.slots })
			defer release()
			r = r.WithContext(context.WithValue(ctx, keyHeld, held{conn, release}))
		default:
			unavailable(rec, r, errors.New("terlalu banyak permintaan bersamaan"))
			return
		}
		next.ServeHTTP(rec, r)
	})
}

// badParameter membedakan nomor di alamat yang salah dari isian yang salah. Yang pertama dijawab sama dengan yang tidak ada.
func badParameter(w http.ResponseWriter, r *http.Request, err error) {
	var name string
	if e := new(InvalidParamFormatError); errors.As(err, &e) {
		name = e.ParamName
	}
	if e := new(RequiredHeaderError); errors.As(err, &e) {
		name = e.ParamName
	}
	if e := new(RequiredParamError); errors.As(err, &e) {
		name = e.ParamName
	}
	if name == "Idempotency-Key" || name == "expected_version" || name == "cursor" || name == "search" || name == "product_id" || name == "outlet_id" || name == "period" || name == "month" {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Permintaannya kurang lengkap. Muat ulang, lalu coba lagi.", nil)
		return
	}
	notFound(w, r)
}

// authenticate menolak secara default. Hanya yang ada di public yang boleh lewat tanpa sesi.
func (s server) authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if public[r.Method+" "+r.URL.Path] || webhook(r) || published(r) || shopPath(r) != "" || shopNotice(r) {
			next.ServeHTTP(w, r)
			return
		}
		if fromApp(r) {
			s.authenticateApp(next, w, r)
			return
		}
		token := sessionToken(r)
		if token == "" {
			unauthorized(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead && !token.CheckCSRF(r.Header.Get("X-CSRF-Token")) {
			fail(w, r, http.StatusForbidden, "BAD_CSRF", "Halamannya sudah lama terbuka. Muat ulang, lalu coba lagi.", nil)
			return
		}
		u, err := s.identity.Authenticate(r.Context(), token)
		if errors.Is(err, identity.ErrNoSession) {
			unauthorized(w, r)
			return
		}
		if err != nil {
			unavailable(w, r, err)
			return
		}
		s.admit(next, w, r, u)
	})
}

func (s server) admit(next http.Handler, w http.ResponseWriter, r *http.Request, u identity.User) {
	if ok, wait := s.perUser.Allow(u.ID.String()); !ok {
		respond(w, r, problem.TooFast(wait), nil)
		return
	}
	next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), keyUser, u)))
}

type recorder struct {
	http.ResponseWriter
	status int
}

func (r *recorder) Unwrap() http.ResponseWriter { return r.ResponseWriter }

func (r *recorder) WriteHeader(code int) {
	if r.status == 0 {
		r.status = code
	}
	r.ResponseWriter.WriteHeader(code)
}

func (r *recorder) Write(b []byte) (int, error) {
	if r.status == 0 {
		r.status = http.StatusOK
	}
	return r.ResponseWriter.Write(b)
}

// currentUser kosong di jalur public.
func currentUser(r *http.Request) identity.User {
	u, _ := r.Context().Value(keyUser).(identity.User)
	return u
}
func requestID(r *http.Request) string { s, _ := r.Context().Value(keyRequestID).(string); return s }

func token(r *http.Request, name string) identity.Token {
	c, err := r.Cookie(name)
	if err != nil || len(c.Value) != 43 {
		return ""
	}
	return identity.Token(c.Value)
}

func sessionToken(r *http.Request) identity.Token { return token(r, cookieName) }

// maxAge nol berarti cookie-nya hilang saat browser ditutup, minus berarti dibuang sekarang.
func cookie(name, value string, maxAge int) *http.Cookie {
	return &http.Cookie{Name: name, Value: value, Path: "/", MaxAge: maxAge, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
}

func (s server) browser(r *http.Request, remember *bool) identity.Browser {
	if fromApp(r) {
		return s.phone(r, remember)
	}
	return identity.Browser{Session: sessionToken(r), Device: token(r, deviceCookie), IP: ClientIP(r, s.cfg.TrustedProxies), RequestID: requestID(r), Remember: remember == nil || *remember, Agent: r.UserAgent()}
}

func setCookies(w http.ResponseWriter, g identity.Granted) {
	if g.Session != "" {
		age := 0
		if g.Remember {
			age = int(identity.SessionAge.Seconds())
		}
		http.SetCookie(w, cookie(cookieName, string(g.Session), age))
	}
	if g.Device != "" {
		http.SetCookie(w, cookie(deviceCookie, string(g.Device), int(identity.DeviceAge.Seconds())))
	}
}

func (s server) caller(r *http.Request) workspace.Caller {
	u := currentUser(r)
	return workspace.Caller{User: u.ID, RequestID: requestID(r), Admit: func(tenant uuid.UUID) error {
		if ok, wait := s.perTenant.Allow(tenant.String()); !ok {
			return problem.TooFast(wait)
		}
		return nil
	}}
}

// ClientIP hanya percaya X-Forwarded-For dari proxy yang didaftarkan, dan mengambil alamat terakhir yang bukan proxy.
// Satu pelanggan IPv6 memegang satu blok /64 utuh, jadi seluruh blok itu dihitung satu alamat.
func ClientIP(r *http.Request, trusted []netip.Prefix) netip.Addr {
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	ip, err := netip.ParseAddr(host)
	if err != nil {
		return netip.IPv6Unspecified()
	}
	ip = ip.Unmap().WithZone("")
	isProxy := func(a netip.Addr) bool {
		return slices.ContainsFunc(trusted, func(p netip.Prefix) bool { return p.Contains(a) })
	}
	hops := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
	for i := len(hops) - 1; i >= 0 && isProxy(ip); i-- {
		next, err := netip.ParseAddr(strings.TrimSpace(hops[i]))
		if err != nil {
			break
		}
		ip = next.Unmap().WithZone("")
	}
	if ip.Is6() {
		block, _ := ip.Prefix(64)
		return block.Addr()
	}
	return ip
}

func decode(w http.ResponseWriter, r *http.Request, into any) bool {
	return decodeUpTo(w, r, into, maxBody)
}

// decodeBig cuma untuk impor barang, yang isinya memang panjang.
func decodeBig(w http.ResponseWriter, r *http.Request, into any) bool {
	return decodeUpTo(w, r, into, maxImport)
}

func decodeUpTo(w http.ResponseWriter, r *http.Request, into any, limit int64) bool {
	if t, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); t != "application/json" {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return false
	}
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if err != nil || d.Decode(into) != nil || d.Decode(&struct{}{}) != io.EOF || !complete(raw, reflect.TypeOf(into).Elem()) {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return false
	}
	return true
}

var reads = reflect.TypeFor[json.Unmarshaler]()

// complete menolak isian wajib yang tidak dikirim. Tanpa ini, "active" yang ketinggalan akan dibaca sebagai false dan menonaktifkan orang.
func complete(raw []byte, t reflect.Type) bool {
	if t.Kind() == reflect.Pointer {
		if string(raw) == "null" {
			return true
		}
		t = t.Elem()
	}
	if string(raw) == "null" {
		return false
	}
	if reflect.PointerTo(t).Implements(reads) {
		return true
	}
	switch t.Kind() {
	case reflect.Slice:
		var items []json.RawMessage
		return json.Unmarshal(raw, &items) == nil && !slices.ContainsFunc(items, func(v json.RawMessage) bool { return !complete(v, t.Elem()) })
	case reflect.Struct:
		var sent map[string]json.RawMessage
		if json.Unmarshal(raw, &sent) != nil || sent == nil {
			return false
		}
		for i := range t.NumField() {
			f := t.Field(i)
			name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
			v, ok := sent[name]
			if ok && !complete(v, f.Type) || !ok && f.Type.Kind() != reflect.Pointer {
				return false
			}
		}
	}
	return true
}

func reply(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func respond(w http.ResponseWriter, r *http.Request, err error, v any) {
	respondAs(w, r, http.StatusOK, err, v)
}

// respondAs adalah satu-satunya tempat kesalahan diterjemahkan jadi jawaban.
func respondAs(w http.ResponseWriter, r *http.Request, status int, err error, v any) {
	p, pg := new(problem.Problem), new(pgconn.PgError)
	switch {
	case err == nil && status == http.StatusNoContent:
		w.WriteHeader(status)
	case err == nil:
		reply(w, status, v)
	case errors.As(err, &p):
		if p.Status == http.StatusForbidden || p.Status == http.StatusTooManyRequests {
			slog.WarnContext(r.Context(), "ditolak", "request_id", requestID(r), "user_id", currentUser(r).ID, "code", p.Code)
		}
		if p.RetryAfter > 0 {
			w.Header().Set("Retry-After", strconv.Itoa(max(int(math.Ceil(p.RetryAfter.Seconds())), 1)))
		}
		fail(w, r, p.Status, p.Code, p.Message, p.Fields)
	case errors.Is(err, identity.ErrNoSession):
		unauthorized(w, r)
	case errors.Is(err, access.ErrNotFound), errors.Is(err, pgx.ErrNoRows):
		slog.WarnContext(r.Context(), "akses ditolak", "request_id", requestID(r), "user_id", currentUser(r).ID)
		notFound(w, r)
	case errors.Is(err, idempotency.ErrMismatch):
		slog.WarnContext(r.Context(), "nomor kirim dipakai ulang", "request_id", requestID(r), "user_id", currentUser(r).ID)
		fail(w, r, http.StatusConflict, "IDEMPOTENCY_CONFLICT", "Permintaan ini udah pernah dikirim dengan isi lain. Muat ulang, lalu cek riwayatnya dulu.", nil)
	case errors.Is(err, industry.ErrPaused), errors.Is(err, industry.ErrUpdating), errors.Is(err, industry.ErrBusy), errors.Is(err, industry.ErrBroken):
		slog.ErrorContext(r.Context(), "kategori tidak siap", "request_id", requestID(r), "error", err)
		fail(w, r, http.StatusServiceUnavailable, "INDUSTRY_UNAVAILABLE", "Bagian ini lagi dibenerin. Riwayat dan catatan uangmu tetap aman. Coba lagi sebentar.", nil)
	case errors.Is(err, money.ErrTooLarge), errors.As(err, &pg) && pg.Code == "22003":
		fail(w, r, http.StatusUnprocessableEntity, "TOO_LARGE", "Angkanya kegedean. Coba dicek lagi, ya.", nil)
	default:
		unavailable(w, r, err)
	}
}

func fail(w http.ResponseWriter, r *http.Request, status int, code, message string, fields map[string]string) {
	e := Error{Code: code, Message: message, RequestId: requestID(r)}
	if fields != nil {
		e.FieldErrors = &fields
	}
	reply(w, status, e)
}

func notFound(w http.ResponseWriter, r *http.Request) {
	fail(w, r, http.StatusNotFound, "NOT_FOUND", "Yang kamu cari nggak ketemu.", nil)
}
func unauthorized(w http.ResponseWriter, r *http.Request) {
	fail(w, r, http.StatusUnauthorized, "LOGIN_REQUIRED", "Masuk dulu, ya.", nil)
}

// unavailable mencatat penyebabnya di log dan tidak mengirimnya ke pengguna.
func unavailable(w http.ResponseWriter, r *http.Request, err error) {
	slog.ErrorContext(r.Context(), "gagal", "request_id", requestID(r), "error", err)
	fail(w, r, http.StatusServiceUnavailable, "UNAVAILABLE", "Server lagi sibuk. Coba lagi sebentar.", nil)
}
