package api

import (
	"encoding/json"
	"net/http"

	"bantuumkm/api/internal/billing"

	. "bantuumkm/api/internal/contract"
)

/* Uang balik dan Saldo */

// confirmed memastikan yang meminta memang pemiliknya, lalu mencocokkan kata sandinya. Haknya diperiksa dulu, jadi orang lain tidak bisa mencoba-coba sandi di sini.
func (s server) confirmed(w http.ResponseWriter, r *http.Request, tenant TenantId, business BusinessId, password string) bool {
	_, err := s.billing.Returns(r.Context(), s.caller(r), tenant, business)
	if err == nil {
		_, err = s.identity.ConfirmPassword(r.Context(), currentUser(r).ID, password, s.browser(r, nil))
	}
	if err != nil {
		respond(w, r, err, nil)
	}
	return err == nil
}

func titleOf(raw []byte) string {
	var lines []billing.Line
	if json.Unmarshal(raw, &lines) != nil || len(lines) == 0 {
		return ""
	}
	return lines[0].Title
}

func returnsOf(in billing.Returns) MoneyReturns {
	out := MoneyReturns{Items: []MoneyReturn{}, Balance: in.Balance, Entries: []BalanceEntry{}, Withdrawals: []Withdrawal{}}
	for _, r := range in.Requests {
		q := r.RefundRequest
		x := MoneyReturn{Id: q.ID, PaymentId: q.InvoiceID, Number: r.Number, Title: titleOf(r.Lines), Reason: q.Reason, Story: q.Story, Target: MoneyReturnTarget(q.Target), ByTeam: q.ByTeam, CreatedAt: q.CreatedAt, Locked: q.SentTo != "", FailedAt: q.FailedAt, AgainNote: q.AgainNote, Fee: q.Fee, Version: q.Version}
		switch q.Status {
		case "second":
			x.Status = "checking" // Urusan dalam tim. Buat pelanggannya tetap lagi dicek.
		case "approved":
			x.Status, x.Keep, x.Answer = "approved", q.Keep, q.Answer
			text := q.Amount.String()
			x.Amount = &text
			if r.RefundStatus == "sent" {
				x.Status, x.Method, x.Proof, x.SentAt = "sent", r.Method, r.Proof, r.SentAt
			}
		case "refused":
			x.Status, x.Answer, x.CanAgain = "refused", q.Answer, q.Again == 0
		default:
			x.Status = MoneyReturnStatus(q.Status)
		}
		out.Items = append(out.Items, x)
	}
	if a := in.Account; a != nil {
		out.Account = &PayoutAccount{Bank: a.Bank, Last4: a.Last4, ReadyAt: a.ReadyAt}
	}
	for _, e := range in.Entries {
		out.Entries = append(out.Entries, BalanceEntry{Kind: BalanceEntryKind(e.Kind), Amount: e.Amount, Note: e.Note, CreatedAt: e.CreatedAt})
	}
	for _, w := range in.Withdrawals {
		out.Withdrawals = append(out.Withdrawals, Withdrawal{Id: w.ID, Amount: w.Amount, Status: WithdrawalStatus(w.Status), Bank: w.Bank, Last4: w.Last4, CreatedAt: w.CreatedAt, SentAt: w.SentAt, Method: w.Method, Proof: w.Proof, Answer: w.Answer})
	}
	return out
}

func (s server) ListReturns(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.billing.Returns(r.Context(), s.caller(r), tenantId, businessId)
	respond(w, r, err, returnsOf(out))
}

func (s server) AskReturn(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in AskReturnRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.billing.AskBack(r.Context(), s.caller(r), tenantId, businessId, billing.Ask{Invoice: in.PaymentId, Reason: string(in.Reason), Story: in.Story, Target: string(in.Target)})
	respondAs(w, r, http.StatusCreated, err, returnsOf(out))
}

func (s server) StepReturn(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, returnId ReturnId) {
	var in StepReturnRequest
	if !decode(w, r, &in) {
		return
	}
	step := billing.BackStep{ID: returnId, Action: string(in.Action), Note: or(in.Note), Version: in.Version}
	if in.Target != nil {
		step.Target = string(*in.Target)
	}
	out, err := s.billing.StepBack(r.Context(), s.caller(r), tenantId, businessId, step)
	respond(w, r, err, returnsOf(out))
}

func (s server) SetPayoutAccount(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in PayoutAccountRequest
	if !decode(w, r, &in) || !s.confirmed(w, r, tenantId, businessId, in.Password) {
		return
	}
	out, err := s.billing.SetAccount(r.Context(), s.caller(r), tenantId, businessId, in.Bank, in.Number, in.Holder)
	respond(w, r, err, returnsOf(out))
}

func (s server) WithdrawBalance(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params WithdrawBalanceParams) {
	var in WithdrawRequest
	if !decode(w, r, &in) || !s.confirmed(w, r, tenantId, businessId, in.Password) {
		return
	}
	out, err := s.billing.Withdraw(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, in.Amount)
	respondAs(w, r, http.StatusCreated, err, returnsOf(out))
}

func (s server) CancelWithdrawal(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, withdrawalId WithdrawalId) {
	out, err := s.billing.CancelWithdraw(r.Context(), s.caller(r), tenantId, businessId, withdrawalId)
	respond(w, r, err, returnsOf(out))
}

func (s server) PayWithBalance(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, paymentId PaymentId) {
	var in BalancePaymentRequest
	if !decode(w, r, &in) {
		return
	}
	i, err := s.billing.PayWithBalance(r.Context(), s.caller(r), tenantId, businessId, paymentId, in.ExpectedTotal)
	s.sendPayment(w, r, http.StatusOK, i, err)
}
