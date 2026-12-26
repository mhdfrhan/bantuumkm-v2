-- name: FindTableLink :one
SELECT tenant_id, business_id, outlet_id, table_number FROM identity.table_links WHERE code_hash = $1 AND revoked_at IS NULL;

-- name: ListTableLinks :many
SELECT table_number, max(generation)::integer AS last, coalesce(max(generation) FILTER (WHERE revoked_at IS NULL), 0)::integer AS live
FROM identity.table_links WHERE tenant_id = $1 AND outlet_id = $2 GROUP BY table_number;

-- name: RevokeTableLinks :exec
UPDATE identity.table_links SET revoked_at = now() WHERE tenant_id = $1 AND outlet_id = $2 AND table_number = ANY(sqlc.arg(tables)::integer[]) AND revoked_at IS NULL;

-- name: InsertTableLink :exec
INSERT INTO identity.table_links (code_hash, tenant_id, business_id, outlet_id, table_number, generation) VALUES ($1, $2, $3, $4, $5, $6);

-- name: FindBusinessOwner :one
SELECT m.user_id FROM memberships m JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
WHERE m.tenant_id = $1 AND (a.business_id IS NULL OR a.business_id = sqlc.arg(business_id)::uuid) AND r.is_owner AND m.status = 'active' AND m.user_id IS NOT NULL ORDER BY m.created_at, m.id LIMIT 1;

-- name: ListMenuIDs :many
SELECT id FROM products WHERE tenant_id = $1 AND outlet_id = $2 AND kind <> 'ingredient' AND deleted_at IS NULL ORDER BY category, name, id LIMIT 500;

-- name: FindTableSettings :one
SELECT is_open FROM table_settings WHERE tenant_id = $1 AND outlet_id = $2;

-- name: SaveTableSettings :exec
INSERT INTO table_settings (tenant_id, business_id, outlet_id, is_open) VALUES ($1, $2, $3, $4) ON CONFLICT (tenant_id, outlet_id) DO UPDATE SET is_open = excluded.is_open;

-- name: CountTableRequests :one
SELECT count(*) AS outlet, count(*) FILTER (WHERE table_number = $3) AS here FROM table_requests WHERE tenant_id = $1 AND outlet_id = $2 AND status = 'pending' AND created_at > sqlc.arg(after)::timestamptz;

-- name: InsertTableRequest :exec
INSERT INTO table_requests (tenant_id, business_id, outlet_id, id, table_number, total) VALUES ($1, $2, $3, $4, $5, $6);

-- name: InsertTableRequestLines :batchexec
INSERT INTO table_request_lines (tenant_id, request_id, position, product_id, unit_id, name, unit, quantity, total, note) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: FindTableRequest :one
SELECT id, table_number, status, total, created_at, reason FROM table_requests WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3;

-- name: ListTableRequests :many
-- Yang menunggu di atas, dari yang paling lama. Sesudahnya yang baru diputuskan.
SELECT r.id, r.table_number, r.status, r.total, r.created_at, r.reason, d.display_name AS decider
FROM table_requests r LEFT JOIN memberships d ON d.tenant_id = r.tenant_id AND d.id = r.decided_by
WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND r.created_at > now() - interval '24 hours' AND (r.status <> 'pending' OR r.created_at > sqlc.arg(after)::timestamptz)
ORDER BY (r.status = 'pending') DESC, CASE WHEN r.status = 'pending' THEN r.created_at END, r.decided_at DESC LIMIT 120;

-- name: LoadTableRequestLines :many
SELECT request_id, product_id, unit_id, name, unit, quantity, total, note FROM table_request_lines WHERE tenant_id = $1 AND request_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY request_id, position;

-- name: DecideTableRequest :execrows
UPDATE table_requests SET status = $4, decided_by = $5, decided_at = now(), reason = $6, order_id = $7, held_id = $8 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND status = 'pending';

-- name: ListTableTickets :many
-- Pesanan meja yang masih bisa ditambah: belum ditutup dan belum dibayar di kasir.
SELECT id, (details ->> 'meja')::text AS table_name FROM orders
WHERE tenant_id = $1 AND outlet_id = $2 AND module = 'dapur' AND details ? 'meja' AND sale_id IS NULL AND closed_at IS NULL AND cancelled_at IS NULL AND deleted_at IS NULL ORDER BY created_at DESC;
