package customer

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

// Containers adalah daftar wadah titipan. Sebelum pemiliknya mengatur sendiri, dipakai bawaan jenis usahanya.
func Containers(saved []byte, defaults []string) ([]contract.Container, error) {
	out := []contract.Container{}
	if saved != nil {
		return out, json.Unmarshal(saved, &out)
	}
	for _, n := range defaults {
		out = append(out, contract.Container{Name: n, Deposit: "0"})
	}
	return out, nil
}

func (s Service) SetContainers(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.ContainersRequest) error {
	return workspace.OpenToChange(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		if _, err := w.Owner(ctx, business); err != nil {
			return err
		}
		if err := w.NotEnded(); err != nil {
			return err
		}
		const message = "Isi nama yang beda-beda, jaminannya pakai angka."
		f, names := workspace.Form{}, map[string]bool{}
		list := make([]contract.Container, len(in.Containers))
		for i, x := range in.Containers {
			list[i] = contract.Container{Name: f.Text("containers", x.Name, 30, message), Deposit: "0"}
			if x.Deposit != "" {
				list[i].Deposit = f.Money("containers", x.Deposit, message).String()
			}
			if k := strings.ToLower(list[i].Name); names[k] {
				f.Wrong("containers", message)
			} else {
				names[k] = true
			}
		}
		if len(list) > 10 {
			f.Wrong("containers", "Paling banyak 10 wadah.")
		}
		held, err := w.SumContainers(ctx, dbgen.SumContainersParams{TenantID: tenant, BusinessID: business})
		if err != nil {
			return err
		}
		for _, h := range held {
			if !slices.ContainsFunc(list, func(x contract.Container) bool { return x.Name == h.Name }) {
				f.Wrong("containers", h.Name+" masih ada di pelanggan, jadi belum bisa dihapus atau diganti namanya.")
			}
		}
		if err := f.Err(); err != nil {
			return err
		}
		raw, err := json.Marshal(list)
		if err != nil {
			return err
		}
		if err := workspace.Changed(w.SetContainers(ctx, dbgen.SetContainersParams{TenantID: tenant, ID: business, Containers: raw, ExpectedVersion: in.ExpectedVersion})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "business.containers", Object: business, Business: &business, After: map[string]any{"containers": list}})
	})
}

func (s Service) ContainerMoves(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (out contract.ContainerMoveList, err error) {
	out.Items = []contract.ContainerMove{}
	err = s.read(ctx, c, tenant, business, func(ctx context.Context, p *workspace.Place) error {
		if _, err := s.one(ctx, p, id); err != nil {
			return err
		}
		rows, err := p.ListContainerMovements(ctx, dbgen.ListContainerMovementsParams{TenantID: tenant, BusinessID: business, CustomerID: id})
		for _, r := range rows {
			out.Items = append(out.Items, contract.ContainerMove{Id: r.ID, At: r.CreatedAt, Actor: r.Actor, OutletId: r.OutletID, Name: r.Name, Given: int(r.Given), Back: int(r.Back), Lost: int(r.Lost), Deposit: r.Deposit})
		}
		return err
	})
	return out, err
}

// share adalah jaminan yang ikut n wadah. Kalau wadahnya habis, jaminannya juga harus habis.
func share(deposit money.Rupiah, held, n int) (money.Rupiah, error) {
	if n <= 0 || held <= 0 {
		return 0, nil
	}
	if n >= held {
		return deposit, nil
	}
	v, err := money.MulDiv(int64(deposit), int64(n), int64(held))
	return money.Rupiah(v), err
}

func (s Service) Move(ctx context.Context, c workspace.Caller, at workspace.At, key uuid.UUID, in contract.MoveContainersRequest) (out contract.Customer, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate, access.OrdersCreate, access.CustomersWrite), func(ctx context.Context, p *workspace.Place) error {
		_, err := workspace.Once(ctx, p, "container.move", key, in, func() (uuid.UUID, error) { return in.CustomerId, move(ctx, p, in) })
		if err != nil {
			return err
		}
		out, err = s.one(ctx, p, in.CustomerId)
		return err
	})
	return out, err
}

func move(ctx context.Context, p *workspace.Place, in contract.MoveContainersRequest) error {
	who, err := p.LockCustomer(ctx, dbgen.LockCustomerParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: in.CustomerId})
	if errors.Is(err, pgx.ErrNoRows) {
		return access.ErrNotFound
	}
	if err != nil {
		return err
	}
	list, err := Containers(p.Business.Containers, p.Business.Template.Containers())
	if err != nil {
		return err
	}
	f := workspace.Form{}
	if !slices.ContainsFunc(list, func(x contract.Container) bool { return x.Name == in.Name }) {
		f.Wrong("name", "Pilih wadahnya dari daftar.")
	}
	for _, n := range []int{in.Given, in.Back, in.Lost} {
		if n < 0 || n > 9999 {
			f.Wrong("quantity", "Isi pakai angka bulat.")
		}
	}
	if in.Given == 0 && in.Back == 0 && in.Lost == 0 {
		f.Wrong("quantity", "Isi dulu yang keluar atau yang balik.")
	}
	var paid money.Rupiah
	if in.Deposit != "" {
		paid = f.Money("deposit", in.Deposit, "Isi angka aja.")
	}
	if err := f.Err(); err != nil {
		return err
	}
	held, deposit := 0, money.Rupiah(0)
	rows, err := p.SumContainers(ctx, dbgen.SumContainersParams{TenantID: p.Tenant, BusinessID: p.Business.ID, CustomerID: &in.CustomerId})
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.Name == in.Name {
			held, deposit = int(r.Held), r.Deposit
		}
	}
	// Tukar satu lawan satu tidak mengubah titipan dan tidak menagih wadah.
	swap := min(in.Given, in.Back)
	out, back := in.Given-swap, in.Back-swap
	if back+in.Lost > held {
		return problem.Field("quantity", who.Name+" cuma bawa "+strconv.Itoa(held)+" "+strings.ToLower(in.Name)+".")
	}
	if paid > 0 && out == 0 {
		if swap > 0 && back == 0 && in.Lost == 0 {
			return problem.Field("deposit", "Cuma tukar, jadi nggak perlu jaminan.")
		}
		return problem.Field("deposit", "Jaminan cuma diisi kalau wadahnya nambah.")
	}
	returned, err := share(deposit, held, back)
	if err != nil {
		return err
	}
	used, err := share(deposit-returned, held-back, in.Lost)
	if err != nil {
		return err
	}
	if paid+returned+used > 0 {
		method := f.Method("method", string(in.Method))
		if !p.Can(access.CashOperate) {
			f.Wrong("deposit", "Peranmu nggak pegang uang. Minta kasir yang catat.")
		}
		if err := f.Err(); err != nil {
			return err
		}
		// Yang masuk dicatat duluan, supaya laci tidak dikira kurang.
		for _, x := range []struct {
			prefix, kind, summary string
			total                 money.Rupiah
		}{
			{"J", "deposit", "Jaminan " + in.Name + " dari", paid},
			// Wadah yang hilang diganti dari jaminannya. Uangnya baru dihitung masuk di sini.
			{"A", "sale", "Ganti " + strconv.Itoa(in.Lost) + " " + in.Name + " hilang", used},
			{"J", "deposit", "Jaminan " + in.Name + " dipakai", -used},
			{"J", "deposit", "Jaminan " + in.Name + " balik ke", -returned},
		} {
			if x.total == 0 {
				continue
			}
			if _, err := sales.Record(ctx, p, x.prefix, dbgen.InsertSaleParams{Kind: x.kind, Summary: x.summary, Total: x.total, CustomerID: &in.CustomerId}, method); err != nil {
				return err
			}
		}
	}
	id := uuid.New()
	if err := p.InsertContainerMovement(ctx, dbgen.InsertContainerMovementParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: id, CustomerID: in.CustomerId, Name: in.Name, Given: int32(in.Given), Back: int32(in.Back), Lost: int32(in.Lost), Deposit: paid - returned - used, ActorID: p.Me()}); err != nil {
		return err
	}
	if err := p.TouchCustomer(ctx, dbgen.TouchCustomerParams{TenantID: p.Tenant, ID: in.CustomerId}); err != nil {
		return err
	}
	return p.Log(ctx, "container.move", id, nil, map[string]any{"customer": in.CustomerId, "name": in.Name, "given": in.Given, "back": in.Back, "lost": in.Lost, "deposit": paid - returned - used})
}
