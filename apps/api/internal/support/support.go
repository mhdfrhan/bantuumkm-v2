// Package support mengurus obrolan pemilik dengan tim BantuUMKM, termasuk tawaran Paket Khusus dan kabar dari tim.
package support

import (
	"context"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	maxOpen  = 20 // tiket yang belum selesai di satu ruang usaha
	maxDaily = 60 // pesan pelanggan sehari
	maxTitle = 80
	maxBody  = 2000
)

// Categories sama dengan pilihan di layar bantuan.
var Categories = []string{"Kasir dan printer", "Stok dan laporan", "Paket dan tagihan", "Alat kasir", "Cara pakai", "Usul fitur", "Modul khusus"}

type Service struct{ DB *db.DB }

type Ticket struct {
	dbgen.ListTicketsRow
	Messages []dbgen.ListTicketMessagesRow
	Offer    *dbgen.CustomOffer
	Setups   []dbgen.SetupSession
}

func (s Service) open(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, change bool, fn func(context.Context, *workspace.Space, workspace.Business) error) error {
	open := workspace.Open
	if change {
		open = workspace.OpenToChange
	}
	// Tetap terbuka waktu masa paketnya habis, supaya orangnya masih bisa minta tolong.
	return open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Owner(ctx, business)
		if err != nil {
			return err
		}
		return fn(ctx, w, b)
	})
}

func fill(ctx context.Context, w *workspace.Space, rows []dbgen.ListTicketsRow) ([]Ticket, error) {
	out, ids := make([]Ticket, 0, len(rows)), make([]uuid.UUID, 0, len(rows))
	for _, r := range rows {
		out, ids = append(out, Ticket{ListTicketsRow: r}), append(ids, r.ID)
	}
	messages, err := w.ListTicketMessages(ctx, dbgen.ListTicketMessagesParams{TenantID: w.Tenant, Tickets: ids})
	if err != nil {
		return nil, err
	}
	offers, err := w.ListOffers(ctx, dbgen.ListOffersParams{TenantID: w.Tenant, Tickets: ids})
	if err != nil {
		return nil, err
	}
	setups, err := w.ListSetups(ctx, dbgen.ListSetupsParams{TenantID: w.Tenant, Tickets: ids})
	if err != nil {
		return nil, err
	}
	for i := range out {
		for _, x := range setups {
			if x.TicketID == out[i].ID {
				out[i].Setups = append(out[i].Setups, x)
			}
		}
		for _, m := range messages {
			if m.TicketID == out[i].ID {
				out[i].Messages = append(out[i].Messages, m)
			}
		}
		for j := range offers {
			if offers[j].TicketID == out[i].ID {
				out[i].Offer = &offers[j]
			}
		}
	}
	return out, nil
}

func (s Service) List(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out []Ticket, err error) {
	err = s.open(ctx, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		rows, err := w.ListTickets(ctx, dbgen.ListTicketsParams{TenantID: tenant, BusinessID: business})
		if err != nil {
			return err
		}
		out, err = fill(ctx, w, rows)
		return err
	})
	return out, err
}

func one(ctx context.Context, w *workspace.Space, business, id uuid.UUID) (Ticket, error) {
	r, err := w.FindTicket(ctx, dbgen.FindTicketParams{TenantID: w.Tenant, BusinessID: business, ID: id})
	if err != nil {
		return Ticket{}, err
	}
	all, err := fill(ctx, w, []dbgen.ListTicketsRow{dbgen.ListTicketsRow(r)})
	if err != nil {
		return Ticket{}, err
	}
	return all[0], nil
}

func room(ctx context.Context, w *workspace.Space) error {
	n, err := w.CountCustomerMessages(ctx, w.Tenant)
	if err == nil && n >= maxDaily {
		return problem.New(429, "TOO_MANY", "Pesanmu hari ini udah banyak banget. Kami baca dulu semuanya, besok bisa kirim lagi, ya.")
	}
	return err
}

func write(ctx context.Context, w *workspace.Space, ticket uuid.UUID, body string) error {
	return w.InsertTicketMessage(ctx, dbgen.InsertTicketMessageParams{TenantID: w.Tenant, TicketID: ticket, Sender: "customer", AuthorID: &w.Actor.MembershipID, AuthorName: w.Actor.Name, Body: body})
}

func number(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID) (string, error) {
	n, err := q.CountTickets(ctx, tenant)
	return fmt.Sprintf("T-%04d", n+1), err
}

type Input struct {
	Category, Title, Body string
	Urgent                bool `json:",omitempty"`
}

func (s Service) Send(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, in Input) (out Ticket, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "support.send", Key: key}
		id, _, err := idempotency.Do(ctx, w.Queries, cmd, in, func() (uuid.UUID, error) {
			fields := map[string]string{}
			if !slices.Contains(Categories, in.Category) {
				fields["category"] = "Pilih soal apa."
			}
			title, m := workspace.Text(in.Title, maxTitle, "Tulis singkat aja soal apa.", "Paling panjang 80 huruf.")
			if m != "" {
				fields["title"] = m
			}
			body, m := workspace.Text(in.Body, maxBody, "Ceritain sedikit lagi, biar kami ngerti.", "Paling panjang 2.000 huruf.")
			if m == "" && len([]rune(body)) < 10 {
				m = "Ceritain sedikit lagi, biar kami ngerti."
			}
			if m != "" {
				fields["body"] = m
			}
			if err := problem.Input(fields); err != nil {
				return uuid.Nil, err
			}
			if n, err := w.CountOpenTickets(ctx, tenant); err != nil {
				return uuid.Nil, err
			} else if n >= maxOpen {
				return uuid.Nil, problem.Rule("NOT_ALLOWED", "Masih banyak obrolan yang belum selesai. Tutup dulu yang udah beres, ya.")
			}
			if err := room(ctx, w); err != nil {
				return uuid.Nil, err
			}
			no, err := number(ctx, w.Queries, tenant)
			if err != nil {
				return uuid.Nil, err
			}
			id := uuid.New()
			if err := w.InsertTicket(ctx, dbgen.InsertTicketParams{TenantID: tenant, ID: id, BusinessID: business, Number: no, Title: title, Category: in.Category, Important: in.Urgent}); err != nil {
				return uuid.Nil, err
			}
			return id, write(ctx, w, id, body)
		})
		if err != nil {
			return err
		}
		out, err = one(ctx, w, business, id)
		return err
	})
	return out, err
}

func (s Service) Reply(ctx context.Context, c workspace.Caller, tenant, business, ticket, key uuid.UUID, body string) (out Ticket, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		t, err := one(ctx, w, business, ticket)
		if err != nil {
			return err
		}
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "support.reply", Key: key}
		if _, _, err = idempotency.Do(ctx, w.Queries, cmd, []any{ticket, body}, func() (bool, error) {
			text, m := workspace.Text(body, maxBody, "Tulis dulu pesannya.", "Paling panjang 2.000 huruf.")
			if m != "" {
				return false, problem.Field("body", m)
			}
			if err := room(ctx, w); err != nil {
				return false, err
			}
			if err := write(ctx, w, ticket, text); err != nil {
				return false, err
			}
			status := t.Status
			if status != "new" {
				status = "working"
			}
			return true, workspace.Changed(w.TouchTicket(ctx, dbgen.TouchTicketParams{TenantID: tenant, ID: ticket, Status: status}))
		}); err != nil {
			return err
		}
		out, err = one(ctx, w, business, ticket)
		return err
	})
	return out, err
}

func (s Service) Close(ctx context.Context, c workspace.Caller, tenant, business, ticket uuid.UUID) (out Ticket, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		if _, err := one(ctx, w, business, ticket); err != nil {
			return err
		}
		if n, err := w.CountOpenSetups(ctx, dbgen.CountOpenSetupsParams{TenantID: tenant, TicketID: ticket}); err != nil {
			return err
		} else if n > 0 {
			return problem.Rule("NOT_ALLOWED", "Sesinya belum selesai, jadi obrolannya tetap dibuka.")
		}
		if err := workspace.Changed(w.TouchTicket(ctx, dbgen.TouchTicketParams{TenantID: tenant, ID: ticket, Status: "done"})); err != nil {
			return err
		}
		out, err = one(ctx, w, business, ticket)
		return err
	})
	return out, err
}

// Answer mencatat jawaban pemilik atas tawaran Paket Khusus. Belum ada uang yang diminta di sini.
func (s Service) Answer(ctx context.Context, c workspace.Caller, tenant, business, ticket uuid.UUID, agree bool) (out Ticket, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		t, err := one(ctx, w, business, ticket)
		if err != nil {
			return err
		}
		if t.Offer == nil {
			return pgx.ErrNoRows
		}
		to, action, text := "rejected", "support.reject", "Belum cocok sama tawarannya."
		if agree {
			to, action, text = "building", "support.agree", "Setuju. "+t.Offer.Name+", sewanya "+t.Offer.Rent.Text()+" per bulan."
		}
		n, err := w.AnswerOffer(ctx, dbgen.AnswerOfferParams{TenantID: tenant, TicketID: ticket, Status: to})
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Rule("NOT_ALLOWED", "Tawarannya udah dijawab.")
		}
		if err = write(ctx, w, ticket, text); err != nil {
			return err
		}
		if err = workspace.Changed(w.TouchTicket(ctx, dbgen.TouchTicketParams{TenantID: tenant, ID: ticket, Status: "working"})); err != nil {
			return err
		}
		if err = w.Audit(ctx, workspace.Change{Action: action, Object: ticket, Business: &business, After: map[string]any{"name": t.Offer.Name, "total": t.Offer.Rent}}); err != nil {
			return err
		}
		out, err = one(ctx, w, business, ticket)
		return err
	})
	return out, err
}

// System membuka tiket dari sistem, misalnya pembayaran yang harus diperiksa tim. Dipanggil di transaksi yang sama dengan kejadiannya.
func System(ctx context.Context, q *dbgen.Queries, tenant, business uuid.UUID, invoice *uuid.UUID, category, title, body string) (uuid.UUID, error) {
	no, err := number(ctx, q, tenant)
	if err != nil {
		return uuid.Nil, err
	}
	id := uuid.New()
	if err = q.InsertTicket(ctx, dbgen.InsertTicketParams{TenantID: tenant, ID: id, BusinessID: business, Number: no, Title: title, Category: category, InvoiceID: invoice}); err != nil {
		return uuid.Nil, err
	}
	return id, q.InsertTicketMessage(ctx, dbgen.InsertTicketMessageParams{TenantID: tenant, TicketID: id, Sender: "system", AuthorName: "BantuUMKM", Body: body})
}

type Notice struct {
	ID          string
	Title, Body string
	Important   bool
}

// Notices adalah kabar di halaman depan pemilik: yang harus dibereskan lebih dulu, baru pengumuman dari tim.
func (s Service) Notices(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out []Notice, err error) {
	out = []Notice{}
	err = workspace.Open(ctx, s.DB, c, tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil || !w.Actor.Owner() {
			return err // Karyawan tidak pernah melihat soal paket dan tagihan.
		}
		if out, err = quota(ctx, w); err != nil {
			return err
		}
		soon, err := ending(ctx, w, business)
		if err != nil {
			return err
		}
		out = append(out, soon...)
		setups, err := w.WaitingSetups(ctx, dbgen.WaitingSetupsParams{TenantID: tenant, BusinessID: business})
		if err != nil {
			return err
		}
		for _, x := range setups {
			title, body := "Pilih jadwal bantuanmu", "Tim kami siap bantu ngatur usahamu. Pilih waktunya di menu Bantuan."
			switch x.Status {
			case "checking":
				title, body = "Bantuannya udah beres?", "Cek dulu hasilnya, terus jawab di menu Bantuan."
			case "set":
				title, body = "Sesi bantuanmu sebentar lagi", When(*x.StartsAt)+". Siapin HP atau laptopmu, ya."
			}
			out = append(out, Notice{"setup-" + x.ID.String(), title, body, x.Status == "set"})
		}
		rows, err := w.ListAnnouncements(ctx, b.GroupID)
		for _, r := range rows {
			out = append(out, Notice{r.ID.String(), r.Title, r.Body, r.Important})
		}
		return err
	})
	return out, err
}

func quota(ctx context.Context, w *workspace.Space) (out []Notice, err error) {
	out = []Notice{}
	if w.Plan.Status == plan.ReadOnly {
		return out, nil // Sudah ada kabar masa habis di atas halaman.
	}
	staff, err := w.CountActiveStaff(ctx, w.Tenant)
	if err != nil {
		return nil, err
	}
	if n := staff - int64(w.Plan.StaffLimit); n > 0 {
		out = append(out, Notice{"quota-staff", fmt.Sprintf("Karyawanmu kelebihan %d orang", n), fmt.Sprintf("Jatahmu sekarang %d karyawan. Yang paling baru belum bisa nyatet dulu. Nonaktifin yang udah nggak kerja, atau tambah jatahnya.", w.Plan.StaffLimit), true})
	}
	outlets, err := w.CountOpenOutlets(ctx, w.Tenant)
	if err != nil {
		return nil, err
	}
	if n := outlets - int64(w.Plan.OutletLimit); n > 0 {
		out = append(out, Notice{"quota-outlet", fmt.Sprintf("Cabangmu kelebihan %d", n), fmt.Sprintf("Paket %s buat %d cabang. Yang paling baru belum bisa nyatet dulu. Istirahatin cabang yang nggak dipakai, atau naik paket.", w.Plan.Name, w.Plan.OutletLimit), true})
	}
	return out, nil
}

// ending mengingatkan fitur yang mau habis, cuma yang pengingatnya dinyalakan.
func ending(ctx context.Context, w *workspace.Space, business uuid.UUID) (out []Notice, err error) {
	rows, err := w.ListGrants(ctx, dbgen.ListGrantsParams{TenantID: w.Tenant, BusinessID: business})
	if err != nil {
		return nil, err
	}
	names, err := w.ListAddonVersions(ctx)
	if err != nil {
		return nil, err
	}
	for _, g := range rows {
		left := time.Until(g.EndAt)
		if !g.Remind || g.Periods == 0 || left <= 0 || left > 3*24*time.Hour {
			continue
		}
		i := slices.IndexFunc(names, func(a dbgen.ListAddonVersionsRow) bool { return a.Sku == g.Sku })
		out = append(out, Notice{"addon-" + g.ID.String(), names[i].Name + " mau habis", fmt.Sprintf("Tinggal %d hari lagi. Perpanjang di menu Fitur tambahan kalau masih mau dipakai.", int((left+24*time.Hour-1)/(24*time.Hour))), false})
	}
	return out, nil
}
