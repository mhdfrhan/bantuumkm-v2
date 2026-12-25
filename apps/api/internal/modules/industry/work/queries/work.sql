-- name: AddPickup :exec
INSERT INTO industry_work.pickups (tenant_id, order_id, seq, position, quantity, actor_id) VALUES ($1, $2, $3, $4, $5, $6);

-- name: ListPickups :many
SELECT order_id, seq, position, quantity, actor_id, created_at FROM industry_work.pickups WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, seq, position;
