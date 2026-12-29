package storefront

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Courier adalah layanan yang menyambungkan banyak kurir. Akunnya milik usahanya sendiri, jadi ongkirnya tidak pernah lewat BantuUMKM.
type Courier interface {
	Name() string
	Rates(ctx context.Context, key, from, to string, weight int, value money.Rupiah) ([]contract.ShopRate, error)
	// Book memakai ref sebagai penanda, jadi permintaan yang jawabannya hilang bisa dicocokkan lagi.
	Book(ctx context.Context, key string, in Shipment) (Booked, error)
	Status(ctx context.Context, key, id string) (Booked, error)
}

type party struct {
	Contact string `json:"contact"`
	Phone   string `json:"phone"`
	Address string `json:"address"`
	Postal  string `json:"postal"`
}

type Shipment struct {
	Ref              string
	From, To         party
	Company, Service string
	Weight           int
	Value            money.Rupiah
}

type Booked struct {
	ID, Status, Waybill string
	Cost                *money.Rupiah
}

var (
	noCourier    = problem.Rule("COURIER_CLOSED", "Kurir otomatis belum dibuka. Isi resinya sendiri dulu, ya.")
	courierBusy  = problem.New(503, "COURIER_UNAVAILABLE", "Kurirnya lagi nggak bisa dihubungi. Coba lagi sebentar.")
	errUncertain = errors.New("jawaban kurir tidak pasti")
)

/* Tarif */

// parcel adalah bahan menghitung ongkir. Barang yang beratnya belum diisi membuat ongkirnya tidak bisa dihitung.
type parcel struct {
	weight           int
	unknown, account bool
	key, from        string
	value            money.Rupiah
}

func (l *parcel) add(weight *int32, n int) {
	if weight == nil {
		l.unknown = true
		return
	}
	l.weight += int(*weight) * n
}

func (l parcel) ready() bool { return l.account && !l.unknown && l.weight > 0 }

func courierPurpose(tenant, business uuid.UUID) string {
	return "store.courier:" + tenant.String() + ":" + business.String()
}

func (s Service) account(ctx context.Context, q *dbgen.Queries, tenant, business uuid.UUID, l *parcel) error {
	r, err := q.FindStoreCourier(ctx, dbgen.FindStoreCourierParams{TenantID: tenant, BusinessID: business})
	if errors.Is(err, pgx.ErrNoRows) || err == nil && r.Provider != s.Courier.Name() {
		return nil
	}
	if err != nil {
		return err
	}
	key, err := s.Box.Open(courierPurpose(tenant, business), r.SealedKey)
	l.account, l.key, l.from = err == nil, string(key), r.OriginArea
	return err
}

type ratesAt struct {
	at   time.Time
	list []contract.ShopRate
}

// rateBook menyimpan tarif sebentar, karena tiap pertanyaan ke kurir dibayar pemilik usahanya.
type rateBook struct {
	mu  sync.Mutex
	all map[string]ratesAt
}

func (s Service) quoteRates(ctx context.Context, l parcel, to string) ([]contract.ShopRate, error) {
	id := string(s.Box.Fingerprint("store.rates", strings.Join([]string{l.key, l.from, to, fmt.Sprint(l.weight), l.value.String()}, "|")))
	s.rates.mu.Lock()
	had, ok := s.rates.all[id]
	s.rates.mu.Unlock()
	if ok && time.Since(had.at) < 10*time.Minute {
		return slices.Clone(had.list), nil
	}
	list, err := s.Courier.Rates(ctx, l.key, l.from, to, l.weight, l.value)
	if err != nil {
		return nil, err
	}
	list = slices.DeleteFunc(list, func(r contract.ShopRate) bool { return r.Fee <= 0 || r.Fee > 10_000_000 })
	s.rates.mu.Lock()
	defer s.rates.mu.Unlock()
	if len(s.rates.all) >= pagesKept {
		clear(s.rates.all)
	}
	s.rates.all[id] = ratesAt{time.Now(), list}
	return slices.Clone(list), nil
}

// unopened memeriksa izinnya dulu, jadi orang luar tetap dijawab tidak ada.
func (s Service) unopened(ctx context.Context, c workspace.Caller, at workspace.At, need string) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(need), func(context.Context, *workspace.Place) error { return noCourier })
}

/* Pemilik */

func (s Service) Connect(ctx context.Context, c workspace.Caller, at workspace.At, in contract.ConnectStoreCourierRequest) (out contract.Store, err error) {
	if s.Courier == nil {
		return out, s.unopened(ctx, c, at, access.StoreManage)
	}
	f := workspace.Form{}
	key := strings.TrimSpace(in.Key)
	if len(key) < 16 || len(key) > 200 || strings.ContainsAny(key, " \r\n\t") {
		f.Wrong("key", "Kuncinya belum benar. Salin lagi dari akun kurirmu.")
	}
	from := party{Contact: f.Text("contact", in.Contact, 60, "Isi nama pengirimnya."), Address: f.Text("address", in.Address, 200, "Isi alamat jemputnya."), Postal: in.PostalCode}
	if from.Phone, err = identity.NormalizePhone(in.Phone); err != nil {
		f.Wrong("phone", "Nomor WA-nya belum benar.")
	}
	if !postalOK.MatchString(from.Postal) {
		f.Wrong("postal_code", "Kode posnya 5 angka.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	raw, err := json.Marshal(from)
	if err != nil {
		return out, err
	}
	err = s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		if _, err := here(ctx, p); err != nil {
			return err
		}
		if err := s.needs(p); err != nil {
			return err
		}
		purpose := courierPurpose(p.Tenant, p.Business.ID)
		if err := p.SaveStoreCourier(ctx, dbgen.SaveStoreCourierParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Provider: s.Courier.Name(), SealedKey: s.Box.Seal(purpose, []byte(key)), OriginArea: from.Postal, SealedOrigin: s.Box.Seal(purpose+":origin", raw)}); err != nil {
			return err
		}
		if err := p.Log(ctx, "store.courier", p.Business.ID, nil, map[string]any{"connected": true}); err != nil {
			return err
		}
		out, err = s.view(ctx, p)
		return err
	})
	return out, err
}

func (s Service) Disconnect(ctx context.Context, c workspace.Caller, at workspace.At) error {
	return s.manage(ctx, c, at, func(ctx context.Context, p *workspace.Place) error {
		if err := p.DeleteStoreCourier(ctx, dbgen.DeleteStoreCourierParams{TenantID: p.Tenant, BusinessID: p.Business.ID}); err != nil {
			return err
		}
		return p.Log(ctx, "store.courier", p.Business.ID, map[string]any{"connected": true}, map[string]any{"connected": false})
	})
}

/* Memesan kurir */

// Ship mencatat permintaannya dulu, baru menghubungi kurir. Kalau jawabannya hilang, statusnya "asking" dan tidak bisa dipesan dua kali.
func (s Service) Ship(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.ShipStoreOrderRequest) (contract.StoreOrder, error) {
	if s.Courier == nil {
		return contract.StoreOrder{}, s.unopened(ctx, c, at, access.StoreAnswer)
	}
	if in.WeightGrams < 1 || in.WeightGrams > 100_000 {
		return contract.StoreOrder{}, problem.Field("weight_grams", "Beratnya 1 gram sampai 100 kg.")
	}
	ship := Shipment{Weight: int(in.WeightGrams)}
	number, key := uuid.New(), ""
	if _, err := s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ *store, r *request) error {
		switch {
		case r.row.Status != "accepted" || r.row.OrderCancelled:
			return problem.Rule("NOT_ACCEPTED", "Terima dulu pesanannya, baru pesan kurirnya.")
		case r.row.Receive != "parcel" || r.row.Courier == nil || r.row.SealedBuyer == nil:
			return problem.Rule("NO_COURIER", "Pembelinya nggak milih kurir otomatis. Isi resinya sendiri, ya.")
		case r.shipment != nil && r.shipment.Status != "failed":
			return problem.Rule("ALREADY_DONE", "Kurirnya udah dipesan.")
		}
		var pick contract.ShopCourierPick
		if err := json.Unmarshal(r.row.Courier, &pick); err != nil {
			return err
		}
		b, err := s.buyer(p.Tenant, id, r.row.SealedBuyer)
		if err != nil {
			return err
		}
		k, err := p.FindStoreCourier(ctx, dbgen.FindStoreCourierParams{TenantID: p.Tenant, BusinessID: p.Business.ID})
		if errors.Is(err, pgx.ErrNoRows) || err == nil && k.Provider != s.Courier.Name() {
			return noCourier
		}
		if err != nil {
			return err
		}
		purpose := courierPurpose(p.Tenant, p.Business.ID)
		raw, err := s.Box.Open(purpose, k.SealedKey)
		if err != nil {
			return err
		}
		key = string(raw)
		if raw, err = s.Box.Open(purpose+":origin", k.SealedOrigin); err == nil {
			err = json.Unmarshal(raw, &ship.From)
		}
		if err != nil {
			return err
		}
		ship.Ref, ship.To, ship.Company, ship.Service, ship.Value = number.String(), party{b.Name, b.Phone, b.Address, b.Postal}, pick.Company, pick.Service, r.row.Goods
		if err := p.InsertStoreShipment(ctx, dbgen.InsertStoreShipmentParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: number, RequestID: id, Provider: s.Courier.Name(), Service: pick.Company + " " + pick.Service, BookedBy: p.Me()}); err != nil {
			return err
		}
		return p.Log(ctx, "store.ship", id, nil, map[string]any{"number": r.row.Number, "service": pick.Company + " " + pick.Service})
	}); err != nil {
		return contract.StoreOrder{}, err
	}
	got, err := s.Courier.Book(ctx, key, ship)
	if errors.Is(err, errUncertain) {
		return s.settle(ctx, c, at, id, number, Booked{Status: "asking"})
	}
	if err != nil {
		if _, back := s.settle(ctx, c, at, id, number, Booked{Status: "failed"}); back != nil {
			return contract.StoreOrder{}, errors.Join(err, back)
		}
		return contract.StoreOrder{}, courierBusy
	}
	return s.settle(ctx, c, at, id, number, got)
}

func (s Service) settle(ctx context.Context, c workspace.Caller, at workspace.At, id, number uuid.UUID, got Booked) (contract.StoreOrder, error) {
	return s.answer(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ *store, r *request) error {
		return apply(ctx, p.Queries, p.Tenant, p.Business.ID, id, number, r.shipment, got)
	})
}

func apply(ctx context.Context, q *dbgen.Queries, tenant, business, request, number uuid.UUID, had *dbgen.ListStoreShipmentsRow, got Booked) error {
	x := dbgen.SetStoreShipmentParams{TenantID: tenant, ID: number, Status: got.Status, Fee: got.Cost}
	if got.ID != "" {
		x.Ref = &got.ID
	}
	if _, err := q.SetStoreShipment(ctx, x); err != nil {
		return err
	}
	if got.Waybill == "" || had == nil {
		return nil
	}
	_, err := q.TrackStoreRequest(ctx, dbgen.TrackStoreRequestParams{TenantID: tenant, BusinessID: business, ID: request, ShippedWith: &had.Service, Tracking: &got.Waybill})
	return err
}

/* Kabar dari kurir */

// hook tidak bisa ditebak tanpa kunci server, dan memuat usahanya karena kabarnya datang tanpa akun.
func (s Service) hook(tenant, business uuid.UUID) string {
	who := base64.RawURLEncoding.EncodeToString(append(tenant[:], business[:]...))
	return who + "." + s.Box.Derive("store.hook", who, 26)
}

// Notice cuma memakai kabarnya sebagai tanda. Statusnya ditanyakan balik ke kurir dengan kunci usahanya, jadi kabar palsu tidak mengubah apa-apa.
func (s Service) Notice(ctx context.Context, hook string, body []byte) error {
	who, _, _ := strings.Cut(hook, ".")
	raw, err := base64.RawURLEncoding.DecodeString(who)
	if s.Courier == nil || err != nil || len(raw) != 32 {
		return access.ErrNotFound
	}
	tenant, business := uuid.UUID(raw[:16]), uuid.UUID(raw[16:])
	if subtle.ConstantTimeCompare([]byte(hook), []byte(s.hook(tenant, business))) != 1 {
		return access.ErrNotFound
	}
	var in struct {
		OrderID string `json:"order_id"`
	}
	if json.Unmarshal(body, &in) != nil || in.OrderID == "" || len(in.OrderID) > 100 {
		return nil // Kurir mengirim kabar kosong waktu alamatnya baru dipasang.
	}
	var l parcel
	var ship dbgen.FindShipmentByReferenceRow
	err = s.DB.Public(ctx, tenant, func(q *dbgen.Queries) error {
		if err := s.account(ctx, q, tenant, business, &l); err != nil {
			return err
		}
		ship, err = q.FindShipmentByReference(ctx, dbgen.FindShipmentByReferenceParams{TenantID: tenant, BusinessID: business, Provider: s.Courier.Name(), Reference: &in.OrderID})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) || err == nil && !l.account {
		return nil
	}
	if err != nil {
		return err
	}
	got, err := s.Courier.Status(ctx, l.key, in.OrderID)
	if err != nil {
		return err
	}
	return s.DB.Public(ctx, tenant, func(q *dbgen.Queries) error {
		r, err := one(ctx, q, tenant, business, ship.RequestID)
		if err != nil {
			return err
		}
		got.ID = ""
		return apply(ctx, q, tenant, business, ship.RequestID, ship.ID, r.shipment, got)
	})
}

/* Tiruan, cuma di komputer sendiri */

type FakeCourier struct{}

func (FakeCourier) Name() string { return "fake" }
func (FakeCourier) Rates(_ context.Context, _, _, _ string, weight int, _ money.Rupiah) ([]contract.ShopRate, error) {
	kilos := money.Rupiah((weight + 999) / 1000)
	return []contract.ShopRate{{Company: "tiruan", Service: "reguler", Name: "Kurir Tiruan Reguler", Time: "2 sampai 3 hari", Fee: 9000 * kilos}, {Company: "tiruan", Service: "kilat", Name: "Kurir Tiruan Kilat", Time: "1 hari", Fee: 18000 * kilos}}, nil
}
func (FakeCourier) Book(_ context.Context, _ string, in Shipment) (Booked, error) {
	n := money.Rupiah(9000)
	return Booked{ID: "TIRUAN-" + in.Ref, Status: "booked", Waybill: "TIRUAN" + strings.ToUpper(in.Ref[:8]), Cost: &n}, nil
}
func (FakeCourier) Status(_ context.Context, _, id string) (Booked, error) {
	return Booked{ID: id, Status: "done"}, nil
}

/* Biteship */

const biteshipURL = "https://api.biteship.com"

// Biteship ditulis dari dokumentasi pustakanya di Context7 (cloudenum/laravel-biteship), karena situs resminya belum bisa dibuka waktu ini dibuat.
// Belum pernah dicoba ke Biteship sungguhan, jadi harus diuji dengan kunci uji sebelum dinyalakan.
type Biteship struct {
	URL    string
	Client *http.Client
}

func NewBiteship() Biteship {
	return Biteship{biteshipURL, &http.Client{Timeout: 6 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

func (Biteship) Name() string { return "biteship" }

func (b Biteship) call(ctx context.Context, method, path, key string, in, out any) error {
	var body io.Reader
	if in != nil {
		raw, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}
	r, err := http.NewRequestWithContext(ctx, method, b.URL+path, body)
	if err != nil {
		return err
	}
	r.Header.Set("Authorization", key)
	r.Header.Set("Accept", "application/json")
	r.Header.Set("Content-Type", "application/json")
	w, err := b.Client.Do(r)
	if err != nil {
		// Kesalahan jaringan bisa memuat alamatnya, jadi tidak diteruskan ke log apa adanya.
		return errUncertain
	}
	defer w.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(w.Body, 1<<20))
	switch {
	case err != nil || w.StatusCode >= 500:
		return errUncertain
	case w.StatusCode >= 300:
		return fmt.Errorf("biteship menjawab %d", w.StatusCode)
	case json.Unmarshal(raw, out) != nil:
		return errUncertain
	}
	return nil
}

func biteshipItems(weight int, value money.Rupiah) []map[string]any {
	return []map[string]any{{"name": "Pesanan toko", "description": "Pesanan toko online", "value": int64(value), "quantity": 1, "weight": weight}}
}

const biteshipCouriers = "jne,jnt,sicepat,anteraja,pos,tiki,ninja,lion,idexpress"

func (b Biteship) Rates(ctx context.Context, key, from, to string, weight int, value money.Rupiah) ([]contract.ShopRate, error) {
	var out struct {
		Pricing []struct {
			Company  string      `json:"company"`
			Type     string      `json:"type"`
			Courier  string      `json:"courier_name"`
			Service  string      `json:"courier_service_name"`
			Duration string      `json:"duration"`
			Price    json.Number `json:"price"`
		} `json:"pricing"`
	}
	if err := b.call(ctx, http.MethodPost, "/v1/rates/couriers", key, map[string]any{"origin_postal_code": from, "destination_postal_code": to, "couriers": biteshipCouriers, "items": biteshipItems(weight, value)}, &out); err != nil {
		return nil, courierBusy
	}
	list := []contract.ShopRate{}
	for _, p := range out.Pricing {
		fee, err := money.ParseRupiah(p.Price.String())
		if err != nil || p.Company == "" || p.Type == "" {
			continue
		}
		list = append(list, contract.ShopRate{Company: workspace.Cut(p.Company, 30), Service: workspace.Cut(p.Type, 40), Name: workspace.Cut(strings.TrimSpace(p.Courier+" "+p.Service), 60), Time: workspace.Cut(p.Duration, 40), Fee: fee})
	}
	return list, nil
}

type biteshipOrder struct {
	ID      string      `json:"id"`
	Status  string      `json:"status"`
	Price   json.Number `json:"price"`
	Courier struct {
		Waybill string `json:"waybill_id"`
	} `json:"courier"`
}

func (o biteshipOrder) booked() Booked {
	out := Booked{ID: o.ID, Status: biteshipStatus(o.Status), Waybill: workspace.Cut(o.Courier.Waybill, 60)}
	if n, err := money.ParseRupiah(o.Price.String()); err == nil && n >= 0 {
		out.Cost = &n
	}
	return out
}

// biteshipStatus tidak pernah menganggap status yang tidak dikenal sebagai sampai.
func biteshipStatus(s string) string {
	switch strings.ToLower(strings.ReplaceAll(s, "_", "")) {
	case "confirmed", "allocated", "pickingup", "scheduled":
		return "booked"
	case "picked":
		return "picked"
	case "droppingoff", "intransit":
		return "moving"
	case "delivered":
		return "done"
	case "cancelled", "rejected", "couriernotfound":
		return "failed"
	}
	return "trouble"
}

func (b Biteship) Book(ctx context.Context, key string, in Shipment) (Booked, error) {
	var out biteshipOrder
	err := b.call(ctx, http.MethodPost, "/v1/orders", key, map[string]any{
		"reference_id": in.Ref, "shipper_contact_name": in.From.Contact, "shipper_contact_phone": in.From.Phone,
		"origin_contact_name": in.From.Contact, "origin_contact_phone": in.From.Phone, "origin_address": in.From.Address, "origin_postal_code": in.From.Postal,
		"destination_contact_name": in.To.Contact, "destination_contact_phone": in.To.Phone, "destination_address": in.To.Address, "destination_postal_code": in.To.Postal,
		"courier_company": in.Company, "courier_type": in.Service, "delivery_type": "now", "items": biteshipItems(in.Weight, in.Value),
	}, &out)
	if err != nil {
		return Booked{}, err
	}
	if out.ID == "" {
		return Booked{}, errUncertain
	}
	return out.booked(), nil
}

func (b Biteship) Status(ctx context.Context, key, id string) (Booked, error) {
	var out biteshipOrder
	if err := b.call(ctx, http.MethodGet, "/v1/orders/"+url.PathEscape(id), key, nil, &out); err != nil {
		return Booked{}, courierBusy
	}
	if out.ID != id {
		return Booked{}, courierBusy
	}
	return out.booked(), nil
}
