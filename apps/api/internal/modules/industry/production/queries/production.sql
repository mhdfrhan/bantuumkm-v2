-- name: IssueBatch :exec
INSERT INTO industry_production.batches (tenant_id, order_id, position, planned, cost, issued_by) VALUES ($1, $2, $3, $4, $5, $6);

-- name: FindBatch :many
SELECT position, planned, cost, spoiled FROM industry_production.batches WHERE tenant_id = $1 AND order_id = $2 ORDER BY position;

-- name: ApproveBatch :execrows
UPDATE industry_production.batches SET spoiled = $4, approved_by = $5, approved_at = now() WHERE tenant_id = $1 AND order_id = $2 AND position = $3 AND spoiled IS NULL;
