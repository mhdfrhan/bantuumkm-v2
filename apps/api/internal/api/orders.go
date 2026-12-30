package api

import (
	"net/http"

	"github.com/google/uuid"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/workspace"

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
	if err == nil {
		out.Phone, err = s.shops.BuyerPhone(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId)
	}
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

/* Layar dapur. Tabletnya tidak punya akun, cuma kunci di cookie-nya sendiri. */

const screenCookie = "__Host-bantu_screen"

func (s server) screenCaller(r *http.Request) workspace.Caller {
	c := s.caller(r)
	c.User = uuid.Nil
	return c
}

func (s server) AskScreenCode(w http.ResponseWriter, r *http.Request) {
	key, out, err := s.orders.AskCode(r.Context(), ClientIP(r, s.cfg.TrustedProxies))
	if err == nil {
		http.SetCookie(w, cookie(screenCookie, string(key), int(identity.DeviceAge.Seconds())))
	}
	respond(w, r, err, out)
}

func (s server) GetKitchenScreen(w http.ResponseWriter, r *http.Request) {
	out, err := s.orders.Screen(r.Context(), token(r, screenCookie), s.screenCaller(r))
	respond(w, r, err, out)
}

func (s server) UpdateScreenTicket(w http.ResponseWriter, r *http.Request) {
	var in UpdateScreenTicketRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.UpdateTicket(r.Context(), token(r, screenCookie), s.screenCaller(r), in)
	respond(w, r, err, out)
}

func (s server) ListKitchenScreens(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.orders.Screens(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respond(w, r, err, out)
}

func (s server) AddKitchenScreen(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in AddKitchenScreenRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.AddScreen(r.Context(), s.caller(r), at(tenantId, businessId, outletId), ClientIP(r, s.cfg.TrustedProxies), in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) DeleteKitchenScreen(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, screenId ScreenId) {
	s.done(w, r, s.orders.RemoveScreen(r.Context(), s.caller(r), at(tenantId, businessId, outletId), screenId))
}

/* Dokumen usaha */

func (s server) ListDocuments(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	out, err := s.orders.Documents(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddDocument(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId) {
	var in AddDocumentRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.AddDocument(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) ShareDocument(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, documentId DocumentId) {
	out, err := s.orders.ShareDocument(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, documentId)
	respond(w, r, err, out)
}

func (s server) RevokeDocument(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, documentId DocumentId) {
	s.done(w, r, s.orders.RevokeDocument(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, documentId))
}

func (s server) GetDocumentSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	out, err := s.orders.DocumentSettings(r.Context(), s.caller(r), tenantId, businessId)
	respond(w, r, err, out)
}

func (s server) SetDocumentSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in DocumentSettingsRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SetDocumentSettings(r.Context(), s.caller(r), tenantId, businessId, in)
	respond(w, r, err, out)
}

func (s server) OpenDocument(w http.ResponseWriter, r *http.Request) {
	var in OpenDocumentRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.OpenDocument(r.Context(), in.Code)
	respond(w, r, err, out)
}

func (s server) AcceptDocument(w http.ResponseWriter, r *http.Request) {
	var in OpenDocumentRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.AcceptDocument(r.Context(), in.Code)
	respond(w, r, err, out)
}

/* Pesan dari meja */

func (s server) OpenTableMenu(w http.ResponseWriter, r *http.Request) {
	var in TableMenuRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.TableMenu(r.Context(), s.screenCaller(r), in.Code)
	respond(w, r, err, out)
}

func (s server) SendTableOrder(w http.ResponseWriter, r *http.Request) {
	var in SendTableOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SendTable(r.Context(), s.screenCaller(r), ClientIP(r, s.cfg.TrustedProxies), in)
	respond(w, r, err, out)
}

func (s server) GetTableOrder(w http.ResponseWriter, r *http.Request) {
	var in TableOrderStatusRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.TableOrder(r.Context(), in.Code, in.Id)
	respond(w, r, err, out)
}

func (s server) ListTableOrders(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.orders.TableOrders(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respond(w, r, err, out)
}

func (s server) OpenTableOrders(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in OpenTableOrdersRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.orders.OpenTables(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in.Open))
}

func (s server) ApproveTableOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, requestId RequestId) {
	var in ApproveTableOrderRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.ApproveTable(r.Context(), s.caller(r), at(tenantId, businessId, outletId), requestId, in)
	respond(w, r, err, out)
}

func (s server) RejectTableOrder(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, requestId RequestId) {
	var in RejectPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.orders.RejectTable(r.Context(), s.caller(r), at(tenantId, businessId, outletId), requestId, in))
}

func (s server) ListTableCodes(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.orders.TableCodes(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respond(w, r, err, out)
}

func (s server) RenewTableCodes(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in RenewTableCodesRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.RenewTableCodes(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in.Tables)
	respond(w, r, err, out)
}

func (s server) OpenBookingPage(w http.ResponseWriter, r *http.Request) {
	var in BookingCodeRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.BookingPage(r.Context(), s.screenCaller(r), in.Code)
	respond(w, r, err, out)
}

func (s server) ListBookingSlots(w http.ResponseWriter, r *http.Request) {
	var in BookingSlotsRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.BookingSlots(r.Context(), s.screenCaller(r), in)
	respond(w, r, err, out)
}

func (s server) SendBooking(w http.ResponseWriter, r *http.Request) {
	var in SendBookingRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SendBooking(r.Context(), s.screenCaller(r), ClientIP(r, s.cfg.TrustedProxies), in)
	respond(w, r, err, out)
}

func (s server) GetBooking(w http.ResponseWriter, r *http.Request) {
	var in BookingStatusRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Booking(r.Context(), in.Code, in.Id)
	respond(w, r, err, out)
}

func (s server) ListBookings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.orders.Bookings(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respond(w, r, err, out)
}

func (s server) SetBookingSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in BookingSettingsRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.SetBookings(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respond(w, r, err, out)
}

func (s server) RenewBookingLink(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.orders.RenewBookingLink(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respond(w, r, err, out)
}

func (s server) CloseBookingDay(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	var in BookingClosureRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.CloseBookingDay(r.Context(), s.caller(r), at(tenantId, businessId, outletId), in)
	respond(w, r, err, out)
}

func (s server) ApproveBooking(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, requestId RequestId) {
	var in ApproveBookingRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.ApproveBooking(r.Context(), s.caller(r), at(tenantId, businessId, outletId), requestId, in)
	respond(w, r, err, out)
}

func (s server) RejectBooking(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, requestId RequestId) {
	var in RejectPurchaseRequest
	if !decode(w, r, &in) {
		return
	}
	s.done(w, r, s.orders.RejectBooking(r.Context(), s.caller(r), at(tenantId, businessId, outletId), requestId, in))
}

/* Langganan bulanan, barang bawaan, dan bahan titipan */

func (s server) ListSubscriptions(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params ListSubscriptionsParams) {
	out, err := s.orders.Plans(r.Context(), s.caller(r), at(tenantId, businessId, outletId), string(params.Module))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddSubscription(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddSubscriptionParams) {
	var in SubscriptionInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.AddPlan(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) UpdateSubscription(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, subscriptionId SubscriptionId, params UpdateSubscriptionParams) {
	var in UpdateSubscriptionRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.ChangePlan(r.Context(), s.caller(r), at(tenantId, businessId, outletId), subscriptionId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) ListCarries(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId) {
	out, err := s.sales.Carries(r.Context(), s.caller(r), at(tenantId, businessId, outletId))
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) AddCarry(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, params AddCarryParams) {
	var in CarryInput
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.Carry(r.Context(), s.caller(r), at(tenantId, businessId, outletId), params.IdempotencyKey, in)
	respondAs(w, r, http.StatusCreated, err, out)
}

func (s server) CheckCarry(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, carryId CarryId, params CheckCarryParams) {
	var in CheckCarryRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.sales.CheckCarry(r.Context(), s.caller(r), at(tenantId, businessId, outletId), carryId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}

func (s server) SetOrderMaterials(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, outletId OutletId, orderId OrderId, params SetOrderMaterialsParams) {
	var in OrderMaterialsRequest
	if !decode(w, r, &in) {
		return
	}
	out, err := s.orders.Materials(r.Context(), s.caller(r), at(tenantId, businessId, outletId), orderId, params.IdempotencyKey, in)
	respondAs(w, r, http.StatusOK, err, out)
}
