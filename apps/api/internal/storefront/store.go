package storefront

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"image/jpeg"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/photos"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/picture"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/workspace"
)

const (
	pageSize     = 50
	slugRest     = 30 * 24 * time.Hour
	mostSlugs    = 10
	requestAge   = notify.StoreRequestAge
	largeSide    = 1600
	smallSide    = 640
	largeBytes   = 900_000
	smallBytes   = 200_000
	clicksWindow = 30
)

// Service menjalankan toko online. Pay dan Courier kosong berarti kerja samanya belum ada, jadi pilihannya tidak ditampilkan di mana pun.
type Service struct {
	DB      *db.DB
	Box     *secret.Box
	Guard   identity.Service
	Orders  orders.Service
	Pay     Payer
	Courier Courier
	// Domain dipakai alamat sendiri, misalnya farhanstore.bantuumkm.id. Kosong berarti tokonya dibuka lewat Site + "/toko/".
	Domain, Site, API string
	// Photos kosong berarti foto besarnya tetap di database.
	Photos *photos.Store
	pages  *pages
	rates  *rateBook
}

func New(s Service) Service {
	s.pages, s.rates = &pages{all: map[uuid.UUID]page{}}, &rateBook{all: map[string]ratesAt{}}
	return s
}

func (s Service) url(slug string) string {
	switch {
	case slug == "":
		return ""
	case s.Domain != "":
		return "https://" + slug + "." + s.Domain
	}
	return s.Site + "/toko/" + slug
}

var (
	noStore  = problem.Rule("NO_STORE", "Tokonya belum dibuat. Atur tampilannya dulu, ya.")
	elsewere = problem.Rule("OTHER_OUTLET", "Toko online diurus dari cabang lain. Pindah cabang dulu, ya.")
)

// store adalah toko yang sudah dibaca isinya.
type store struct {
	dbgen.FindStoreRow
	draft      contract.StoreContent
	next, live *contract.StoreContent
	slug       string
	slugs      []dbgen.ListStoreAddressesRow
}

func parse(raw []byte) (*contract.StoreContent, error) {
	if raw == nil {
		return nil, nil
	}
	c := new(contract.StoreContent)
	return c, json.Unmarshal(raw, c)
}

func load(ctx context.Context, q *dbgen.Queries, tenant, business uuid.UUID) (x *store, err error) {
	x = &store{}
	x.FindStoreRow, err = q.FindStore(ctx, dbgen.FindStoreParams{TenantID: tenant, BusinessID: business})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	d, err := parse(x.Draft)
	if err != nil {
		return nil, err
	}
	x.draft = *d
	if x.next, err = parse(x.Next); err != nil {
		return nil, err
	}
	if x.live, err = parse(x.Live); err != nil {
		return nil, err
	}
	x.slugs, err = q.ListStoreAddresses(ctx, dbgen.ListStoreAddressesParams{TenantID: tenant, BusinessID: business})
	for _, a := range x.slugs {
		if a.IsCurrent {
			x.slug = a.Slug
		}
	}
	return x, err
}

// Yang cuma boleh sesudah tokonya ada dan dari cabang yang mengurusnya, karena barang dan stoknya milik cabang itu.
func here(ctx context.Context, p *workspace.Place) (*store, error) {
	x, err := load(ctx, p.Queries, p.Tenant, p.Business.ID)
	switch {
	case err != nil:
		return nil, err
	case x == nil:
		return nil, noStore
	case x.OutletID != p.Outlet.ID:
		return nil, elsewere
	}
	return x, nil
}

func (s Service) owns(p *workspace.Place) bool {
	return p.Plan.Owns(workspace.Storefront, p.Business.ID, &p.Outlet.ID, p.Business.Template)
}

func (s Service) needs(p *workspace.Place) error {
	if s.owns(p) {
		return nil
	}
	e := problem.New(403, "ADDON_REQUIRED", "Pesanan tercatat dan chat butuh fitur tambahan Toko online.")
	e.Fields = map[string]string{"addon": workspace.Storefront}
	return e
}

func (s Service) shownLimit(p *workspace.Place) int {
	if s.owns(p) {
		return rules.Limits.Shown
	}
	return rules.Limits.ShownFree
}

func (x *store) status() contract.StoreStatus {
	switch {
	case x == nil:
		return contract.StoreStatusUnmade
	case x.BlockedAt != nil:
		return contract.StoreStatusBlocked
	case x.next != nil:
		return contract.StoreStatusWaiting
	case x.live != nil:
		return contract.StoreStatusLive
	}
	return contract.StoreStatusDraft
}

// view menyusun keadaan toko buat layar pengaturan.
func (s Service) view(ctx context.Context, p *workspace.Place) (out contract.Store, err error) {
	x, err := load(ctx, p.Queries, p.Tenant, p.Business.ID)
	if err != nil {
		return out, err
	}
	out = contract.Store{Here: true, Outlet: p.Outlet.Name, Status: x.status(), Open: true, Draft: first(p.Business.Name), Addon: s.owns(p), Recordable: p.Business.Template.SellsOnline(), PayOnline: s.Pay != nil, CourierReady: s.Courier != nil,
		ShownLimit: int32(s.shownLimit(p)), ImagesLimit: int32(rules.Limits.Images), Clicks: []contract.StoreClicks{}}
	if x == nil {
		return out, nil
	}
	out.Here, out.Outlet, out.Open, out.Note, out.Version = x.OutletID == p.Outlet.ID, x.Outlet, x.IsOpen, x.ReviewNote, x.Version
	out.Draft, out.Live, out.Slug, out.Url = x.draft, x.live, x.slug, s.url(x.slug)
	// Yang lagi dicek tim dibandingkan juga, supaya layarnya tidak menyuruh menerbitkan isi yang sama dua kali.
	shown := x.live
	if x.next != nil {
		shown = x.next
	}
	out.Changed = shown == nil || !same(*shown, x.draft)
	if x.live != nil && x.slug != "" {
		for _, a := range x.slugs {
			if free := a.TakenAt.Add(slugRest); a.IsCurrent && free.After(time.Now()) {
				out.SlugFreeAt = &free
			}
		}
	}
	if !out.Addon {
		end, err := p.LastStoreAddonEnd(ctx, dbgen.LastStoreAddonEndParams{TenantID: p.Tenant, BusinessID: &p.Business.ID})
		if err == nil {
			out.AddonEnded = &end
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return out, err
		}
	}
	id := dbgen.CountWaitingStoreRequestsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, After: time.Now().Add(-requestAge)}
	if n, err := p.CountWaitingStoreRequests(ctx, id); err != nil {
		return out, err
	} else {
		out.WaitingOrders = int32(n)
	}
	if n, err := p.CountStoreChecks(ctx, dbgen.CountStoreChecksParams{TenantID: p.Tenant, BusinessID: p.Business.ID}); err != nil {
		return out, err
	} else {
		out.CheckingOrders = int32(n)
	}
	if n, err := p.CountUnreadStoreChats(ctx, dbgen.CountUnreadStoreChatsParams{TenantID: p.Tenant, BusinessID: p.Business.ID}); err != nil {
		return out, err
	} else {
		out.UnreadChats = int32(n)
	}
	if n, err := p.CountShownProducts(ctx, dbgen.CountShownProductsParams{TenantID: p.Tenant, BusinessID: p.Business.ID}); err != nil {
		return out, err
	} else {
		out.Shown = int32(n)
	}
	mine, err := s.images(ctx, p)
	if err != nil {
		return out, err
	}
	out.Images = int32(len(mine))
	clicks, err := p.SumStoreClicks(ctx, dbgen.SumStoreClicksParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Day: money.DayOf(time.Now().In(p.Zone()).AddDate(0, 0, -clicksWindow))})
	if err != nil {
		return out, err
	}
	for _, c := range clicks {
		out.Clicks = append(out.Clicks, contract.StoreClicks{Way: c.Way, Clicks: c.Clicks})
	}
	if s.Courier != nil && p.Can(access.StoreManage) {
		_, err := p.FindStoreCourier(ctx, dbgen.FindStoreCourierParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
		if err == nil {
			hook := s.API + "/v1/shop-couriers/" + s.hook(p.Tenant, p.Business.ID)
			out.CourierConnected, out.CourierHook = true, &hook
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return out, err
		}
	}
	return out, nil
}

func same(a, b contract.StoreContent) bool {
	x, _ := json.Marshal(a)
	y, _ := json.Marshal(b)
	return bytes.Equal(x, y)
}

func (s Service) Get(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.Store, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreRead), func(ctx context.Context, p *workspace.Place) error {
		out, err = s.view(ctx, p)
		return err
	})
	return out, err
}

func (s Service) manage(ctx context.Context, c workspace.Caller, at workspace.At, fn func(context.Context, *workspace.Place) error) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.StoreManage), func(ctx context.Context, p *workspace.Place) error {
		// Toko bisa dibuka dari semua cabang, jadi perubahannya antre per usaha.
		if err := p.LockShared(ctx); err != nil {
			return err
		}
		return fn(ctx, p)
	})
}

func (s Service) images(ctx context.Context, p *workspace.Place) (map[uuid.UUID]bool, error) {
	rows, err := p.ListStoreImages(ctx, dbgen.ListStoreImagesParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
	out := map[uuid.UUID]bool{}
	for _, r := range rows {
		out[r.ID] = true
	}
	return out, err
}

func (s Service) Save(ctx context.Context, c workspace.Caller, at workspace.At, in contract.SaveStoreRequest) (out contract.Store, err error) {
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		x, err := load(ctx, p.Queries, p.Tenant, p.Business.ID)
		if err != nil {
			return err
		}
		mine, err := s.images(ctx, p)
		if err != nil {
			return err
		}
		content, err := clean(in.Draft, mine)
		if err != nil {
			return err
		}
		raw, err := json.Marshal(content)
		if err != nil {
			return err
		}
		if x == nil {
			if in.Version != 0 {
				return problem.Conflict
			}
			if err := p.InsertStore(ctx, dbgen.InsertStoreParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Draft: raw}); err != nil {
				return err
			}
			if err := p.Log(ctx, "store.create", p.Business.ID, nil, map[string]any{"title": content.Title}); err != nil {
				return err
			}
		} else {
			if x.OutletID != p.Outlet.ID {
				return elsewere
			}
			if err := workspace.Changed(p.SaveStoreDraft(ctx, dbgen.SaveStoreDraftParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Draft: raw, Was: in.Version})); err != nil {
				return err
			}
		}
		out, err = s.view(ctx, p)
		return err
	})
	return out, err
}

func (s Service) SetAddress(ctx context.Context, c workspace.Caller, at workspace.At, in contract.StoreAddressRequest) (out contract.Store, err error) {
	slug, bad := cleanSlug(in.Slug)
	if bad != "" {
		return out, problem.Field("slug", bad)
	}
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		if x.slug != slug {
			known := slices.ContainsFunc(x.slugs, func(a dbgen.ListStoreAddressesRow) bool { return a.Slug == slug })
			for _, a := range x.slugs {
				if x.live != nil && a.IsCurrent && time.Since(a.TakenAt) < slugRest {
					return problem.Field("slug", "Alamatnya baru diganti. Bisa diganti lagi "+a.TakenAt.Add(slugRest).In(p.Zone()).Format("02/01/2006")+".")
				}
			}
			if !known && len(x.slugs) >= mostSlugs {
				return problem.Field("slug", "Udah kebanyakan ganti alamat. Pakai salah satu yang lama, ya.")
			}
			if err := p.RetireStoreAddress(ctx, dbgen.RetireStoreAddressParams{TenantID: p.Tenant, BusinessID: p.Business.ID}); err != nil {
				return err
			}
			n, err := p.TakeStoreAddress(ctx, dbgen.TakeStoreAddressParams{Slug: slug, TenantID: p.Tenant, BusinessID: p.Business.ID})
			if err != nil {
				return err
			}
			if n == 0 {
				return problem.Field("slug", "Alamat ini udah dipakai. Coba tambah nama kotamu, ya.")
			}
			if err := p.Log(ctx, "store.address", p.Business.ID, map[string]any{"slug": x.slug}, map[string]any{"slug": slug}); err != nil {
				return err
			}
		}
		out, err = s.view(ctx, p)
		return err
	})
	s.pages.drop(at.Business)
	return out, err
}

func (s Service) Publish(ctx context.Context, c workspace.Caller, at workspace.At, version int32) (out contract.Store, err error) {
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		if x.BlockedAt != nil {
			return problem.Rule("STORE_BLOCKED", "Tokomu lagi ditutup tim BantuUMKM. Baca alasannya, terus hubungi kami lewat Bantuan.")
		}
		if x.slug == "" {
			return problem.Field("slug", "Pilih alamat tokonya dulu.")
		}
		n, err := p.CountShownProducts(ctx, dbgen.CountShownProductsParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Rule("NO_PRODUCTS", "Pilih minimal satu barang yang mau ditampilkan.")
		}
		// Foto yang dihapus sesudah susunannya disimpan tidak boleh ikut terbit, dan aturan yang barusan berubah tetap berlaku.
		mine, err := s.images(ctx, p)
		if err != nil {
			return err
		}
		if _, err := clean(x.draft, mine); err != nil {
			return err
		}
		direct := x.live != nil && x.live.Title == x.draft.Title
		if direct {
			err = workspace.Changed(p.PublishStore(ctx, dbgen.PublishStoreParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Was: version}))
		} else {
			err = workspace.Changed(p.SendStore(ctx, dbgen.SendStoreParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Was: version}))
		}
		if err != nil {
			return err
		}
		if err := p.Log(ctx, "store.publish", p.Business.ID, nil, map[string]any{"title": x.draft.Title, "checked": !direct}); err != nil {
			return err
		}
		out, err = s.view(ctx, p)
		return err
	})
	s.pages.drop(at.Business)
	return out, err
}

func (s Service) Open(ctx context.Context, c workspace.Caller, at workspace.At, open bool) (out contract.Store, err error) {
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		if x.IsOpen != open {
			if err := p.OpenStore(ctx, dbgen.OpenStoreParams{TenantID: p.Tenant, BusinessID: p.Business.ID, IsOpen: open}); err != nil {
				return err
			}
			if err := p.Log(ctx, "store.open", p.Business.ID, map[string]any{"open": x.IsOpen}, map[string]any{"open": open}); err != nil {
				return err
			}
		}
		out, err = s.view(ctx, p)
		return err
	})
	s.pages.drop(at.Business)
	return out, err
}

// Preview menyusun halaman dari yang lagi dibuat, jadi contoh di layar isinya sama persis dengan yang nanti dilihat pembeli.
func (s Service) Preview(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.ShopPage, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreRead), func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		out, err = s.compose(ctx, p, x, x.draft)
		return err
	})
	return out, err
}

/* Foto */

func (s Service) used(ctx context.Context, p *workspace.Place, x *store) (map[uuid.UUID]bool, error) {
	out := map[uuid.UUID]bool{}
	for _, c := range []*contract.StoreContent{&x.draft, x.next, x.live} {
		if c != nil {
			for _, id := range imagesIn(*c) {
				out[id] = true
			}
		}
	}
	rows, err := p.ListProductImages(ctx, dbgen.ListProductImagesParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
	for _, r := range rows {
		for _, id := range r.Images {
			out[id] = true
		}
	}
	return out, err
}

func (s Service) Images(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.StoreImages, err error) {
	out = contract.StoreImages{Items: []contract.StoreImage{}, Limit: int32(rules.Limits.Images)}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreManage), func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		used, err := s.used(ctx, p, x)
		if err != nil {
			return err
		}
		rows, err := p.ListStoreImages(ctx, dbgen.ListStoreImagesParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
		for _, r := range rows {
			out.Items = append(out.Items, contract.StoreImage{Id: r.ID, Width: int32(r.Width), Height: int32(r.Height), Used: used[r.ID], At: r.CreatedAt})
		}
		return err
	})
	return out, err
}

func size(raw []byte) (w, h int) {
	c, _ := jpeg.DecodeConfig(bytes.NewReader(raw))
	return c.Width, c.Height
}

func (s Service) AddImage(ctx context.Context, c workspace.Caller, at workspace.At, in contract.AddStoreImageRequest) (out contract.StoreImage, err error) {
	bad := problem.Field("large", "Fotonya nggak bisa dipakai. Coba foto lain, minimal 100 titik tiap sisinya.")
	if len(in.Large) > base64.StdEncoding.EncodedLen(largeBytes) || len(in.Small) > base64.StdEncoding.EncodedLen(smallBytes) {
		return out, bad
	}
	var ready bool
	// Izinnya diperiksa dulu, supaya orang luar tidak bisa menyuruh server menggambar ulang foto.
	if err := workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreManage), func(ctx context.Context, p *workspace.Place) error {
		_, err := here(ctx, p)
		ready = err == nil
		return err
	}); err != nil || !ready {
		return out, err
	}
	large, err := picture.Clean(in.Large, 100, largeSide)
	if err != nil {
		return out, bad
	}
	small, err := picture.Clean(in.Small, 20, smallSide)
	if err != nil || len(large) > largeBytes || len(small) > smallBytes {
		return out, bad
	}
	w, h := size(large)
	sw, sh := size(small)
	// Versi kecilnya harus foto yang sama bentuknya, bukan gambar lain.
	if a, b := float64(w)/float64(h), float64(sw)/float64(sh); a/b > 1.1 || b/a > 1.1 {
		return out, bad
	}
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		if _, err := here(ctx, p); err != nil {
			return err
		}
		mine, err := s.images(ctx, p)
		if err != nil {
			return err
		}
		if len(mine) >= rules.Limits.Images {
			return problem.Rule("TOO_MANY", "Fotonya udah penuh. Hapus yang nggak dipakai dulu, ya.")
		}
		out = contract.StoreImage{Id: uuid.New(), Width: int32(w), Height: int32(h)}
		out.At, err = p.InsertStoreImage(ctx, dbgen.InsertStoreImageParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: out.Id, Large: large, Small: small, Width: int16(w), Height: int16(h), CreatedBy: p.Me()})
		return err
	})
	return out, err
}

// Image mengembalikan whole=false kalau yang diminta versi besar tapi yang bisa diberikan sekarang cuma yang kecil. Itu jangan disimpan browser.
func (s Service) Image(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, big bool) (out []byte, whole bool, err error) {
	var x dbgen.FindStoreImageRow
	if err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreRead), func(ctx context.Context, p *workspace.Place) error {
		x, err = p.FindStoreImage(ctx, dbgen.FindStoreImageParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, Big: big})
		return err
	}); err != nil {
		return nil, false, err
	}
	out, whole = s.largest(ctx, at.Tenant, id, big, x)
	return out, whole, nil
}

// largest mengambil yang besar dari R2, sesudah izinnya diperiksa dan databasenya dilepas. Kalau tidak bisa, yang kecil tetap tampil.
func (s Service) largest(ctx context.Context, tenant, id uuid.UUID, big bool, x dbgen.FindStoreImageRow) ([]byte, bool) {
	if !big || x.Stored == nil {
		return x.Body, true
	}
	raw, err := s.Photos.Read(ctx, *x.Stored)
	if err == nil {
		raw, err = s.Box.Open(photos.ShopPurpose(tenant, id), raw)
	}
	if err != nil {
		if !errors.Is(err, photos.Away) {
			slog.ErrorContext(ctx, "foto toko di R2 tidak bisa dipakai", "tenant", tenant, "foto", id, "error", err)
		}
		return x.Body, false
	}
	return raw, true
}

func (s Service) DeleteImage(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		x, err := here(ctx, p)
		if err != nil {
			return err
		}
		used, err := s.used(ctx, p, x)
		if err != nil {
			return err
		}
		if used[id] {
			return problem.Rule("STILL_USED", "Fotonya masih dipakai. Lepas dulu dari toko atau barangnya.")
		}
		n, err := p.DeleteStoreImage(ctx, dbgen.DeleteStoreImageParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id})
		if err == nil && n == 0 {
			return access.ErrNotFound
		}
		return err
	})
}

/* Barang */

func productView(r dbgen.ListStoreProductsRow) (contract.StoreProduct, error) {
	out := contract.StoreProduct{ProductId: r.ID, Name: r.Name, Category: workspace.Str(r.Category), Price: r.Price, Shown: r.IsShown, Featured: r.IsFeatured, Story: r.Story, Images: r.Images, Weight: r.Weight, Links: []contract.StoreLink{}}
	if out.Images == nil {
		out.Images = []uuid.UUID{}
	}
	return out, json.Unmarshal(r.Ways, &out.Links)
}

func (s Service) Products(ctx context.Context, c workspace.Caller, at workspace.At, cursor, search *string) (out contract.StoreProducts, err error) {
	out.Items = []contract.StoreProduct{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreManage), func(ctx context.Context, p *workspace.Place) error {
		if _, err := here(ctx, p); err != nil {
			return err
		}
		rows, err := p.ListStoreProducts(ctx, dbgen.ListStoreProductsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Before: page.Before, BeforeID: page.ID, Search: strings.TrimSpace(workspace.Str(search)), Size: pageSize})
		if err != nil {
			return err
		}
		for _, r := range rows {
			v, err := productView(r)
			if err != nil {
				return err
			}
			out.Items = append(out.Items, v)
		}
		if n := len(rows); n > 0 {
			out.Next = workspace.Next(n == pageSize, rows[n-1].CreatedAt, rows[n-1].ID)
		}
		n, err := p.CountShownProducts(ctx, dbgen.CountShownProductsParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
		out.Shown, out.Limit = int32(n), int32(s.shownLimit(p))
		return err
	})
	return out, err
}

func (s Service) SetProduct(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.StoreProductRequest) (out contract.StoreProduct, err error) {
	f := workspace.Form{}
	story := long(f, "story", in.Story, 800)
	links := cleanLinks(f, "links", in.Links)
	if in.Weight != nil && (*in.Weight < 1 || *in.Weight > 50_000) {
		f.Wrong("weight", "Beratnya 1 gram sampai 50 kg.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	ways, err := json.Marshal(links)
	if err != nil {
		return out, err
	}
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		if _, err := here(ctx, p); err != nil {
			return err
		}
		find := dbgen.ListStoreProductsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, Before: time.Date(9999, 1, 1, 0, 0, 0, 0, time.UTC), BeforeID: uuid.Max, One: &id, Size: 1}
		if rows, err := p.ListStoreProducts(ctx, find); err != nil {
			return err
		} else if len(rows) == 0 {
			return access.ErrNotFound
		}
		if in.Shown {
			n, err := p.CountShownProducts(ctx, dbgen.CountShownProductsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Other: id})
			if err != nil {
				return err
			}
			if limit := s.shownLimit(p); int(n) >= limit {
				if limit == rules.Limits.ShownFree {
					return problem.Rule("TOO_MANY", "Tanpa fitur tambahan Toko online, yang tampil paling banyak 30 barang.")
				}
				return problem.Rule("TOO_MANY", "Yang tampil paling banyak 500 barang.")
			}
		}
		mine, err := s.images(ctx, p)
		if err != nil {
			return err
		}
		if err := p.SaveStoreProduct(ctx, dbgen.SaveStoreProductParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ProductID: id, IsShown: in.Shown, IsFeatured: in.Featured, Story: story, Images: cleanImages(in.Images, 6, mine), Ways: ways, Weight: in.Weight}); err != nil {
			return err
		}
		rows, err := p.ListStoreProducts(ctx, find)
		if err != nil {
			return err
		}
		out, err = productView(rows[0])
		return err
	})
	s.pages.drop(at.Business)
	return out, err
}

/* Halaman pembeli */

// compose menyusun isi halaman dari harga dan stok sekarang. Tidak ada modal, jumlah stok, atau nama orang di dalamnya.
func (s Service) compose(ctx context.Context, p *workspace.Place, x *store, content contract.StoreContent) (out contract.ShopPage, err error) {
	alive := p.Writable() == nil && x.BlockedAt == nil
	paid, open := alive && s.owns(p), alive && x.IsOpen
	out = contract.ShopPage{Slug: x.slug, Business: p.Business.Name, Content: content, Open: open, Orders: paid && open && content.Record && orders.TakesOnline(p), Chat: paid && content.Chat, Items: []contract.ShopItem{}}
	out.PayOnline = out.Orders && s.Pay != nil
	if out.Orders && s.Courier != nil && content.Receive.Parcel {
		_, err := p.FindStoreCourier(ctx, dbgen.FindStoreCourierParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return out, err
		}
		out.CourierRates = err == nil
	}
	rows, err := p.ListShownProducts(ctx, dbgen.ListShownProductsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: x.OutletID, Size: int32(s.shownLimit(p))})
	if err != nil {
		return out, err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	items, err := s.items(ctx, p, ids)
	if err != nil {
		return out, err
	}
	for _, r := range rows {
		item, ok := items[r.ID]
		if !ok {
			continue
		}
		item.Story, item.Featured, item.Links = r.Story, r.IsFeatured, []contract.StoreLink{}
		if r.Images != nil {
			item.Images = r.Images
		}
		if err := json.Unmarshal(r.Ways, &item.Links); err != nil {
			return out, err
		}
		out.Items = append(out.Items, item)
	}
	return out, nil
}
