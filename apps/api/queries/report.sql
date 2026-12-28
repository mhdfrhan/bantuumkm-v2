-- Angka per cabang untuk Beranda dan Laporan. Hari dihitung di zona waktu tiap cabang, retur mengurangi penjualan.
-- Kerjaan baru jadi penjualan waktu diserahkan, sewa sesuai waktu yang sudah berjalan. Uang mukanya sudah masuk Uang masuk, tapi belum jadi penjualan.
-- Pajak itu titipan, jadi dikurangi dari penjualan. Layanan dan ongkir tetap pendapatan usaha.
-- Yang dibatalkan dihitung sebesar uang yang ditahan. Unit sewa balik lagi, jadi harga belinya tidak dipotong tiap disewa.

-- name: SumIncome :many
-- Uang yang benar-benar diterima, per tiga jam dihitung dari awal hari ini. Minus berarti sebelum hari ini. Yang bayar nanti baru terhitung waktu dilunasi.
SELECT floor(extract(epoch FROM s.created_at - day_start(o.timezone, 0)) / 10800)::integer AS slot, sum(y.amount)::rupiah AS amount
FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1)
JOIN payments y ON y.tenant_id = s.tenant_id AND y.sale_id = s.id AND y.method <> 'credit'
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) AND s.kind <> 'deposit'
GROUP BY slot;

-- name: CountSalesToday :one
SELECT count(*) FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, 0)
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) AND s.kind IN ('sale', 'order_payment');

-- name: ListLowStock :many
SELECT p.id, p.name, b.quantity, p.base_unit, count(*) OVER () AS total
FROM products p JOIN stock_balances b ON b.tenant_id = p.tenant_id AND b.product_id = p.id
WHERE p.tenant_id = $1 AND p.outlet_id = ANY(sqlc.arg(outlets)::uuid[]) AND p.deleted_at IS NULL AND p.tracked AND p.low_stock > 0 AND b.quantity <= p.low_stock
ORDER BY b.quantity / p.low_stock, p.name, p.id LIMIT 3;

-- name: ListExpiring :many
-- Sampai tujuh hari lagi, termasuk yang sudah lewat.
SELECT p.id, p.name, coalesce(min(b.expires_on), min(p.expires_on))::date AS expires_on
FROM products p JOIN outlets o ON o.tenant_id = p.tenant_id AND o.id = p.outlet_id
LEFT JOIN stock_batches b ON b.tenant_id = p.tenant_id AND b.product_id = p.id AND b.quantity > 0 AND b.expires_on IS NOT NULL
WHERE p.tenant_id = $1 AND p.outlet_id = ANY(sqlc.arg(outlets)::uuid[]) AND p.deleted_at IS NULL AND ((p.tracked AND b.id IS NOT NULL) OR (NOT p.tracked AND p.expires_on IS NOT NULL))
GROUP BY p.id, p.name, o.timezone
HAVING coalesce(min(b.expires_on), min(p.expires_on)) <= (now() AT TIME ZONE o.timezone)::date + 7
ORDER BY 3, p.name, p.id LIMIT 2;

-- name: ListAwaitedPurchases :many
SELECT b.id, s.name AS supplier FROM purchases b JOIN suppliers s ON s.tenant_id = b.tenant_id AND s.id = b.supplier_id
WHERE b.tenant_id = $1 AND b.outlet_id = ANY(sqlc.arg(outlets)::uuid[]) AND b.status = 'ordered' ORDER BY b.created_at, b.id LIMIT 2;

-- name: SumAllDebt :one
-- Yang bayar nanti di kasir ditambah sisa tagihan kerjaan.
SELECT ((SELECT coalesce(sum(s.debt), 0) FROM sales s WHERE s.tenant_id = $1 AND s.business_id = $2 AND s.debt > 0)
  + (SELECT coalesce(sum(k.total - k.paid), 0) FROM orders k WHERE k.tenant_id = $1 AND k.business_id = $2 AND k.customer_id IS NOT NULL AND k.cancelled_at IS NULL AND k.deleted_at IS NULL AND k.sale_id IS NULL AND k.paid < k.total))::rupiah;

-- name: ReportOutlets :many
-- Satu baris per cabang. without_cost adalah hasil jual barang yang modalnya belum diisi, jadi belum bisa dihitung untungnya.
SELECT o.id, o.name, (coalesce(n.sales, 0) + coalesce(j.sales, 0))::rupiah AS sales, (coalesce(n.notes, 0) + coalesce(j.notes, 0))::bigint AS notes,
  (coalesce(l.cost, 0) + coalesce(h.cost, 0))::rupiah AS cost, (coalesce(l.labor, 0) + coalesce(h.labor, 0))::rupiah AS labor,
  (coalesce(l.missing, 0) + coalesce(h.missing, 0))::bigint AS missing, (coalesce(l.without_cost, 0) + coalesce(h.without_cost, 0))::rupiah AS without_cost,
  coalesce(e.spent, 0)::rupiah AS spent, coalesce(e.wages, 0)::rupiah AS wages, coalesce(w.lost, 0)::rupiah AS lost,
  coalesce(i.income, 0)::rupiah AS income, (coalesce(e.spent, 0) + coalesce(b.bought, 0))::rupiah AS outgoing
FROM outlets o
LEFT JOIN LATERAL (SELECT sum(s.total - s.tax) AS sales, count(*) FILTER (WHERE s.kind = 'sale') AS notes FROM sales s
  WHERE s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')) n ON true
LEFT JOIN LATERAL (SELECT sum(g.sign * round(x.cost * x.quantity)) AS cost, sum(g.sign * round(x.labor * x.quantity)) FILTER (WHERE x.cost IS NOT NULL) AS labor,
    count(*) FILTER (WHERE x.cost IS NULL) AS missing, sum(g.sign * x.total) FILTER (WHERE x.cost IS NULL) AS without_cost
  FROM sales s JOIN sale_lines x ON x.tenant_id = s.tenant_id AND x.sale_id = s.id CROSS JOIN LATERAL (SELECT CASE s.kind WHEN 'sale' THEN 1 ELSE -1 END AS sign) g
  WHERE s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')) l ON true
LEFT JOIN LATERAL (SELECT sum(earned_since(CASE WHEN k.cancelled_at IS NULL THEN k.total - k.tax ELSE k.paid END, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))) AS sales, count(*) FILTER (WHERE k.cancelled_at IS NULL AND k.earned_from >= day_start(o.timezone, sqlc.arg(days)::integer - 1)) AS notes
  FROM orders k WHERE k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL) j ON true
LEFT JOIN LATERAL (SELECT sum(earned_since(round(x.cost * x.quantity)::rupiah, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))) FILTER (WHERE NOT g.free) AS cost,
    sum(earned_since(round(x.labor * x.quantity)::rupiah, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))) FILTER (WHERE NOT g.free AND x.cost IS NOT NULL) AS labor,
    count(*) FILTER (WHERE NOT g.free AND x.cost IS NULL AND k.earned_from >= day_start(o.timezone, sqlc.arg(days)::integer - 1)) AS missing,
    sum(earned_since(x.total, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))) FILTER (WHERE NOT g.free AND x.cost IS NULL) AS without_cost
  FROM orders k JOIN order_lines x ON x.tenant_id = k.tenant_id AND x.order_id = k.id JOIN products p ON p.tenant_id = x.tenant_id AND p.id = x.product_id
  CROSS JOIN LATERAL (SELECT coalesce(x.billed_quantity, 1) = 0 OR (k.module = 'sewa' AND p.tracked) AS free) g
  WHERE k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.cancelled_at IS NULL AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL) h ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS spent, sum(x.amount) FILTER (WHERE x.category = 'Gaji') AS wages FROM expenses x
  WHERE x.tenant_id = o.tenant_id AND x.outlet_id = o.id AND x.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND x.cancelled_at IS NULL) e ON true
LEFT JOIN LATERAL (SELECT sum(x.value) AS lost FROM stock_losses x
  WHERE x.tenant_id = o.tenant_id AND x.outlet_id = o.id AND x.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1)) w ON true
LEFT JOIN LATERAL (SELECT sum(y.amount) AS income FROM sales s JOIN payments y ON y.tenant_id = s.tenant_id AND y.sale_id = s.id AND y.method <> 'credit'
  WHERE s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind <> 'deposit') i ON true
LEFT JOIN LATERAL (SELECT sum(y.amount) AS bought FROM purchases x JOIN purchase_payments y ON y.tenant_id = x.tenant_id AND y.purchase_id = x.id
  WHERE x.tenant_id = o.tenant_id AND x.outlet_id = o.id AND y.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1)) b ON true
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) ORDER BY o.created_at, o.id;

-- name: ReportPeople :many
-- Barang yang balik mengurangi penjualan yang menjualnya, bukan yang memproses. Potongan dihitung dari harga normalnya, termasuk karena ditawar.
-- Kerjaan dihitung buat yang mengerjakan.
SELECT r.id, r.name, sum(r.notes)::bigint AS notes, sum(r.sales)::rupiah AS sales, sum(r.discount)::rupiah AS discount FROM (
SELECT m.id, m.display_name AS name, count(*) FILTER (WHERE s.kind = 'sale') AS notes, sum(s.total - s.tax)::rupiah AS sales, coalesce(sum(d.discount) FILTER (WHERE s.kind = 'sale'), 0)::rupiah AS discount
FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')
LEFT JOIN sales f ON f.tenant_id = s.tenant_id AND f.id = s.origin_id
JOIN memberships m ON m.tenant_id = s.tenant_id AND m.id = coalesce(f.actor_id, s.actor_id)
LEFT JOIN LATERAL (SELECT sum(greatest(CASE WHEN x.amount IS NOT NULL AND x.list_price IS NULL THEN x.amount ELSE round(coalesce(x.list_price, x.price) * coalesce(x.billed_quantity, x.quantity)) END - x.total - x.points, 0)) AS discount
  FROM sale_lines x WHERE x.tenant_id = s.tenant_id AND x.sale_id = s.id) d ON true
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) GROUP BY m.id, m.display_name
UNION ALL
SELECT m.id, m.display_name, count(*) FILTER (WHERE k.cancelled_at IS NULL AND k.earned_from >= day_start(o.timezone, sqlc.arg(days)::integer - 1)), sum(earned_since(CASE WHEN k.cancelled_at IS NULL THEN k.total - k.tax ELSE k.paid END, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))),
  coalesce(sum(d.discount) FILTER (WHERE k.cancelled_at IS NULL AND k.earned_from >= day_start(o.timezone, sqlc.arg(days)::integer - 1)), 0)
FROM outlets o JOIN orders k ON k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL
JOIN memberships m ON m.tenant_id = k.tenant_id AND m.id = k.assignee_id
LEFT JOIN LATERAL (SELECT sum(greatest(CASE WHEN x.amount IS NOT NULL AND x.list_price IS NULL THEN x.amount ELSE round(coalesce(x.list_price, x.price) * coalesce(x.billed_quantity, x.quantity)) END - x.total, 0)) AS discount
  FROM order_lines x WHERE x.tenant_id = k.tenant_id AND x.order_id = k.id) d ON true
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) GROUP BY m.id, m.display_name
) r GROUP BY r.id, r.name ORDER BY 4 DESC, 2, 1;

-- name: ReportSalespeople :many
-- Hak sales cair mengikuti uang yang sudah masuk, dan berkurang waktu barangnya balik. Yang dihitung cuma barangnya, tanpa layanan, ongkir, dan pajak.
SELECT q.salesperson_id AS id, m.display_name AS name, sum(q.sales_difference)::rupiah AS difference, sum(q.paid)::rupiah AS paid, sum(CASE WHEN q.debt > 0 THEN q.sales_share - q.paid ELSE 0 END)::rupiah AS waiting
FROM (
  SELECT s.tenant_id, s.salesperson_id, s.sales_difference, s.sales_share, s.debt,
    CASE WHEN s.total - s.charged - r.returned - s.debt <= 0 THEN 0 ELSE round(s.sales_share::numeric * (s.total - s.charged - r.returned - s.debt) / (s.total - s.charged)) END AS paid
  FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind = 'sale' AND s.sales_difference > 0
  CROSS JOIN LATERAL (SELECT coalesce(sum(round(x.total * x.returned / x.quantity)), 0) AS returned FROM sale_lines x WHERE x.tenant_id = s.tenant_id AND x.sale_id = s.id) r
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
) q JOIN memberships m ON m.tenant_id = q.tenant_id AND m.id = q.salesperson_id
GROUP BY q.salesperson_id, m.display_name ORDER BY 3 DESC, 2, 1;

-- name: ReportTop :many
SELECT r.name, r.unit, sum(r.quantity)::qty AS quantity, sum(r.total)::rupiah AS total FROM (
SELECT x.name, x.unit, CASE s.kind WHEN 'sale' THEN x.quantity ELSE -x.quantity END AS quantity, CASE s.kind WHEN 'sale' THEN x.total ELSE -x.total END AS total
FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')
JOIN sale_lines x ON x.tenant_id = s.tenant_id AND x.sale_id = s.id
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
UNION ALL
SELECT x.name, x.unit, x.quantity, earned_since(x.total, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))
FROM outlets o JOIN orders k ON k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.cancelled_at IS NULL AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL
JOIN order_lines x ON x.tenant_id = k.tenant_id AND x.order_id = k.id AND coalesce(x.billed_quantity, 1) > 0
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
) r GROUP BY r.name, r.unit HAVING sum(r.total) > 0 ORDER BY 4 DESC, 1, 2 LIMIT 5;

-- name: ReportCharges :many
-- Rincian tambahan di nota. Yang belum jadi penjualan atau batal tidak ikut, sama dengan angka penjualannya.
SELECT r.kind::text AS kind, r.name::text AS name, sum(r.amount)::rupiah AS amount FROM (
SELECT x ->> 'kind' AS kind, x ->> 'name' AS name, (x ->> 'amount')::numeric AS amount
FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return') AND s.charges <> '[]'
CROSS JOIN LATERAL jsonb_array_elements(s.charges) AS x
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
UNION ALL
SELECT x ->> 'kind', x ->> 'name', earned_since((x ->> 'amount')::rupiah, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))
FROM outlets o JOIN orders k ON k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.cancelled_at IS NULL AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL AND k.charges <> '[]'
CROSS JOIN LATERAL jsonb_array_elements(k.charges) AS x
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
) r GROUP BY 1, 2 HAVING sum(r.amount) <> 0 ORDER BY 1, 2;

-- name: ListActivity :many
-- Yang cuma memegang sebagian cabang tidak melihat catatan setingkat usaha.
SELECT e.id, e.occurred_at, e.action, e.changes, e.object_id, CASE WHEN e.team_name IS NOT NULL THEN 'Tim BantuUMKM' WHEN e.actor_user_id IS NULL THEN 'BantuUMKM' ELSE coalesce(m.display_name, 'Akun lama') END::text AS actor, coalesce(o.name, '')::text AS outlet, coalesce(t.display_name, '')::text AS person
FROM audit_events e LEFT JOIN memberships m ON m.tenant_id = e.tenant_id AND m.user_id = e.actor_user_id
LEFT JOIN outlets o ON o.tenant_id = e.tenant_id AND o.id = e.outlet_id
LEFT JOIN memberships t ON t.tenant_id = e.tenant_id AND t.id = e.object_id AND (e.action LIKE 'staff.%' OR e.action LIKE 'attendance.%')
WHERE e.tenant_id = $1 AND e.business_id = sqlc.arg(business_id)::uuid AND (sqlc.arg(whole)::boolean OR e.outlet_id = ANY(sqlc.arg(outlets)::uuid[]))
  AND (e.occurred_at, e.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY e.occurred_at DESC, e.id DESC LIMIT sqlc.arg(size);
