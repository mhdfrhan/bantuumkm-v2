-- name: Send :execrows
INSERT INTO industry_digital.fulfilments (tenant_id, business_id, order_id, state, actor_id) VALUES ($1, $2, $3, 'sent', $4) ON CONFLICT (tenant_id, order_id) DO NOTHING;

-- name: Settle :execrows
UPDATE industry_digital.fulfilments SET state = sqlc.arg(state)::text, reference = sqlc.narg(reference)::text, settled_at = CASE WHEN sqlc.arg(state)::text IN ('done', 'failed') THEN now() END
WHERE tenant_id = $1 AND order_id = $2 AND state IN ('sent', 'uncertain');

-- name: FindReference :one
SELECT count(*) FROM industry_digital.fulfilments WHERE tenant_id = $1 AND business_id = $2 AND lower(reference) = lower(sqlc.arg(reference)::text) AND order_id <> sqlc.arg(order_id)::uuid;
