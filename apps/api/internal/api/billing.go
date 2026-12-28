package api

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/hardware"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/support"

	. "bantuumkm/api/internal/contract"
)

const webhookPath = "/v1/webhooks/payments/"

// webhook adalah satu-satunya jalur tulis tanpa sesi dan tanpa Origin. Penjaganya tanda tangan dari penyedia bayar.
func webhook(r *http.Request) bool {
	name, ok := strings.CutPrefix(r.URL.Path, webhookPath)
	return ok && r.Method == http.MethodPost && name != "" && !strings.Contains(name, "/")
}

func (s server) ReceivePayment(w http.ResponseWriter, r *http.Request, provider string) {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBody))
	if err != nil {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return
	}
	err = s.billing.Receive(r.Context(), provider, r.Header, raw, requestID(r))
	if errors.Is(err, billing.ErrBadSignature) {
		slog.WarnContext(r.Context(), "kabar bayar palsu ditolak", "request_id", requestID(r), "provider", provider)
		fail(w, r, http.StatusForbidden, "BAD_SIGNATURE", "Tanda tangannya tidak cocok.", nil)
		return
	}
	respondAs(w, r, http.StatusNoContent, err, nil)
}

func or[T any](p *T) (v T) {
	if p != nil {
		v = *p
	}
	return v
}

func some[T comparable](v T) *T {
	var zero T
	if v == zero {
		return nil
	}
	return &v
}

func wanted(in BillingRequest) billing.Request {
	return billing.Request{Kind: in.Kind, Plan: or(in.Plan), Months: or(in.Months), Now: or(in.Now), Addon: or(in.Addon), Outlets: or(in.Outlets), Count: or(in.Count), Remind: or(in.Remind), Grant: in.GrantId, Ticket: in.TicketId, Order: in.OrderId}
}

func billLines(in []billing.Line) []BillingLine {
	out := []BillingLine{}
	for _, l := range in {
		out = append(out, BillingLine{Title: l.Title, Note: l.Note, Amount: l.Amount})
	}
	return out
}

func (s server) payment(i dbgen.BillingInvoice, back ...dbgen.ListRefundsRow) (out BillingPayment, err error) {
	var lines []billing.Line
	var q billing.Request
	if err = errors.Join(json.Unmarshal(i.Lines, &lines), json.Unmarshal(i.Request, &q)); err != nil {
		return out, err
	}
	out = BillingPayment{Id: i.ID, Number: i.Number, CreatedAt: i.CreatedAt, ExpiresAt: i.ExpiresAt, Lines: billLines(lines), Total: i.Total, Status: BillingPaymentStatus(billing.Shown(i, time.Now())), Method: i.Method, PaidAt: i.PaidAt, Held: i.HeldReason != nil && i.Status == "paid",
		Request: BillingRequest{Kind: q.Kind, Plan: some(q.Plan), Months: some(q.Months), Now: some(q.Now), Addon: some(q.Addon), Count: some(q.Count), Remind: some(q.Remind), GrantId: q.Grant, TicketId: q.Ticket, OrderId: q.Order}}
	if len(q.Outlets) > 0 {
		out.Request.Outlets = &q.Outlets
	}
	if out.Status == "pending" {
		// Halaman yang sudah lewat tidak ditawarkan lagi. Layarnya meminta yang baru.
		if i.PayUntil == nil || time.Now().Before(*i.PayUntil) {
			out.PayUrl, out.PayCode, out.PayUntil = i.PayUrl, i.PayCode, i.PayUntil
		}
		out.Payable, out.Simulated = true, s.billing.Simulated()
		if i.PayFee != nil && out.PayUrl != nil {
			out.Fee = *i.PayFee
		} else {
			out.Payable = s.billing.Payable(i.Total)
		}
	} else if i.PayFee != nil && i.PaidAt != nil && (i.Method == nil || *i.Method != "manual") {
		out.Fee = *i.PayFee
	}
	out.Refunds = []BillingRefund{}
	for _, x := range back {
		if x.InvoiceID == i.ID {
			out.Refunds = append(out.Refunds, BillingRefund{Amount: x.Amount, Status: BillingRefundStatus(x.Status), Method: x.Method, Proof: x.Proof, CreatedAt: x.CreatedAt, SentAt: x.SentAt})
		}
	}
	return out, nil
}

func (s server) payments(in []dbgen.BillingInvoice, back []dbgen.ListRefundsRow) ([]BillingPayment, error) {
	out := []BillingPayment{}
	for _, i := range in {
		p, err := s.payment(i, back...)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, nil
}

func (s server) sendPayment(w http.ResponseWriter, r *http.Request, status int, i dbgen.BillingInvoice, err error, back ...dbgen.ListRefundsRow) {
	var out BillingPayment
	if err == nil {
		out, err = s.payment(i, back...)
	}
	respondAs(w, r, status, err, out)
}

func (s server) sendBilling(w http.ResponseWriter, r *http.Request, o billing.Overview, err error) {
	var out Billing
	if err == nil {
		out, err = s.overview(o)
	}
	respond(w, r, err, out)
}

func (s server) overview(o billing.Overview) (out Billing, err error) {
	p := o.Plan
	out = Billing{Open: o.Open, Plan: planOf(p),
		Outlets: o.Outlets, Staff: o.Staff, Addons: []AddonGrant{}, Credits: []CreditBalance{}, Sellable: []string{}}
	if out.Payments, err = s.payments(o.Invoices, nil); err != nil {
		return out, err
	}
	if now := p.Periods[0]; now.Price != nil {
		out.Paid = &PaidValue{Price: *now.Price, From: *now.PaidFrom}
	}
	if first, last := p.Next(); first != nil {
		out.Next = &NextPlan{Key: first.Plan, StartAt: first.StartAt, EndAt: last.EndAt, Price: *first.Price, From: *first.PaidFrom}
	}
	if k := o.Offer; k != nil {
		out.Custom = &CustomDeal{Name: k.Name, Rent: k.Rent, OutletLimit: k.OutletLimit, StaffLimit: k.StaffLimit, TicketId: k.TicketID}
	}
	for _, a := range o.Addons {
		out.Sellable = append(out.Sellable, a.Sku)
	}
	for _, g := range o.Grants {
		if g.Periods == 0 {
			continue // Uangnya sudah dikembalikan.
		}
		x := AddonGrant{Id: g.ID, Sku: g.Sku, OutletId: g.OutletID, BoughtAt: g.BoughtAt, Remind: g.Remind, Quantity: g.Quantity, Pack: g.Pack}
		if g.EndAt.Unix() > 0 {
			x.Until = &g.EndAt
		}
		out.Addons = append(out.Addons, x)
	}
	for _, k := range o.Wallets {
		out.Credits = append(out.Credits, CreditBalance{Sku: k.Sku, Balance: k.Balance})
	}
	return out, nil
}

func (s server) GetBilling(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	o, err := s.billing.Overview(r.Context(), s.caller(r), tenantId, businessId)
	s.sendBilling(w, r, o, err)
}

func (s server) QuoteBilling(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in BillingRequest
	if !decode(w, r, &in) {
		return
	}
	q, err := s.billing.Quote(r.Context(), s.caller(r), tenantId, businessId, wanted(in))
	out := BillingQuote{Lines: billLines(q.Lines), Total: q.Total, Payable: q.Payable, StartAt: q.Start, Until: q.Until, Direct: q.Direct, NextAt: q.Next, NextAmount: q.NextAmount, ValidUntil: q.ValidUntil, Deposit: q.Deposit}
	respond(w, r, err, out)
}

func (s server) ListPayments(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	rows, back, err := s.billing.Invoices(r.Context(), s.caller(r), tenantId, businessId)
	var out BillingPaymentList
	if err == nil {
		out.Items, err = s.payments(rows, back)
	}
	respond(w, r, err, out)
}

func (s server) StartPayment(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params StartPaymentParams) {
	var in StartPaymentRequest
	if !decode(w, r, &in) {
		return
	}
	i, err := s.billing.Start(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, wanted(in.Request), in.ExpectedTotal)
	s.sendPayment(w, r, http.StatusCreated, i, err)
}

func (s server) GetPayment(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, paymentId PaymentId) {
	i, back, err := s.billing.Invoice(r.Context(), s.caller(r), tenantId, businessId, paymentId)
	s.sendPayment(w, r, http.StatusOK, i, err, back...)
}

func (s server) OpenPaymentPage(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, paymentId PaymentId) {
	i, err := s.billing.OpenPage(r.Context(), s.caller(r), tenantId, businessId, paymentId)
	s.sendPayment(w, r, http.StatusOK, i, err)
}

func (s server) SimulatePayment(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, paymentId PaymentId) {
	var in SimulatePaymentRequest
	if !decode(w, r, &in) {
		return
	}
	if in.Result != "paid" && in.Result != "failed" {
		fail(w, r, http.StatusBadRequest, "INVALID_INPUT", "Isian tidak bisa dibaca.", nil)
		return
	}
	i, err := s.billing.Simulate(r.Context(), s.caller(r), tenantId, businessId, paymentId, in.Result == "paid", w.Header().Get("X-Request-Id"))
	s.sendPayment(w, r, http.StatusOK, i, err)
}

func (s server) CancelPayment(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, paymentId PaymentId) {
	i, err := s.billing.Cancel(r.Context(), s.caller(r), tenantId, businessId, paymentId)
	s.sendPayment(w, r, http.StatusOK, i, err)
}

func (s server) SetTrialPlan(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in TrialPlanRequest
	if !decode(w, r, &in) {
		return
	}
	o, err := s.billing.TryPlan(r.Context(), s.caller(r), tenantId, businessId, in.Plan)
	s.sendBilling(w, r, o, err)
}

func (s server) SetAddonReminder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, grantId GrantId) {
	var in ReminderRequest
	if !decode(w, r, &in) {
		return
	}
	o, err := s.billing.Remind(r.Context(), s.caller(r), tenantId, businessId, grantId, in.Enabled)
	s.sendBilling(w, r, o, err)
}

func ticket(t support.Ticket) Ticket {
	out := Ticket{Id: t.ID, Number: t.Number, Title: t.Title, Category: t.Category, Status: TicketStatus(t.Status), Urgent: t.Important, CreatedAt: t.CreatedAt, Messages: []TicketMessage{}}
	for _, m := range t.Messages {
		sender := m.Sender
		if sender == "system" {
			sender = "team"
		}
		out.Messages = append(out.Messages, TicketMessage{Id: m.ID, CreatedAt: m.CreatedAt, Sender: TicketMessageSender(sender), Name: m.AuthorName, Body: m.Body})
	}
	if k := t.Offer; k != nil {
		out.Offer = &CustomOffer{Name: k.Name, Items: list(k.Items), Rent: k.Rent, OutletLimit: k.OutletLimit, StaffLimit: k.StaffLimit, Status: CustomOfferStatus(k.Status),
			Flow: k.Flow, Excludes: list(k.Excludes), DueOn: k.DueOn, ExpiresAt: k.ExpiresAt, Expired: (k.Status == "offered" || k.Status == "awaiting") && k.ExpiresAt != nil && !k.ExpiresAt.After(time.Now()),
			MinMonths: k.MinMonths, Prepaid: k.Prepaid, Built: []int32{}, News: k.News, NewsAt: k.NewsAt, TrialUntil: k.TrialUntil, DepositId: k.DepositInvoice}
		out.Offer.Built = append(out.Offer.Built, k.Built...)
	}
	if len(t.Setups) > 0 {
		all := []SetupSession{}
		for _, x := range t.Setups {
			all = append(all, SetupSession{Id: x.ID, Number: x.Number, Status: SetupSessionStatus(x.Status), Options: append([]time.Time{}, x.Options...), StartsAt: x.StartsAt, Team: x.AssigneeName, Ticks: list(x.Ticks), Note: x.Note, MovesLeft: max(1-x.Moved, 0), Refundable: x.InvoiceID != nil, RefundAsked: x.RefundAt != nil, Version: x.Version})
		}
		out.Setups = &all
	}
	return out
}

func (s server) ListTickets(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	rows, err := s.support.List(r.Context(), s.caller(r), tenantId, businessId)
	out := TicketList{Items: []Ticket{}}
	for _, t := range rows {
		out.Items = append(out.Items, ticket(t))
	}
	respond(w, r, err, out)
}

func (s server) SendTicket(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params SendTicketParams) {
	var in SendTicketRequest
	if !decode(w, r, &in) {
		return
	}
	t, err := s.support.Send(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, support.Input{Category: in.Category, Title: in.Title, Body: in.Body, Urgent: in.Urgent != nil && *in.Urgent})
	respondAs(w, r, http.StatusCreated, err, ticket(t))
}

func (s server) ReplyTicket(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, ticketId TicketId, params ReplyTicketParams) {
	var in ReplyTicketRequest
	if !decode(w, r, &in) {
		return
	}
	t, err := s.support.Reply(r.Context(), s.caller(r), tenantId, businessId, ticketId, params.IdempotencyKey, in.Body)
	respond(w, r, err, ticket(t))
}

func (s server) CloseTicket(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, ticketId TicketId) {
	t, err := s.support.Close(r.Context(), s.caller(r), tenantId, businessId, ticketId)
	respond(w, r, err, ticket(t))
}

func (s server) AnswerOffer(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, ticketId TicketId) {
	var in OfferAnswerRequest
	if !decode(w, r, &in) {
		return
	}
	t, err := s.support.Answer(r.Context(), s.caller(r), tenantId, businessId, ticketId, in.Agree)
	respond(w, r, err, ticket(t))
}

func (s server) StepOffer(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, ticketId TicketId) {
	var in StepOfferRequest
	if !decode(w, r, &in) {
		return
	}
	t, err := s.billing.StepOffer(r.Context(), s.caller(r), tenantId, businessId, ticketId, in.Action, or(in.Note))
	respond(w, r, err, ticket(t))
}

func (s server) ChangeSetup(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, ticketId TicketId) {
	var in ChangeSetupRequest
	if !decode(w, r, &in) {
		return
	}
	step := support.Step{Session: in.SessionId, Action: string(in.Action), Version: in.Version}
	if in.Times != nil {
		step.Times = *in.Times
	}
	if in.Note != nil {
		step.Note = *in.Note
	}
	t, err := s.support.Setup(r.Context(), s.caller(r), tenantId, businessId, ticketId, step)
	respond(w, r, err, ticket(t))
}

func (s server) ListNotices(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	rows, err := s.support.Notices(r.Context(), s.caller(r), tenantId, businessId)
	out := NoticeList{Items: []Notice{}}
	for _, n := range rows {
		out.Items = append(out.Items, Notice{Id: n.ID, Title: n.Title, Body: n.Body, Important: n.Important})
	}
	respond(w, r, err, out)
}

func hardwareOrder(o hardware.Order) HardwareOrder {
	out := HardwareOrder{Id: o.ID, Number: o.Number, CreatedAt: o.CreatedAt, Lines: []HardwareLine{}, Devices: o.Devices, Address: o.Address, Note: o.Note, Total: o.Total, Status: HardwareOrderStatus(o.Status), Courier: o.Courier, Tracking: o.Tracking,
		Warranties: []HardwareWarranty{}, Claims: []HardwareClaim{}, History: []HardwareStep{}}
	for _, l := range o.Prices {
		price := l.Price.String()
		out.Lines = append(out.Lines, HardwareLine{Name: l.Name, Qty: l.Qty, Price: &price})
	}
	if len(o.Prices) == 0 {
		for _, l := range o.Lines {
			out.Lines = append(out.Lines, HardwareLine{Name: l.Name, Qty: l.Qty})
		}
	}
	out.Shipping, out.ArrivesOn, out.Eta, out.TrackUrl = o.Shipping, o.ArrivesOn, o.Eta, o.TrackUrl
	out.Serials, out.Checks = []HardwareSerial{}, []HardwareCheck{}
	for _, x := range o.Serials {
		out.Serials = append(out.Serials, HardwareSerial{Device: x.Device, Number: x.Number})
	}
	for _, x := range o.Checks {
		out.Checks = append(out.Checks, HardwareCheck{Device: x.Device, Text: x.Text, Done: x.Done})
	}
	for _, x := range o.Warranties {
		out.Warranties = append(out.Warranties, HardwareWarranty{Device: x.Device, Until: x.Until})
	}
	for _, x := range o.Claims {
		out.Claims = append(out.Claims, HardwareClaim{Id: x.ID, CreatedAt: x.CreatedAt, Device: x.Device, Serial: x.Serial, NewSerial: x.NewSerial, Kind: HardwareClaimKind(x.Kind), Fault: HardwareClaimFault(x.Fault), Problem: x.Problem, Status: HardwareClaimStatus(x.Status), Answer: x.Answer,
			OutCourier: x.OutCourier, OutTracking: x.OutTracking, HomeCourier: x.HomeCourier, HomeTracking: x.HomeTracking, CanAgain: x.Status == "rejected" && x.Again == 0})
	}
	for _, x := range o.History {
		out.History = append(out.History, HardwareStep{At: x.CreatedAt, Status: x.Status})
	}
	return out
}

func (s server) ListHardwareOrders(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	rows, err := s.hardware.List(r.Context(), s.caller(r), tenantId, businessId)
	out := HardwareOrderList{Items: []HardwareOrder{}}
	for _, o := range rows {
		out.Items = append(out.Items, hardwareOrder(o))
	}
	respond(w, r, err, out)
}

func (s server) OrderHardware(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params OrderHardwareParams) {
	var in OrderHardwareRequest
	if !decode(w, r, &in) {
		return
	}
	o, err := s.hardware.Order(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, hardware.Input{Bundles: in.Bundles, Items: in.Items, Address: in.Address, Note: in.Note, Sure: in.Sure})
	respondAs(w, r, http.StatusCreated, err, hardwareOrder(o))
}

func (s server) ActHardwareOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, orderId OrderId) {
	var in HardwareActionRequest
	if !decode(w, r, &in) {
		return
	}
	o, err := s.hardware.Act(r.Context(), s.caller(r), tenantId, businessId, orderId, in.Action)
	respond(w, r, err, hardwareOrder(o))
}

func (s server) ClaimHardware(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, orderId OrderId) {
	var in HardwareClaimRequest
	if !decode(w, r, &in) {
		return
	}
	o, err := s.hardware.Claim(r.Context(), s.caller(r), tenantId, businessId, orderId, hardware.Report{Device: in.Device, Serial: or(in.Serial), Kind: or(in.Kind), Fault: or(in.Fault), Problem: in.Problem})
	respond(w, r, err, hardwareOrder(o))
}

func (s server) StepHardwareClaim(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, orderId OrderId, claimId ClaimId) {
	var in StepClaimRequest
	if !decode(w, r, &in) {
		return
	}
	o, err := s.hardware.StepClaim(r.Context(), s.caller(r), tenantId, businessId, orderId, claimId, hardware.ClaimStep{Action: in.Action, Courier: or(in.Courier), Tracking: or(in.Tracking), Note: or(in.Note)})
	respond(w, r, err, hardwareOrder(o))
}

func planOf(p plan.Current) Plan {
	out := Plan{Key: p.Key, Name: p.Name, Status: PlanStatus(p.Status), StartAt: p.Start, EndAt: p.EndAt, OutletLimit: p.OutletLimit, StaffLimit: p.StaffLimit}
	if first, last := p.Next(); first != nil {
		out.NextName, out.NextEndAt = &first.Name, &last.EndAt
	}
	return out
}
