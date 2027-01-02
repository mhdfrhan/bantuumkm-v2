package orders

import (
	"context"
	"errors"
	"slices"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

const (
	kitchen  = "dapur"
	takeaway = "Bungkus"
	noSeat   = "Tanpa meja"
	table    = "meja"
)

// ticket adalah pesanan dapur baru. Dapurnya langsung dapat, jadi tahap mencatatnya sudah lewat.
// Yang sudah dibayar di kasir tidak membawa tambahan, karena layanan dan pajaknya sudah ada di notanya.
func (s Service) ticket(ctx context.Context, p *workspace.Place, b *sales.Bill, details *map[string]string, way *catalog.Flow, charges money.Charges) (*work, error) {
	w, err := s.blank(p, kitchen)
	if err != nil {
		return nil, err
	}
	w.bill = b
	w.o = dbgen.ListOrdersRow{ID: uuid.New(), Module: kitchen, Stage: w.path[1], Title: workspace.Cut(b.Summary(), 2000), CreatedAt: time.Now(), Charges: charges}
	w.use(way)
	if details != nil {
		f := workspace.Form{}
		w.details = w.readDetails(f, *details)
		if err := f.Err(); err != nil {
			return nil, err
		}
		// Dapur yang sedang dijeda tidak boleh menahan nota yang uangnya sudah diterima.
		if err := w.place(ctx); err != nil && !closed(err) {
			return nil, err
		}
	}
	f := workspace.Form{}
	w.demand(f)
	if err := f.Err(); err != nil {
		return nil, err
	}
	name := takeaway
	if at := w.details[table]; at != "" {
		name = workspace.Cut(at, 80)
	} else if way != nil && slices.Contains(way.Modules, table) {
		name = noSeat // nomor mejanya boleh kosong, jadi belum tentu dibawa pulang
	}
	w.o.CustomerName, w.o.Customer = &name, name
	return w, w.recount()
}

// closed berarti dapurnya sedang dijeda. Notanya tetap harus jadi, karena uangnya sudah diterima.
func closed(err error) bool {
	return errors.Is(err, industry.ErrPaused) || errors.Is(err, industry.ErrUpdating) || errors.Is(err, industry.ErrBusy)
}

// Sold mengirim isi nota kasir ke dapur. Uang dan stoknya sudah selesai di notanya, jadi di sini cuma dimasak.
func (s Service) Sold(ctx context.Context, p *workspace.Place, sale uuid.UUID, b *sales.Bill, details *map[string]string, way *catalog.Flow) error {
	if (way != nil && way.Board != kitchen) || (way == nil && len(p.Flows()) > 0) {
		return nil // cara ini beres di kasir
	}
	if _, ok := s.Rooms.Flow(p.Outlet.GroupID, kitchen); !ok || !p.On(kitchen) {
		return nil
	}
	w, err := s.ticket(ctx, p, b, details, way, money.Charges{})
	if err != nil {
		return err
	}
	number, err := p.FindSaleNumber(ctx, dbgen.FindSaleNumberParams{TenantID: p.Tenant, ID: sale})
	if err != nil {
		return err
	}
	w.o.Number, w.o.SaleID, w.o.Paid = number, &sale, w.o.Total
	if err := w.insert(ctx, ""); err != nil {
		return err
	}
	if err := w.keep(ctx, nil); err != nil && !closed(err) {
		return err
	}
	return w.save(ctx)
}

// Refunded menutup tiketnya kalau seluruh isi notanya dikembalikan, supaya dapur tidak memasak yang batal.
func (s Service) Refunded(ctx context.Context, p *workspace.Place, sale uuid.UUID, reason string) error {
	id, err := p.FindOrderOfSale(ctx, dbgen.FindOrderOfSaleParams{TenantID: p.Tenant, SaleID: sale})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	lines, err := p.LoadSaleLines(ctx, dbgen.LoadSaleLinesParams{TenantID: p.Tenant, Ids: []uuid.UUID{sale}})
	if err != nil || slices.ContainsFunc(lines, func(l dbgen.LoadSaleLinesRow) bool { return l.Returned < l.Quantity }) {
		return err
	}
	n, err := p.CloseTicket(ctx, dbgen.CloseTicketParams{TenantID: p.Tenant, ID: id, Actor: p.Me(), Reason: workspace.Cut(reason, 200)})
	return workspace.Changed(n, err)
}

// later membuat tiket yang dibayar belakangan.
func (s Service) later(ctx context.Context, p *workspace.Place, b *sales.Bill, delivery *string, details *map[string]string, way *catalog.Flow) (id uuid.UUID, err error) {
	charges, err := starting(p, kitchen, delivery)
	if err != nil {
		return id, err
	}
	w, err := s.ticket(ctx, p, b, details, way, charges)
	if err != nil {
		return id, err
	}
	if err := w.enough(ctx); err != nil {
		return id, err
	}
	if err := w.insert(ctx, "P"); err != nil {
		return id, err
	}
	if err := w.keep(ctx, nil); err != nil {
		return id, err
	}
	return w.o.ID, w.save(ctx)
}

// Kitchen mencatat pesanan yang dibayar belakangan. Penerima pesanan boleh melakukannya tanpa memegang kasir.
func (s Service) Kitchen(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.KitchenOrderRequest) (out contract.Order, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate, access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		if p.Outlet.GroupID != "fnb" || !p.On(kitchen) {
			return problem.Forbidden
		}
		id, err := workspace.Once(ctx, p, "order.kitchen", key, in, func() (id uuid.UUID, err error) {
			way, err := p.LaterFlow(in.Flow)
			if err != nil {
				return id, err
			}
			b, err := sales.Price(ctx, p, in.Cart, product.Terms{Today: p.Today()})
			if err != nil {
				return id, err
			}
			if err := b.Check(p); err != nil {
				return id, err
			}
			return s.later(ctx, p, b, in.Cart.Delivery, in.Details, way)
		})
		if err != nil {
			return err
		}
		out, err = s.one(ctx, p, id, true)
		return err
	})
	return out, err
}

// AddLines menambah pesanan di meja yang sama. Yang lama tidak dipotong stoknya lagi dan dapur cukup melihat yang baru.
func (s Service) AddLines(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.AddOrderLinesRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "lines", in.Version, in, workspace.Write(access.SalesCreate, access.OrdersCreate), func(ctx context.Context, w *work) error {
		return w.more(ctx, in.Lines)
	})
}

func (w *work) more(ctx context.Context, lines []contract.CartLine) error {
	o := &w.o
	if o.Module != kitchen {
		return problem.Forbidden
	}
	if o.ClosedAt != nil {
		return problem.Rule("ALREADY_DONE", "Pesanan ini udah ditutup.")
	}
	if o.SaleID != nil {
		return problem.Rule("ALREADY_DONE", "Pesanan ini udah dibayar di kasir. Bikin pesanan baru aja buat tambahannya.")
	}
	first := len(w.lines())
	if first+len(lines) > 200 {
		return problem.Field("lines", "Satu pesanan paling banyak 200 baris.")
	}
	terms, err := w.agreed(ctx)
	if err != nil {
		return err
	}
	more, err := sales.Price(ctx, w.p, contract.Cart{Lines: lines}, terms)
	if err != nil {
		return err
	}
	if err := more.Check(w.p); err != nil {
		return err
	}
	if err := w.know(ctx); err != nil {
		return err
	}
	if err := w.bill.Join(more); err != nil {
		return err
	}
	w.units = nil
	if err := w.bill.Insert(ctx, w.p, o.ID, first); err != nil {
		return err
	}
	if err := w.recount(); err != nil {
		return err
	}
	o.Title = workspace.Cut(w.bill.Summary(), 2000)
	if err := w.enough(ctx); err != nil {
		return err
	}
	if err := w.act(ctx, industry.AddLines{First: first, Lines: len(lines)}); err != nil {
		return err
	}
	switch cooking := w.at(w.flow.Taken); {
	case w.at(o.Stage) == cooking:
		return w.take(ctx)
	case w.at(o.Stage) > cooking:
		o.Ticks = make([]string, min(first, 60))
		for i := range o.Ticks {
			o.Ticks[i] = strconv.Itoa(i)
		}
		w.reopen(w.path[1])
		w.note(w.path[1])
	}
	return nil
}

// agreed memakai daftar harga yang sama dengan waktu pesanannya dibuat.
func (w *work) agreed(ctx context.Context) (product.Terms, error) {
	t := product.Terms{Today: w.p.Today()}
	if w.o.PriceGroupID == nil {
		return t, nil
	}
	groups, err := w.p.ListPriceGroups(ctx, w.p.Tenant)
	for _, g := range groups {
		if g.ID != *w.o.PriceGroupID {
			continue
		}
		if g.IsChannel {
			t.Channel = &g.ID
		} else {
			t.Group = &g.ID
		}
	}
	return t, err
}

// toKitchen menambah ke pesanan meja yang belum dibayar, atau membuat yang baru.
func (s Service) toKitchen(ctx context.Context, p *workspace.Place, number int, b *sales.Bill, cart contract.Cart, details *map[string]string, way *catalog.Flow) (*uuid.UUID, error) {
	rows, err := p.ListTableTickets(ctx, dbgen.ListTableTicketsParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		if tableOf(r.TableName) != number {
			continue
		}
		w, err := s.load(ctx, p, r.ID)
		if err != nil {
			return nil, err
		}
		if err := w.more(ctx, cart.Lines); err != nil {
			return nil, err
		}
		return &r.ID, w.save(ctx)
	}
	id, err := s.later(ctx, p, b, nil, details, way)
	return &id, err
}
