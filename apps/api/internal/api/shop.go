package api

import (
	"net/http"

	"github.com/google/uuid"

	"bantuumkm/api/internal/workspace"

	. "bantuumkm/api/internal/contract"
)

func at(tenant, business, outlet uuid.UUID) workspace.At {
	return workspace.At{Tenant: tenant, Business: business, Outlet: outlet}
}

func search(s *Search) string {
	if s == nil {
		return ""
	}
	return *s
}

func (s server) OpenReceipt(w http.ResponseWriter, r *http.Request) {
	var in OpenReceiptRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.OpenReceipt(r.Context(), in.Code)
	respond(w, r, err, out)
}

func (s server) SetContainers(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in ContainersRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.customers.SetContainers(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) SetPoints(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in PointRulesRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.customers.SetPoints(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) SetCharges(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in ChargeRulesRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.customers.SetCharges(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) GetPointsHeld(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.customers.PointsHeld(r.Context(), s.caller(r), tenantId, businessId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListPoints(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, customerId CustomerId) {
	out, err := s.customers.Points(r.Context(), s.caller(r), tenantId, businessId, customerId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListCustomers(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params ListCustomersParams) {
	out, err := s.customers.List(r.Context(), s.caller(r), tenantId, businessId, params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddCustomer(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params AddCustomerParams) {
	var in CustomerInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.customers.Add(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) DeleteCustomer(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, customerId CustomerId) {
	s.done(w, r, s.customers.Delete(r.Context(), s.caller(r), tenantId, businessId, customerId))
}

func (s server) UpdateCustomer(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, customerId CustomerId) {
	var in CustomerInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.customers.Edit(r.Context(), s.caller(r), tenantId, businessId, customerId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListContainerMoves(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, customerId CustomerId) {
	out, err := s.customers.ContainerMoves(r.Context(), s.caller(r), tenantId, businessId, customerId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) GetCustomerHistory(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, customerId CustomerId) {
	out, err := s.customers.History(r.Context(), s.caller(r), tenantId, businessId, customerId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListApprovals(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.sales.Approvals(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) DecideApproval(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, approvalId ApprovalId, params DecideApprovalParams) {
	var in DecideRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.sales.Decide(r.Context(), s.caller(r), at(tenantId, businessId, outletId), approvalId, params.IdempotencyKey, in))
}

func (s server) MoveCash(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params MoveCashParams) {
	var in MoveCashRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.MoveCash(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) MoveContainers(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params MoveContainersParams) {
	var in MoveContainersRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.customers.Move(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) PayDebt(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, customerId CustomerId, params PayDebtParams) {
	var in PayRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.customers.Pay(r.Context(), s.caller(r), at(tenantId, businessId, outletId), customerId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListExpenses(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListExpensesParams) {
	out, err := s.cash.Expenses(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddExpense(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddExpenseParams) {
	var in AddExpenseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.AddExpense(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) CancelExpense(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, expenseId ExpenseId, params CancelExpenseParams) {
	var in ReasonRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.CancelExpense(r.Context(), s.caller(r), at(tenantId, businessId, outletId), expenseId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListHeldCarts(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.sales.Held(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) HoldCart(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params HoldCartParams) {
	var in HoldCartRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.Hold(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) DeleteHeldCart(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, heldId HeldId) {
	s.done(w, r, s.sales.DeleteHeld(r.Context(), s.caller(r), at(tenantId, businessId, outletId), heldId))
}

func (s server) ListProducts(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListProductsParams) {
	out, err := s.products.List(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor, search(params.Search))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddProduct(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddProductParams) {
	var in AddProductRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.products.Add(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) ImportProducts(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ImportProductsParams) {
	var in ImportRequest
	if !decodeBig(w, r, &in) {
		return
	}
	out, err := s.products.Import(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in.Items)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) DeleteProduct(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, productId ProductId) {
	s.done(w, r, s.products.Delete(r.Context(), s.caller(r), at(tenantId, businessId, outletId), productId))
}

func (s server) UpdateProduct(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, productId ProductId) {
	var in UpdateProductRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.products.Edit(r.Context(), s.caller(r), at(tenantId, businessId, outletId), productId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) MakeCodes(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in MakeCodesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.products.MakeCodes(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetBatches(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, productId ProductId) {
	var in SetBatchesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.inventory.SetBatches(r.Context(), s.caller(r), at(tenantId, businessId, outletId), productId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddDamage(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, productId ProductId, params AddDamageParams) {
	var in DamageRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.inventory.Damage(r.Context(), s.caller(r), at(tenantId, businessId, outletId), productId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetStock(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, productId ProductId) {
	var in SetStockRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.inventory.SetStock(r.Context(), s.caller(r), at(tenantId, businessId, outletId), productId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListPurchases(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListPurchasesParams) {
	out, err := s.purchasing.List(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddPurchaseParams) {
	var in AddPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Add(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) CancelPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, purchaseId PurchaseId, params CancelPurchaseParams) {
	var in CancelPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Cancel(r.Context(), s.caller(r), at(tenantId, businessId, outletId), purchaseId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) PayPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, purchaseId PurchaseId, params PayPurchaseParams) {
	var in PayRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Pay(r.Context(), s.caller(r), at(tenantId, businessId, outletId), purchaseId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ReceivePurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, purchaseId PurchaseId, params ReceivePurchaseParams) {
	var in ReceivePurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Receive(r.Context(), s.caller(r), at(tenantId, businessId, outletId), purchaseId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) RefundPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, purchaseId PurchaseId, params RefundPurchaseParams) {
	var in PayRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Refund(r.Context(), s.caller(r), at(tenantId, businessId, outletId), purchaseId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ReturnPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, purchaseId PurchaseId, params ReturnPurchaseParams) {
	var in ReturnPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Return(r.Context(), s.caller(r), at(tenantId, businessId, outletId), purchaseId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) QuoteCart(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in Cart
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.Quote(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListRecurring(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.cash.Recurring(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddRecurring(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddRecurringParams) {
	var in RecurringInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.AddRecurring(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) DeleteRecurring(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, recurringId RecurringId) {
	s.done(w, r, s.cash.DeleteRecurring(r.Context(), s.caller(r), at(tenantId, businessId, outletId), recurringId))
}

func (s server) UpdateRecurring(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, recurringId RecurringId) {
	var in RecurringInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.EditRecurring(r.Context(), s.caller(r), at(tenantId, businessId, outletId), recurringId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListSales(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListSalesParams) {
	out, err := s.sales.List(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) Sell(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params SellParams) {
	var in SellRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.Sell(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) RevokeReceipt(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, saleId SaleId) {
	s.done(w, r, s.sales.RevokeReceipt(r.Context(), s.caller(r), at(tenantId, businessId, outletId), saleId))
}

func (s server) ShareReceipt(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, saleId SaleId) {
	out, err := s.sales.ShareReceipt(r.Context(), s.caller(r), at(tenantId, businessId, outletId), saleId)
	if err == nil {
		out.Phone, err = s.shops.BuyerPhone(r.Context(), s.caller(r), at(tenantId, businessId, outletId), saleId)
	}
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) RequestReturn(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, saleId SaleId, params RequestReturnParams) {
	var in ReturnRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.sales.AskRefund(r.Context(), s.caller(r), at(tenantId, businessId, outletId), saleId, params.IdempotencyKey, in))
}

func (s server) ReturnSale(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, saleId SaleId, params ReturnSaleParams) {
	var in ReturnRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.Refund(r.Context(), s.caller(r), at(tenantId, businessId, outletId), saleId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) GetShift(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.cash.Shift(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListShifts(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListShiftsParams) {
	out, err := s.cash.Shifts(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) OpenShift(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params OpenShiftParams) {
	var in OpenShiftRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.Open(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) CloseShift(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params CloseShiftParams) {
	var in CloseShiftRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.cash.Close(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) CountStock(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params CountStockParams) {
	var in CountRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.inventory.Count(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListMovements(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListMovementsParams) {
	out, err := s.inventory.Movements(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor, params.ProductId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListTransfers(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListTransfersParams) {
	out, err := s.inventory.Transfers(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SendStock(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params SendStockParams) {
	var in SendStockRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.inventory.Send(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) CancelTransfer(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, transferId TransferId, params CancelTransferParams) {
	out, err := s.inventory.Cancel(r.Context(), s.caller(r), at(tenantId, businessId, outletId), transferId, params.IdempotencyKey)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ReceiveStock(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, transferId TransferId, params ReceiveStockParams) {
	var in ReceiveStockRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.inventory.Receive(r.Context(), s.caller(r), at(tenantId, businessId, outletId), transferId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetPricing(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in PricingRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.products.SetPricing(r.Context(), s.caller(r), tenantId, businessId, in))
}

func (s server) ListSuppliers(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.purchasing.Suppliers(r.Context(), s.caller(r), tenantId, businessId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddSupplier(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params AddSupplierParams) {
	var in SupplierInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.AddSupplier(r.Context(), s.caller(r), tenantId, businessId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) DeleteSupplier(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, supplierId SupplierId) {
	s.done(w, r, s.purchasing.DeleteSupplier(r.Context(), s.caller(r), tenantId, businessId, supplierId))
}

func (s server) UpdateSupplier(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, supplierId SupplierId) {
	var in SupplierInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.EditSupplier(r.Context(), s.caller(r), tenantId, businessId, supplierId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

/* Rencana beli */

func (s server) GetPurchasePlan(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.purchasing.Plan(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetReorderRule(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, productId ProductId) {
	var in ReorderRuleRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.purchasing.SetReorderRule(r.Context(), s.caller(r), at(tenantId, businessId, outletId), productId, in))
}

func (s server) AskPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AskPurchaseParams) {
	var in AskPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Ask(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) ApprovePurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, requestId RequestId) {
	var in AddPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.purchasing.Approve(r.Context(), s.caller(r), at(tenantId, businessId, outletId), requestId, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) RejectPurchase(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, requestId RequestId) {
	var in RejectPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.purchasing.Reject(r.Context(), s.caller(r), at(tenantId, businessId, outletId), requestId, in))
}
