-- name: ListStockPace :many
-- Terpakai dihitung dari gerakan stoknya: jualan, pesanan, dan bahan yang masuk produksi, dikurangi yang balik.
SELECT p.id, p.outlet_id, p.name, p.base_unit, p.cost, coalesce(p.low_stock, 0)::qty AS low, b.quantity AS stock,
  coalesce(s.sold, 0)::qty AS sold, coalesce(f.age, 0)::integer AS age,
  (coalesce(o.quantity, 0) + coalesce(t.quantity, 0))::qty AS incoming,
  r.lead_days, coalesce(ru.id, u.id) AS unit_id, coalesce(ru.name, u.name) AS unit, coalesce(ru.factor, u.factor)::qty AS factor, coalesce(l.supplier, '')::text AS supplier
FROM products p JOIN stock_balances b ON b.tenant_id = p.tenant_id AND b.product_id = p.id
JOIN product_units u ON u.tenant_id = p.tenant_id AND u.product_id = p.id AND u.position = 0
LEFT JOIN reorder_rules r ON r.tenant_id = p.tenant_id AND r.product_id = p.id
LEFT JOIN product_units ru ON ru.tenant_id = r.tenant_id AND ru.id = r.unit_id AND ru.product_id = p.id
LEFT JOIN LATERAL (SELECT sum(-m.quantity) AS sold FROM stock_movements m WHERE m.tenant_id = p.tenant_id AND m.product_id = p.id AND m.created_at > now() - interval '30 days'
  AND (m.kind IN ('sale', 'sale_return', 'order', 'order_return') OR m.kind = 'produce' AND m.quantity < 0)) s ON true
LEFT JOIN LATERAL (SELECT floor(extract(epoch FROM now() - min(m.created_at)) / 86400) AS age FROM stock_movements m WHERE m.tenant_id = p.tenant_id AND m.product_id = p.id AND m.quantity < 0 AND m.kind IN ('sale', 'order', 'produce')) f ON true
LEFT JOIN LATERAL (SELECT sum(x.quantity - x.received) AS quantity FROM purchase_lines x JOIN purchases y ON y.tenant_id = x.tenant_id AND y.id = x.purchase_id WHERE x.tenant_id = p.tenant_id AND x.product_id = p.id AND y.status IN ('ordered', 'partial')) o ON true
LEFT JOIN LATERAL (SELECT sum(x.quantity) AS quantity FROM stock_transfers y JOIN stock_transfer_lines x ON x.tenant_id = y.tenant_id AND x.transfer_id = y.id WHERE y.tenant_id = p.tenant_id AND y.to_outlet = p.outlet_id AND y.status = 'sent' AND lower(x.name) = lower(p.name) AND x.unit = p.base_unit) t ON true
LEFT JOIN LATERAL (SELECT z.name AS supplier FROM purchase_lines x JOIN purchases y ON y.tenant_id = x.tenant_id AND y.id = x.purchase_id JOIN suppliers z ON z.tenant_id = y.tenant_id AND z.id = y.supplier_id
  WHERE x.tenant_id = p.tenant_id AND x.product_id = p.id AND y.status <> 'cancelled' AND z.deleted_at IS NULL ORDER BY y.created_at DESC LIMIT 1) l ON true
WHERE p.tenant_id = $1 AND p.outlet_id = ANY(sqlc.arg(outlets)::uuid[]) AND p.tracked AND p.deleted_at IS NULL
ORDER BY p.name, p.id LIMIT 5000;

-- name: SaveReorderRule :exec
INSERT INTO reorder_rules (tenant_id, business_id, outlet_id, product_id, unit_id, lead_days) VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (tenant_id, product_id) DO UPDATE SET unit_id = excluded.unit_id, lead_days = excluded.lead_days;

-- name: SetLowStock :execrows
UPDATE products p SET low_stock = sqlc.narg(low)::qty, version = version + 1 WHERE p.tenant_id = $1 AND p.outlet_id = $2 AND p.id = $3 AND p.tracked AND p.deleted_at IS NULL
  AND EXISTS (SELECT 1 FROM product_units u WHERE u.tenant_id = p.tenant_id AND u.product_id = p.id AND u.id = sqlc.arg(unit_id)::uuid);

-- name: InsertPurchaseRequest :exec
INSERT INTO purchase_requests (tenant_id, business_id, outlet_id, id, note, created_by) VALUES ($1, $2, $3, $4, $5, $6);

-- name: InsertPurchaseRequestLines :batchexec
INSERT INTO purchase_request_lines (tenant_id, business_id, outlet_id, request_id, position, product_id, name, unit, quantity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);

-- name: ListPurchaseRequests :many
SELECT r.id, r.status, r.note, r.created_by, a.display_name AS asker, r.created_at, d.display_name AS decider, r.decided_at, r.decision_note, r.purchase_id
FROM purchase_requests r JOIN memberships a ON a.tenant_id = r.tenant_id AND a.id = r.created_by LEFT JOIN memberships d ON d.tenant_id = r.tenant_id AND d.id = r.decided_by
WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND (sqlc.narg(id)::uuid IS NULL OR r.id = sqlc.narg(id)::uuid)
ORDER BY (r.status = 'pending') DESC, r.created_at DESC LIMIT 50;

-- name: LoadPurchaseRequestLines :many
SELECT request_id, product_id, name, unit, quantity FROM purchase_request_lines WHERE tenant_id = $1 AND request_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY request_id, position;

-- name: DecidePurchaseRequest :execrows
UPDATE purchase_requests SET status = $4, decided_by = $5, decided_at = now(), decision_note = $6, purchase_id = $7 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND status = 'pending';
