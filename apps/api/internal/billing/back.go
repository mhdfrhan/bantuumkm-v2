package billing

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/idempotency"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/workspace"
)

const (
	// SealAccount mengikat nomor rekening ke gunanya, jadi isinya tidak bisa dibuka sebagai rahasia lain.
	SealAccount = "billing.payout"
	// Wallet adalah cara bayar dan cara kirim memakai Saldo.
	Wallet = "saldo"
	toBank = "bank"
	toSelf = "balance"
)

// Account adalah isi yang terkunci. Cuma dibuka tim waktu mau mengirim uangnya.
type Account struct {
	Number string `json:"number"`
	Holder string `json:"holder"`
}

// Returns adalah isi halaman Uang balik.
type Returns struct {
	Requests    []dbgen.ListRefundRequestsRow
	Account     *dbgen.PayoutAccount
	Balance     money.Rupiah
	Entries     []dbgen.ListBalanceEntriesRow
	Withdrawals []dbgen.Withdrawal
}

func readReturns(ctx context.Context, w *workspace.Space, business uuid.UUID) (out Returns, err error) {
	if out.Requests, err = w.ListRefundRequests(ctx, dbgen.ListRefundRequestsParams{Tenant: &w.Tenant}); err != nil {
		return out, err
	}
	out.Requests = slices.DeleteFunc(out.Requests, func(r dbgen.ListRefundRequestsRow) bool {
		return r.RefundRequest.BusinessID != business && r.Lane != "plan"
	})
	a, err := w.FindPayout(ctx, w.Tenant)
	if err == nil {
		out.Account = &a
	} else if !workspace.None(err) {
		return out, err
	}
	if out.Balance, err = w.FindBalance(ctx, w.Tenant); err != nil {
		return out, err
	}
	if out.Entries, err = w.ListBalanceEntries(ctx, w.Tenant); err != nil {
		return out, err
	}
	out.Withdrawals, err = w.ListWithdrawals(ctx, dbgen.ListWithdrawalsParams{Tenant: &w.Tenant})
	return out, err
}

func (s Service) Returns(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out Returns, err error) {
	err = owner(ctx, s.DB, c, tenant, business, false, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		out, err = readReturns(ctx, w, business)
		return err
	})
	return out, err
}

func (s Service) back(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, fn func(context.Context, *workspace.Space) error) (out Returns, err error) {
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		if err := fn(ctx, w); err != nil {
			return err
		}
		out, err = readReturns(ctx, w, business)
		return err
	})
	return out, err
}

// kinds menulis alasan yang masuk akal buat tiap jenis tagihan. Yang tidak ada di sini berlaku buat semuanya.
var kinds = map[string][]string{"changed": {"plan", "addon", "custom"}, "cancel_order": {"hardware"}, "damaged": {"hardware"}, "undelivered": {"custom", "addon"}, "double": nil, "held": nil, "broken": {"plan", "addon", "custom"}, "other": nil}

type Ask struct {
	Invoice               uuid.UUID
	Reason, Story, Target string
}

func destination(s string) error {
	if s != toBank && s != toSelf {
		return problem.Field("target", "Pilih uangnya mau dikirim ke mana.")
	}
	if s == toSelf && !settings.Now().On("saldo_nyala") {
		return problem.Field("target", "Saldo belum dibuka. Pilih rekening dulu, ya.")
	}
	return nil
}

// AskBack mengajukan uang balik. Jumlahnya tidak diminta, karena yang menghitung server dan yang memutuskan tim.
func (s Service) AskBack(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in Ask) (Returns, error) {
	return s.back(ctx, c, tenant, business, func(ctx context.Context, w *workspace.Space) error {
		i, err := findInvoice(ctx, w, business, in.Invoice)
		if err != nil {
			return err
		}
		fits, ok := kinds[in.Reason]
		if !ok || (fits != nil && !slices.Contains(fits, i.Kind)) {
			return problem.Field("reason", "Pilih alasannya.")
		}
		story, m := workspace.Text(in.Story, 1000, "", "Paling panjang 1.000 huruf.")
		if m == "" && len([]rune(story)) < 10 && in.Reason != "double" && in.Reason != "held" && in.Reason != "changed" {
			m = "Ceritain dulu masalahnya, minimal 10 huruf."
		}
		if m != "" {
			return problem.Field("story", m)
		}
		if err = destination(in.Target); err != nil {
			return err
		}
		if i.PaidAt == nil {
			return problem.Rule("NOT_ALLOWED", "Tagihannya belum dibayar, jadi nggak ada uang yang dibalikin.")
		}
		var room dbgen.RefundRoomRow
		if err = db.AsBilling(ctx, w.Tx(), func() (err error) {
			room, err = w.RefundRoom(ctx, dbgen.RefundRoomParams{TenantID: tenant, InvoiceID: i.ID})
			return err
		}); err != nil {
			return err
		}
		if i.Total+room.Extra-room.Back <= 0 {
			return problem.Rule("NOT_ALLOWED", "Uang tagihan ini udah dibalikin semua.")
		}
		open, err := w.OpenRefundRequest(ctx, dbgen.OpenRefundRequestParams{TenantID: tenant, InvoiceID: i.ID})
		if err == nil {
			if !open.ByTeam && open.Reason == in.Reason && open.Status != "approved" {
				return nil // Tombolnya kepencet dua kali. Pengajuannya tetap satu.
			}
			return problem.Rule("NOT_ALLOWED", "Tagihan ini masih punya pengajuan yang jalan. Tunggu itu beres dulu, ya.")
		}
		if !workspace.None(err) {
			return err
		}
		before, err := w.AskedBefore(ctx, dbgen.AskedBeforeParams{TenantID: tenant, InvoiceID: i.ID, Reason: in.Reason})
		if err != nil {
			return err
		}
		if before {
			return problem.Rule("NOT_ALLOWED", "Alasan ini udah pernah kami jawab. Kalau ada yang kelewat, minta cek ulang dari pengajuan yang lama.")
		}
		id := uuid.New()
		if err = workspace.Changed(w.InsertRefundRequest(ctx, dbgen.InsertRefundRequestParams{TenantID: tenant, ID: id, BusinessID: i.BusinessID, InvoiceID: i.ID, Reason: in.Reason, Story: story, Target: in.Target})); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "billing.back_ask", Object: id, Business: &business, After: map[string]any{"number": i.Number}})
	})
}

type BackStep struct {
	ID                   uuid.UUID
	Action, Note, Target string
	Version              int32
}

// StepBack adalah tiga hal yang boleh dilakukan pemilik ke pengajuannya: membatalkan, minta dicek ulang, dan mengganti tujuannya.
func (s Service) StepBack(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in BackStep) (Returns, error) {
	return s.back(ctx, c, tenant, business, func(ctx context.Context, w *workspace.Space) error {
		rows, err := w.ListRefundRequests(ctx, dbgen.ListRefundRequestsParams{Tenant: &tenant, ID: &in.ID})
		if err != nil {
			return err
		}
		if len(rows) != 1 || (rows[0].RefundRequest.BusinessID != business && rows[0].Lane != "plan") {
			return pgx.ErrNoRows
		}
		r := rows[0]
		q := r.RefundRequest
		if q.Version != in.Version {
			return problem.Conflict
		}
		waiting := q.Status == "asked" || q.Status == "checking" || q.Status == "second"
		p := dbgen.StepRefundRequestParams{TenantID: tenant, ID: q.ID, Version: q.Version, Status: q.Status, Target: q.Target, Again: q.Again, AgainNote: q.AgainNote}
		switch in.Action {
		case "cancel":
			if !waiting || q.ByTeam {
				return problem.Rule("NOT_ALLOWED", "Pengajuan ini udah nggak bisa dibatalin.")
			}
			p.Status = "cancelled"
		case "again":
			if q.Status != "refused" || q.Again != 0 {
				return problem.Rule("NOT_ALLOWED", "Cek ulangnya cuma bisa sekali.")
			}
			note, m := workspace.Text(in.Note, 500, "Tulis apa yang kelewat.", "Paling panjang 500 huruf.")
			if m == "" && len([]rune(note)) < 10 {
				m = "Tulis apa yang kelewat, minimal 10 huruf."
			}
			if m != "" {
				return problem.Field("note", m)
			}
			if open, err := w.OpenRefundRequest(ctx, dbgen.OpenRefundRequestParams{TenantID: tenant, InvoiceID: q.InvoiceID}); err == nil && open.ID != q.ID {
				return problem.Rule("NOT_ALLOWED", "Tagihan ini masih punya pengajuan yang jalan. Tunggu itu beres dulu, ya.")
			} else if err != nil && !workspace.None(err) {
				return err
			}
			p.Status, p.Again, p.AgainNote = "asked", 1, note
		case "target":
			if q.SentTo != "" || r.RefundStatus == "sent" || (!waiting && q.Status != "approved") {
				return problem.Rule("NOT_ALLOWED", "Uangnya udah mulai dikirim, jadi tujuannya nggak bisa diganti.")
			}
			if err := destination(in.Target); err != nil {
				return err
			}
			p.Target = in.Target
		default:
			return problem.Field("action", "Pilih langkahnya.")
		}
		if err := workspace.Changed(w.StepRefundRequest(ctx, p)); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "billing.back_" + in.Action, Object: q.ID, Business: &business, After: map[string]any{"number": r.Number}})
	})
}

var (
	digits   = regexp.MustCompile(`^[0-9]{6,20}$`)
	spacings = regexp.MustCompile(`[ .-]`)
)

// SetAccount menyimpan rekening tujuannya. Kata sandinya sudah diperiksa pemanggilnya.
func (s Service) SetAccount(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, bank, number, holder string) (Returns, error) {
	return s.back(ctx, c, tenant, business, func(ctx context.Context, w *workspace.Space) error {
		bank, m := workspace.Text(bank, 40, "Pilih banknya.", "Paling panjang 40 huruf.")
		if m == "" && len(bank) < 2 {
			m = "Pilih banknya."
		}
		if m != "" {
			return problem.Field("bank", m)
		}
		if number = spacings.ReplaceAllString(number, ""); !digits.MatchString(number) {
			return problem.Field("number", "Isi angkanya aja, 6 sampai 20 angka.")
		}
		holder, m := workspace.Text(holder, 80, "Isi nama yang tertulis di rekeningnya.", "Paling panjang 80 huruf.")
		if m != "" {
			return problem.Field("holder", m)
		}
		raw, err := json.Marshal(Account{number, holder})
		if err != nil {
			return err
		}
		last := number[len(number)-4:]
		if err = w.SetPayout(ctx, dbgen.SetPayoutParams{TenantID: tenant, Bank: bank, Last4: last, Sealed: s.Box.Seal(SealAccount, raw), ChangedBy: c.User, WaitHours: int32(settings.Now().Int("saldo_rekening_jam"))}); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "billing.account", Object: business, Business: &business, After: map[string]any{"name": bank + " " + last}})
	})
}

// Withdraw meminta saldonya dicairkan. Uangnya langsung ditahan dari saldo, jadi tidak bisa dipakai dua kali.
func (s Service) Withdraw(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, amount money.Rupiah) (Returns, error) {
	return s.back(ctx, c, tenant, business, func(ctx context.Context, w *workspace.Space) error {
		cmd := idempotency.Command{Tenant: tenant, User: c.User, Business: business, Operation: "billing.withdraw", Key: key}
		_, _, err := idempotency.Do(ctx, w.Queries, cmd, amount, func() (uuid.UUID, error) {
			id := uuid.New()
			have, err := w.FindBalance(ctx, tenant)
			if err != nil {
				return id, err
			}
			if amount < 1 || amount > have {
				return id, problem.Field("amount", "Paling banyak "+have.Text()+".")
			}
			// Yang isinya di bawah batas tetap boleh diambil semuanya, supaya tidak ada uang yang nyangkut.
			if least := money.Rupiah(settings.Now().Int("saldo_cair_min")); amount < least && amount != have {
				return id, problem.Field("amount", "Paling sedikit "+least.Text()+", atau cairin semuanya.")
			}
			a, err := w.FindPayout(ctx, tenant)
			if workspace.None(err) {
				return id, problem.Rule("NOT_ALLOWED", "Isi rekeningnya dulu, ya.")
			}
			if err != nil {
				return id, err
			}
			if a.ReadyAt.After(time.Now()) {
				return id, problem.Rule("NOT_ALLOWED", "Rekeningnya baru diganti. Demi keamanan, cairinnya bisa sesudah "+clock(a.ReadyAt)+".")
			}
			n, err := w.InsertWithdrawal(ctx, dbgen.InsertWithdrawalParams{TenantID: tenant, ID: id, Amount: amount, Bank: a.Bank, Last4: a.Last4, Sealed: a.Sealed, CreatedBy: c.User})
			if err != nil {
				return id, err
			}
			if n == 0 {
				return id, problem.Rule("NOT_ALLOWED", "Masih ada pencairan yang jalan. Tunggu itu beres dulu, ya.")
			}
			if err = db.AsBilling(ctx, w.Tx(), func() error {
				return w.InsertBalanceEntry(ctx, dbgen.InsertBalanceEntryParams{TenantID: tenant, Kind: "withdraw", Amount: -amount, Ref: id, Note: "Dicairin ke " + a.Bank + " " + a.Last4})
			}); err != nil {
				return id, err
			}
			return id, w.Audit(ctx, workspace.Change{Action: "billing.withdraw", Object: id, Business: &business, After: map[string]any{"total": amount}})
		})
		return err
	})
}

func (s Service) CancelWithdraw(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) (Returns, error) {
	return s.back(ctx, c, tenant, business, func(ctx context.Context, w *workspace.Space) error {
		rows, err := w.ListWithdrawals(ctx, dbgen.ListWithdrawalsParams{Tenant: &tenant, ID: &id})
		if err != nil {
			return err
		}
		if len(rows) != 1 {
			return pgx.ErrNoRows
		}
		n, err := w.CancelWithdrawal(ctx, dbgen.CancelWithdrawalParams{TenantID: tenant, ID: id})
		if err != nil {
			return err
		}
		if n == 0 {
			return problem.Rule("NOT_ALLOWED", "Pencairannya udah diproses, jadi nggak bisa dibatalin.")
		}
		if err = db.AsBilling(ctx, w.Tx(), func() error { return giveBack(ctx, w.Queries, rows[0], "Pencairan dibatalin") }); err != nil {
			return err
		}
		return w.Audit(ctx, workspace.Change{Action: "billing.withdraw_cancel", Object: id, Business: &business, After: map[string]any{"total": rows[0].Amount}})
	})
}

// giveBack mengembalikan uang pencairan yang tidak jadi ke saldonya. Database menolak yang kedua kalinya.
func giveBack(ctx context.Context, q *dbgen.Queries, x dbgen.Withdrawal, note string) error {
	return q.InsertBalanceEntry(ctx, dbgen.InsertBalanceEntryParams{TenantID: x.TenantID, Kind: "back", Amount: x.Amount, Ref: x.ID, Note: note})
}

func clock(t time.Time) string { return t.In(wib).Format("02/01/2006 15.04") + " WIB" }

// PayWithBalance melunasi satu tagihan dari Saldo. Cuma bisa kalau cukup buat semuanya, jadi tidak ada tagihan yang dibayar dari dua tempat.
// Hasilnya lewat jalan yang sama dengan kabar lunas dari penyedia bayar.
func (s Service) PayWithBalance(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, expected money.Rupiah) (out dbgen.BillingInvoice, err error) {
	// Dipastikan dulu belum dibayar lewat QRIS.
	if out, _, err = s.Invoice(ctx, c, tenant, business, id); err != nil {
		return out, err
	}
	if out.Status == "paid" && out.Method != nil && *out.Method == Wallet {
		return out, nil // Tombolnya kepencet dua kali.
	}
	err = owner(ctx, s.DB, c, tenant, business, true, func(ctx context.Context, w *workspace.Space, _ workspace.Business) error {
		i, err := findInvoice(ctx, w, business, id)
		if err != nil {
			return err
		}
		if Shown(i, time.Now()) != "pending" {
			return notPayable
		}
		if i.Total != expected {
			return priceChanged
		}
		have, err := w.FindBalance(ctx, tenant)
		if err != nil {
			return err
		}
		if have < i.Total {
			return problem.Rule("NOT_ALLOWED", fmt.Sprintf("Saldomu %s, kurang buat bayar tagihan ini.", have.Text()))
		}
		ref := "BU-" + uuid.NewString()
		if err = db.AsBilling(ctx, w.Tx(), func() error {
			return errors.Join(
				w.InsertBalanceEntry(ctx, dbgen.InsertBalanceEntryParams{TenantID: tenant, Kind: "pay", Amount: -i.Total, Ref: i.ID, Note: "Bayar tagihan " + i.Number}),
				w.InsertOrderRef(ctx, dbgen.InsertOrderRefParams{OrderRef: ref, TenantID: tenant, InvoiceID: i.ID}),
				workspace.Changed(w.OpenOrderRef(ctx, dbgen.OpenOrderRefParams{Provider: Wallet, OrderRef: ref})))
		}); err != nil {
			return err
		}
		e := Event{Ref: ref, Status: "paid", Raw: "paid", Method: Wallet, Amount: i.Total, Rupiah: true, Fingerprint: sha256.Sum256([]byte(Wallet + ":" + i.ID.String()))}
		if err = (&receipt{Service: s, ctx: ctx, tx: w.Tx(), q: w.Queries, i: i, e: e, requestID: c.RequestID}).take(Wallet); err != nil {
			return err
		}
		out, err = w.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: id})
		return err
	})
	if err == nil {
		s.Shut(ctx, tenant, id, "") // Supaya kode QRIS yang sempat dibuka tidak ikut kebayar.
	}
	return out, err
}
