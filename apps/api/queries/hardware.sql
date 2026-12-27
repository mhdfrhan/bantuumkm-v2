-- name: ListHardwareOrders :many
SELECT * FROM hardware_orders WHERE tenant_id = $1 AND business_id = $2 ORDER BY created_at DESC, id LIMIT 200;

-- name: FindHardwareOrder :one
SELECT * FROM hardware_orders WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: CountHardwareOrders :one
SELECT count(*) AS total, count(*) FILTER (WHERE status IN ('requested', 'quoted')) AS open FROM hardware_orders WHERE tenant_id = $1;

-- name: InsertHardwareOrder :exec
INSERT INTO hardware_orders (tenant_id, id, business_id, number, lines, devices, sealed_address, note) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: MoveHardwareOrder :execrows
UPDATE hardware_orders SET status = sqlc.arg(status) WHERE tenant_id = $1 AND id = $2 AND status = sqlc.arg(old_status);

-- name: InsertHardwareHistory :exec
INSERT INTO hardware_history (tenant_id, order_id, status) VALUES ($1, $2, $3);

-- name: ListHardwareHistory :many
SELECT order_id, status, created_at FROM hardware_history WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(orders)::uuid[]) ORDER BY created_at;

-- name: InsertWarranty :exec
-- Tanggalnya dihitung di jam usahanya.
INSERT INTO hardware_warranties (tenant_id, order_id, device, until)
VALUES ($1, sqlc.arg(order_id), sqlc.arg(device), ((now() AT TIME ZONE (SELECT timezone FROM outlets u WHERE u.tenant_id = $1 AND u.business_id = sqlc.arg(business_id) ORDER BY u.created_at, u.id LIMIT 1)) + make_interval(months => sqlc.arg(months)::integer))::date);

-- name: ListWarranties :many
SELECT w.order_id, w.device, w.until, (w.until >= (now() AT TIME ZONE (SELECT u.timezone FROM outlets u WHERE u.tenant_id = o.tenant_id AND u.business_id = o.business_id ORDER BY u.created_at, u.id LIMIT 1))::date)::boolean AS live
FROM hardware_warranties w JOIN hardware_orders o ON o.tenant_id = w.tenant_id AND o.id = w.order_id
WHERE w.tenant_id = $1 AND w.order_id = ANY(sqlc.arg(orders)::uuid[]) ORDER BY w.device;

-- name: InsertClaim :exec
INSERT INTO hardware_claims (tenant_id, order_id, device, problem, serial, kind, fault) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: StepClaim :execrows
UPDATE hardware_claims SET status = $4, out_courier = $5, out_tracking = $6, again = $7, again_note = $8 WHERE tenant_id = $1 AND order_id = $2 AND id = $3 AND status = sqlc.arg(old_status);

-- name: UnreceivedOrders :many
-- Yang sudah lama dikirim atau sudah sampai tapi pemiliknya belum menekan apa-apa.
SELECT o.id, o.number, o.status, max(h.created_at)::timestamptz AS since FROM hardware_orders o JOIN hardware_history h ON h.tenant_id = o.tenant_id AND h.order_id = o.id AND h.status = o.status
WHERE o.tenant_id = $1 AND o.business_id = $2 AND o.status IN ('shipped', 'received') GROUP BY o.id, o.number, o.status;

-- name: ListClaims :many
SELECT * FROM hardware_claims WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(orders)::uuid[]) ORDER BY created_at DESC;
