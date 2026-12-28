-- name: OpenBalance :exec
INSERT INTO stock_balances (tenant_id, business_id, outlet_id, product_id, quantity) VALUES ($1, $2, $3, $4, 0) ON CONFLICT (tenant_id, product_id) DO NOTHING;

-- name: AddBalance :one
UPDATE stock_balances SET quantity = quantity + sqlc.arg(delta)::qty WHERE tenant_id = $1 AND product_id = $2 RETURNING quantity;

-- name: InsertMovement :exec
INSERT INTO stock_movements (tenant_id, business_id, outlet_id, id, product_id, kind, quantity, balance, reason, reference, event_id, line, origin_id, value, actor_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15);

-- name: InsertMovementBatch :exec
INSERT INTO stock_movement_batches (tenant_id, movement_id, batch_id, code, expires_on, quantity) VALUES ($1, $2, $3, $4, $5, $6);

-- name: InsertBatch :exec
INSERT INTO stock_batches (tenant_id, business_id, outlet_id, product_id, id, code, expires_on, quantity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: AddToBatch :execrows
UPDATE stock_batches SET quantity = quantity + sqlc.arg(delta)::qty WHERE tenant_id = $1 AND product_id = $2 AND id = $3;

-- name: SetBatch :execrows
UPDATE stock_batches SET code = $4, expires_on = $5, quantity = $6 WHERE tenant_id = $1 AND product_id = $2 AND id = $3;

-- name: ListOriginBatches :many
-- Tanggal yang keluar karena satu kejadian dan belum balik.
SELECT b.batch_id, b.code, b.expires_on, (-sum(b.quantity))::qty AS quantity
FROM stock_movement_batches b JOIN stock_movements m ON m.tenant_id = b.tenant_id AND m.id = b.movement_id
WHERE b.tenant_id = $1 AND m.product_id = $2 AND (m.event_id = sqlc.arg(origin)::uuid OR m.origin_id = sqlc.arg(origin)::uuid)
GROUP BY b.batch_id, b.code, b.expires_on HAVING sum(b.quantity) < 0 ORDER BY b.expires_on NULLS LAST, b.batch_id;

-- name: InsertLoss :exec
INSERT INTO stock_losses (tenant_id, business_id, outlet_id, event_id, value) VALUES ($1, $2, $3, $4, $5);

-- name: ListMovements :many
SELECT m.id, m.created_at, m.product_id, p.name, p.base_unit, m.quantity, m.balance, m.reason, a.display_name AS actor, m.reference, m.value
FROM stock_movements m JOIN products p ON p.tenant_id = m.tenant_id AND p.id = m.product_id JOIN memberships a ON a.tenant_id = m.tenant_id AND a.id = m.actor_id
WHERE m.tenant_id = $1 AND m.outlet_id = $2 AND (sqlc.narg(product_id)::uuid IS NULL OR m.product_id = sqlc.narg(product_id)::uuid)
  AND (m.created_at, m.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY m.created_at DESC, m.id DESC LIMIT sqlc.arg(size);

-- name: InsertTransfer :exec
INSERT INTO stock_transfers (tenant_id, business_id, id, number, from_outlet, to_outlet, note, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: InsertTransferLines :batchexec
INSERT INTO stock_transfer_lines (tenant_id, transfer_id, position, product_id, name, unit, quantity, cost) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: LockTransfer :one
SELECT id, number, from_outlet, to_outlet, status FROM stock_transfers WHERE tenant_id = $1 AND business_id = $2 AND id = $3 FOR UPDATE;

-- name: CloseTransfer :exec
UPDATE stock_transfers SET status = $3, difference = $4, closed_by = $5, closed_at = now() WHERE tenant_id = $1 AND id = $2;

-- name: SetTransferReceived :batchexec
UPDATE stock_transfer_lines SET received = $4 WHERE tenant_id = $1 AND transfer_id = $2 AND position = $3;

-- name: ListTransfers :many
SELECT t.id, t.number, t.created_at, a.display_name AS actor, t.from_outlet, t.to_outlet, f.name AS from_name, o.name AS to_name, t.status, t.note, t.difference
FROM stock_transfers t JOIN memberships a ON a.tenant_id = t.tenant_id AND a.id = t.created_by
JOIN outlets f ON f.tenant_id = t.tenant_id AND f.id = t.from_outlet JOIN outlets o ON o.tenant_id = t.tenant_id AND o.id = t.to_outlet
WHERE t.tenant_id = $1 AND (t.from_outlet = sqlc.arg(outlet_id)::uuid OR t.to_outlet = sqlc.arg(outlet_id)::uuid) AND (sqlc.narg(id)::uuid IS NULL OR t.id = sqlc.narg(id)::uuid)
  AND (t.created_at, t.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY t.created_at DESC, t.id DESC LIMIT sqlc.arg(size);

-- name: LoadTransferLines :many
SELECT transfer_id, position, product_id, name, unit, quantity, received, cost FROM stock_transfer_lines WHERE tenant_id = $1 AND transfer_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY transfer_id, position;

-- name: ListTransferBatches :many
SELECT m.product_id, b.batch_id, b.code, b.expires_on, (-b.quantity)::qty AS quantity
FROM stock_movement_batches b JOIN stock_movements m ON m.tenant_id = b.tenant_id AND m.id = b.movement_id
WHERE b.tenant_id = $1 AND m.event_id = sqlc.arg(transfer_id)::uuid AND m.kind = 'transfer_out' ORDER BY m.product_id, b.expires_on NULLS LAST, b.batch_id;

-- name: SumOriginTaken :one
-- Yang benar-benar keluar karena satu nota dan belum balik. Retur tidak boleh menambah stok melebihi ini.
SELECT (-coalesce(sum(quantity), 0))::qty FROM stock_movements WHERE tenant_id = $1 AND product_id = $2 AND (event_id = sqlc.arg(origin)::uuid OR origin_id = sqlc.arg(origin)::uuid);

-- name: InsertSaleLineStock :batchexec
INSERT INTO sale_line_stock (tenant_id, sale_id, position, product_id, quantity) VALUES ($1, $2, $3, $4, $5);

-- name: ListSaleLineStock :many
SELECT position, product_id, quantity FROM sale_line_stock WHERE tenant_id = $1 AND sale_id = $2 ORDER BY position, product_id;
