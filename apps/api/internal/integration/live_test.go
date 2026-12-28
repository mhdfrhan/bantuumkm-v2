//go:build integration

package integration

import (
	"bufio"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/api"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/modules/industry/all"
	"bantuumkm/api/internal/platform/config"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/live"
)

type station struct {
	url string
	hub *live.Hub
	d   *db.DB
}

// newStation menjalankan server sungguhan dengan batas waktu yang jauh lebih pendek dari lama sambungannya.
func newStation(t *testing.T) station {
	t.Helper()
	ctx, stop := context.WithCancel(context.Background())
	d, err := db.Open(ctx, appURL)
	if err != nil {
		t.Fatal(err)
	}
	hub, over := live.New(), make(chan struct{})
	go func() { hub.Run(ctx, d); close(over) }()
	srv := httptest.NewUnstartedServer(api.NewHandler(config.Config{AllowedOrigins: map[string]bool{origin: true}, Box: box}, d, industry.NewSet(d.MaxConns(), all.Modules), hub))
	srv.Config.ReadTimeout, srv.Config.WriteTimeout = time.Second, time.Second
	srv.Start()
	t.Cleanup(func() { hub.Close(); srv.Close(); stop(); <-over; d.Close() })
	x := station{srv.URL, hub, d}
	x.wait(t, func() bool {
		s, err := hub.Join(live.Place{}, "cek", func(string) bool { return false })
		if err == nil {
			s.Leave()
		}
		return err == nil
	})
	return x
}

func (x station) wait(t *testing.T, ok func() bool) {
	t.Helper()
	for range 400 {
		if ok() {
			return
		}
		time.Sleep(25 * time.Millisecond)
	}
	t.Fatal("tidak pernah siap")
}

type ear struct {
	status int
	body   string
	news   chan string
	close  func()
}

func (x station) listen(t *testing.T, c client, path string) ear {
	t.Helper()
	ctx, stop := context.WithCancel(context.Background())
	r, _ := http.NewRequestWithContext(ctx, "GET", x.url+path, nil)
	r.Header.Set("Cookie", c.cookie)
	r.Header.Set("Origin", origin)
	res, err := http.DefaultClient.Do(r)
	if err != nil {
		stop()
		t.Fatal(err)
	}
	t.Cleanup(stop)
	e := ear{status: res.StatusCode, news: make(chan string, 100), close: stop}
	if res.StatusCode != 200 {
		b, _ := io.ReadAll(res.Body)
		e.body = string(b)
		return e
	}
	go func() {
		defer close(e.news)
		for b := bufio.NewScanner(res.Body); b.Scan(); {
			if v, ok := strings.CutPrefix(b.Text(), "data: "); ok {
				e.news <- v
			}
		}
	}()
	return e
}

func (e ear) hears(t *testing.T, name, area string) {
	t.Helper()
	select {
	case got, ok := <-e.news:
		if !ok || got != area {
			t.Errorf("%s: dapat %q %v", name, got, ok)
		}
	case <-time.After(2 * time.Second):
		t.Errorf("%s: tidak ada tanda dalam 2 detik", name)
	}
}

func (e ear) quiet(t *testing.T, name string) {
	t.Helper()
	select {
	case got, ok := <-e.news:
		t.Errorf("%s: harusnya sepi, dapat %q %v", name, got, ok)
	case <-time.After(1200 * time.Millisecond):
	}
}

func (s shop) kitchenOrder(p contract.Product, table string) contract.Order {
	s.t.Helper()
	return read[contract.Order](s.t, s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "details": m{"meja": table}}))
}

func TestLiveChanges(t *testing.T) {
	x := newStation(t)
	s, p := newFlowShop(t, "restoran", "M3")
	other, _ := newFlowShop(t, "restoran", "M3")
	path := s.at("/changes")
	cook := s.hire(t, "Koki", s.role(t, "operator"), s.out)
	stock := s.hire(t, "Gudang", s.role(t, "inventory"), s.out)
	owner, chef, far := x.listen(t, s.client, path), x.listen(t, cook.client, path), x.listen(t, other.client, other.at("/changes"))
	for name, e := range map[string]ear{"pemilik": owner, "koki": chef, "usaha lain": far} {
		if e.status != 200 {
			t.Fatal(name, e.status, e.body)
		}
	}
	for name, c := range map[string]client{"orang usaha lain": other.client, "tanpa akun": {ip: newIP()}, "bagian stok": stock.client} {
		if e := x.listen(t, c, path); e.status == 200 {
			t.Error(name, "bisa mendengar")
		}
	}

	o := s.kitchenOrder(p, "4")
	owner.hears(t, "pesanan masuk ke pemilik", "dapur")
	chef.hears(t, "pesanan masuk ke koki", "dapur")
	far.quiet(t, "usaha lain")
	time.Sleep(time.Second) // lewat dari ReadTimeout dan WriteTimeout server ini
	if w := s.act(cook.client, o, "move", m{"to": "Siapkan"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	owner.hears(t, "koki mulai masak", "dapur")
	chef.hears(t, "tandanya sampai ke koki juga", "dapur")

	// Banyak perubahan berdekatan jadi paling banyak dua tanda.
	var wg sync.WaitGroup
	for range 5 {
		wg.Go(func() {
			s.do("POST", "/kitchen-orders", m{"cart": cart(line(p, 0, "1", nil)), "details": m{"meja": "5"}})
		})
	}
	wg.Wait()
	time.Sleep(1500 * time.Millisecond)
	if n := len(owner.news); n < 1 || n > 3 {
		t.Error("lima perubahan jadi tanda sebanyak", n)
	}
	for len(owner.news) > 0 {
		<-owner.news
	}

	// Yang dibatalkan databasenya tidak pernah terdengar.
	tx, err := admin.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(t.Context(), `UPDATE orders SET version = version + 1 WHERE tenant_id = $1`, s.tenant); err != nil {
		t.Fatal(err)
	}
	owner.quiet(t, "transaksi yang belum jadi")
	_ = tx.Rollback(t.Context())
	owner.quiet(t, "transaksi yang batal")

	// Yang ditolak tidak mengubah apa-apa.
	want(t, "bayar kelebihan", s.act(s.client, s.kitchenOrder(p, "6"), "move", m{"to": "Ngawur"}), 400, "INVALID_INPUT")

	is(t, "sambungan yang ditutup dilepas", func() bool {
		n := x.hub.Seats()
		chef.close()
		for range 80 {
			if x.hub.Seats() == n-1 {
				return true
			}
			time.Sleep(25 * time.Millisecond)
		}
		return false
	}(), true)
}

func TestLiveKitchenScreen(t *testing.T) {
	x := newStation(t)
	s := newShop(t, "kafe", 1).open("0").grown().turnOn("meja")
	p := s.add("Es teh", "gelas", "5000", "50", nil)
	tab, code := tablet(t)
	const path = "/v1/kitchen-screen/changes"
	if e := x.listen(t, tab, path); e.status != 404 {
		t.Error("belum dipasang:", e.status, e.body)
	}
	if e := x.listen(t, client{ip: newIP()}, path); e.status != 404 {
		t.Error("tanpa kunci:", e.status, e.body)
	}
	screen := read[contract.KitchenScreen](t, s.do("POST", "/kitchen-screens", m{"code": code, "name": "Dapur"}))
	e := x.listen(t, tab, path)
	s.kitchenOrder(p, "2")
	e.hears(t, "pesanan sampai ke tablet", "dapur")
	s.screen(tab)
	e.quiet(t, "mengambil isinya tidak memicu tanda lagi")
	if w := s.do("DELETE", "/kitchen-screens/"+screen.Id.String(), nil); w.Code != 204 {
		t.Fatal(w.Code, w.Body)
	}
	e.hears(t, "dicopot langsung terasa", "dapur")
	want(t, "isinya sudah tertutup", tab.do("GET", "/v1/kitchen-screen", ""), 404, "SCREEN_NOT_FOUND")
	if e := x.listen(t, tab, path); e.status != 404 {
		t.Error("tablet yang dicopot masih mendengar:", e.status)
	}
}

// Sambungan pendengar diputus dari database. Layarnya dilepas supaya mengambil ulang, lalu tandanya jalan lagi.
func TestLiveRecovers(t *testing.T) {
	x := newStation(t)
	s, p := newFlowShop(t, "restoran", "M3")
	e := x.listen(t, s.client, s.at("/changes"))
	if n := scalar[int](t, `SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE query LIKE 'LISTEN%' AND usename = 'bantu_app'`); n != 1 {
		t.Fatal("sambungan pendengarnya harus satu per server:", n)
	}
	select {
	case _, ok := <-e.news:
		is(t, "aliran lama ditutup", ok, false)
	case <-time.After(3 * time.Second):
		t.Fatal("aliran lama masih dibiarkan")
	}
	x.wait(t, func() bool { e = x.listen(t, s.client, s.at("/changes")); return e.status == 200 })
	s.kitchenOrder(p, "1")
	e.hears(t, "sesudah pulih", "dapur")
}

// Banyak layar yang diam tidak memegang sambungan database dan tidak menghabiskan antrean permintaan.
func TestLiveManyScreens(t *testing.T) {
	x := newStation(t)
	s, p := newFlowShop(t, "restoran", "M3")
	for i := range 7 {
		e := x.listen(t, s.client, s.at("/changes"))
		if (i < 6) != (e.status == 200) {
			t.Errorf("layar ke-%d satu orang: %d", i+1, e.status)
		}
	}
	place, heard := live.Place{Tenant: s.tenant, Outlet: s.out}, make(chan struct{}, 400)
	for i := range 400 {
		seat, err := x.hub.Join(place, "orang"+uuid.NewString(), func(string) bool { return true })
		if err != nil {
			t.Fatal(i, err)
		}
		defer seat.Leave()
		go func() { <-seat.Bell; heard <- struct{}{} }()
	}
	if n := x.d.Conns(); n > x.d.MaxConns() {
		t.Error("sambungan database ikut naik:", n)
	}
	start := time.Now()
	s.kitchenOrder(p, "1")
	for range 400 {
		select {
		case <-heard:
		case <-time.After(2 * time.Second):
			t.Fatal("ada layar yang tidak dikabari")
		}
	}
	t.Log("400 layar dikabari dalam", time.Since(start))
	r, err := http.Get(x.url + "/readyz")
	if err != nil || r.StatusCode != 204 {
		t.Error("server tidak melayani yang lain:", err)
	}
	x.hub.Close()
	if n := x.hub.Seats(); n != 0 {
		t.Error("server berhenti tapi masih memegang", n)
	}
}
