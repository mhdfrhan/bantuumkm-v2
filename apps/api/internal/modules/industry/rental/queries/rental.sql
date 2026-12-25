-- name: ListOverlaps :many
-- Yang masih di luar atau dirawat dihitung sampai sekarang walau janjinya sudah lewat, dan sejak keluarnya walau diambil lebih awal.
SELECT product_id, sum(quantity - freed)::qty AS busy FROM industry_rental.bookings
WHERE tenant_id = $1 AND outlet_id = $2 AND order_id <> sqlc.arg(order_id)::uuid AND product_id = ANY(sqlc.arg(products)::uuid[]) AND freed < quantity
  AND CASE WHEN out_at IS NULL THEN starts_at ELSE least(starts_at, out_at) END < sqlc.arg(until)::timestamptz
  AND CASE WHEN out_at IS NULL THEN ends_at ELSE greatest(ends_at, now()) END > sqlc.arg(since)::timestamptz
GROUP BY product_id;

-- name: ListOut :many
SELECT product_id, sum(quantity - freed)::qty AS busy FROM industry_rental.bookings
WHERE tenant_id = $1 AND outlet_id = $2 AND order_id <> sqlc.arg(order_id)::uuid AND product_id = ANY(sqlc.arg(products)::uuid[]) AND freed < quantity AND out_at IS NOT NULL
GROUP BY product_id;

-- name: SetBooking :exec
INSERT INTO industry_rental.bookings (tenant_id, outlet_id, order_id, position, product_id, quantity, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: MoveBookings :exec
UPDATE industry_rental.bookings SET starts_at = $3, ends_at = $4 WHERE tenant_id = $1 AND order_id = $2;

-- name: ClearBookings :exec
DELETE FROM industry_rental.bookings WHERE tenant_id = $1 AND order_id = $2;

-- name: SendOut :exec
UPDATE industry_rental.bookings SET out_at = now() WHERE tenant_id = $1 AND order_id = $2 AND out_at IS NULL;

-- name: SetFreed :exec
UPDATE industry_rental.bookings SET freed = $4 WHERE tenant_id = $1 AND order_id = $2 AND position = $3;

-- name: AddHandover :exec
INSERT INTO industry_rental.handovers (tenant_id, order_id, deposit, method, actor_id) VALUES ($1, $2, $3, $4, $5);

-- name: SettleHandover :execrows
UPDATE industry_rental.handovers SET returned = $3, reason = $4, settled_at = now(), settled_by = $5 WHERE tenant_id = $1 AND order_id = $2 AND settled_at IS NULL;

-- name: ListHandovers :many
SELECT order_id, deposit, method, returned, settled_at FROM industry_rental.handovers WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]);

-- name: AddReturn :exec
INSERT INTO industry_rental.returns (tenant_id, order_id, seq, position, quantity, care, lost, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: CareDone :exec
UPDATE industry_rental.returns SET care = false WHERE tenant_id = $1 AND order_id = $2 AND care;

-- name: ListReturns :many
SELECT order_id, seq, position, quantity, care, lost, actor_id, created_at FROM industry_rental.returns WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, seq, position;
