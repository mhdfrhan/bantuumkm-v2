-- Barang yang dibawa sales keliling atau dititip ke warung.

-- name: InsertCarry :exec
INSERT INTO carries (tenant_id, business_id, outlet_id, id, number, flow, member_id, customer_id, note, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: InsertCarryLines :batchexec
INSERT INTO carry_lines (tenant_id, carry_id, position, product_id, name, unit, price, list_price, quantity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);

-- name: ListCarries :many
-- Yang masih di luar semuanya, ditambah yang sudah beres paling baru.
SELECT k.id, k.number, k.flow, k.member_id, k.customer_id, coalesce(m.display_name, c.name, '')::text AS holder, k.note, a.display_name AS actor, k.created_at, k.ended_at, k.version
FROM carries k LEFT JOIN memberships m ON m.tenant_id = k.tenant_id AND m.id = k.member_id LEFT JOIN customers c ON c.tenant_id = k.tenant_id AND c.id = k.customer_id
JOIN memberships a ON a.tenant_id = k.tenant_id AND a.id = k.created_by
WHERE k.tenant_id = $1 AND k.outlet_id = $2 AND (sqlc.narg(id)::uuid IS NULL OR k.id = sqlc.narg(id)::uuid)
ORDER BY (k.ended_at IS NOT NULL), k.created_at DESC, k.id LIMIT 200;

-- name: LoadCarryLines :many
SELECT * FROM carry_lines WHERE tenant_id = $1 AND carry_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY carry_id, position;

-- name: ListCarryChecks :many
SELECT k.carry_id, k.created_at, a.display_name AS actor, k.sale_id, s.number, s.total, k.reason FROM carry_checks k JOIN memberships a ON a.tenant_id = k.tenant_id AND a.id = k.actor_id
LEFT JOIN sales s ON s.tenant_id = k.tenant_id AND s.id = k.sale_id WHERE k.tenant_id = $1 AND k.carry_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY k.created_at;

-- name: LockCarry :one
SELECT * FROM carries WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 FOR UPDATE;

-- name: AddCarryResult :batchexec
UPDATE carry_lines SET sold = sold + sqlc.arg(sold)::qty, returned = returned + sqlc.arg(returned)::qty, lost = lost + sqlc.arg(lost)::qty WHERE tenant_id = $1 AND carry_id = $2 AND position = $3;

-- name: InsertCarryCheck :exec
INSERT INTO carry_checks (tenant_id, business_id, outlet_id, carry_id, id, sale_id, reason, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: CloseCarry :execrows
UPDATE carries SET ended_at = CASE WHEN sqlc.arg(ended)::boolean THEN now() END, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND ended_at IS NULL;

-- name: CountCarries :one
SELECT count(*) FROM carries k WHERE k.tenant_id = $1 AND k.business_id = $2 AND k.ended_at IS NULL AND (sqlc.narg(outlet_id)::uuid IS NULL OR k.outlet_id = sqlc.narg(outlet_id)::uuid)
  AND (sqlc.narg(customer_id)::uuid IS NULL OR k.customer_id = sqlc.narg(customer_id)::uuid)
  AND (sqlc.narg(product_id)::uuid IS NULL OR EXISTS (SELECT 1 FROM carry_lines l WHERE l.tenant_id = k.tenant_id AND l.carry_id = k.id AND l.product_id = sqlc.narg(product_id)::uuid));
