package support

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Sesi Bantuan atur usaha. Langkah timnya ada di internal/backoffice.
const (
	SetupSKU     = "setup"
	setupChoices = 3
	setupAhead   = 14 * 24 * time.Hour
	setupLead    = 12 * time.Hour
	// Late: lewat dari ini dan timnya belum mulai, pelanggan boleh memilih jadwal lagi atau minta uangnya balik.
	Late = 15 * time.Minute
	// Silent: tim boleh menutup sesi yang tidak dijawab pelanggan selama ini.
	Silent = 7 * 24 * time.Hour
)

// SetupSteps sama dengan LANGKAH_ATUR di packages/data/src/atur-usaha.ts.
var SetupSteps = []string{"usaha", "barang", "stok", "bayar", "karyawan", "nota", "jualan", "laporan"}

// jakarta tidak pernah berganti jam, jadi tidak perlu daftar zona waktu.
var jakarta = time.FixedZone("WIB", 7*60*60)

var days = []string{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"}

func When(t time.Time) string {
	t = t.In(jakarta)
	return fmt.Sprintf("%s %s jam %s WIB", days[t.Weekday()], t.Format("02/01"), t.Format("15.04"))
}

func Day(t time.Time) string {
	t = t.In(jakarta)
	return days[t.Weekday()] + " " + t.Format("02/01")
}

func whens(times []time.Time) (out string) {
	for _, t := range times {
		out += "\n" + When(t)
	}
	return out
}

// CheckTimes memeriksa jam kerja tim, jarak, dan yang kembar. Hasilnya urut.
func CheckTimes(times []time.Time, now time.Time, lead time.Duration) ([]time.Time, string) {
	out := slices.Clone(times)
	slices.SortFunc(out, time.Time.Compare)
	for i, t := range out {
		x := t.In(jakarta)
		switch {
		case x.Weekday() == time.Sunday || x.Hour() < 9 || x.Hour() > 17 || !t.Equal(t.Truncate(time.Hour)):
			return nil, "Pilih Senin sampai Sabtu, jam 09.00 sampai 17.00 WIB."
		case t.Before(now.Add(lead)):
			return nil, "Waktunya terlalu mepet. Pilih yang lebih lama lagi."
		case t.After(now.Add(setupAhead)):
			return nil, "Paling jauh 14 hari lagi."
		case i > 0 && t.Equal(out[i-1]):
			return nil, "Waktunya harus beda-beda."
		}
	}
	return out, ""
}

// Busy: orang timnya sudah punya sesi lain di jam itu.
func Busy(err error) bool {
	pg := new(pgconn.PgError)
	return errors.As(err, &pg) && pg.Code == "23505" && pg.ConstraintName == "setup_sessions_busy_idx"
}

type Step struct {
	Session uuid.UUID
	Action  string
	Times   []time.Time
	Note    string
	Version int32
}

// Setup menjalankan satu langkah pelanggan. Yang menjalankan sesinya cuma tim, dan database ikut menolaknya dari sini.
func (s Service) Setup(ctx context.Context, c workspace.Caller, tenant, business, ticket uuid.UUID, in Step) (out Ticket, err error) {
	err = s.open(ctx, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		t, err := one(ctx, w, business, ticket)
		if err != nil {
			return err
		}
		i := slices.IndexFunc(t.Setups, func(x dbgen.SetupSession) bool { return x.ID == in.Session })
		if i < 0 {
			return pgx.ErrNoRows
		}
		x := t.Setups[i]
		if x.Version != in.Version {
			return problem.Conflict
		}
		if slices.ContainsFunc(t.Setups[:i], func(p dbgen.SetupSession) bool { return p.Status != "done" && p.Status != "cancelled" }) {
			return problem.Rule("NOT_ALLOWED", "Selesaiin dulu sesi yang sebelumnya, ya.")
		}
		if err := room(ctx, w); err != nil {
			return err
		}
		status, important, text, err := customerStep(&x, in, time.Now())
		if err != nil {
			return err
		}
		n, err := w.CustomerSetup(ctx, dbgen.CustomerSetupParams{TenantID: tenant, ID: x.ID, Version: x.Version, Status: x.Status, Options: x.Options, StartsAt: x.StartsAt, Moved: x.Moved, Again: x.Again, RefundAt: x.RefundAt})
		if Busy(err) {
			return problem.Rule("NOT_ALLOWED", "Jam itu barusan keisi. Pilih yang lain, ya.")
		}
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Conflict
		}
		if in.Action == "refund" {
			if err := askBack(ctx, w, x); err != nil {
				return err
			}
		}
		if err := write(ctx, w, ticket, text); err != nil {
			return err
		}
		if status == "done" {
			if left, err := w.CountOpenSetups(ctx, dbgen.CountOpenSetupsParams{TenantID: tenant, TicketID: ticket}); err != nil {
				return err
			} else if left > 0 {
				status = "waiting"
			}
		}
		if err := w.MarkTicket(ctx, dbgen.MarkTicketParams{TenantID: tenant, ID: ticket, Status: status, Important: t.Important || important}); err != nil {
			return err
		}
		out, err = one(ctx, w, business, ticket)
		return err
	})
	return out, err
}

// askBack mengajukan uang baliknya, supaya tim memutuskannya di daftar yang sama dengan pengajuan lain.
func askBack(ctx context.Context, w *workspace.Space, x dbgen.SetupSession) error {
	if _, err := w.OpenRefundRequest(ctx, dbgen.OpenRefundRequestParams{TenantID: x.TenantID, InvoiceID: *x.InvoiceID}); err == nil {
		return nil // Udah ada yang jalan. Sesi yang ini ikut kebaca waktu timnya mengecek.
	} else if !workspace.None(err) {
		return err
	}
	return workspace.Changed(w.InsertRefundRequest(ctx, dbgen.InsertRefundRequestParams{TenantID: x.TenantID, ID: uuid.New(), BusinessID: x.BusinessID, InvoiceID: *x.InvoiceID, Reason: "undelivered", Story: fmt.Sprintf("Timnya nggak datang ke sesi %d.", x.Number), Target: "bank"}))
}

// customerStep mengubah x sesuai langkahnya. Jawabannya: status obrolan sesudahnya, perlu didahulukan atau tidak, dan tulisan di obrolan.
func customerStep(x *dbgen.SetupSession, in Step, now time.Time) (ticket string, important bool, text string, err error) {
	no := func(m string) (string, bool, string, error) { return "", false, "", problem.Rule("NOT_ALLOWED", m) }
	const passed = "Langkah ini udah nggak bisa dipakai. Muat ulang dulu, ya."
	late := x.Status == "set" && x.StartsAt.Add(Late).Before(now)
	switch in.Action {
	case "propose":
		if x.Status != "choosing" && x.Status != "offered" {
			return no(passed)
		}
		if len(in.Times) != setupChoices {
			return "", false, "", problem.Field("times", "Pilih tiga waktu.")
		}
		times, m := CheckTimes(in.Times, now, setupLead)
		if m != "" {
			return "", false, "", problem.Field("times", m)
		}
		x.Status, x.Options, x.StartsAt = "proposed", times, nil
		return "working", false, "Aku bisanya:" + whens(times), nil
	case "pick":
		if x.Status != "offered" {
			return no(passed)
		}
		if len(in.Times) != 1 || !slices.ContainsFunc(x.Options, in.Times[0].Equal) {
			return "", false, "", problem.Field("times", "Pilih salah satu waktu yang ditawarin.")
		}
		at := in.Times[0]
		if at.Before(now) {
			return "", false, "", problem.Field("times", "Waktunya udah lewat. Pilih yang lain, ya.")
		}
		x.Status, x.Options, x.StartsAt = "set", []time.Time{}, &at
		return "working", false, "Oke, " + When(at) + ".", nil
	case "move":
		switch {
		case x.Status != "set" || !x.StartsAt.After(now):
			return no(passed)
		case x.Moved > 0:
			return no("Ganti jadwal gratisnya udah kepakai. Tulis di obrolan, nanti tim kami yang bukain.")
		}
		x.Status, x.StartsAt, x.Moved = "choosing", nil, x.Moved+1
		return "waiting", false, "Aku mau ganti jadwal.", nil
	case "again":
		if !late {
			return no(passed)
		}
		x.Status, x.StartsAt, x.RefundAt = "choosing", nil, nil
		return "waiting", true, "Timnya nggak datang. Aku pilih jadwal lagi.", nil
	case "refund":
		if !late || x.RefundAt != nil {
			return no(passed)
		}
		if x.InvoiceID == nil {
			return no("Sesi ini gratis, jadi nggak ada uang yang dibalikin.")
		}
		x.RefundAt = &now
		return "working", true, "Timnya nggak datang. Aku minta uangnya dibalikin. Pengajuannya bisa dilihat di halaman Uang balik.", nil
	case "done":
		if x.Status != "checking" {
			return no(passed)
		}
		x.Status = "done"
		return "done", false, "Udah beres, makasih.", nil
	case "undone":
		if x.Status != "checking" {
			return no(passed)
		}
		note, m := workspace.Text(in.Note, 500, "Tulis apa yang belum beres.", "Paling panjang 500 huruf.")
		if m != "" {
			return "", false, "", problem.Field("note", m)
		}
		if x.Again == 0 {
			x.Status, x.StartsAt = "choosing", nil
		}
		x.Again++
		if x.Again > 1 {
			return "working", true, "Masih belum beres: " + note, nil
		}
		return "waiting", false, "Belum beres: " + note, nil
	}
	return "", false, "", problem.Field("action", "Pilih langkahnya.")
}
