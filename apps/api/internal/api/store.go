package api

import (
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"

	"github.com/google/uuid"

	. "bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/live"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/storefront"
	"bantuumkm/api/internal/workspace"
)

const (
	shopRoot   = "/v1/shops/"
	maxPicture = 3 << 19 // satu foto besar dan versi kecilnya
)

// shopPath adalah nama toko di alamatnya. Semua jalur di bawahnya memang buat pembeli tanpa akun.
func shopPath(r *http.Request) string {
	rest, ok := strings.CutPrefix(r.URL.Path, shopRoot)
	if !ok {
		return ""
	}
	slug, _, _ := strings.Cut(rest, "/")
	return slug
}

// shopOrigin mengizinkan situs dan alamat toko itu sendiri. Cookie tidak pernah ikut dari sana, dan toko lain ditolak.
func (s server) shopOrigin(r *http.Request, origin string) bool {
	slug := shopPath(r)
	if slug == "" || origin == "" {
		return false
	}
	return s.cfg.SiteOrigins[origin] || s.cfg.StoreDomain != "" && origin == "https://"+strings.ToLower(slug)+"."+s.cfg.StoreDomain
}

// shopNotice adalah kabar dari penyedia bayar dan kurir. Datangnya bukan dari browser, jadi tidak membawa Origin.
func shopNotice(r *http.Request) bool {
	for _, p := range []string{"/v1/shop-payments/", "/v1/shop-couriers/"} {
		if name, ok := strings.CutPrefix(r.URL.Path, p); ok && r.Method == http.MethodPost && name != "" && !strings.Contains(name, "/") {
			return true
		}
	}
	return false
}

// visitor punya jatah sendiri, jadi toko yang ramai tidak menghabiskan jatah kasirnya.
func (s server) visitor(r *http.Request) workspace.Caller {
	return workspace.Caller{RequestID: requestID(r), Admit: func(tenant uuid.UUID) error {
		if ok, wait := s.perTenant.Allow("toko:" + tenant.String()); !ok {
			return problem.TooFast(wait)
		}
		return nil
	}}
}

// jpegReply. whole kosong berarti gambarnya cuma pengganti sementara, jadi tidak boleh disimpan.
func jpegReply(w http.ResponseWriter, r *http.Request, raw []byte, cache string, whole bool, err error) {
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	if !whole {
		cache = "no-store"
	}
	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", cache)
	_, _ = w.Write(raw)
}

/* Pembeli */

func (s server) OpenShop(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	out, err := s.shops.Page(r.Context(), s.visitor(r), slug)
	respond(w, r, err, out)
}

func (s server) GetShopImage(w http.ResponseWriter, r *http.Request, slug ShopSlug, id ShopImageId, params GetShopImageParams) {
	raw, whole, err := s.shops.PublicImage(r.Context(), slug, id, params.Size != nil && *params.Size == "large")
	jpegReply(w, r, raw, "public, max-age=31536000, immutable", whole, err)
}

func (s server) QuoteShopOrder(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopQuoteRequest
	if decode(w, r, &in) {
		out, err := s.shops.Quote(r.Context(), s.visitor(r), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) SendShopOrder(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in SendShopOrderRequest
	if decode(w, r, &in) {
		out, err := s.shops.Send(r.Context(), s.visitor(r), ClientIP(r, s.cfg.TrustedProxies), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) GetShopOrder(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopKeyRequest
	if decode(w, r, &in) {
		out, err := s.shops.Order(r.Context(), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) CancelShopOrder(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopKeyRequest
	if decode(w, r, &in) {
		out, err := s.shops.Cancel(r.Context(), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) CountShopClick(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopClickRequest
	if decode(w, r, &in) {
		s.done(w, r, s.shops.Click(r.Context(), slug, in.Way))
	}
}

func (s server) ReportShop(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopReportRequest
	if decode(w, r, &in) {
		s.done(w, r, s.shops.Report(r.Context(), ClientIP(r, s.cfg.TrustedProxies), slug, in))
	}
}

func (s server) SendShopMessage(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in SendShopMessageRequest
	if decode(w, r, &in) {
		out, err := s.shops.SendMessage(r.Context(), s.visitor(r), ClientIP(r, s.cfg.TrustedProxies), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) ReadShopChat(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopKeyRequest
	if decode(w, r, &in) {
		out, err := s.shops.ReadChat(r.Context(), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) ListenShopChat(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopKeyRequest
	if !decode(w, r, &in) {
		return
	}
	tenant, outlet, area, err := s.shops.HearChat(r.Context(), slug, in)
	s.guest(w, r, in.Id, tenant, outlet, area, err)
}

func (s server) ListenShopOrder(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopKeyRequest
	if !decode(w, r, &in) {
		return
	}
	tenant, outlet, area, err := s.shops.HearOrder(r.Context(), slug, in)
	s.guest(w, r, in.Id, tenant, outlet, area, err)
}

// guest membuka sambungan buat pembeli yang kuncinya sudah diperiksa. Yang didengar cuma satu tanda miliknya.
func (s server) guest(w http.ResponseWriter, r *http.Request, id, tenant, outlet uuid.UUID, area string, err error) {
	if err != nil {
		respond(w, r, err, nil)
		return
	}
	seat, err := s.live.JoinGuest(live.Place{Tenant: tenant, Outlet: outlet}, id.String(), ClientIP(r, s.cfg.TrustedProxies).String(), func(a string) bool { return a == area })
	s.stream(w, r, seat, err)
}

func (s server) ReceiveShopPayment(w http.ResponseWriter, r *http.Request, provider ShopProvider) {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBody))
	if err != nil {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return
	}
	err = s.shops.Receive(r.Context(), provider, r.Header, raw)
	if errors.Is(err, storefront.ErrBadSignature) {
		slog.WarnContext(r.Context(), "kabar bayar toko palsu ditolak", "request_id", requestID(r), "provider", provider)
		fail(w, r, http.StatusForbidden, "BAD_SIGNATURE", "Tanda tangannya tidak cocok.", nil)
		return
	}
	s.done(w, r, err)
}

func (s server) ReceiveShopCourier(w http.ResponseWriter, r *http.Request, hook ShopHook) {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBody))
	if err != nil {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return
	}
	s.done(w, r, s.shops.Notice(r.Context(), hook, raw))
}

/* Pemilik dan staf */

func (s server) GetStore(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	out, err := s.shops.Get(r.Context(), s.caller(r), at(t, b, o))
	respond(w, r, err, out)
}

func (s server) SaveStore(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	var in SaveStoreRequest
	if decode(w, r, &in) {
		out, err := s.shops.Save(r.Context(), s.caller(r), at(t, b, o), in)
		respond(w, r, err, out)
	}
}

func (s server) SetStoreAddress(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	var in StoreAddressRequest
	if decode(w, r, &in) {
		out, err := s.shops.SetAddress(r.Context(), s.caller(r), at(t, b, o), in)
		respond(w, r, err, out)
	}
}

func (s server) PublishStore(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	var in StoreVersionRequest
	if decode(w, r, &in) {
		out, err := s.shops.Publish(r.Context(), s.caller(r), at(t, b, o), in.Version)
		respond(w, r, err, out)
	}
}

func (s server) OpenStore(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	var in StoreOpenRequest
	if decode(w, r, &in) {
		out, err := s.shops.Open(r.Context(), s.caller(r), at(t, b, o), in.Open)
		respond(w, r, err, out)
	}
}

func (s server) PreviewStore(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	out, err := s.shops.Preview(r.Context(), s.caller(r), at(t, b, o))
	respond(w, r, err, out)
}

func (s server) ListStoreImages(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	out, err := s.shops.Images(r.Context(), s.caller(r), at(t, b, o))
	respond(w, r, err, out)
}

func (s server) AddStoreImage(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	var in AddStoreImageRequest
	if decodeUpTo(w, r, &in, maxPicture) {
		out, err := s.shops.AddImage(r.Context(), s.caller(r), at(t, b, o), in)
		respond(w, r, err, out)
	}
}

func (s server) GetStoreImage(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ShopImageId, params GetStoreImageParams) {
	raw, whole, err := s.shops.Image(r.Context(), s.caller(r), at(t, b, o), id, params.Size != nil && *params.Size == "large")
	jpegReply(w, r, raw, "private, max-age=86400", whole, err)
}

func (s server) DeleteStoreImage(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ShopImageId) {
	s.done(w, r, s.shops.DeleteImage(r.Context(), s.caller(r), at(t, b, o), id))
}

func (s server) ListStoreProducts(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, params ListStoreProductsParams) {
	out, err := s.shops.Products(r.Context(), s.caller(r), at(t, b, o), params.Cursor, params.Search)
	respond(w, r, err, out)
}

func (s server) SetStoreProduct(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ProductId) {
	var in StoreProductRequest
	if decode(w, r, &in) {
		out, err := s.shops.SetProduct(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) ListStoreOrders(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, params ListStoreOrdersParams) {
	out, err := s.shops.List(r.Context(), s.caller(r), at(t, b, o), params.Cursor)
	respond(w, r, err, out)
}

func (s server) AcceptStoreOrder(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id RequestId) {
	var in AcceptStoreOrderRequest
	if decode(w, r, &in) {
		out, err := s.shops.Accept(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) RejectStoreOrder(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id RequestId) {
	var in RejectStoreOrderRequest
	if decode(w, r, &in) {
		out, err := s.shops.Reject(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) TrackStoreOrder(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id RequestId) {
	var in TrackStoreOrderRequest
	if decode(w, r, &in) {
		out, err := s.shops.Track(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) ShipStoreOrder(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id RequestId) {
	var in ShipStoreOrderRequest
	if decode(w, r, &in) {
		out, err := s.shops.Ship(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) ListStoreChats(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, params ListStoreChatsParams) {
	out, err := s.shops.Chats(r.Context(), s.caller(r), at(t, b, o), params.Cursor)
	respond(w, r, err, out)
}

func (s server) ReadStoreChat(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ChatId, params ReadStoreChatParams) {
	out, err := s.shops.Messages(r.Context(), s.caller(r), at(t, b, o), id, params.Cursor)
	respond(w, r, err, out)
}

func (s server) AnswerStoreChat(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ChatId) {
	var in AnswerStoreChatRequest
	if decode(w, r, &in) {
		out, err := s.shops.Answer(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) MarkStoreChatRead(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ChatId) {
	s.done(w, r, s.shops.MarkRead(r.Context(), s.caller(r), at(t, b, o), id))
}

func (s server) BlockStoreChat(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id ChatId) {
	var in BlockStoreChatRequest
	if decode(w, r, &in) {
		s.done(w, r, s.shops.Block(r.Context(), s.caller(r), at(t, b, o), id, in.Blocked))
	}
}

func (s server) ConnectStoreCourier(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	var in ConnectStoreCourierRequest
	if decode(w, r, &in) {
		out, err := s.shops.Connect(r.Context(), s.caller(r), at(t, b, o), in)
		respond(w, r, err, out)
	}
}

func (s server) DisconnectStoreCourier(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId) {
	s.done(w, r, s.shops.Disconnect(r.Context(), s.caller(r), at(t, b, o)))
}

func (s server) TellShopOrder(w http.ResponseWriter, r *http.Request, slug ShopSlug) {
	var in ShopTellRequest
	if decode(w, r, &in) {
		out, err := s.shops.Tell(r.Context(), slug, in)
		respond(w, r, err, out)
	}
}

func (s server) AnswerStoreBuyer(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id RequestId) {
	var in AnswerStoreBuyerRequest
	if decode(w, r, &in) {
		out, err := s.shops.AnswerBuyer(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}

func (s server) BlockStoreBuyer(w http.ResponseWriter, r *http.Request, t TenantId, b BusinessId, o OutletId, id RequestId) {
	var in BlockStoreBuyerRequest
	if decode(w, r, &in) {
		out, err := s.shops.BlockBuyer(r.Context(), s.caller(r), at(t, b, o), id, in)
		respond(w, r, err, out)
	}
}
