-- name: LockShared :exec
-- Perubahan di cabang yang berbeda boleh bersamaan, tapi menunggu perubahan setingkat usaha selesai dulu.
SELECT pg_advisory_xact_lock_shared(3, hashtext(sqlc.arg(tenant_id)::uuid::text));

-- name: LockPlace :exec
-- Satu cabang atau satu daftar bersama diubah bergantian, supaya stok, laci, dan nomor nota tidak saling menimpa.
SELECT pg_advisory_xact_lock(4, hashtext(sqlc.arg(id)::uuid::text));

-- name: ListProductPage :many
SELECT id, created_at FROM products
WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL AND (created_at, id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
  AND (sqlc.arg(search)::text = '' OR position(lower(sqlc.arg(search)::text) IN lower(name)) > 0)
ORDER BY created_at DESC, id DESC LIMIT sqlc.arg(size);

-- name: LoadProducts :many
-- Ikut membawa semua bahan dan isi paketnya sampai ke bawah, karena modal dan stok yang terpakai dihitung dari sana.
WITH RECURSIVE tree (id) AS (
  SELECT unnest(sqlc.arg(ids)::uuid[])
  UNION
  SELECT c.part_id FROM product_parts c JOIN tree ON tree.id = c.product_id WHERE c.tenant_id = sqlc.arg(tenant_id)
)
SELECT p.id, p.kind, p.name, p.category, p.base_unit, p.tracked, p.low_stock, p.min_quantity, p.wholesale, p.promo_price, p.promo_from, p.promo_until, p.gift_buy, p.gift_free, p.gift_from, p.gift_until, p.expires_on, p.cost,
  p.recipe_yield, p.recipe_waste, p.recipe_version, p.recipe_benchmark, p.version, p.deleted_at, p.purged_at, coalesce(s.quantity, 0)::qty AS stock
FROM products p JOIN tree ON tree.id = p.id LEFT JOIN stock_balances s ON s.tenant_id = p.tenant_id AND s.product_id = p.id
WHERE p.tenant_id = sqlc.arg(tenant_id) AND p.outlet_id = sqlc.arg(outlet_id);

-- name: LoadUnits :many
SELECT product_id, id, name, factor, price, barcode, position FROM product_units WHERE tenant_id = $1 AND product_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY product_id, position;

-- name: LoadParts :many
SELECT product_id, kind, part_id, quantity FROM product_parts WHERE tenant_id = $1 AND product_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY product_id, kind, position;

-- name: LoadCosts :many
SELECT product_id, kind, name, quantity, unit, cost FROM product_costs WHERE tenant_id = $1 AND product_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY product_id, position;

-- name: LoadGroupPrices :many
SELECT g.product_id, g.price_group_id, g.price FROM product_group_prices g JOIN price_groups p ON p.tenant_id = g.tenant_id AND p.id = g.price_group_id
WHERE g.tenant_id = $1 AND g.product_id = ANY(sqlc.arg(ids)::uuid[]) AND p.removed_at IS NULL;

-- name: LoadBatches :many
SELECT product_id, id, code, expires_on, quantity FROM stock_batches WHERE tenant_id = $1 AND product_id = ANY(sqlc.arg(ids)::uuid[]) AND quantity > 0
ORDER BY product_id, expires_on NULLS LAST, id;

-- name: CountProducts :one
SELECT count(*) FROM products WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL;

-- name: FindNames :many
SELECT id, name FROM products WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL AND lower(name) IN (SELECT lower(x) FROM unnest(sqlc.arg(names)::text[]) AS x);

-- name: ListAllProducts :many
SELECT id FROM products WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL ORDER BY created_at, id;

-- name: FindProductByNameAndUnit :one
SELECT id FROM products WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL AND lower(name) = lower(sqlc.arg(name)::text) AND base_unit = $3;

-- name: FindBarcodes :many
SELECT u.barcode, p.id, p.name FROM product_units u JOIN products p ON p.tenant_id = u.tenant_id AND p.id = u.product_id
WHERE u.tenant_id = $1 AND u.outlet_id = $2 AND u.live AND u.barcode = ANY(sqlc.arg(codes)::text[]);

-- name: InsertProduct :exec
INSERT INTO products (tenant_id, business_id, outlet_id, id, kind, name, category, base_unit, tracked, low_stock, min_quantity, wholesale, promo_price, promo_from, promo_until,
  expires_on, cost, recipe_yield, recipe_waste, recipe_version, recipe_benchmark, gift_buy, gift_free, gift_from, gift_until)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25);

-- name: UpdateProduct :execrows
UPDATE products SET kind = $4, name = $5, category = $6, base_unit = $7, low_stock = $8, min_quantity = $9, wholesale = $10, promo_price = $11, promo_from = $12,
  promo_until = $13, expires_on = $14, cost = $15, recipe_yield = $16, recipe_waste = $17, recipe_version = $18, recipe_benchmark = $19, gift_buy = $20, gift_free = $21, gift_from = $22, gift_until = $23, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: SetProductCost :exec
UPDATE products SET cost = $3, tracked = tracked OR sqlc.arg(track)::boolean WHERE tenant_id = $1 AND id = $2;

-- name: ClearUnits :exec
DELETE FROM product_units WHERE tenant_id = $1 AND product_id = $2;

-- name: ClearParts :exec
DELETE FROM product_parts WHERE tenant_id = $1 AND product_id = $2;

-- name: ClearCosts :exec
DELETE FROM product_costs WHERE tenant_id = $1 AND product_id = $2;

-- name: ClearGroupPrices :exec
DELETE FROM product_group_prices WHERE tenant_id = $1 AND product_id = $2;

-- name: InsertUnits :batchexec
INSERT INTO product_units (tenant_id, business_id, outlet_id, product_id, id, name, factor, price, barcode, position) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: InsertParts :batchexec
INSERT INTO product_parts (tenant_id, business_id, outlet_id, product_id, kind, position, part_id, quantity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: InsertCosts :batchexec
INSERT INTO product_costs (tenant_id, product_id, position, kind, name, quantity, unit, cost) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: InsertGroupPrices :batchexec
INSERT INTO product_group_prices (tenant_id, business_id, outlet_id, product_id, price_group_id, price) VALUES ($1, $2, $3, $4, $5, $6);

-- name: FindProductUser :one
-- Barang hidup yang resep atau paketnya memakai barang ini.
SELECT p.name FROM product_parts c JOIN products p ON p.tenant_id = c.tenant_id AND p.id = c.product_id
WHERE c.tenant_id = $1 AND c.part_id = sqlc.arg(id) AND p.deleted_at IS NULL LIMIT 1;

-- name: CountDeletedParts :one
SELECT count(*) FROM product_parts c JOIN products p ON p.tenant_id = c.tenant_id AND p.id = c.part_id WHERE c.tenant_id = $1 AND c.product_id = $2 AND p.deleted_at IS NOT NULL;

-- name: TrashProduct :execrows
UPDATE products SET deleted_at = now(), deleted_by = $4, version = version + 1 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: FindDeletedProduct :one
SELECT outlet_id, name, base_unit, cost FROM products WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreProduct :execrows
UPDATE products SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeProduct :execrows
-- Barisnya tetap ada karena nota lama menunjuk ke sini. Namanya di nota adalah salinan, jadi tidak ikut hilang.
UPDATE products SET name = 'Dihapus', category = NULL, purged_at = now(), version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: SetUnitsLive :exec
UPDATE product_units SET live = $3 WHERE tenant_id = $1 AND product_id = $2;

-- name: ListPriceGroups :many
SELECT business_id, id, name, is_channel FROM price_groups WHERE tenant_id = $1 AND removed_at IS NULL ORDER BY business_id, position, id;

-- name: InsertPriceGroup :exec
INSERT INTO price_groups (tenant_id, business_id, id, name, is_channel, position) VALUES ($1, $2, $3, $4, $5, $6);

-- name: UpdatePriceGroup :exec
UPDATE price_groups SET name = $4, is_channel = $5, position = $6 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND removed_at IS NULL;

-- name: RemovePriceGroups :exec
UPDATE price_groups SET removed_at = now() WHERE tenant_id = $1 AND business_id = $2 AND removed_at IS NULL AND NOT (id = ANY(sqlc.arg(keep)::uuid[]));

-- name: ReleasePriceGroups :exec
UPDATE customers c SET price_group_id = NULL FROM price_groups g WHERE c.tenant_id = $1 AND c.business_id = $2 AND g.tenant_id = c.tenant_id AND g.id = c.price_group_id AND g.removed_at IS NOT NULL;

-- name: SetSalesRule :execrows
UPDATE businesses SET sales_mode = $3, sales_pct = $4, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: SetContainers :execrows
UPDATE businesses SET containers = $3, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: CopyProducts :execrows
-- Daftar barang disalin ke cabang baru dengan stok nol. Nomor barunya dihitung dari cabang tujuan dan nomor lama, jadi bahan dan isi paketnya ikut menunjuk ke salinannya.
INSERT INTO products (tenant_id, business_id, outlet_id, id, kind, name, category, base_unit, tracked, low_stock, min_quantity, wholesale, promo_price, promo_from, promo_until, gift_buy, gift_free, gift_from, gift_until, cost,
  recipe_yield, recipe_waste, recipe_version, recipe_benchmark, created_at)
SELECT p.tenant_id, p.business_id, sqlc.arg(to_outlet)::uuid, md5(sqlc.arg(to_outlet)::uuid::text || p.id::text)::uuid, p.kind, p.name, p.category, p.base_unit, p.tracked, p.low_stock, p.min_quantity, p.wholesale, p.promo_price, p.promo_from, p.promo_until, p.gift_buy, p.gift_free, p.gift_from, p.gift_until, p.cost, p.recipe_yield, p.recipe_waste, p.recipe_version, p.recipe_benchmark, p.created_at
FROM products p WHERE p.tenant_id = $1 AND p.outlet_id = sqlc.arg(from_outlet)::uuid AND p.deleted_at IS NULL;

-- name: CopyUnits :exec
INSERT INTO product_units (tenant_id, business_id, outlet_id, product_id, name, factor, price, barcode, position)
SELECT u.tenant_id, u.business_id, sqlc.arg(to_outlet)::uuid, md5(sqlc.arg(to_outlet)::uuid::text || u.product_id::text)::uuid, u.name, u.factor, u.price, u.barcode, u.position
FROM product_units u WHERE u.tenant_id = $1 AND u.outlet_id = sqlc.arg(from_outlet)::uuid AND u.live;

-- name: CopyParts :exec
INSERT INTO product_parts (tenant_id, business_id, outlet_id, product_id, kind, position, part_id, quantity)
SELECT c.tenant_id, c.business_id, sqlc.arg(to_outlet)::uuid, md5(sqlc.arg(to_outlet)::uuid::text || c.product_id::text)::uuid, c.kind, c.position, md5(sqlc.arg(to_outlet)::uuid::text || c.part_id::text)::uuid, c.quantity
FROM product_parts c JOIN products p ON p.tenant_id = c.tenant_id AND p.id = c.product_id WHERE c.tenant_id = $1 AND c.outlet_id = sqlc.arg(from_outlet)::uuid AND p.deleted_at IS NULL;

-- name: CopyCosts :exec
INSERT INTO product_costs (tenant_id, product_id, position, kind, name, quantity, unit, cost)
SELECT c.tenant_id, md5(sqlc.arg(to_outlet)::uuid::text || c.product_id::text)::uuid, c.position, c.kind, c.name, c.quantity, c.unit, c.cost
FROM product_costs c JOIN products p ON p.tenant_id = c.tenant_id AND p.id = c.product_id WHERE c.tenant_id = $1 AND p.outlet_id = sqlc.arg(from_outlet)::uuid AND p.deleted_at IS NULL;

-- name: CopyGroupPrices :exec
INSERT INTO product_group_prices (tenant_id, business_id, outlet_id, product_id, price_group_id, price)
SELECT g.tenant_id, g.business_id, sqlc.arg(to_outlet)::uuid, md5(sqlc.arg(to_outlet)::uuid::text || g.product_id::text)::uuid, g.price_group_id, g.price
FROM product_group_prices g JOIN products p ON p.tenant_id = g.tenant_id AND p.id = g.product_id WHERE g.tenant_id = $1 AND g.outlet_id = sqlc.arg(from_outlet)::uuid AND p.deleted_at IS NULL;

-- name: CountShopRecords :one
-- Dipakai sebelum cabang diistirahatkan atau dihapus.
SELECT (SELECT count(*) FROM cash_shifts s WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND s.closed_at IS NULL) AS open_shifts,
  (SELECT count(*) FROM stock_transfers t WHERE t.tenant_id = $1 AND t.status = 'sent' AND (t.from_outlet = $2 OR t.to_outlet = $2)) AS moving,
  (SELECT count(*) FROM stock_balances b WHERE b.tenant_id = $1 AND b.outlet_id = $2 AND b.quantity > 0) AS stocked,
  (SELECT count(*) FROM purchases p WHERE p.tenant_id = $1 AND p.outlet_id = $2 AND p.status IN ('ordered', 'partial')) AS arriving,
  (EXISTS (SELECT 1 FROM sales s WHERE s.tenant_id = $1 AND s.outlet_id = $2) OR EXISTS (SELECT 1 FROM cash_shifts s WHERE s.tenant_id = $1 AND s.outlet_id = $2)
    OR EXISTS (SELECT 1 FROM purchases p WHERE p.tenant_id = $1 AND p.outlet_id = $2) OR EXISTS (SELECT 1 FROM expenses e WHERE e.tenant_id = $1 AND e.outlet_id = $2)
    OR EXISTS (SELECT 1 FROM stock_movements m WHERE m.tenant_id = $1 AND m.outlet_id = $2) OR EXISTS (SELECT 1 FROM container_movements c WHERE c.tenant_id = $1 AND c.outlet_id = $2)
    OR EXISTS (SELECT 1 FROM orders k WHERE k.tenant_id = $1 AND k.outlet_id = $2))::boolean AS has_records;

-- name: LockUnits :many
-- Barangnya ikut dikunci, jadi yang sedang diubah orang lain tidak kehilangan kodenya.
SELECT u.id, u.product_id, u.barcode FROM product_units u JOIN products p ON p.tenant_id = u.tenant_id AND p.id = u.product_id
WHERE u.tenant_id = $1 AND u.outlet_id = $2 AND u.live AND p.deleted_at IS NULL AND u.id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY p.id, u.position FOR UPDATE OF p, u;

-- name: SetUnitCode :execrows
UPDATE product_units SET barcode = sqlc.arg(barcode)::text WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND barcode IS NULL;

-- name: BumpProducts :exec
UPDATE products SET version = version + 1 WHERE tenant_id = $1 AND outlet_id = $2 AND id = ANY(sqlc.arg(ids)::uuid[]);
