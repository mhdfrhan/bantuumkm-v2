// Package hardware mengurus pesanan alat kasir dari pemilik usaha. Harga, kurir, dan jawaban klaim diisi tim, bukan dari sini.
package hardware

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

const (
	maxEach    = 100
	maxWaiting = 20 // pesanan yang belum dibayar
	// SealAddress membedakan segel alamat kirim dari rahasia lain.
	SealAddress = "hardware.address"
)

type device struct {
	Key    string        `json:"id"`
	Name   string        `json:"nama"`
	Fits   []string      `json:"cocok"`
	Price  *money.Rupiah `json:"harga"`
	OnSale bool          `json:"dijual"`
	Months int           `json:"garansi_bulan"`
}

type bundle struct {
	Key    string         `json:"id"`
	Name   string         `json:"nama"`
	Items  map[string]int `json:"isi"`
	Price  *money.Rupiah  `json:"harga"`
	OnSale bool           `json:"dijual"`
}

// devicesOnSale dan bundlesOnSale dibaca dari pengaturan admin. Yang belum ada harganya tetap bisa ditanyakan, yang sudah berharga tapi berhenti dijual tidak.
func devicesOnSale() []device {
	return slices.DeleteFunc(settings.Items[device](settings.Now(), "perangkat"), func(d device) bool { return d.Price != nil && !d.OnSale })
}

func bundlesOnSale() []bundle {
	return slices.DeleteFunc(settings.Items[bundle](settings.Now(), "set"), func(b bundle) bool { return b.Price != nil && !b.OnSale })
}

// Warranty adalah lama garansi satu alat dalam bulan. Yang habis dipakai tidak bergaransi.
func Warranty(key string) int {
	for _, d := range settings.Items[device](settings.Now(), "perangkat") {
		if d.Key == key {
			return d.Months
		}
	}
	return 0
}

type Line struct {
	Name string `json:"name"`
	Qty  int    `json:"qty"`
	Key  string `json:"key,omitempty"`
}

type Service struct {
	DB  *db.DB
	Box *secret.Box
}

type Order struct {
	dbgen.HardwareOrder
	Address    string
	Lines      []Line
	Devices    map[string]int
	History    []dbgen.ListHardwareHistoryRow
	Warranties []dbgen.ListWarrantiesRow
	Claims     []dbgen.ListClaimsRow
}

// Note merangkum isi pesanan buat baris tagihannya.
func Note(h dbgen.HardwareOrder) string {
	var lines []Line
	if json.Unmarshal(h.Lines, &lines) != nil {
		return ""
	}
	var out []string
	for _, l := range lines {
		out = append(out, fmt.Sprintf("%d %s", l.Qty, l.Name))
	}
	return strings.Join(out, ", ")
}

func (s Service) open(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, change bool, fn func(context.Context, *workspace.Space) error) error {
	open := workspace.Open
	if change {
		open = workspace.OpenToChange
	}
	return open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		if _, err := w.Owner(ctx, business); err != nil {
			return err
		}
		return fn(ctx, w)
	})
}

func (s Service) fill(ctx context.Context, w *workspace.Space, rows []dbgen.HardwareOrder) ([]Order, error) {
	out, ids := make([]Order, 0, len(rows)), make([]uuid.UUID, 0, len(rows))
	for _, r := range rows {
		o := Order{HardwareOrder: r}
		address, err := s.Box.Open(SealAddress, r.SealedAddress)
		if err = errors.Join(err, json.Unmarshal(r.Lines, &o.Lines), json.Unmarshal(r.Devices, &o.Devices)); err != nil {
			return nil, err
		}
		o.Address = string(address)
		out, ids = append(out, o), append(ids, r.ID)
	}
	history, err := w.ListHardwareHistory(ctx, dbgen.ListHardwareHistoryParams{TenantID: w.Tenant, Orders: ids})
	if err != nil {
		return nil, err
	}
	warranties, err := w.ListWarranties(ctx, dbgen.ListWarrantiesParams{TenantID: w.Tenant, Orders: ids})
	if err != nil {
		return nil, err
	}
	claims, err := w.ListClaims(ctx, dbgen.ListClaimsParams{TenantID: w.Tenant, Orders: ids})
	if err != nil {
		return nil, err
	}
	for i := range out {
		id := out[i].ID
		out[i].History = slices.DeleteFunc(slices.Clone(history), func(x dbgen.ListHardwareHistoryRow) bool { return x.OrderID != id })
		out[i].Warranties = slices.DeleteFunc(slices.Clone(warranties), func(x dbgen.ListWarrantiesRow) bool { return x.OrderID != id })
		out[i].Claims = slices.DeleteFunc(slices.Clone(claims), func(x dbgen.ListClaimsRow) bool { return x.OrderID != id })
	}
	return out, nil
}

func (s Service) List(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out []Order, err error) {
	err = s.open(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space) error {
		rows, err := w.ListHardwareOrders(ctx, dbgen.ListHardwareOrdersParams{TenantID: tenant, BusinessID: business})
		if err != nil {
			return err
		}
		out, err = s.fill(ctx, w, rows)
		return err
	})
	return out, err
}

func (s Service) one(ctx context.Context, w *workspace.Space, business, id uuid.UUID) (Order, error) {
	r, err := w.FindHardwareOrder(ctx, dbgen.FindHardwareOrderParams{TenantID: w.Tenant, BusinessID: business, ID: id})
	if err != nil {
		return Order{}, err
	}
	all, err := s.fill(ctx, w, []dbgen.HardwareOrder{r})
	if err != nil {
		return Order{}, err
	}
	return all[0], nil
}

type Input struct {
	Bundles, Items map[string]int
	Address, Note  string
	// Sure berarti pemiliknya tahu pasangan alatnya tidak ikut dipesan.
	Sure bool
}

// unpack memecah set jadi isinya dan menolak yang tidak ada di katalog.
func unpack(in Input) (lines []Line, devices map[string]int, ok bool) {
	devices = map[string]int{}
	sets, items := bundlesOnSale(), devicesOnSale()
	fine := func(n int) bool { return n > 0 && n <= maxEach }
	for _, k := range slices.Sorted(maps.Keys(in.Bundles)) {
		i := slices.IndexFunc(sets, func(b bundle) bool { return b.Key == k })
		if i < 0 || !fine(in.Bundles[k]) {
			return nil, nil, false
		}
		lines = append(lines, Line{sets[i].Name, in.Bundles[k], k})
		for d, n := range sets[i].Items {
			devices[d] += n * in.Bundles[k]
		}
	}
	for _, k := range slices.Sorted(maps.Keys(in.Items)) {
		i := slices.IndexFunc(items, func(d device) bool { return d.Key == k })
		if i < 0 || !fine(in.Items[k]) {
			return nil, nil, false
		}
		lines = append(lines, Line{items[i].Name, in.Items[k], k})
		devices[k] += in.Items[k]
	}
	return lines, devices, len(lines) > 0
}

func deviceName(key string) string {
	for _, d := range devicesOnSale() {
		if d.Key == key {
			return d.Name
		}
	}
	return key
}

// lonely mencari alat yang pasangannya tidak ikut dipesan, misalnya kertas 80 mm tanpa printer 80 mm.
func lonely(devices map[string]int) string {
	for _, d := range devicesOnSale() {
		if devices[d.Key] > 0 && len(d.Fits) > 0 && !slices.ContainsFunc(d.Fits, func(k string) bool { return devices[k] > 0 }) {
			names := []string{}
			for _, k := range d.Fits {
				names = append(names, deviceName(k))
			}
			return d.Name + " cuma jalan sama " + strings.Join(names, " atau ") + "."
		}
	}
	return ""
}

func (s Service) Order(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in Input) (out Order, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space) error {
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "hardware.order", Key: key}
		id, _, err := idempotency.Do(ctx, w.Queries, cmd, in, func() (uuid.UUID, error) {
			lines, devices, ok := unpack(in)
			if !ok {
				return uuid.Nil, problem.Field("items", "Pilih alatnya dulu.")
			}
			if m := lonely(devices); m != "" && !in.Sure {
				return uuid.Nil, problem.Field("sure", m)
			}
			address, m := workspace.Text(in.Address, 300, "Tulis alamat lengkapnya, ya.", "Paling panjang 300 huruf.")
			if m == "" && len([]rune(address)) < 10 {
				m = "Tulis alamat lengkapnya, ya."
			}
			if m != "" {
				return uuid.Nil, problem.Field("address", m)
			}
			note, m := workspace.Text(in.Note, 300, "", "Paling panjang 300 huruf.")
			if m != "" {
				return uuid.Nil, problem.Field("note", m)
			}
			n, err := w.CountHardwareOrders(ctx, tenant)
			if err != nil {
				return uuid.Nil, err
			}
			if n.Open >= maxWaiting {
				return uuid.Nil, problem.Rule("NOT_ALLOWED", "Masih banyak pesanan yang belum dibayar. Beresin dulu yang itu, ya.")
			}
			rawLines, err := json.Marshal(lines)
			if err != nil {
				return uuid.Nil, err
			}
			rawDevices, err := json.Marshal(devices)
			if err != nil {
				return uuid.Nil, err
			}
			id, number := uuid.New(), fmt.Sprintf("P-%04d", n.Total+1)
			if err = w.InsertHardwareOrder(ctx, dbgen.InsertHardwareOrderParams{TenantID: tenant, ID: id, BusinessID: business, Number: number, Lines: rawLines, Devices: rawDevices, SealedAddress: s.Box.Seal(SealAddress, []byte(address)), Note: note}); err != nil {
				return uuid.Nil, err
			}
			if err = w.InsertHardwareHistory(ctx, dbgen.InsertHardwareHistoryParams{TenantID: tenant, OrderID: id, Status: "requested"}); err != nil {
				return uuid.Nil, err
			}
			return id, w.Audit(ctx, workspace.Change{Action: "hardware.order", Object: id, Business: &business, After: map[string]any{"number": number}})
		})
		if err != nil {
			return err
		}
		out, err = s.one(ctx, w, business, id)
		return err
	})
	return out, err
}

var steps = map[string]struct {
	to   string
	from []string
}{
	"cancel": {"cancelled", []string{"requested", "quoted"}}, "receive": {"received", []string{"shipped"}}, "test_print": {"done", []string{"received"}},
}

// Act adalah langkah yang boleh dilakukan pemilik. Langkah lain cuma bisa dari tim atau dari kabar bayar.
func (s Service) Act(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, action string) (out Order, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space) error {
		o, err := s.one(ctx, w, business, id)
		if err != nil {
			return err
		}
		step, ok := steps[action]
		if !ok || !slices.Contains(step.from, o.Status) {
			if action == "cancel" {
				return problem.Rule("NOT_ALLOWED", "Pesanannya udah dibayar. Buat batalin, hubungi tim lewat menu Bantuan.")
			}
			return problem.Rule("NOT_ALLOWED", "Pesanannya belum sampai di langkah itu.")
		}
		if action == "cancel" {
			// Uangnya bisa sedang di jalan, jadi tagihannya harus ditutup dulu.
			if _, err := w.FindOpenInvoice(ctx, dbgen.FindOpenInvoiceParams{TenantID: tenant, Lane: "hardware:" + id.String()}); err == nil {
				return problem.Rule("NOT_ALLOWED", "Tagihannya masih kebuka. Batalin dulu tagihannya, baru pesanannya.")
			} else if !workspace.None(err) {
				return err
			}
		}
		if err = workspace.Changed(w.MoveHardwareOrder(ctx, dbgen.MoveHardwareOrderParams{TenantID: tenant, ID: id, Status: step.to, OldStatus: o.Status})); err != nil {
			return err
		}
		if err = w.InsertHardwareHistory(ctx, dbgen.InsertHardwareHistoryParams{TenantID: tenant, OrderID: id, Status: step.to}); err != nil {
			return err
		}
		if step.to == "done" {
			// Garansi mulai dihitung sejak alatnya terbukti jalan.
			for _, d := range slices.Sorted(maps.Keys(o.Devices)) {
				months := Warranty(d)
				if months == 0 {
					continue
				}
				if err = w.InsertWarranty(ctx, dbgen.InsertWarrantyParams{TenantID: tenant, BusinessID: business, OrderID: id, Device: d, Months: int32(months)}); err != nil {
					return err
				}
			}
		}
		if err = w.Audit(ctx, workspace.Change{Action: "hardware." + action, Object: id, Business: &business, After: map[string]any{"number": o.Number}}); err != nil {
			return err
		}
		out, err = s.one(ctx, w, business, id)
		return err
	})
	return out, err
}

func (s Service) Claim(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, key, text string) (out Order, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space) error {
		o, err := s.one(ctx, w, business, id)
		if err != nil {
			return err
		}
		i := slices.IndexFunc(o.Warranties, func(x dbgen.ListWarrantiesRow) bool { return x.Device == key })
		if i < 0 || !o.Warranties[i].Live {
			return problem.Field("device", "Garansinya nggak ada atau udah habis.")
		}
		trouble, m := workspace.Text(text, 500, "Ceritain rusaknya kayak gimana.", "Paling panjang 500 huruf.")
		if m == "" && len([]rune(trouble)) < 10 {
			m = "Ceritain rusaknya kayak gimana."
		}
		if m != "" {
			return problem.Field("problem", m)
		}
		err = w.InsertClaim(ctx, dbgen.InsertClaimParams{TenantID: tenant, OrderID: id, Device: key, Problem: trouble})
		if pg := new(pgconn.PgError); errors.As(err, &pg) && pg.Code == "23505" {
			return problem.Field("device", "Yang ini lagi dicek tim.")
		}
		if err != nil {
			return err
		}
		out, err = s.one(ctx, w, business, id)
		return err
	})
	return out, err
}
