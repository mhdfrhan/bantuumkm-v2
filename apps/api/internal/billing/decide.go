package billing

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/support"
	"bantuumkm/api/internal/workspace"
)

// Siapa yang boleh memutuskan dan mengirim diperiksa di internal/backoffice. Di sini cuma urutan langkah dan uangnya.

func (t Team) request(ctx context.Context, tenant, id uuid.UUID) (dbgen.ListRefundRequestsRow, error) {
	if _, _, err := t.enter(ctx, tenant); err != nil {
		return dbgen.ListRefundRequestsRow{}, err
	}
	rows, err := t.Q.ListRefundRequests(ctx, dbgen.ListRefundRequestsParams{Tenant: &tenant, ID: &id})
	if err == nil && len(rows) != 1 {
		err = pgx.ErrNoRows
	}
	if err != nil {
		return dbgen.ListRefundRequestsRow{}, err
	}
	return rows[0], nil
}

// Request mengunci ruang usahanya lalu membaca pengajuannya. version yang lama berarti orang lain sudah lebih dulu.
func (t Team) Request(ctx context.Context, tenant, id uuid.UUID, version int32) (dbgen.RefundRequest, error) {
	r, err := t.request(ctx, tenant, id)
	if err == nil && r.RefundRequest.Version != version {
		err = problem.Conflict
	}
	return r.RefundRequest, err
}

// OpenOn mencari pengajuan yang masih jalan di satu tagihan.
func (t Team) OpenOn(ctx context.Context, tenant, invoice uuid.UUID) (*dbgen.RefundRequest, error) {
	if _, _, err := t.enter(ctx, tenant); err != nil {
		return nil, err
	}
	q, err := t.Q.OpenRefundRequest(ctx, dbgen.OpenRefundRequestParams{TenantID: tenant, InvoiceID: invoice})
	if workspace.None(err) {
		return nil, nil
	}
	return &q, err
}

// Begin mencatat pengajuan yang dimulai tim. Sesudah ini jalannya sama dengan yang diajukan pelanggan.
func (t Team) Begin(ctx context.Context, tenant, invoice uuid.UUID, reason, story string) (q dbgen.RefundRequest, err error) {
	if _, _, err = t.enter(ctx, tenant); err != nil {
		return q, err
	}
	i, err := t.Q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: tenant, ID: invoice})
	if err != nil {
		return q, err
	}
	id := uuid.New()
	if err = workspace.Changed(t.Q.InsertRefundRequest(ctx, dbgen.InsertRefundRequestParams{TenantID: tenant, ID: id, BusinessID: i.BusinessID, InvoiceID: invoice, ByTeam: true, Reason: reason, Story: story, Target: toBank})); err != nil {
		return q, err
	}
	return t.Request(ctx, tenant, id, 1)
}

// Save menyimpan satu langkah pengajuan. Yang versinya sudah basi ditolak, jadi dua orang tidak bisa memutuskan hal yang sama.
func (t Team) Save(ctx context.Context, q *dbgen.RefundRequest) error {
	n, err := t.Q.TeamStepRefundRequest(ctx, dbgen.TeamStepRefundRequestParams{TenantID: q.TenantID, ID: q.ID, Version: q.Version, Status: q.Status, Target: q.Target, TakenBy: q.TakenBy, TakenName: q.TakenName, Amount: q.Amount, Fee: q.Fee, Keep: q.Keep, Answer: q.Answer,
		DecidedBy: q.DecidedBy, DecidedName: q.DecidedName, DecidedAt: q.DecidedAt, SecondBy: q.SecondBy, SecondName: q.SecondName, Alone: q.Alone, RefundID: q.RefundID, SentTo: q.SentTo, FailedAt: q.FailedAt})
	if err = workspace.Changed(n, err); err == nil {
		q.Version++
	}
	return err
}

func (t Team) tell(ctx context.Context, tenant, business uuid.UUID, invoice *uuid.UUID, title, body string) error {
	_, err := support.System(ctx, t.Q, tenant, business, invoice, "Tagihan", title, body)
	return err
}

// Refuse menolak pengajuannya. Alasannya selalu sampai ke pelanggan.
func (t Team) Refuse(ctx context.Context, q *dbgen.RefundRequest, number string) error {
	q.Status = "refused"
	if err := t.Save(ctx, q); err != nil {
		return err
	}
	more := " Kalau ada yang kelewat, kamu bisa minta cek ulang sekali di halaman Uang balik."
	if q.Again > 0 {
		more = ""
	}
	return t.tell(ctx, q.TenantID, q.BusinessID, &q.InvoiceID, "Uang balik "+number, "Pengajuan uang balik buat tagihan "+number+" belum bisa kami setujui. "+q.Answer+more)
}

// Approve mencatat uangnya harus dikirim. Yang tujuannya Saldo langsung masuk, yang ke rekening menunggu ditransfer.
func (t Team) Approve(ctx context.Context, q *dbgen.RefundRequest) error {
	id, err := t.refund(ctx, q.TenantID, q.InvoiceID, Back{Amount: *q.Amount, Why: q.Answer, Keep: q.Keep})
	if err != nil {
		return err
	}
	if q.Target == toSelf && !settings.Now().On("saldo_nyala") {
		q.Target = toBank // Saldonya keburu ditutup.
	}
	q.Status, q.RefundID = "approved", &id
	if err = t.Save(ctx, q); err != nil || q.Target != toSelf {
		return err
	}
	return t.toBalance(ctx, q)
}

// toBalance memasukkan uangnya ke Saldo. Database memastikan jumlahnya sama dengan catatan uang baliknya, dan cuma sekali.
func (t Team) toBalance(ctx context.Context, q *dbgen.RefundRequest) error {
	if !settings.Now().On("saldo_nyala") {
		return problem.Rule("NOT_ALLOWED", "Saldonya lagi ditutup. Minta pelanggannya ganti tujuan ke rekening.")
	}
	i, err := t.Q.FindInvoice(ctx, dbgen.FindInvoiceParams{TenantID: q.TenantID, ID: q.InvoiceID})
	if err != nil {
		return err
	}
	if err = t.refundSent(ctx, q.TenantID, *q.RefundID, "Saldo", i.Number); err != nil {
		return err
	}
	return db.AsBilling(ctx, t.Tx, func() error {
		return t.Q.InsertBalanceEntry(ctx, dbgen.InsertBalanceEntryParams{TenantID: q.TenantID, Kind: "refund", Amount: *q.Amount, Ref: *q.RefundID, Note: "Uang balik " + i.Number})
	})
}

// RequestOf mencari pengajuan dari catatan uang baliknya. Catatan lama tidak punya pengajuan.
func (t Team) RequestOf(ctx context.Context, tenant, refund uuid.UUID) (*dbgen.RefundRequest, error) {
	if _, _, err := t.enter(ctx, tenant); err != nil {
		return nil, err
	}
	q, err := t.Q.FindRequestOfRefund(ctx, dbgen.FindRequestOfRefundParams{TenantID: tenant, RefundID: &refund})
	if workspace.None(err) {
		return nil, nil
	}
	return &q, err
}

// Unlock membuka nomor rekeningnya buat ditransfer. Sejak ini pelanggannya tidak bisa mengganti tujuan, jadi uangnya tidak lewat dua jalan.
func (t Team) Unlock(ctx context.Context, q *dbgen.RefundRequest) (bank string, a Account, err error) {
	if q.Status != "approved" || q.Target != toBank {
		return "", a, problem.Rule("NOT_ALLOWED", "Pengajuan ini nggak nunggu ditransfer.")
	}
	x, err := t.Q.FindRefund(ctx, dbgen.FindRefundParams{TenantID: q.TenantID, ID: *q.RefundID})
	if err != nil {
		return "", a, err
	}
	if x.Status != "process" {
		return "", a, problem.Rule("NOT_ALLOWED", "Uangnya udah dikirim.")
	}
	p, err := t.Q.FindPayout(ctx, q.TenantID)
	if workspace.None(err) {
		return "", a, problem.Rule("NOT_ALLOWED", "Pelanggannya belum ngisi rekening. Kabarin dulu, ya.")
	}
	if err != nil {
		return "", a, err
	}
	if p.ReadyAt.After(time.Now()) {
		return "", a, problem.Rule("NOT_ALLOWED", "Rekeningnya baru diganti. Bisa dipakai sesudah "+clock(p.ReadyAt)+".")
	}
	if a, err = t.OpenAccount(p.Sealed); err != nil {
		return "", a, err
	}
	if to := p.Bank + " " + p.Last4; q.SentTo != to {
		q.SentTo = to
		err = t.Save(ctx, q)
	}
	return p.Bank, a, err
}

func (t Team) OpenAccount(sealed []byte) (a Account, err error) {
	raw, err := t.Box.Open(SealAccount, sealed)
	if err != nil {
		return a, err
	}
	return a, json.Unmarshal(raw, &a)
}

// Send mencatat uangnya sudah dikirim.
func (t Team) Send(ctx context.Context, q *dbgen.RefundRequest, tenant, refund uuid.UUID, how, proof string) error {
	if q == nil {
		return t.refundSent(ctx, tenant, refund, how, proof)
	}
	if q.Target == toSelf {
		return t.toBalance(ctx, q)
	}
	if q.SentTo == "" {
		return problem.Rule("NOT_ALLOWED", "Buka dulu nomor rekeningnya, baru tandai terkirim.")
	}
	if err := t.refundSent(ctx, tenant, refund, how, proof); err != nil {
		return err
	}
	q.FailedAt = nil
	return t.Save(ctx, q)
}

// Bounced dipakai kalau transfernya balik lagi. Uangnya tetap harus dikirim, dan rekeningnya boleh dibetulkan.
func (t Team) Bounced(ctx context.Context, q *dbgen.RefundRequest, tenant, refund uuid.UUID) error {
	if q != nil && q.Target == toSelf {
		return problem.Rule("NOT_ALLOWED", "Yang masuk Saldo nggak bisa gagal terkirim.")
	}
	if err := t.refundFailed(ctx, tenant, refund); err != nil || q == nil {
		return err
	}
	now := time.Now()
	q.SentTo, q.FailedAt = "", &now
	return t.Save(ctx, q)
}

func (t Team) Dropped(ctx context.Context, q *dbgen.RefundRequest, tenant, refund uuid.UUID) error {
	if err := t.refundDropped(ctx, tenant, refund); err != nil || q == nil {
		return err
	}
	q.Status = "cancelled"
	return t.Save(ctx, q)
}

/* Pencairan Saldo */

func (t Team) Withdrawal(ctx context.Context, tenant, id uuid.UUID, version int32) (x dbgen.Withdrawal, err error) {
	if _, _, err = t.enter(ctx, tenant); err != nil {
		return x, err
	}
	rows, err := t.Q.ListWithdrawals(ctx, dbgen.ListWithdrawalsParams{Tenant: &tenant, ID: &id})
	if err != nil {
		return x, err
	}
	if len(rows) != 1 {
		return x, pgx.ErrNoRows
	}
	if rows[0].Version != version {
		return rows[0], problem.Conflict
	}
	return rows[0], nil
}

// SaveWithdrawal menyimpan satu langkah pencairan. Yang ditolak atau gagal uangnya balik ke saldo di transaksi yang sama.
func (t Team) SaveWithdrawal(ctx context.Context, business uuid.UUID, x dbgen.Withdrawal) error {
	if err := workspace.Changed(t.Q.TeamStepWithdrawal(ctx, dbgen.TeamStepWithdrawalParams{TenantID: x.TenantID, ID: x.ID, Version: x.Version, Status: x.Status, DecidedBy: x.DecidedBy, DecidedName: x.DecidedName, DecidedAt: x.DecidedAt, SentBy: x.SentBy, SentName: x.SentName, SentAt: x.SentAt, Alone: x.Alone, Method: x.Method, Proof: x.Proof, Answer: x.Answer})); err != nil {
		return err
	}
	where := x.Amount.Text() + " ke " + x.Bank + " yang ujungnya " + x.Last4
	news := ""
	switch x.Status {
	case "sent":
		news = "Pencairan " + where + " udah kami kirim lewat " + x.Method + ". Nomor buktinya " + x.Proof + ". Kalau belum kelihatan masuk, balas di sini ya."
	case "refused", "failed":
		if err := db.AsBilling(ctx, t.Tx, func() error {
			return giveBack(ctx, t.Q, x, map[string]string{"refused": "Pencairan ditolak", "failed": "Pencairan gagal terkirim"}[x.Status])
		}); err != nil {
			return err
		}
		news = "Pencairan " + where + " nggak jadi. " + x.Answer + " Uangnya udah balik ke Saldo kamu."
	default:
		return nil
	}
	if err := t.audit(ctx, x.TenantID, business, x.ID, "billing.withdraw_"+x.Status, map[string]any{"total": x.Amount}); err != nil {
		return err
	}
	return t.tell(ctx, x.TenantID, business, nil, "Pencairan Saldo", news)
}

func (t Team) Limit() money.Rupiah { return money.Rupiah(settings.Now().Int("balik_dua_orang")) }
