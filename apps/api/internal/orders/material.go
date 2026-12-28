package orders

import (
	"context"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

/* Bahan titipan pelanggan. Cuma catatan, jadi tidak pernah menyentuh stok atau modal. */

// titipan membaca daftar bahannya. Yang dipakai, sisa, dan rusak diisi bersamaan, dan jumlahnya harus pas dengan yang diterima.
func titipan(f workspace.Form, in []contract.MaterialInput) []contract.OrderMaterial {
	out, seen := make([]contract.OrderMaterial, len(in)), map[string]bool{}
	if len(in) == 0 || len(in) > 20 {
		f.Wrong("materials", "Catat dulu bahan titipannya.")
	}
	for i, x := range in {
		m := &out[i]
		m.Name, m.Unit, m.Received = f.Text("materials", x.Name, 80, "Isi nama bahannya."), f.Text("materials", x.Unit, 20, "Isi satuannya, misalnya meter."), f.Qty("materials", x.Received, "Isi jumlah yang diterima.")
		if key := strings.ToLower(m.Name); seen[key] {
			f.Wrong("materials", m.Name+" dicatat dua kali.")
		} else {
			seen[key] = true
		}
		used, left, damaged := workspace.Str(x.Used), workspace.Str(x.Left), workspace.Str(x.Damaged)
		if used == "" && left == "" && damaged == "" {
			continue
		}
		part := func(s string) *money.Qty {
			if s == "" {
				s = "0"
			}
			n := f.Count("materials", s, "Isi yang dipakai dan sisanya pakai angka.")
			return &n
		}
		m.Used, m.Left, m.Damaged = part(used), part(left), part(damaged)
		if *m.Used+*m.Left+*m.Damaged != m.Received {
			f.Wrong("materials", "Yang dipakai, sisa, dan rusak buat "+m.Name+" harus pas "+m.Received.Text()+" "+m.Unit+".")
		}
	}
	return out
}

func (s Service) Materials(ctx context.Context, c workspace.Caller, at workspace.At, id, key uuid.UUID, in contract.OrderMaterialsRequest) (contract.Order, error) {
	return s.change(ctx, c, at, id, key, "materials", in.Version, in, workspace.Write(access.OrdersProcess), func(ctx context.Context, w *work) error {
		o := &w.o
		if err := w.may(access.Own); err != nil {
			return err
		}
		if w.way == nil || !w.way.Entrusted {
			return problem.Forbidden
		}
		if o.CancelledAt != nil {
			return cancelled
		}
		if o.ClosedAt != nil {
			return problem.Rule("ALREADY_DONE", "Yang udah selesai nggak bisa diubah.")
		}
		f := workspace.Form{}
		next := titipan(f, in.Materials)
		if err := f.Err(); err != nil {
			return err
		}
		was := o.Materials
		o.Materials = next
		return w.p.Log(ctx, "order.materials", id, map[string]any{"materials": was}, map[string]any{"number": o.Number, "materials": next})
	})
}

// accounted menahan pesanannya sampai semua bahan titipannya jelas ke mana.
func (w *work) accounted(to string) error {
	if w.way == nil || !w.way.Entrusted || to != w.last() {
		return nil
	}
	for _, m := range w.o.Materials {
		if m.Used == nil {
			return problem.RuleField("MATERIALS_LEFT", "Catat dulu "+m.Name+" yang dipakai dan sisanya.", "materials", "Belum dihitung sisanya.")
		}
	}
	return nil
}
