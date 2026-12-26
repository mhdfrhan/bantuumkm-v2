-- name: SetPointRules :execrows
UPDATE businesses SET points_spend = $3, points_each = $4, points_worth = $5, points_min = $6, points_months = $7, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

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
INSERT INTO point_entries (tenant_id, business_id, customer_id, sale_id, kind, points) VALUES ($1, $2, $3, $4, $5, $6);

-- name: FindPointsOfSale :one
-- net adalah yang benar-benar dibayar sesudah retur. earned adalah poin yang sudah telanjur dikasih.
SELECT s.customer_id, s.points_spend, s.points_each, s.debt, (s.total + coalesce((SELECT sum(r.total) FROM sales r WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id), 0))::rupiah AS net,
  coalesce((SELECT sum(e.points) FROM point_entries e WHERE e.tenant_id = s.tenant_id AND e.sale_id = s.id AND e.kind IN ('earn', 'take')), 0)::bigint AS earned
FROM sales s WHERE s.tenant_id = $1 AND s.id = $2 AND s.kind = 'sale';

-- name: PointsBack :one
-- worth adalah rupiah poin yang sudah balik lewat semua returnya, given adalah poin yang sudah dikembalikan.
SELECT s.points_worth, coalesce((SELECT sum(r.points) FROM sales r WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id), 0)::rupiah AS worth,
  coalesce((SELECT sum(e.points) FROM point_entries e JOIN sales r ON r.tenant_id = e.tenant_id AND r.id = e.sale_id WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id AND e.kind = 'back'), 0)::bigint AS given
FROM sales s WHERE s.tenant_id = $1 AND s.id = $2;

-- name: ListPoints :many
SELECT e.id, e.kind, e.points, e.created_at, s.number FROM point_entries e LEFT JOIN sales s ON s.tenant_id = e.tenant_id AND s.id = e.sale_id
WHERE e.tenant_id = $1 AND e.business_id = $2 AND e.customer_id = $3 ORDER BY e.id DESC LIMIT 200;
