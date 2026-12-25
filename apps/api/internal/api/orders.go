package api

import (
	"net/http"

	. "bantuumkm/api/internal/contract"
)

/* Kerjaan di papan */

func (s server) ListOrders(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListOrdersParams) {
	out, err := s.orders.List(r.Context(), s.caller(r), at(tenantId, businessId, outletId), string(params.Module), params.State == "open", params.Cursor)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) GetOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	out, err := s.orders.Get(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) DeleteOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params DeleteOrderParams) {
	s.done(w, r, s.orders.Delete(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, int32(params.ExpectedVersion)))
}

func (s server) AddOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddOrderParams) {
	var in AddOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Add(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) AddKitchenOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddKitchenOrderParams) {
	var in KitchenOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Kitchen(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) UpdateOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params UpdateOrderParams) {
	var in UpdateOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Update(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) MoveOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params MoveOrderParams) {
	var in MoveOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Move(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) NoteOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params NoteOrderParams) {
	var in NoteOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Note(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) PayOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params PayOrderParams) {
	var in PayOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Pay(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) CancelOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params CancelOrderParams) {
	var in CancelOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Cancel(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) DiscountOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params DiscountOrderParams) {
	var in DiscountOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Discount(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddOrderLines(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params AddOrderLinesParams) {
	var in AddOrderLinesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.AddLines(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ShipOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params ShipOrderParams) {
	var in QuantitiesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Ship(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ReceiveOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params ReceiveOrderParams) {
	var in ReceiveOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Receive(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) PickUpOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params PickUpOrderParams) {
	var in QuantitiesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.PickUp(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) HandOverRental(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params HandOverRentalParams) {
	var in HandOverRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.HandOver(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ReturnRental(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params ReturnRentalParams) {
	var in ReturnRentalRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.TakeBack(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ReadyRental(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params ReadyRentalParams) {
	var in OrderVersionRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Ready(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) PlanOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params PlanOrderParams) {
	var in PlanOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Plan(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AttendOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params AttendOrderParams) {
	var in AttendOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Attend(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ShareOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	out, err := s.orders.Share(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) RevokeOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	s.done(w, r, s.orders.Revoke(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId))
}

/* Pengaturan papan */

func (s server) GetBoard(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.orders.Board(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetTables(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in SetTablesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SetTables(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetGap(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in SetGapRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SetGap(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetPeakHours(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in SetPeakHoursRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SetPeaks(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddClass(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddClassParams) {
	var in ClassInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.AddClass(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) UpdateClass(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, classId ClassId, params UpdateClassParams) {
	var in ClassInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.UpdateClass(r.Context(), s.caller(r), at(tenantId, businessId, outletId), classId, int32(params.ExpectedVersion), in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) DeleteClass(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, classId ClassId, params DeleteClassParams) {
	s.done(w, r, s.orders.DeleteClass(r.Context(), s.caller(r), at(tenantId, businessId, outletId), classId, int32(params.ExpectedVersion)))
}

func (s server) Assist(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in AssistRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.ai.Fill(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respondAs(w, r, http.StatusOK, err, out)
}
