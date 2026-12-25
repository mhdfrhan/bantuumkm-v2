-- name: Tables :one
SELECT tables FROM industry_fnb.settings WHERE tenant_id = $1 AND business_id = $2;

-- name: SetTables :exec
INSERT INTO industry_fnb.settings (tenant_id, business_id, tables) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, business_id) DO UPDATE SET tables = EXCLUDED.tables;

-- name: LastRound :one
SELECT coalesce(max(round), 0)::integer AS round, coalesce(max(first_line + lines), 0)::integer AS next_line FROM industry_fnb.rounds WHERE tenant_id = $1 AND order_id = $2;

-- name: AddRound :exec
INSERT INTO industry_fnb.rounds (tenant_id, order_id, round, first_line, lines, actor_id) VALUES ($1, $2, $3, $4, $5, $6);

-- name: ListRounds :many
SELECT order_id, first_line, lines, created_at FROM industry_fnb.rounds WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, round;
