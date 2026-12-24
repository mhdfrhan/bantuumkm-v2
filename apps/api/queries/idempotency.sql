-- name: ClaimIdempotencyKey :execrows
-- Permintaan kembar menunggu di sini sampai yang pertama selesai.
INSERT INTO idempotency_keys (tenant_id, operation, key, request_hash) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING;

-- name: FindIdempotencyKey :one
SELECT request_hash, result FROM idempotency_keys WHERE tenant_id = $1 AND operation = $2 AND key = $3;

-- name: SaveIdempotencyResult :execrows
UPDATE idempotency_keys SET result = $4 WHERE tenant_id = $1 AND operation = $2 AND key = $3 AND result IS NULL;
