-- name: UseAI :one
-- Dihitung sebelum AI dipanggil, jadi kiriman bersamaan tidak bisa melewati jatahnya. Kosong berarti jatah hari ini habis.
INSERT INTO ai_usage (tenant_id, day, used) SELECT @tenant_id::uuid, (now() AT TIME ZONE 'UTC')::date, 1 WHERE @daily_limit::integer > 0
ON CONFLICT (tenant_id, day) DO UPDATE SET used = ai_usage.used + 1 WHERE ai_usage.used < @daily_limit::integer
RETURNING used, day;

-- name: AskAI :one
INSERT INTO ai_usage (tenant_id, day, asked) SELECT @tenant_id::uuid, (now() AT TIME ZONE 'UTC')::date, 1 WHERE @daily_limit::integer > 0
ON CONFLICT (tenant_id, day) DO UPDATE SET asked = ai_usage.asked + 1 WHERE ai_usage.asked < @daily_limit::integer
RETURNING asked, day;

-- name: ReturnUse :exec
-- AI-nya gagal, jadi jatahnya dikembalikan ke hari waktu dipakai.
UPDATE ai_usage SET used = used - 1 WHERE tenant_id = $1 AND day = $2 AND used > 0;

-- name: ReturnAsk :exec
UPDATE ai_usage SET asked = asked - 1 WHERE tenant_id = $1 AND day = $2 AND asked > 0;
