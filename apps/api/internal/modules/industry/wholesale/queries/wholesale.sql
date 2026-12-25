-- name: AddShipment :exec
INSERT INTO industry_wholesale.shipments (tenant_id, order_id, seq, position, quantity, actor_id) VALUES ($1, $2, $3, $4, $5, $6);

-- name: ListShipments :many
SELECT order_id, seq, position, quantity, actor_id, created_at FROM industry_wholesale.shipments WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, seq, position;

-- name: AddReceipt :exec
INSERT INTO industry_wholesale.receipts (tenant_id, order_id, position, sent, received, reason, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: CountReceipts :one
SELECT count(*) FROM industry_wholesale.receipts WHERE tenant_id = $1 AND order_id = $2;
