-- Langganan tiap bulan. Tagihannya ada di orders.

-- name: InsertBillPlan :exec
INSERT INTO bill_plans (tenant_id, business_id, outlet_id, id, module, flow, title, customer_id, assignee_id, price, bill_day, next_month, created_by)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13);

-- name: ListBillPlans :many
SELECT s.id, s.title, s.flow, s.customer_id, c.name AS customer, s.assignee_id, m.display_name AS assignee, s.price, s.bill_day, s.status, bill_date(s.next_month, s.bill_day)::date AS next_on, s.created_at, s.version,
  b.bills, b.unpaid::rupiah AS unpaid
FROM bill_plans s JOIN customers c ON c.tenant_id = s.tenant_id AND c.id = s.customer_id LEFT JOIN memberships m ON m.tenant_id = s.tenant_id AND m.id = s.assignee_id,
  LATERAL (SELECT count(*) AS bills, coalesce(sum(o.total - o.paid), 0) AS unpaid FROM orders o WHERE o.tenant_id = s.tenant_id AND o.subscription_id = s.id AND o.cancelled_at IS NULL AND o.deleted_at IS NULL) b
WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND s.module = $3 AND (sqlc.narg(id)::uuid IS NULL OR s.id = sqlc.narg(id)::uuid)
ORDER BY (s.status = 'ended'), s.created_at DESC, s.id LIMIT 500;

-- name: LockBillPlan :one
SELECT s.*, bill_date(s.next_month, s.bill_day)::date AS next_on FROM bill_plans s WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND s.id = $3 FOR UPDATE;

-- name: SaveBillPlan :execrows
UPDATE bill_plans SET title = $3, assignee_id = $4, price = $5, bill_day = $6, status = $7, next_month = $8, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version);

-- name: FindNextBill :one
-- Bulan pertama yang belum ditagih dan tanggalnya belum lewat. Dipakai waktu langganannya dilanjutkan sesudah jeda.
SELECT m::date AS month FROM generate_series(sqlc.arg(month)::date, sqlc.arg(month)::date + interval '1 month', interval '1 month') m
WHERE bill_date(m::date, sqlc.arg(bill_day)::smallint) >= sqlc.arg(today)::date
  AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.tenant_id = $1 AND o.subscription_id = sqlc.arg(subscription_id)::uuid AND o.billed_month = m::date)
UNION ALL SELECT (sqlc.arg(month)::date + interval '1 month')::date ORDER BY month LIMIT 1;

-- name: ListDueBillPlans :many
-- Tanggalnya dihitung di zona cabangnya. Cabang yang istirahat dan pelanggan yang di Sampah menunggu.
SELECT s.id, s.business_id, s.outlet_id FROM bill_plans s JOIN outlets u ON u.tenant_id = s.tenant_id AND u.id = s.outlet_id JOIN customers c ON c.tenant_id = s.tenant_id AND c.id = s.customer_id
WHERE s.tenant_id = $1 AND s.status = 'active' AND bill_date(s.next_month, s.bill_day) <= (sqlc.arg(at)::timestamptz AT TIME ZONE u.timezone)::date
  AND u.status = 'active' AND u.resting_at IS NULL AND c.deleted_at IS NULL ORDER BY s.next_month, s.id LIMIT 200;

-- name: CountBillPlans :one
SELECT count(*) FROM bill_plans WHERE tenant_id = $1 AND business_id = $2 AND status <> 'ended' AND (sqlc.narg(outlet_id)::uuid IS NULL OR outlet_id = sqlc.narg(outlet_id)::uuid)
  AND (sqlc.narg(customer_id)::uuid IS NULL OR customer_id = sqlc.narg(customer_id)::uuid);

-- name: ListFlowsInUse :many
-- Cara yang masih memegang sesuatu di luar papan, per cabang.
SELECT outlet_id, flow FROM bill_plans s WHERE s.tenant_id = $1 AND s.business_id = $2 AND s.status <> 'ended' UNION SELECT outlet_id, flow FROM carries k WHERE k.tenant_id = $1 AND k.business_id = $2 AND k.ended_at IS NULL;

-- name: FindCustomerName :one
SELECT name FROM customers WHERE tenant_id = $1 AND id = $2;
