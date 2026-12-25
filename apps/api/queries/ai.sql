-- name: UseAI :one
-- Dihitung sebelum AI dipanggil, jadi kiriman bersamaan tidak bisa melewati jatahnya. Kosong berarti jatah hari ini habis.
INSERT INTO ai_usage (tenant_id, day, used) VALUES (@tenant_id, (now() AT TIME ZONE 'UTC')::date, 1)
ON CONFLICT (tenant_id, day) DO UPDATE SET used = ai_usage.used + 1 WHERE ai_usage.used < @daily_limit::integer
RETURNING used;
