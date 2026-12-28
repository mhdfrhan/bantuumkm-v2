package billing

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/support"
	"bantuumkm/api/internal/workspace"
)

/* Paket Khusus: uang bulan pertama jadi titipan, dan bulannya baru dihitung waktu modulnya jalan. */

// titipan berarti uangnya sudah masuk tapi modulnya belum jalan. Itu utang, bukan pemasukan.
func (r *receipt) titipan() bool { return Deposit(r.i) }

func Deposit(i dbgen.BillingInvoice) bool {
	return i.Kind == "custom" && i.PaidAt != nil && i.AppliedAt == nil && i.HeldReason == nil
}

// StepOffer adalah langkah pemilik sesudah menjawab tawarannya: udah pas, belum pas, atau batal sebelum bayar.
func (s Service) StepOffer(ctx context.Context, c workspace.Caller, tenant, business, ticket uuid.UUID, action, note string) (out support.Ticket, err error) {
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, b workspace.Business) error {
		if w.Plan.Closing != nil {
			return problem.Closing
		}
		t, err := support.One(ctx, w, business, ticket)
		if err != nil {
			return err
		}
		if t.Offer == nil {
			return pgx.ErrNoRows
		}
		k := *t.Offer
		passed := problem.Rule("NOT_ALLOWED", "Langkah ini udah nggak bisa dipakai. Muat ulang dulu, ya.")
		move := func(to, text string) error {
			if err := workspace.Changed(w.SetOfferStatus(ctx, dbgen.SetOfferStatusParams{TenantID: tenant, TicketID: ticket, Status: to, OldStatus: k.Status})); err != nil {
				return err
			}
			return support.Write(ctx, w, ticket, text, "working")
		}
		switch action {
		case "cancel":
			if k.Status != "awaiting" {
				return passed
			}
			// Uangnya bisa sedang di jalan, jadi tagihannya harus ditutup dulu.
			if i, err := w.FindOpenInvoice(ctx, dbgen.FindOpenInvoiceParams{TenantID: tenant, Lane: "plan"}); err == nil && i.Kind == "custom" {
				return problem.Rule("NOT_ALLOWED", "Tagihannya masih kebuka. Batalin dulu tagihannya, baru tawarannya.")
			} else if err != nil && !workspace.None(err) {
				return err
			}
			err = move("rejected", "Nggak jadi dulu.")
		case "unfit":
			if k.Status != "trying" {
				return passed
			}
			text, m := workspace.Text(note, 500, "Tulis apa yang belum pas.", "Paling panjang 500 huruf.")
			if m == "" && len([]rune(text)) < 10 {
				m = "Tulis apa yang belum pas, minimal 10 huruf."
			}
			if m != "" {
				return problem.Field("note", m)
			}
			err = move("building", "Belum pas. "+text)
		case "fits":
			if k.Status != "trying" || k.DepositInvoice == nil {
				return passed
			}
			if _, err := w.OpenRefundRequest(ctx, dbgen.OpenRefundRequestParams{TenantID: tenant, InvoiceID: *k.DepositInvoice}); err == nil {
				return problem.Rule("NOT_ALLOWED", "Kamu lagi ngajuin uang balik buat modul ini. Batalin dulu pengajuannya kalau mau lanjut.")
			} else if !workspace.None(err) {
				return err
			}
			if err = support.Write(ctx, w, ticket, "Udah pas.", "done"); err != nil {
				return err
			}
			var st *state
			if st, err = s.load(ctx, w.Queries, tenant, b, w.Plan); err != nil {
				return err
			}
			i, err := w.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: *k.DepositInvoice})
			if err != nil {
				return err
			}
			if err = (&receipt{Service: s, ctx: ctx, tx: w.Tx(), q: w.Queries, i: i, requestID: c.RequestID, now: st.now}).start(st, k); err != nil {
				return err
			}
		default:
			return problem.Field("action", "Pilih langkahnya.")
		}
		if err != nil {
			return err
		}
		out, err = support.One(ctx, w, business, ticket)
		return err
	})
	return out, err
}

// StartOffer dipakai jadwal: masa cobanya lewat tanpa kabar, jadi dianggap pas.
func (t Team) StartOffer(ctx context.Context, tenant, ticket uuid.UUID) error {
	st, _, err := t.enter(ctx, tenant)
	if err != nil {
		return err
	}
	k, err := st.offers(ticket)
	if err != nil || k.Status != "trying" || k.DepositInvoice == nil {
		return err
	}
	i, err := t.Q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: *k.DepositInvoice})
	if err != nil {
		return err
	}
	return (&receipt{Service: t.Service, ctx: ctx, tx: t.Tx, q: t.Q, i: i, requestID: t.RequestID, now: st.now}).start(st, k)
}

// start memasang bulan pertamanya hari ini, memakai uang yang dititip.
func (r *receipt) start(st *state, k dbgen.CustomOffer) error {
	if r.i.Status != "paid" || !r.titipan() {
		return problem.Rule("NOT_ALLOWED", "Uang bulan pertamanya udah nggak ada di titipan. Hubungi tim lewat obrolan ini, ya.")
	}
	n := st.beginCustom(k)
	if err := r.billing(func() error {
		if err := r.install(offer{span: &n}); err != nil {
			return err
		}
		if err := workspace.Changed(r.q.SetOfferStatus(r.ctx, dbgen.SetOfferStatusParams{TenantID: st.tenant, TicketID: k.TicketID, Status: "running", OldStatus: "trying"})); err != nil {
			return err
		}
		return workspace.Changed(r.q.SettleInvoice(r.ctx, dbgen.SettleInvoiceParams{TenantID: st.tenant, ID: r.i.ID, AppliedAt: &r.now}))
	}); err != nil {
		return err
	}
	if err := r.audit("billing.custom_start", map[string]any{"number": r.i.Number, "name": k.Name}); err != nil {
		return err
	}
	return r.q.InsertTicketMessage(r.ctx, dbgen.InsertTicketMessageParams{TenantID: st.tenant, TicketID: k.TicketID, Sender: "system", AuthorName: "BantuUMKM", Body: k.Name + " mulai jalan hari ini. Bulan pertamanya sampai " + st.date(n.end) + "."})
}

// beginCustom menghitung masa pertamanya. Sisa paket lama jadi tambahan hari, jadi tidak ada yang hangus.
func (s *state) beginCustom(k dbgen.CustomOffer) span {
	n := span{price: k.Rent, offer: &k.TicketID, outlets: &k.OutletLimit, staffs: &k.StaffLimit}
	for _, p := range s.cur.Plans() {
		if p.Key == plan.Custom {
			n.version = p.ID
		}
	}
	n.start, n.from, n.anchor = s.today()
	extra := 0
	if s.cur.Status == plan.Trial {
		n.start, n.from, n.anchor = s.after()
	} else {
		var credit money.Rupiah
		credit, n.replace = s.left()
		for _, p := range s.cur.Periods {
			if p.Kind == "paid" && p.Price != nil && *p.Price == 0 && p.EndAt.After(s.now) {
				extra += wholeDays(p.EndAt.Sub(later(p.StartAt, s.now))) // Hari gratis dari tim ikut pindah.
			}
		}
		month := wholeDays(addMonths(n.from, 1, n.anchor, s.zone).Sub(n.from))
		extra += int((int64(credit)*int64(month) + int64(k.Rent) - 1) / int64(k.Rent))
		// Nilainya ikut dicatat, supaya sisa harinya tetap dihitung benar kalau nanti pindah paket lagi.
		n.price += credit
	}
	n.end = addMonths(n.from, 1, n.anchor, s.zone)
	if extra > 0 {
		n.end = n.end.In(s.zone).AddDate(0, 0, extra).UTC()
		n.anchor = s.day(n.end)
	}
	return n
}

// wholeDays membulatkan ke atas, jadi yang diuntungkan pelanggannya.
func wholeDays(d time.Duration) int { return int((d + 24*time.Hour - 1) / (24 * time.Hour)) }

func later(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}
