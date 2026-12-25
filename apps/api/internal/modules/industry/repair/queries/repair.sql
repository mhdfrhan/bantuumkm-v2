-- name: LastEstimate :one
SELECT version, total, approved_at FROM industry_repair.estimates WHERE tenant_id = $1 AND order_id = $2 ORDER BY version DESC LIMIT 1;

-- name: AddEstimate :exec
INSERT INTO industry_repair.estimates (tenant_id, order_id, version, total, actor_id) VALUES ($1, $2, $3, $4, $5);

-- name: ApproveEstimate :execrows
UPDATE industry_repair.estimates SET approved_at = now(), approved_through = $4, approved_by = $5 WHERE tenant_id = $1 AND order_id = $2 AND version = $3 AND approved_at IS NULL;

-- name: AddClaim :exec
INSERT INTO industry_repair.claims (tenant_id, order_id, origin_id) VALUES ($1, $2, $3);

-- name: ListClaims :many
SELECT order_id, origin_id FROM industry_repair.claims WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]);
