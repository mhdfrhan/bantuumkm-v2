-- name: ListSuppliers :many
SELECT s.id, s.name, s.phone_e164, s.note, s.version FROM suppliers s
WHERE s.tenant_id = $1 AND s.business_id = $2 AND s.deleted_at IS NULL AND (sqlc.narg(id)::uuid IS NULL OR s.id = sqlc.narg(id)::uuid) ORDER BY lower(s.name), s.id;

-- name: FindSupplierByName :one
SELECT id FROM suppliers WHERE tenant_id = $1 AND business_id = $2 AND lower(name) = lower(sqlc.arg(name)::text) AND deleted_at IS NULL;

-- name: InsertSupplier :exec
INSERT INTO suppliers (tenant_id, business_id, id, name, phone_e164, note) VALUES ($1, $2, $3, $4, $5, $6);

-- name: UpdateSupplier :execrows
UPDATE suppliers SET name = $4, phone_e164 = $5, note = $6, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: TrashSupplier :execrows
UPDATE suppliers SET deleted_at = now(), deleted_by = $4, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: FindDeletedSupplier :one
SELECT name FROM suppliers WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreSupplier :execrows
UPDATE suppliers SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeSupplier :execrows
UPDATE suppliers SET name = 'Pemasok dihapus', phone_e164 = NULL, note = '', purged_at = now(), version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: InsertPurchase :exec
INSERT INTO purchases (tenant_id, business_id, outlet_id, id, supplier_id, due_on, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: InsertPurchaseLines :batchexec
INSERT INTO purchase_lines (tenant_id, business_id, outlet_id, purchase_id, position, product_id, name, unit, ordered, ordered_total, quantity, total) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $9, $10);

-- name: ListPurchases :many
SELECT p.id, p.updated_at, p.supplier_id, s.name AS supplier, p.status, p.due_on FROM purchases p JOIN suppliers s ON s.tenant_id = p.tenant_id AND s.id = p.supplier_id
WHERE p.tenant_id = $1 AND p.business_id = $2 AND (sqlc.narg(outlet_id)::uuid IS NULL OR p.outlet_id = sqlc.narg(outlet_id)::uuid) AND (sqlc.narg(id)::uuid IS NULL OR p.id = sqlc.narg(id)::uuid)
  AND (sqlc.narg(supplier_id)::uuid IS NULL OR p.supplier_id = sqlc.narg(supplier_id)::uuid)
  AND (p.updated_at, p.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY p.updated_at DESC, p.id DESC LIMIT sqlc.arg(size);

-- name: ListSupplierPurchases :many
-- Semua belanja dari pemasok yang masih terdaftar, untuk menghitung tagihannya.
SELECT p.id, p.supplier_id, p.status FROM purchases p JOIN suppliers s ON s.tenant_id = p.tenant_id AND s.id = p.supplier_id
WHERE p.tenant_id = $1 AND p.business_id = $2 AND s.deleted_at IS NULL AND p.status <> 'cancelled' AND (sqlc.narg(supplier_id)::uuid IS NULL OR p.supplier_id = sqlc.narg(supplier_id)::uuid);

-- name: LoadPurchaseLines :many
SELECT purchase_id, position, product_id, name, unit, quantity, total, received, returned FROM purchase_lines WHERE tenant_id = $1 AND purchase_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY purchase_id, position;

-- name: LoadPurchasePayments :many
SELECT p.purchase_id, p.created_at, p.amount, p.method, a.display_name AS actor FROM purchase_payments p JOIN memberships a ON a.tenant_id = p.tenant_id AND a.id = p.actor_id
WHERE p.tenant_id = $1 AND p.purchase_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY p.purchase_id, p.created_at, p.id;

-- name: LoadPurchaseReturns :many
SELECT purchase_id, created_at, reason, value, summary FROM purchase_returns WHERE tenant_id = $1 AND purchase_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY purchase_id, created_at, id;

-- name: SetPurchaseStatus :exec
UPDATE purchases SET status = $3, updated_at = clock_timestamp() WHERE tenant_id = $1 AND id = $2;

-- name: SetPurchaseLine :exec
UPDATE purchase_lines SET quantity = $4, total = $5, received = $6, returned = $7 WHERE tenant_id = $1 AND purchase_id = $2 AND position = $3;

-- name: InsertPurchasePayment :exec
INSERT INTO purchase_payments (tenant_id, purchase_id, id, amount, method, actor_id) VALUES ($1, $2, $3, $4, $5, $6);

-- name: InsertPurchaseReturn :exec
INSERT INTO purchase_returns (tenant_id, purchase_id, id, reason, value, summary, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: CountSupplierOpen :one
SELECT count(*) FROM purchases WHERE tenant_id = $1 AND supplier_id = $2 AND status IN ('ordered', 'partial');
