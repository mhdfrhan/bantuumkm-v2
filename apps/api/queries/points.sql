-- name: SetPointRules :execrows
UPDATE businesses SET points_spend = $3, points_each = $4, points_worth = $5, points_min = $6, points_months = $7, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: SetChargeRules :execrows
UPDATE businesses SET service_rate = $3, tax_name = $4, tax_rate = $5, delivery_on = $6, cash_rounding = $7, cash_nearest = $8, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: PointsHeld :one
-- Poin yang masih bisa dipakai pelanggan. Yang hangus dan yang minus tidak ikut.
SELECT coalesce(sum(balance), 0)::bigint FROM point_accounts WHERE tenant_id = $1 AND business_id = $2 AND balance > 0 AND (expires_at IS NULL OR expires_at > now());

-- name: OpenPoints :exec
INSERT INTO point_accounts (tenant_id, business_id, customer_id) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, customer_id) DO NOTHING;

-- name: LockPoints :one
SELECT balance, expires_at, coalesce(expires_at <= now(), false)::boolean AS expired FROM point_accounts WHERE tenant_id = $1 AND customer_id = $2 FOR UPDATE;

-- name: SavePoints :exec
UPDATE point_accounts SET balance = $3, expires_at = $4 WHERE tenant_id = $1 AND customer_id = $2;

-- name: InsertPoints :exec
INSERT INTO point_entries (tenant_id, business_id, customer_id, sale_id, order_id, kind, points) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: FindPointsOfSale :one
-- net adalah barang yang benar-benar dibayar sesudah retur, tanpa layanan, ongkir, dan pajak. earned adalah poin yang sudah telanjur dikasih.
SELECT s.customer_id, s.points_spend, s.points_each, s.debt, (s.total - charges_sum(s.charges, '') + coalesce((SELECT sum(r.total - charges_sum(r.charges, '')) FROM sales r WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id), 0))::rupiah AS net,
  coalesce((SELECT sum(e.points) FROM point_entries e WHERE e.tenant_id = s.tenant_id AND e.sale_id = s.id AND e.kind IN ('earn', 'take')), 0)::bigint AS earned
FROM sales s WHERE s.tenant_id = $1 AND s.id = $2 AND s.kind = 'sale';

-- name: FindPointsOfOrder :one
-- Jaminan dan denda dicatat di nota sendiri, jadi tidak ikut di paid.
SELECT customer_id, points_spend, points_each, (paid - charges_sum(charges, ''))::rupiah AS paid, (closed_at IS NOT NULL AND cancelled_at IS NULL AND paid >= total AND sale_id IS NULL AND module <> 'produksi')::boolean AS settled FROM orders WHERE tenant_id = $1 AND id = $2;

-- name: ListPointsOfOrder :many
SELECT customer_id, sum(points)::bigint AS earned FROM point_entries WHERE tenant_id = $1 AND order_id = sqlc.arg(order_id)::uuid GROUP BY customer_id ORDER BY customer_id;

-- name: PointsBack :one
-- worth adalah rupiah poin yang sudah balik lewat semua returnya, given adalah poin yang sudah dikembalikan.
SELECT s.points_worth, coalesce((SELECT sum(r.points) FROM sales r WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id), 0)::rupiah AS worth,
  coalesce((SELECT sum(e.points) FROM point_entries e JOIN sales r ON r.tenant_id = e.tenant_id AND r.id = e.sale_id WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id AND e.kind = 'back'), 0)::bigint AS given
FROM sales s WHERE s.tenant_id = $1 AND s.id = $2;

-- name: ListPoints :many
SELECT e.id, e.kind, e.points, e.created_at, s.number, k.number AS order_number FROM point_entries e LEFT JOIN sales s ON s.tenant_id = e.tenant_id AND s.id = e.sale_id LEFT JOIN orders k ON k.tenant_id = e.tenant_id AND k.id = e.order_id
WHERE e.tenant_id = $1 AND e.business_id = $2 AND e.customer_id = $3 ORDER BY e.id DESC LIMIT 200;
