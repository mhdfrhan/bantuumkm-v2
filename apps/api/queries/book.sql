-- name: FindBookingLink :one
SELECT tenant_id, business_id, outlet_id FROM identity.booking_links WHERE code_hash = $1 AND revoked_at IS NULL;

-- name: LastBookingLink :one
SELECT coalesce(max(generation), 0)::integer AS last, coalesce(max(generation) FILTER (WHERE revoked_at IS NULL), 0)::integer AS live
FROM identity.booking_links WHERE tenant_id = $1 AND outlet_id = $2;

-- name: RevokeBookingLink :exec
UPDATE identity.booking_links SET revoked_at = now() WHERE tenant_id = $1 AND outlet_id = $2 AND revoked_at IS NULL;

-- name: InsertBookingLink :exec
INSERT INTO identity.booking_links (code_hash, tenant_id, business_id, outlet_id, generation) VALUES ($1, $2, $3, $4, $5);

-- name: FindBookingSettings :one
SELECT is_open, days, starts, ends, capacity, notice_hours, horizon_days, terms, version FROM booking_settings WHERE tenant_id = $1 AND outlet_id = $2;

-- name: InsertBookingSettings :execrows
INSERT INTO booking_settings (tenant_id, business_id, outlet_id, is_open, days, starts, ends, capacity, notice_hours, horizon_days, terms)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT (tenant_id, outlet_id) DO NOTHING;

-- name: UpdateBookingSettings :execrows
UPDATE booking_settings SET is_open = $3, days = $4, starts = $5, ends = $6, capacity = $7, notice_hours = $8, horizon_days = $9, terms = $10, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND version = sqlc.arg(expected_version);

-- name: ListBookingServices :many
SELECT product_id, unit_id, minutes FROM booking_services WHERE tenant_id = $1 AND outlet_id = $2 ORDER BY position;

-- name: ClearBookingServices :exec
DELETE FROM booking_services WHERE tenant_id = $1 AND outlet_id = $2;

-- name: InsertBookingServices :batchexec
INSERT INTO booking_services (tenant_id, outlet_id, position, product_id, unit_id, minutes) VALUES ($1, $2, $3, $4, $5, $6);

-- name: ListBookingClosures :many
SELECT day FROM booking_closures WHERE tenant_id = $1 AND outlet_id = $2 AND day >= sqlc.arg(since)::date ORDER BY day;

-- name: CloseBookingDay :exec
INSERT INTO booking_closures (tenant_id, outlet_id, day) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING;

-- name: OpenBookingDay :exec
DELETE FROM booking_closures WHERE tenant_id = $1 AND outlet_id = $2 AND day = $3;

-- name: ListBusyTimes :many
-- Yang sedang menahan jam: permintaan yang belum dijawab dan jadwal yang belum selesai. Booking yang disetujui tetap
-- menahan jamnya walau uang mukanya belum masuk, supaya jamnya tidak ditawarkan lagi ke orang lain.
SELECT r.starts_at, r.ends_at FROM booking_requests r
WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND r.id <> sqlc.arg(skip_id)::uuid AND r.status = 'pending' AND r.created_at > sqlc.arg(after)::timestamptz AND r.starts_at < sqlc.arg(until)::timestamptz AND r.ends_at > sqlc.arg(since)::timestamptz
UNION ALL
SELECT o.starts_at::timestamptz, coalesce(o.ends_at, o.starts_at + interval '1 hour')::timestamptz FROM orders o
WHERE o.tenant_id = $1 AND o.outlet_id = $2 AND o.module = 'jadwal' AND NOT o.in_class AND o.closed_at IS NULL AND o.deleted_at IS NULL AND o.starts_at < sqlc.arg(until)::timestamptz AND coalesce(o.ends_at, o.starts_at + interval '1 hour') > sqlc.arg(since)::timestamptz
  AND (o.hold_until IS NULL OR o.hold_until > now() OR EXISTS (SELECT 1 FROM booking_requests b WHERE b.tenant_id = o.tenant_id AND b.order_id = o.id));

-- name: CountBookingRequests :one
SELECT count(*) AS outlet, count(*) FILTER (WHERE phone_key = $3) AS same_phone FROM booking_requests WHERE tenant_id = $1 AND outlet_id = $2 AND status = 'pending' AND created_at > sqlc.arg(after)::timestamptz;

-- name: InsertBookingRequest :exec
INSERT INTO booking_requests (tenant_id, business_id, outlet_id, id, product_id, unit_id, service, name, sealed_phone, phone_key, note, starts_at, ends_at, total)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14);

-- name: ForgetBookingPhones :exec
UPDATE booking_requests SET sealed_phone = NULL WHERE tenant_id = $1 AND outlet_id = $2 AND ends_at < now() - interval '30 days' AND sealed_phone IS NOT NULL;

-- name: FindBookingRequest :one
SELECT r.id, r.product_id, r.unit_id, r.service, r.name, r.sealed_phone, r.note, r.starts_at, r.ends_at, r.total, r.status, r.created_at, r.reason, r.order_id, (o.cancelled_at IS NOT NULL OR o.deleted_at IS NOT NULL)::boolean AS cancelled
FROM booking_requests r LEFT JOIN orders o ON o.tenant_id = r.tenant_id AND o.id = r.order_id WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND r.id = $3;

-- name: ListBookingRequests :many
SELECT r.id, r.product_id, r.unit_id, r.service, r.name, r.sealed_phone, r.note, r.starts_at, r.ends_at, r.total, r.status, r.created_at, r.reason, r.order_id, d.display_name AS decider
FROM booking_requests r LEFT JOIN memberships d ON d.tenant_id = r.tenant_id AND d.id = r.decided_by
WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND CASE WHEN r.status = 'pending' THEN r.created_at > sqlc.arg(after)::timestamptz ELSE r.decided_at > now() - interval '7 days' END
ORDER BY (r.status = 'pending') DESC, CASE WHEN r.status = 'pending' THEN r.created_at END, r.decided_at DESC LIMIT 140;

-- name: DecideBookingRequest :execrows
UPDATE booking_requests SET status = $4, decided_by = $5, decided_at = now(), reason = $6, order_id = $7 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND status = 'pending';

-- name: ListWaitingBookings :many
SELECT id, name, service, sealed_phone, starts_at FROM booking_requests
WHERE tenant_id = $1 AND outlet_id = $2 AND status = 'pending' AND created_at > sqlc.arg(after)::timestamptz AND starts_at >= sqlc.arg(since)::timestamptz AND starts_at < sqlc.arg(until)::timestamptz ORDER BY starts_at, id;

-- name: ListDayOrders :many
-- Semua jadwal di satu hari, beserta nomor yang dulu diisi pembookingnya atau yang ada di data pelanggannya.
SELECT o.id, o.title, coalesce(c.name, o.customer_name, '')::text AS name, o.starts_at::timestamptz AS starts_at, o.in_class, o.paid, o.stage, o.flow, o.sale_id, b.id AS booking_id, b.sealed_phone, c.id AS customer_id, c.sealed_contact
FROM orders o LEFT JOIN booking_requests b ON b.tenant_id = o.tenant_id AND b.order_id = o.id LEFT JOIN customers c ON c.tenant_id = o.tenant_id AND c.id = o.customer_id
WHERE o.tenant_id = $1 AND o.outlet_id = $2 AND o.module = 'jadwal' AND o.closed_at IS NULL AND o.deleted_at IS NULL AND o.starts_at >= sqlc.arg(since)::timestamptz AND o.starts_at < sqlc.arg(until)::timestamptz ORDER BY o.starts_at, o.id;
