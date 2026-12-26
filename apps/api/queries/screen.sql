-- name: DropStaleScreenKeys :exec
DELETE FROM identity.screen_keys WHERE tenant_id IS NULL AND code_expires_at < now();

-- name: InsertScreenKey :execrows
INSERT INTO identity.screen_keys (token_hash, code_hash, code_expires_at) VALUES ($1, sqlc.arg(code_hash)::bytea, sqlc.arg(until)::timestamptz) ON CONFLICT DO NOTHING;

-- name: FindScreenKey :one
SELECT tenant_id, screen_id FROM identity.screen_keys WHERE token_hash = $1 AND (tenant_id IS NOT NULL OR code_expires_at > now());

-- name: ClaimScreenKey :execrows
UPDATE identity.screen_keys SET tenant_id = sqlc.arg(tenant_id)::uuid, screen_id = sqlc.arg(screen_id)::uuid, code_hash = NULL, code_expires_at = NULL
WHERE code_hash = sqlc.arg(code_hash)::bytea AND tenant_id IS NULL AND code_expires_at > now();

-- name: DropScreenKey :exec
DELETE FROM identity.screen_keys WHERE tenant_id = sqlc.arg(tenant_id)::uuid AND screen_id = sqlc.arg(screen_id)::uuid;

-- name: FindScreen :one
SELECT s.business_id, s.outlet_id, s.id, s.name, s.last_seen_at, m.user_id FROM kitchen_screens s JOIN memberships m ON m.tenant_id = s.tenant_id AND m.id = s.created_by
WHERE s.tenant_id = $1 AND s.id = $2 AND s.removed_at IS NULL;

-- name: ListScreens :many
SELECT id, name, created_at, last_seen_at FROM kitchen_screens WHERE tenant_id = $1 AND outlet_id = $2 AND removed_at IS NULL ORDER BY created_at, id;

-- name: InsertScreen :one
INSERT INTO kitchen_screens (tenant_id, business_id, outlet_id, id, name, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING created_at;

-- name: SeeScreen :exec
UPDATE kitchen_screens SET last_seen_at = now() WHERE tenant_id = $1 AND id = $2 AND (last_seen_at IS NULL OR last_seen_at < now() - interval '1 minute');

-- name: RemoveScreen :one
UPDATE kitchen_screens SET removed_at = now() WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND removed_at IS NULL RETURNING name;

-- name: ListCategoriesOf :many
SELECT id, category FROM products WHERE tenant_id = $1 AND id = ANY(sqlc.arg(ids)::uuid[]) AND category IS NOT NULL;

-- name: ListCategories :many
SELECT DISTINCT category::text AS category FROM products WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL AND category IS NOT NULL AND kind <> 'ingredient' ORDER BY 1 LIMIT 60;
