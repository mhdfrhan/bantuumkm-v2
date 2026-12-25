-- name: LastOffer :one
SELECT version, total, scope, agreed_at FROM industry_project.offers WHERE tenant_id = $1 AND order_id = $2 ORDER BY version DESC LIMIT 1;

-- name: AddOffer :exec
INSERT INTO industry_project.offers (tenant_id, order_id, version, total, scope, actor_id) VALUES ($1, $2, $3, $4, $5, $6);

-- name: AgreeOffer :execrows
UPDATE industry_project.offers SET agreed_at = now() WHERE tenant_id = $1 AND order_id = $2 AND version = $3 AND agreed_at IS NULL;

-- name: ClearTerms :exec
DELETE FROM industry_project.terms WHERE tenant_id = $1 AND order_id = $2;

-- name: AddTerm :exec
INSERT INTO industry_project.terms (tenant_id, order_id, position, name, amount) VALUES ($1, $2, $3, $4, $5);

-- name: ListTerms :many
SELECT order_id, name, amount FROM industry_project.terms WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, position;

-- name: SetRevisions :exec
INSERT INTO industry_project.revisions (tenant_id, order_id, used) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, order_id) DO UPDATE SET used = EXCLUDED.used;

-- name: ListRevisions :many
SELECT order_id, used FROM industry_project.revisions WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]);
