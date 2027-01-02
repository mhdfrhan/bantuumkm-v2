package storefront

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/orders"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/workspace"
)

const (
	pageFresh   = 5 * time.Second // halaman yang ramai dibuka tidak menghitung ulang stok tiap orang
	pagesKept   = 500
	perPhone    = 3
	perStore    = 200
	mostEach    = 99
	keyShortest = 32
)

var (
	noShop      = problem.New(404, "SHOP_NOT_FOUND", "Tokonya nggak ketemu. Cek lagi alamatnya, ya.")
	shopClosed  = problem.Rule("SHOP_CLOSED", "Tokonya lagi nggak terima pesanan dari sini. Hubungi tokonya langsung, ya.")
	repriced    = problem.Rule("TOTAL_CHANGED", "Harganya barusan berubah. Cek lagi totalnya, ya.")
	payClosed   = problem.Rule("PAYMENT_CLOSED", "Bayar langsung di sini belum dibuka. Pilih cara lain, ya.")
	alreadyDone = problem.Rule("ALREADY_DONE", "Pesanan ini udah dijawab.")
)

/* Halaman yang disimpan sebentar */

type page struct {
	at   time.Time
	body contract.ShopPage
}

type pages struct {
	mu  sync.Mutex
	all map[uuid.UUID]page
}

func (c *pages) get(id uuid.UUID) (contract.ShopPage, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	x, ok := c.all[id]
	return x.body, ok && time.Since(x.at) < pageFresh
}

func (c *pages) put(id uuid.UUID, body contract.ShopPage) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.all) >= pagesKept {
		clear(c.all)
	}
	c.all[id] = page{time.Now(), body}
}

func (c *pages) drop(id uuid.UUID) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.all, id)
}

// shop adalah toko yang lagi tampil, ditemukan dari alamatnya.
type shop struct {
	tenant, business, owner uuid.UUID
	*store
}

// find menjawab sama untuk yang tidak ada, belum terbit, ditutup tim, atau usahanya berhenti.
func (s Service) find(ctx context.Context, slug string) (x shop, err error) {
	if slug = strings.ToLower(strings.TrimSpace(slug)); len(slug) > 30 || !slugOK.MatchString(slug) {
		return x, noShop
	}
	var a dbgen.FindStoreAddressRow
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		a, err = q.FindStoreAddress(ctx, slug)
		return err
	})
	if err == nil {
		x.tenant, x.business = a.TenantID, a.BusinessID
		err = s.DB.Public(ctx, a.TenantID, func(q *dbgen.Queries) error {
			if x.store, err = load(ctx, q, a.TenantID, a.BusinessID); err != nil {
				return err
			}
			if x.store == nil || x.live == nil || x.BlockedAt != nil {
				return pgx.ErrNoRows
			}
			id, err := q.FindBusinessOwner(ctx, dbgen.FindBusinessOwnerParams{TenantID: a.TenantID, BusinessID: a.BusinessID})
			if err == nil {
				x.owner = *id
			}
			return err
		})
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return x, noShop
	}
	if err == nil && !a.IsCurrent {
		e := problem.New(404, "SHOP_MOVED", "Alamat tokonya udah pindah.")
		e.Fields = map[string]string{"slug": a.Now}
		return x, e
	}
	return x, err
}

// visit membaca usahanya dengan izin pemiliknya, dan cuma membaca. Urusan paket dan cabangnya tidak pernah diceritakan ke pembeli.
func (s Service) visit(ctx context.Context, x shop, c workspace.Caller, fn func(context.Context, *workspace.Place) error) error {
	c.User = x.owner
	err := workspace.OpenOutlet(ctx, s.DB, c, workspace.At{Tenant: x.tenant, Business: x.business, Outlet: x.OutletID}, workspace.Read(access.CatalogRead), func(ctx context.Context, p *workspace.Place) error {
		if !p.On(catalog.OnlineStore) {
			return noShop
		}
		return fn(ctx, p)
	})
	if errors.Is(err, access.ErrNotFound) || errors.Is(err, problem.Forbidden) || errors.Is(err, pgx.ErrNoRows) {
		return noShop
	}
	return err
}

func (s Service) Page(ctx context.Context, c workspace.Caller, slug string) (out contract.ShopPage, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	if body, ok := s.pages.get(x.business); ok {
		return body, nil
	}
	err = s.visit(ctx, x, c, func(ctx context.Context, p *workspace.Place) error {
		out, err = s.compose(ctx, p, x.store, *x.live)
		return err
	})
	if err == nil {
		s.pages.put(x.business, out)
	}
	return out, err
}

// items mengambil harga dan ketersediaan. Jumlah stoknya tidak pernah ikut.
func (s Service) items(ctx context.Context, p *workspace.Place, ids []uuid.UUID) (map[uuid.UUID]contract.ShopItem, error) {
	out := map[uuid.UUID]contract.ShopItem{}
	if len(ids) == 0 {
		return out, nil
	}
	set, err := product.Load(ctx, p, ids)
	if err != nil {
		return nil, err
	}
	terms := product.Terms{Today: p.Today()}
	for _, id := range ids {
		y := set[id]
		if y == nil || !y.Live() || y.Row.Kind == "ingredient" {
			continue
		}
		item := contract.ShopItem{Id: id, Name: y.Name, Category: workspace.Str(y.Row.Category), Images: []uuid.UUID{}, Units: []contract.ShopUnit{}}
		for _, u := range y.Units {
			price, _ := y.Price(u, 1000, terms)
			item.Units = append(item.Units, contract.ShopUnit{Id: u.ID, Name: u.Name, Price: price, Available: orders.Available(p, set, y, u)})
		}
		if len(item.Units) > 0 {
			out[id] = item
		}
	}
	return out, nil
}

// PublicImage cuma menyajikan foto yang memang dipakai toko itu, jadi unggahan yang belum diterbitkan tidak bisa dilihat orang.
func (s Service) PublicImage(ctx context.Context, slug string, id uuid.UUID, big bool) (out []byte, whole bool, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return nil, false, err
	}
	var row dbgen.FindStoreImageRow
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		if !slices.Contains(imagesIn(*x.live), id) {
			rows, err := q.ListProductImages(ctx, dbgen.ListProductImagesParams{TenantID: x.tenant, BusinessID: x.business})
			if err != nil {
				return err
			}
			if !slices.ContainsFunc(rows, func(r dbgen.ListProductImagesRow) bool { return slices.Contains(r.Images, id) }) {
				return pgx.ErrNoRows
			}
		}
		row, err = q.FindStoreImage(ctx, dbgen.FindStoreImageParams{TenantID: x.tenant, BusinessID: x.business, ID: id, Big: big})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, false, access.ErrNotFound
	}
	if err != nil {
		return nil, false, err
	}
	out, whole = s.largest(ctx, x.tenant, id, big, row)
	return out, whole, nil
}

/* Pesanan pembeli */

func readLines(f workspace.Form, in []contract.ShopLineInput) []orders.OnlineLine {
	out := make([]orders.OnlineLine, len(in))
	if len(in) == 0 || len(in) > 30 {
		f.Wrong("lines", "Pilih barangnya dulu, paling banyak 30 macam.")
		return nil
	}
	for i, l := range in {
		if l.Quantity < 1 || l.Quantity > mostEach {
			f.Wrong("lines", "Jumlahnya 1 sampai 99.")
		}
		out[i] = orders.OnlineLine{Product: l.ProductId, Unit: l.UnitId, Quantity: int(l.Quantity), Note: f.Text("lines", l.Note, 100, "")}
	}
	return out
}

// trip adalah cara barangnya sampai. Fee kosong berarti ongkirnya dikabari toko.
type trip struct {
	how, area, postal string
	fee               *money.Rupiah
	pick              *contract.ShopCourierPick
}

type wanted struct {
	receive, area string
	postal        *string
	pick          *contract.ShopCourierPick
}

func (s Service) trip(x shop, w wanted) (t trip, err error) {
	r := x.live.Receive
	none := problem.Field("receive", "Cara terimanya udah nggak ada. Pilih yang lain, ya.")
	t.how = w.receive
	switch w.receive {
	case "pickup":
		if !r.Pickup {
			return t, none
		}
		t.fee = new(money.Rupiah)
	case "courier":
		if !r.Courier {
			return t, none
		}
		fee, ok := areaFee(r, w.area)
		if !ok {
			return t, problem.Field("area", "Pilih wilayahmu dulu.")
		}
		t.area, t.fee = w.area, &fee
	case "parcel":
		if !r.Parcel {
			return t, none
		}
		if t.postal = workspace.Str(w.postal); t.postal != "" && !postalOK.MatchString(t.postal) {
			return t, problem.Field("postal_code", "Kode posnya 5 angka.")
		}
		t.pick = w.pick
	default:
		return t, none
	}
	return t, nil
}

// price menghitung ulang semuanya di server. Yang tidak ditampilkan toko dijawab sama dengan yang tidak ada.
func (s Service) price(ctx context.Context, x shop, c workspace.Caller, lines []orders.OnlineLine, t trip) (out orders.Quoted, tax string, rates []contract.ShopRate, fee *money.Rupiah, err error) {
	var load parcel
	fee = t.fee
	ask := func(ship money.Rupiah) error {
		return s.visit(ctx, x, c, func(ctx context.Context, p *workspace.Place) error {
			if p.Writable() != nil || !x.IsOpen || !x.live.Record || !s.owns(p) || !orders.TakesOnline(p) {
				return shopClosed
			}
			rows, err := p.ListShownProducts(ctx, dbgen.ListShownProductsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: x.OutletID, Size: int32(s.shownLimit(p))})
			if err != nil {
				return err
			}
			load = parcel{}
			for _, l := range lines {
				i := slices.IndexFunc(rows, func(r dbgen.ListShownProductsRow) bool { return r.ID == l.Product })
				if i < 0 {
					return problem.Rule("OUT_OF_STOCK", "Ada barang yang udah nggak dijual. Hapus dulu dari keranjang, ya.")
				}
				load.add(rows[i].Weight, l.Quantity)
			}
			if out, err = s.Orders.QuoteOnline(ctx, p, lines, ship); err != nil {
				return err
			}
			if tax = p.Business.TaxName; out.Extra == 0 {
				tax = ""
			}
			load.value = out.Goods
			if t.how == "parcel" && t.postal != "" && s.Courier != nil {
				err = s.account(ctx, p.Queries, p.Tenant, p.Business.ID, &load)
			}
			return err
		})
	}
	ship := money.Rupiah(0)
	if fee != nil {
		ship = *fee
	}
	if err = ask(ship); err != nil {
		return out, "", nil, nil, err
	}
	if load.ready() {
		// Tarif kurir ditanya di luar transaksi, jadi database tidak ikut menunggu.
		if rates, err = s.quoteRates(ctx, load, t.postal); err != nil {
			return out, "", nil, nil, err
		}
		if t.pick != nil {
			i := slices.IndexFunc(rates, func(r contract.ShopRate) bool { return r.Company == t.pick.Company && r.Service == t.pick.Service })
			if i < 0 {
				return out, "", nil, nil, problem.Field("courier", "Kurir ini lagi nggak bisa ke alamatmu. Pilih yang lain, ya.")
			}
			fee = &rates[i].Fee
			if err = ask(*fee); err != nil {
				return out, "", nil, nil, err
			}
		}
	} else if t.pick != nil {
		return out, "", nil, nil, problem.Field("courier", "Ongkir otomatisnya lagi nggak ada. Pilih dikabari tokonya, ya.")
	}
	return out, tax, rates, fee, nil
}

func (s Service) Quote(ctx context.Context, c workspace.Caller, slug string, in contract.ShopQuoteRequest) (out contract.ShopQuote, err error) {
	f := workspace.Form{}
	lines := readLines(f, in.Lines)
	if err := f.Err(); err != nil {
		return out, err
	}
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	t, err := s.trip(x, wanted{string(in.Receive), in.Area, in.PostalCode, in.Courier})
	if err != nil {
		return out, err
	}
	q, tax, rates, fee, err := s.price(ctx, x, c, lines, t)
	if err != nil {
		return out, err
	}
	out = contract.ShopQuote{Lines: q.Rows, Goods: q.Goods, Extra: q.Extra, ExtraName: tax, Shipping: fee, Total: q.Total}
	if n := depositOf(*x.live, q.Goods); n > 0 {
		out.Deposit = &n
	}
	if rates != nil {
		out.Rates = &rates
	}
	return out, nil
}

// buyer adalah data orang yang memesan. Disimpan terkunci, dan dilupakan 30 hari sesudah urusannya selesai.
type buyer struct {
	Name    string `json:"name"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Postal  string `json:"postal,omitempty"`
}

func buyerPurpose(tenant, id uuid.UUID) string {
	return "store.buyer:" + tenant.String() + ":" + id.String()
}

func (s Service) keyHash(tenant, id uuid.UUID, key string) []byte {
	return s.Box.Fingerprint("store.key:"+tenant.String()+":"+id.String(), key)
}

func (s Service) opens(tenant, id uuid.UUID, key string, hash []byte) bool {
	return len(key) >= keyShortest && subtle.ConstantTimeCompare(s.keyHash(tenant, id, key), hash) == 1
}

func (s Service) Order(ctx context.Context, slug string, in contract.ShopKeyRequest) (out contract.ShopOrderState, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	return s.state(ctx, x, in.Id, in.Key)
}

// HearOrder memeriksa kuncinya, lalu menyebut cabang dan satu-satunya tanda yang boleh didengar pembeli itu.
func (s Service) HearOrder(ctx context.Context, slug string, in contract.ShopKeyRequest) (tenant, outlet uuid.UUID, area string, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return tenant, outlet, "", err
	}
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		r, err := one(ctx, q, x.tenant, x.business, in.Id)
		if err != nil {
			return err
		}
		if !s.opens(x.tenant, in.Id, in.Key, r.row.KeyHash) {
			return access.ErrNotFound
		}
		outlet = r.row.OutletID
		return nil
	})
	return x.tenant, outlet, "pesan:" + in.Id.String(), err
}

func (s Service) state(ctx context.Context, x shop, id uuid.UUID, key string) (out contract.ShopOrderState, err error) {
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		r, err := one(ctx, q, x.tenant, x.business, id)
		if err != nil {
			return err
		}
		if !s.opens(x.tenant, id, key, r.row.KeyHash) {
			return access.ErrNotFound
		}
		b, err := workspace.BusinessFor(ctx, q, x.tenant, x.business)
		if err != nil {
			return err
		}
		out = contract.ShopOrderState{Id: id, Number: r.row.Number, Status: contract.ShopOrderStateStatus(r.status()), Reason: r.row.Reason, Receive: r.row.Receive, Area: r.row.Area, Pay: r.row.Pay, Lines: r.lines, Goods: r.row.Goods, Extra: r.row.Extra, ExtraName: r.row.ExtraName,
			Shipping: r.row.Shipping, Total: r.row.Total, At: r.row.CreatedAt, Paid: r.paid(), ShippedWith: r.row.ShippedWith, Tracking: r.row.Tracking, Payment: r.payment(),
			Deposit: r.row.Deposit, Received: r.amount(), Trouble: r.row.TroubleAt != nil, Can: r.can()}
		r.promise(&out, b)
		if out.Status == "cancelled" {
			by := contract.ShopOrderStateCancelledByBuyer
			if r.row.OrderCancelled {
				by = contract.ShopOrderStateCancelledByShop
			}
			out.CancelledBy = &by
		}
		if out.Status == "accepted" && r.row.OrderStage != nil {
			stages := orders.OnlineStages(b.Template, r.row.OrderFlow, r.row.Receive == "pickup")
			out.Stage, out.Stages = r.row.OrderStage, &stages
		}
		return nil
	})
	return out, err
}

func (s Service) Send(ctx context.Context, c workspace.Caller, ip netip.Addr, slug string, in contract.SendShopOrderRequest) (out contract.ShopOrderState, err error) {
	f := workspace.Form{}
	lines := readLines(f, in.Lines)
	who := buyer{Name: f.Text("name", in.Name, 60, "Isi dulu namamu."), Postal: workspace.Str(in.PostalCode)}
	note := f.Text("note", in.Note, 200, "")
	phone, bad := identity.NormalizePhone(in.Phone)
	if bad != nil {
		f.Wrong("phone", "Nomor WA-nya belum benar.")
	}
	who.Phone = phone
	if in.Receive != "pickup" {
		// Alamatnya ikut ke kerjaan, yang muat 160 huruf.
		if who.Address = f.Text("address", in.Address, 160, "Isi dulu alamat lengkapmu."); len([]rune(who.Address)) < 10 {
			f.Wrong("address", "Tulis lebih lengkap, ya. Jalan, nomor, dan patokannya.")
		}
	}
	if in.Id == uuid.Nil || len(in.Key) < keyShortest || len(in.Key) > 60 {
		f.Wrong("id", "Muat ulang halamannya, ya.")
	}
	if !in.Pay.Valid() {
		f.Wrong("pay", "Pilih cara bayarnya dulu.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	if in.Pay == "online" && s.Pay == nil {
		return out, payClosed
	}
	t, err := s.trip(x, wanted{string(in.Receive), in.Area, in.PostalCode, in.Courier})
	if err != nil {
		return out, err
	}
	if _, err := s.Guard.Attempt(ctx, "store_order", x.business.String()+"|"+ip.String(), ip); err != nil {
		return out, err
	}
	// Kiriman ulang karena sinyal putus dijawab dengan yang sudah tersimpan.
	if had, err := s.state(ctx, x, in.Id, in.Key); err == nil {
		return s.resume(ctx, x, in.Id, in.Key, had)
	} else if !errors.Is(err, access.ErrNotFound) {
		return out, err
	}
	q, tax, _, fee, err := s.price(ctx, x, c, lines, t)
	if err != nil {
		return out, err
	}
	if q.Total.String() != in.Total {
		return out, repriced
	}
	if in.Pay == "online" && (fee == nil || q.Total == 0) {
		return out, problem.Field("pay", "Ongkirnya belum pasti, jadi bayarnya sesudah dikabari toko.")
	}
	sealed, err := json.Marshal(who)
	if err != nil {
		return out, err
	}
	row := dbgen.InsertStoreRequestParams{TenantID: x.tenant, BusinessID: x.business, OutletID: x.OutletID, ID: in.Id, Number: "TK-" + orderCode(), KeyHash: s.keyHash(x.tenant, in.Id, in.Key), PhoneKey: s.Box.Fingerprint("store.phone:"+x.business.String(), phone),
		SealedBuyer: s.Box.Seal(buyerPurpose(x.tenant, in.Id), sealed), Note: note, Receive: t.how, Area: t.area, Pay: string(in.Pay), Goods: q.Goods, Extra: q.Extra, ExtraName: workspace.Cut(tax, 40), Shipping: fee, Total: q.Total}
	if in.Pay == "whatsapp" {
		row.Deposit = depositOf(*x.live, q.Goods)
	}
	if t.pick != nil {
		if row.Courier, err = json.Marshal(t.pick); err != nil {
			return out, err
		}
	}
	err = workspace.Behind(ctx, s.DB, x.tenant, func(ctx context.Context, w *workspace.Space) error {
		// Kuncinya cuma antar permintaan toko ini, jadi pembeli yang iseng tidak bisa membuat kasir antre.
		if err := w.LockPlace(ctx, uuid.NewSHA1(x.business, []byte("store_requests"))); err != nil {
			return err
		}
		if _, err := one(ctx, w.Queries, x.tenant, x.business, in.Id); err == nil || !errors.Is(err, access.ErrNotFound) {
			return err
		}
		n, err := w.CountStoreRequests(ctx, dbgen.CountStoreRequestsParams{TenantID: x.tenant, BusinessID: x.business, PhoneKey: row.PhoneKey, After: time.Now().Add(-requestAge)})
		if err != nil {
			return err
		}
		if no, err := w.IsStoreBlocked(ctx, dbgen.IsStoreBlockedParams{TenantID: x.tenant, BusinessID: x.business, PhoneKey: row.PhoneKey}); err != nil {
			return err
		} else if no {
			return problem.Rule("SHOP_CLOSED", "Toko ini lagi nggak bisa nerima pesananmu. Hubungi tokonya langsung, ya.")
		}
		if n.SamePhone >= perPhone {
			return problem.Rule("TOO_MANY", "Nomor ini masih punya 3 pesanan yang nunggu. Tunggu dijawab tokonya dulu, ya.")
		}
		if n.AllWaiting >= perStore {
			return problem.Rule("TOO_MANY", "Pesanannya lagi banyak banget. Coba lagi nanti, ya.")
		}
		if err := w.InsertStoreRequest(ctx, row); err != nil {
			return err
		}
		rows := make([]dbgen.InsertStoreRequestLinesParams, len(q.Rows))
		for i, l := range q.Rows {
			rows[i] = dbgen.InsertStoreRequestLinesParams{TenantID: x.tenant, RequestID: in.Id, Position: int16(i), ProductID: l.ProductId, UnitID: l.UnitId, Name: l.Name, Unit: l.Unit, Quantity: int16(l.Quantity), Price: l.Price, Total: l.Total, Note: l.Note}
		}
		if err := workspace.Run(w.InsertStoreRequestLines(ctx, rows).Exec); err != nil {
			return err
		}
		if in.Pay == "online" {
			return nil // Dikabari sesudah uangnya masuk.
		}
		return s.tellOrder(ctx, w, x.business, x.OutletID, in.Id, row.Number, len(rows))
	})
	if err != nil {
		return out, err
	}
	had, err := s.state(ctx, x, in.Id, in.Key)
	if err != nil {
		return out, err
	}
	return s.resume(ctx, x, in.Id, in.Key, had)
}

// tellOrder mengabari semua yang mengurus toko, termasuk pemiliknya. Nama dan nomor pembeli tidak ikut.
func (s Service) tellOrder(ctx context.Context, w *workspace.Space, business, outlet, id uuid.UUID, number string, kinds int) error {
	p, err := w.Alone(ctx, business, outlet, uuid.Nil)
	if err != nil {
		return err
	}
	return notify.Tell(ctx, p, notify.Event{Kind: notify.StoreOrder, Key: id.String(), Title: "Ada pesanan dari toko online", Summary: "Nomor " + number + ", tinggal kamu terima", Module: catalog.OnlineStore,
		Details: []notify.Detail{{Label: "Nomornya", Value: number}, {Label: "Isinya", Value: money.Qty(kinds*1000).String() + " macam barang"}}})
}

func (s Service) Cancel(ctx context.Context, slug string, in contract.ShopKeyRequest) (out contract.ShopOrderState, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		r, err := one(ctx, q, x.tenant, x.business, in.Id)
		if err != nil {
			return err
		}
		if !s.opens(x.tenant, in.Id, in.Key, r.row.KeyHash) {
			return access.ErrNotFound
		}
		if _, err := q.LockStoreRequest(ctx, dbgen.LockStoreRequestParams{TenantID: x.tenant, BusinessID: x.business, ID: in.Id}); err != nil {
			return err
		}
		if r, err = one(ctx, q, x.tenant, x.business, in.Id); err != nil {
			return err
		}
		if r.received() {
			return problem.Rule("ALREADY_PAID", "Udah dibayar, jadi nggak bisa dibatalin dari sini. Hubungi tokonya, ya.")
		}
		n, err := q.DecideStoreRequest(ctx, dbgen.DecideStoreRequestParams{TenantID: x.tenant, BusinessID: x.business, ID: in.Id, Status: "cancelled"})
		if err == nil && n == 0 {
			return alreadyDone
		}
		return err
	})
	if err != nil {
		return out, err
	}
	return s.state(ctx, x, in.Id, in.Key)
}

func (s Service) Click(ctx context.Context, slug string, way string) error {
	if way != "order" && way != "chat" && !slices.ContainsFunc(rules.Links, func(l linkKind) bool { return l.Key == way }) {
		return problem.Field("way", "Tombolnya nggak dikenal.")
	}
	x, err := s.find(ctx, slug)
	if err != nil {
		return err
	}
	return s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		return q.AddStoreClick(ctx, dbgen.AddStoreClickParams{TenantID: x.tenant, BusinessID: x.business, Day: money.DayOf(time.Now().UTC().Add(7 * time.Hour)), Way: way})
	})
}

// reportPurpose sama dengan backoffice.reportPurpose. Dijaga sama oleh uji.
func reportPurpose(tenant, id uuid.UUID) string {
	return "store.report:" + tenant.String() + ":" + id.String()
}

func (s Service) Report(ctx context.Context, ip netip.Addr, slug string, in contract.ShopReportRequest) error {
	f := workspace.Form{}
	note := f.Text("note", in.Note, 300, "")
	contact := ""
	if in.Contact != nil {
		contact = strings.TrimSpace(*in.Contact)
	}
	if contact != "" {
		clean := identity.NormalizePhone
		if strings.Contains(contact, "@") {
			clean = identity.NormalizeEmail
		}
		var err error
		if contact, err = clean(contact); err != nil {
			f.Wrong("contact", "Nomor WA atau emailnya belum benar.")
		}
	}
	if !in.Reason.Valid() {
		f.Wrong("reason", "Pilih alasannya dulu.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	x, err := s.find(ctx, slug)
	if err != nil {
		return err
	}
	if _, err := s.Guard.Attempt(ctx, "store_report", x.business.String(), ip); err != nil {
		return err
	}
	return s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		r := dbgen.InsertStoreReportParams{TenantID: x.tenant, BusinessID: x.business, ID: uuid.New(), Reason: string(in.Reason), Note: note}
		if contact != "" {
			r.SealedContact = s.Box.Seal(reportPurpose(x.tenant, r.ID), []byte(contact))
		}
		return q.InsertStoreReport(ctx, r)
	})
}
