package orders

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"math/big"
	"net/netip"
	"slices"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Layar dapur adalah tablet tanpa akun. Kodenya tampil di tablet dan dimasukkan pemilik, jadi menebak kode orang
// cuma memasang tablet itu ke dapur sendiri. Tabletnya memegang kunci acak yang cuma berlaku untuk jalur di berkas ini.
const (
	screenPlan  = "layar_dapur"
	screenCode  = "screen.code"
	codeAge     = 10 * time.Minute
	maxScreens  = 5
	screenPages = 4
)

// screenSteps adalah tahap yang boleh disentuh layar. Mengantar dan menutup tetap lewat orang yang masuk akun.
var screenSteps = []string{"Konfirmasi", "Siapkan", "Siap disajikan"}

var noScreen = problem.New(404, "SCREEN_NOT_FOUND", "Layar ini belum dipasang, atau udah dicabut pemiliknya.")

type Guard interface {
	Attempt(ctx context.Context, purpose, account string, ip netip.Addr) (func(context.Context, *dbgen.Queries) error, error)
}

/* Tablet */

// AskCode memberi tablet kunci baru dan kode yang ditampilkan di layarnya.
func (s Service) AskCode(ctx context.Context, ip netip.Addr) (key identity.Token, out contract.ScreenCode, err error) {
	if _, err = s.Guard.Attempt(ctx, "screen_ask", "", ip); err != nil {
		return key, out, err
	}
	key, out.ExpiresAt = identity.NewToken(), time.Now().Add(codeAge)
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if err := q.DropStaleScreenKeys(ctx); err != nil {
			return err
		}
		for range 20 {
			n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
			if err != nil {
				return err
			}
			out.Code = fmt.Sprintf("%06d", n)
			done, err := q.InsertScreenKey(ctx, dbgen.InsertScreenKeyParams{TokenHash: key.Hash(), CodeHash: s.Box.Fingerprint(screenCode, out.Code), Until: out.ExpiresAt})
			if err != nil || done == 1 {
				return err
			}
		}
		return errors.New("kode layar dapur habis")
	})
	return key, out, err
}

type screen struct {
	dbgen.FindScreenRow
	workspace.Caller
	workspace.At
}

// screen mencari tabletnya. Kosong tanpa galat berarti kodenya belum dimasukkan pemilik.
func (s Service) screen(ctx context.Context, key identity.Token, c workspace.Caller) (*screen, error) {
	if key == "" {
		return nil, noScreen
	}
	var k dbgen.FindScreenKeyRow
	err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		k, err = q.FindScreenKey(ctx, key.Hash())
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, noScreen
	}
	if err != nil || k.TenantID == nil {
		return nil, err
	}
	x := &screen{Caller: c}
	err = s.DB.Public(ctx, *k.TenantID, func(q *dbgen.Queries) (err error) {
		if x.FindScreenRow, err = q.FindScreen(ctx, dbgen.FindScreenParams{TenantID: *k.TenantID, ID: *k.ScreenID}); err != nil {
			return err
		}
		return q.SeeScreen(ctx, dbgen.SeeScreenParams{TenantID: *k.TenantID, ID: *k.ScreenID})
	})
	if errors.Is(err, pgx.ErrNoRows) || err == nil && x.UserID == nil {
		return nil, noScreen
	}
	if err != nil {
		return nil, err
	}
	// Tabletnya memakai izin orang yang memasangnya. Begitu orang itu bukan pemilik lagi, layarnya ikut berhenti.
	x.Caller.User, x.At = *x.UserID, workspace.At{Tenant: *k.TenantID, Business: x.BusinessID, Outlet: x.OutletID}
	return x, nil
}

func screenOpen(p *workspace.Place) error {
	if !p.IsOwner() || !p.On(kitchen) || p.Plan.Closing != nil {
		return noScreen
	}
	if x := p.Plan.Locked(screenPlan, p.Business.Template); x != nil {
		return plan.NeedsPlan(x)
	}
	return nil
}

func gone(err error) error {
	if errors.Is(err, access.ErrNotFound) || errors.Is(err, problem.Forbidden) {
		return noScreen
	}
	return err
}

func (s Service) Screen(ctx context.Context, key identity.Token, c workspace.Caller) (out contract.ScreenState, err error) {
	out.Categories, out.Tickets = []string{}, []contract.ScreenTicket{}
	x, err := s.screen(ctx, key, c)
	if err != nil || x == nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, x.Caller, x.At, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		if err := screenOpen(p); err != nil {
			return err
		}
		out.Ready, out.Name, out.Business, out.Outlet, out.Timezone = true, x.Name, p.Business.Name, p.Outlet.Name, p.Outlet.Timezone
		if out.Categories, err = p.ListCategories(ctx, dbgen.ListCategoriesParams{TenantID: p.Tenant, OutletID: p.Outlet.ID}); err != nil {
			return err
		}
		module, open := kitchen, true
		page, _ := workspace.ParsePage(nil)
		for range screenPages {
			rows, err := p.ListOrders(ctx, dbgen.ListOrdersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, Module: &module, Open: &open, Before: page.Before, BeforeID: page.ID, Size: pageSize})
			if err != nil {
				return err
			}
			more := len(rows) == pageSize
			if more {
				page.Before, page.ID = rows[pageSize-1].CreatedAt, rows[pageSize-1].ID
			}
			rows = slices.DeleteFunc(rows, func(r dbgen.ListOrdersRow) bool {
				return !slices.Contains(screenSteps, r.Stage) || r.CancelledAt != nil
			})
			got, err := s.tickets(ctx, p, rows)
			if err != nil {
				return err
			}
			if out.Tickets = append(out.Tickets, got...); !more {
				break
			}
		}
		return nil
	})
	return out, gone(err)
}

// tickets menyebut satu-satu yang boleh keluar. Harga, pelanggan, dan alamat tidak pernah disalin ke sini.
func (s Service) tickets(ctx context.Context, p *workspace.Place, rows []dbgen.ListOrdersRow) ([]contract.ScreenTicket, error) {
	all, err := s.view(ctx, p, rows, false)
	if err != nil {
		return nil, err
	}
	ids := []uuid.UUID{}
	for _, o := range all {
		for _, l := range o.Lines {
			ids = append(ids, l.ProductId)
		}
	}
	found, err := p.ListCategoriesOf(ctx, dbgen.ListCategoriesOfParams{TenantID: p.Tenant, Ids: ids})
	if err != nil {
		return nil, err
	}
	category := map[uuid.UUID]*string{}
	for _, r := range found {
		category[r.ID] = r.Category
	}
	out := make([]contract.ScreenTicket, len(all))
	for i, o := range all {
		t := contract.ScreenTicket{Id: o.Id, Number: o.Number, Stage: o.Stage, Flow: o.Flow, Details: map[string]string{}, Ticks: o.Ticks, Lines: []contract.ScreenLine{}, CreatedAt: o.CreatedAt, Version: o.Version}
		for _, k := range []string{table, "area_meja", appNumber} {
			if v := o.Details[k]; v != "" {
				t.Details[k] = v
			}
		}
		for _, x := range o.Trail {
			if x.Stage == screenSteps[0] {
				t.QueuedAt = &x.At
			}
		}
		for _, l := range o.Lines {
			t.Lines = append(t.Lines, contract.ScreenLine{Name: l.Name, Quantity: l.Quantity, Unit: l.Unit, Note: l.Note, Category: category[l.ProductId]})
		}
		out[i] = t
	}
	return out, nil
}

// UpdateTicket memindah satu tahap atau mencentang isinya. Selain itu layar tidak bisa mengubah apa-apa.
func (s Service) UpdateTicket(ctx context.Context, key identity.Token, c workspace.Caller, in contract.UpdateScreenTicketRequest) (out contract.ScreenTicket, err error) {
	if (in.To == nil) == (in.Ticks == nil) || in.To != nil && !slices.Contains(screenSteps, *in.To) {
		return out, problem.Field("to", "Tahap ini nggak bisa dari layar dapur.")
	}
	x, err := s.screen(ctx, key, c)
	if err != nil {
		return out, err
	}
	if x == nil {
		return out, noScreen
	}
	_, err = s.change(ctx, x.Caller, x.At, in.OrderId, uuid.New(), "screen", in.Version, in, workspace.Write(access.OrdersProcess), func(ctx context.Context, w *work) error {
		if err := screenOpen(w.p); err != nil {
			return err
		}
		if w.o.Module != kitchen || !slices.Contains(screenSteps, w.o.Stage) {
			return access.ErrNotFound
		}
		if w.o.CancelledAt != nil {
			return cancelled
		}
		if err := w.know(ctx); err != nil {
			return err
		}
		if in.Ticks != nil {
			for _, t := range *in.Ticks {
				if n, err := strconv.Atoi(t); err != nil || n < 0 || n >= len(w.lines()) || strconv.Itoa(n) != t {
					return problem.Field("ticks", "Isinya udah berubah. Muat ulang dulu.")
				}
			}
			w.o.Ticks = tidy(*in.Ticks)
			return nil
		}
		return w.step(ctx, *in.To)
	})
	if err != nil {
		return out, gone(err)
	}
	err = workspace.OpenOutlet(ctx, s.DB, x.Caller, x.At, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		r, err := s.row(ctx, p, in.OrderId)
		if err != nil {
			return err
		}
		all, err := s.tickets(ctx, p, []dbgen.ListOrdersRow{r})
		if err == nil {
			out = all[0]
		}
		return err
	})
	return out, gone(err)
}

/* Pemilik */

func (s Service) Screens(ctx context.Context, c workspace.Caller, at workspace.At) (out contract.KitchenScreens, err error) {
	out.Items = []contract.KitchenScreen{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OutletManage), func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListScreens(ctx, dbgen.ListScreensParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		for _, r := range rows {
			out.Items = append(out.Items, contract.KitchenScreen{Id: r.ID, Name: r.Name, CreatedAt: r.CreatedAt, LastSeenAt: r.LastSeenAt})
		}
		return err
	})
	return out, err
}

func (s Service) AddScreen(ctx context.Context, c workspace.Caller, at workspace.At, ip netip.Addr, in contract.AddKitchenScreenRequest) (out contract.KitchenScreen, err error) {
	f := workspace.Form{}
	out.Name = f.Text("name", in.Name, 40, "Kasih nama, misalnya: Dapur depan.")
	code := digits(in.Code)
	if len(code) != 6 {
		f.Wrong("code", "Isi 6 angka yang tampil di tabletnya.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	succeed, err := s.Guard.Attempt(ctx, "screen_code", c.User.String(), ip)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OutletManage), func(ctx context.Context, p *workspace.Place) error {
		if !p.On(kitchen) {
			return problem.Forbidden
		}
		if err := screenOpen(p); err != nil {
			return err
		}
		have, err := p.ListScreens(ctx, dbgen.ListScreensParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
		if err != nil {
			return err
		}
		if len(have) >= maxScreens {
			return problem.Rule("TOO_MANY", "Satu cabang paling banyak 5 layar. Cabut dulu yang nggak dipakai.")
		}
		out.Id = uuid.New()
		n, err := p.ClaimScreenKey(ctx, dbgen.ClaimScreenKeyParams{TenantID: p.Tenant, ScreenID: out.Id, CodeHash: s.Box.Fingerprint(screenCode, code)})
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Field("code", "Kodenya nggak cocok atau udah lewat 10 menit. Lihat lagi di tabletnya.")
		}
		if out.CreatedAt, err = p.InsertScreen(ctx, dbgen.InsertScreenParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: out.Id, Name: out.Name, CreatedBy: p.Me()}); err != nil {
			return err
		}
		if err := succeed(ctx, p.Queries); err != nil {
			return err
		}
		return p.Log(ctx, "screen.add", out.Id, nil, map[string]any{"name": out.Name})
	})
	return out, err
}

func (s Service) RemoveScreen(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OutletManage), func(ctx context.Context, p *workspace.Place) error {
		name, err := p.RemoveScreen(ctx, dbgen.RemoveScreenParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		if err != nil {
			return err
		}
		if err := p.DropScreenKey(ctx, dbgen.DropScreenKeyParams{TenantID: p.Tenant, ScreenID: id}); err != nil {
			return err
		}
		return p.Log(ctx, "screen.remove", id, map[string]any{"name": name}, nil)
	})
}

func digits(s string) string {
	out := []rune{}
	for _, r := range s {
		if r >= '0' && r <= '9' {
			out = append(out, r)
		}
	}
	return string(out)
}
