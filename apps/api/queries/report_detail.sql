-- Rincian buat laporan detail. Aturan hitungnya sama persis dengan report.sql, jadi jumlah semua harinya selalu pas dengan laporan biasa.

-- name: ReportDays :many
-- back adalah berapa hari yang lalu di jam setempat cabangnya. Sewa dibagi ke hari-hari yang sudah berjalan.
SELECT r.back::integer AS back, coalesce(sum(r.sales), 0)::rupiah AS sales, coalesce(sum(r.notes), 0)::bigint AS notes, coalesce(sum(r.cost), 0)::rupiah AS cost, coalesce(sum(r.labor), 0)::rupiah AS labor,
  coalesce(sum(r.missing), 0)::bigint AS missing, coalesce(sum(r.without_cost), 0)::rupiah AS without_cost, coalesce(sum(r.spent), 0)::rupiah AS spent, coalesce(sum(r.wages), 0)::rupiah AS wages, coalesce(sum(r.lost), 0)::rupiah AS lost
FROM outlets o CROSS JOIN LATERAL (
  SELECT (now() AT TIME ZONE o.timezone)::date - (s.created_at AT TIME ZONE o.timezone)::date AS back, (s.total - s.tax)::numeric AS sales, (s.kind = 'sale')::integer AS notes,
    0::numeric AS cost, 0::numeric AS labor, 0 AS missing, 0::numeric AS without_cost, 0::numeric AS spent, 0::numeric AS wages, 0::numeric AS lost
  FROM sales s WHERE s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')
  UNION ALL
  SELECT (now() AT TIME ZONE o.timezone)::date - (s.created_at AT TIME ZONE o.timezone)::date, 0, 0, g.sign * round(x.cost * x.quantity), CASE WHEN x.cost IS NOT NULL THEN g.sign * round(x.labor * x.quantity) END,
    (x.cost IS NULL)::integer, CASE WHEN x.cost IS NULL THEN g.sign * x.total END, 0, 0, 0
  FROM sales s JOIN sale_lines x ON x.tenant_id = s.tenant_id AND x.sale_id = s.id CROSS JOIN LATERAL (SELECT CASE s.kind WHEN 'sale' THEN 1 ELSE -1 END AS sign) g
  WHERE s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')
  UNION ALL
  SELECT d.back, earned_since(v.total, k.earned_from, k.earned_until, day_start(o.timezone, d.back)) - CASE WHEN d.back > 0 THEN earned_since(v.total, k.earned_from, k.earned_until, day_start(o.timezone, d.back - 1)) ELSE 0 END,
    (k.cancelled_at IS NULL AND (k.earned_from AT TIME ZONE o.timezone)::date = (now() AT TIME ZONE o.timezone)::date - d.back)::integer, 0, 0, 0, 0, 0, 0, 0
  FROM orders k CROSS JOIN LATERAL (SELECT CASE WHEN k.cancelled_at IS NULL THEN k.total - k.tax ELSE k.paid END AS total) v
  CROSS JOIN LATERAL generate_series(greatest((now() AT TIME ZONE o.timezone)::date - (least(k.earned_until, now()) AT TIME ZONE o.timezone)::date, 0),
    least((now() AT TIME ZONE o.timezone)::date - (k.earned_from AT TIME ZONE o.timezone)::date, sqlc.arg(days)::integer - 1)) AS d(back)
  WHERE k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL
  UNION ALL
  SELECT d.back, 0, 0, CASE WHEN NOT g.free THEN h.cost END, CASE WHEN NOT g.free AND x.cost IS NOT NULL THEN h.labor END,
    (NOT g.free AND x.cost IS NULL AND (k.earned_from AT TIME ZONE o.timezone)::date = (now() AT TIME ZONE o.timezone)::date - d.back)::integer, CASE WHEN NOT g.free AND x.cost IS NULL THEN h.total END, 0, 0, 0
  FROM orders k JOIN order_lines x ON x.tenant_id = k.tenant_id AND x.order_id = k.id JOIN products p ON p.tenant_id = x.tenant_id AND p.id = x.product_id
  CROSS JOIN LATERAL (SELECT coalesce(x.billed_quantity, 1) = 0 OR (k.module = 'sewa' AND p.tracked) AS free) g
  CROSS JOIN LATERAL generate_series(greatest((now() AT TIME ZONE o.timezone)::date - (least(k.earned_until, now()) AT TIME ZONE o.timezone)::date, 0),
    least((now() AT TIME ZONE o.timezone)::date - (k.earned_from AT TIME ZONE o.timezone)::date, sqlc.arg(days)::integer - 1)) AS d(back)
  CROSS JOIN LATERAL (SELECT day_start(o.timezone, d.back) AS a, CASE WHEN d.back > 0 THEN day_start(o.timezone, d.back - 1) END AS b) t
  CROSS JOIN LATERAL (SELECT earned_since(round(x.cost * x.quantity)::rupiah, k.earned_from, k.earned_until, t.a) - coalesce(CASE WHEN t.b IS NOT NULL THEN earned_since(round(x.cost * x.quantity)::rupiah, k.earned_from, k.earned_until, t.b) END, 0) AS cost,
    earned_since(round(x.labor * x.quantity)::rupiah, k.earned_from, k.earned_until, t.a) - coalesce(CASE WHEN t.b IS NOT NULL THEN earned_since(round(x.labor * x.quantity)::rupiah, k.earned_from, k.earned_until, t.b) END, 0) AS labor,
    earned_since(x.total, k.earned_from, k.earned_until, t.a) - coalesce(CASE WHEN t.b IS NOT NULL THEN earned_since(x.total, k.earned_from, k.earned_until, t.b) END, 0) AS total) h
  WHERE k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.cancelled_at IS NULL AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL
  UNION ALL
  SELECT (now() AT TIME ZONE o.timezone)::date - (x.created_at AT TIME ZONE o.timezone)::date, 0, 0, 0, 0, 0, 0, x.amount, CASE WHEN x.category = 'Gaji' THEN x.amount END, 0
  FROM expenses x WHERE x.tenant_id = o.tenant_id AND x.outlet_id = o.id AND x.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND x.cancelled_at IS NULL
  UNION ALL
  SELECT (now() AT TIME ZONE o.timezone)::date - (x.created_at AT TIME ZONE o.timezone)::date, 0, 0, 0, 0, 0, 0, 0, 0, x.value
  FROM stock_losses x WHERE x.tenant_id = o.tenant_id AND x.outlet_id = o.id AND x.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1)
) r WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) GROUP BY r.back ORDER BY r.back DESC;

-- name: ReportProducts :many
-- missing adalah jumlah baris yang modalnya belum diisi, jadi untung barang itu belum bisa dihitung.
SELECT r.name, r.unit, max(coalesce(p.category, ''))::text AS category, sum(r.quantity)::qty AS quantity, sum(r.total)::rupiah AS total, coalesce(sum(r.cost), 0)::rupiah AS cost, sum(r.missing)::bigint AS missing
FROM (
  SELECT x.product_id, x.name, x.unit, g.sign * x.quantity AS quantity, g.sign * x.total AS total, g.sign * round(x.cost * x.quantity) AS cost, (x.cost IS NULL)::integer AS missing
  FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return')
  JOIN sale_lines x ON x.tenant_id = s.tenant_id AND x.sale_id = s.id CROSS JOIN LATERAL (SELECT CASE s.kind WHEN 'sale' THEN 1 ELSE -1 END AS sign) g
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
  UNION ALL
  SELECT x.product_id, x.name, x.unit, x.quantity, earned_since(x.total, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1)),
    CASE WHEN k.module = 'sewa' AND q.tracked THEN 0 ELSE earned_since(round(x.cost * x.quantity)::rupiah, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1)) END, (x.cost IS NULL AND NOT (k.module = 'sewa' AND q.tracked))::integer
  FROM outlets o JOIN orders k ON k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.cancelled_at IS NULL AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND k.deleted_at IS NULL
  JOIN order_lines x ON x.tenant_id = k.tenant_id AND x.order_id = k.id AND coalesce(x.billed_quantity, 1) > 0 JOIN products q ON q.tenant_id = x.tenant_id AND q.id = x.product_id
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
) r JOIN products p ON p.tenant_id = $1 AND p.id = r.product_id
GROUP BY r.name, r.unit HAVING sum(r.quantity) <> 0 OR sum(r.total) <> 0 ORDER BY 5 DESC, 1, 2 LIMIT 501;

-- name: ReportMethods :many
SELECT y.method, sum(y.amount)::rupiah AS amount, count(*) AS uses
FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind <> 'deposit'
JOIN payments y ON y.tenant_id = s.tenant_id AND y.sale_id = s.id
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) GROUP BY y.method ORDER BY 2 DESC, 1;

-- name: ReportHours :many
-- weekday 1 itu Senin. Kerjaan dihitung waktu diserahkan.
SELECT r.weekday::integer AS weekday, r.hour::integer AS hour, count(*) AS notes, sum(r.total)::rupiah AS sales FROM (
  SELECT extract(isodow FROM s.created_at AT TIME ZONE o.timezone) AS weekday, extract(hour FROM s.created_at AT TIME ZONE o.timezone) AS hour, (s.total - s.tax)::numeric AS total
  FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind = 'sale'
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
  UNION ALL
  SELECT extract(isodow FROM k.earned_from AT TIME ZONE o.timezone), extract(hour FROM k.earned_from AT TIME ZONE o.timezone), k.total - k.tax
  FROM outlets o JOIN orders k ON k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.cancelled_at IS NULL AND k.deleted_at IS NULL AND k.earned_from <= now() AND k.earned_from >= day_start(o.timezone, sqlc.arg(days)::integer - 1)
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
) r GROUP BY 1, 2 ORDER BY 1, 2;

-- name: ReportExpenses :many
SELECT x.category, sum(x.amount)::rupiah AS amount, count(*) AS uses
FROM outlets o JOIN expenses x ON x.tenant_id = o.tenant_id AND x.outlet_id = o.id AND x.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND x.cancelled_at IS NULL
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[]) GROUP BY x.category ORDER BY 2 DESC, 1;

-- name: ReportIdle :many
-- Stoknya masih ada tapi nggak laku sekali pun, padahal sudah dijual sejak sebelum masa ini. Nilainya dari modal rata-rata, nol berarti modalnya belum diisi.
SELECT p.name, p.base_unit AS unit, b.quantity, round(p.cost * b.quantity)::rupiah AS value
FROM outlets o JOIN products p ON p.tenant_id = o.tenant_id AND p.outlet_id = o.id AND p.deleted_at IS NULL AND p.tracked AND p.kind = 'goods' AND p.created_at < day_start(o.timezone, sqlc.arg(days)::integer - 1)
JOIN stock_balances b ON b.tenant_id = p.tenant_id AND b.product_id = p.id AND b.quantity > 0
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
  AND p.id NOT IN (SELECT x.product_id FROM sales s JOIN sale_lines x ON x.tenant_id = s.tenant_id AND x.sale_id = s.id WHERE s.tenant_id = $1 AND s.outlet_id = ANY(sqlc.arg(outlets)::uuid[]) AND s.kind = 'sale' AND s.created_at >= now() - make_interval(days => sqlc.arg(days)::integer))
  AND p.id NOT IN (SELECT x.product_id FROM orders k JOIN order_lines x ON x.tenant_id = k.tenant_id AND x.order_id = k.id WHERE k.tenant_id = $1 AND k.outlet_id = ANY(sqlc.arg(outlets)::uuid[]) AND k.cancelled_at IS NULL AND k.deleted_at IS NULL AND (k.earned_until IS NULL OR k.earned_until >= now() - make_interval(days => sqlc.arg(days)::integer)))
ORDER BY 4 DESC, 1 LIMIT 50;

-- name: ReportCustomers :many
SELECT c.name, count(*) FILTER (WHERE r.counted) AS notes, sum(r.total)::rupiah AS sales FROM (
  SELECT s.customer_id, s.kind = 'sale' AS counted, (s.total - s.tax)::numeric AS total
  FROM outlets o JOIN sales s ON s.tenant_id = o.tenant_id AND s.outlet_id = o.id AND s.created_at >= day_start(o.timezone, sqlc.arg(days)::integer - 1) AND s.kind IN ('sale', 'return') AND s.customer_id IS NOT NULL
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
  UNION ALL
  SELECT k.customer_id, k.cancelled_at IS NULL, earned_since(CASE WHEN k.cancelled_at IS NULL THEN k.total - k.tax ELSE k.paid END, k.earned_from, k.earned_until, day_start(o.timezone, sqlc.arg(days)::integer - 1))
  FROM outlets o JOIN orders k ON k.tenant_id = o.tenant_id AND k.outlet_id = o.id AND k.customer_id IS NOT NULL AND k.deleted_at IS NULL AND k.earned_from <= now() AND k.earned_until >= day_start(o.timezone, sqlc.arg(days)::integer - 1)
  WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(outlets)::uuid[])
) r JOIN customers c ON c.tenant_id = $1 AND c.id = r.customer_id AND c.deleted_at IS NULL
GROUP BY c.id, c.name HAVING sum(r.total) > 0 ORDER BY 3 DESC, 1 LIMIT 20;
