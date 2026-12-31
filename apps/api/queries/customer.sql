-- name: ListCustomers :many
SELECT c.id, c.name, c.sealed_contact, c.credit_limit, c.price_group_id, c.note, c.last_seen_at, c.version, c.created_at,
  (SELECT coalesce(sum(s.debt), 0) FROM sales s WHERE s.tenant_id = c.tenant_id AND s.customer_id = c.id AND s.debt > 0)::rupiah AS debt,
  -- Yang paling dulu harus dibayar, dari bon yang masih ada sisanya.
  (SELECT s.due_on FROM sales s WHERE s.tenant_id = c.tenant_id AND s.customer_id = c.id AND s.debt > 0 AND s.due_on IS NOT NULL ORDER BY s.due_on LIMIT 1) AS debt_due_on,
  -- Yang sudah hangus dibaca nol, walau catatan hangusnya baru ditulis waktu orangnya belanja lagi.
  coalesce((SELECT CASE WHEN a.expires_at <= now() THEN least(a.balance, 0) ELSE a.balance END FROM point_accounts a WHERE a.tenant_id = c.tenant_id AND a.customer_id = c.id), 0)::bigint AS points,
  (SELECT a.expires_at FROM point_accounts a WHERE a.tenant_id = c.tenant_id AND a.customer_id = c.id AND a.balance > 0 AND a.expires_at > now()) AS points_until
FROM customers c WHERE c.tenant_id = $1 AND c.business_id = $2 AND c.deleted_at IS NULL AND (sqlc.narg(id)::uuid IS NULL OR c.id = sqlc.narg(id)::uuid)
  AND (c.created_at, c.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY c.created_at DESC, c.id DESC LIMIT sqlc.arg(size);

-- name: LockCustomer :one
-- Batas utang dan pelunasan dihitung sambil barisnya dikunci, karena dua cabang bisa mencatat bersamaan.
SELECT id, name, credit_limit, price_group_id, version FROM customers WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NULL FOR UPDATE;

-- name: FindCustomerGroup :one
SELECT c.name, g.id AS price_group_id FROM customers c LEFT JOIN price_groups g ON g.tenant_id = c.tenant_id AND g.id = c.price_group_id AND g.removed_at IS NULL AND NOT g.is_channel
WHERE c.tenant_id = $1 AND c.business_id = $2 AND c.id = $3 AND c.deleted_at IS NULL;

-- name: SumDebt :one
SELECT coalesce(sum(debt), 0)::rupiah FROM sales WHERE tenant_id = $1 AND customer_id = sqlc.arg(customer_id)::uuid AND debt > 0;

-- name: ListDebts :many
SELECT id, debt FROM sales WHERE tenant_id = $1 AND customer_id = sqlc.arg(customer_id)::uuid AND debt > 0 ORDER BY created_at, id FOR UPDATE;

-- name: InsertCustomer :exec
INSERT INTO customers (tenant_id, business_id, id, name, sealed_contact, credit_limit, price_group_id, note) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: UpdateCustomer :execrows
UPDATE customers SET name = $4, sealed_contact = $5, credit_limit = $6, price_group_id = $7, note = $8, version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: TouchCustomer :exec
UPDATE customers SET last_seen_at = clock_timestamp() WHERE tenant_id = $1 AND id = $2;

-- name: CountCustomers :one
SELECT count(*) FROM customers WHERE tenant_id = $1 AND business_id = $2 AND deleted_at IS NULL;

-- name: TrashCustomer :execrows
UPDATE customers SET deleted_at = now(), deleted_by = $4, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: FindDeletedCustomer :one
SELECT name FROM customers WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreCustomer :execrows
UPDATE customers SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeCustomer :execrows
UPDATE customers SET name = 'Pelanggan dihapus', sealed_contact = NULL, note = '', credit_limit = NULL, price_group_id = NULL, purged_at = now(), version = version + 1
WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: SumContainers :many
SELECT customer_id, name, sum(given - back - lost)::integer AS held, sum(deposit)::rupiah AS deposit FROM container_movements
WHERE tenant_id = $1 AND business_id = $2 AND (sqlc.narg(customer_id)::uuid IS NULL OR customer_id = sqlc.narg(customer_id)::uuid)
GROUP BY customer_id, name HAVING sum(given - back - lost) <> 0 OR sum(deposit) <> 0 ORDER BY customer_id, name;

-- name: InsertContainerMovement :exec
INSERT INTO container_movements (tenant_id, business_id, outlet_id, id, customer_id, name, given, back, lost, deposit, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);

-- name: ListContainerMovements :many
SELECT m.id, m.created_at, a.display_name AS actor, m.outlet_id, m.name, m.given, m.back, m.lost, m.deposit FROM container_movements m JOIN memberships a ON a.tenant_id = m.tenant_id AND a.id = m.actor_id
WHERE m.tenant_id = $1 AND m.business_id = $2 AND m.customer_id = $3 ORDER BY m.created_at DESC, m.id DESC LIMIT 300;
