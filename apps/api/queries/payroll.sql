-- name: ListPayroll :many
-- Yang masih kerja di cabang ini. Yang udah keluar cuma ikut kalau bulan itu masih ada absennya, slipnya, atau komisinya.
SELECT m.id, m.display_name, s.kind, s.amount, coalesce(b.balance, 0)::bigint AS commission, w.working,
  coalesce(a.days, 0)::integer AS days, coalesce(a.pending, 0)::integer AS pending
FROM memberships m LEFT JOIN salaries s ON s.tenant_id = m.tenant_id AND s.business_id = sqlc.arg(business_id)::uuid AND s.member_id = m.id
LEFT JOIN commission_balances b ON b.tenant_id = m.tenant_id AND b.member_id = m.id AND b.outlet_id = sqlc.arg(outlet_id)::uuid
CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM role_assignments x WHERE x.tenant_id = m.tenant_id AND x.membership_id = m.id AND x.outlet_id = sqlc.arg(outlet_id)::uuid AND m.status = 'active') AS working) w
LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE r.status = 'ok') AS days, count(*) FILTER (WHERE r.status = 'pending') AS pending, bool_or(r.outlet_id = sqlc.arg(outlet_id)::uuid) AS here
  FROM attendance_records r WHERE r.tenant_id = m.tenant_id AND r.business_id = sqlc.arg(business_id)::uuid AND r.membership_id = m.id AND r.kind = 'present' AND r.status <> 'rejected'
  AND r.day >= sqlc.arg(month)::date AND r.day < (sqlc.arg(month)::date + interval '1 month')::date) a ON true
WHERE m.tenant_id = $1 AND (sqlc.narg(member)::uuid IS NULL OR m.id = sqlc.narg(member)::uuid)
  AND NOT EXISTS (SELECT 1 FROM role_assignments x JOIN roles o ON o.tenant_id = x.tenant_id AND o.id = x.role_id WHERE x.tenant_id = m.tenant_id AND x.membership_id = m.id AND o.is_owner)
  AND (w.working OR a.here OR b.balance <> 0 OR EXISTS (SELECT 1 FROM payslips p WHERE p.tenant_id = m.tenant_id AND p.member_id = m.id AND p.outlet_id = sqlc.arg(outlet_id)::uuid AND p.month = sqlc.arg(month)::date))
ORDER BY w.working DESC, m.display_name, m.id;

-- name: SaveSalary :exec
INSERT INTO salaries (tenant_id, business_id, member_id, kind, amount) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (tenant_id, member_id) DO UPDATE SET kind = excluded.kind, amount = excluded.amount;

-- name: LockSalary :one
SELECT kind, amount FROM salaries WHERE tenant_id = $1 AND business_id = $2 AND member_id = $3 FOR UPDATE;

-- name: InsertPayslip :exec
INSERT INTO payslips (tenant_id, business_id, outlet_id, id, member_id, month, kind, rate, days, recorded_days, base, commission, extra, cut, total, expense_id, actor_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17);

-- name: InsertPayslipLine :exec
INSERT INTO payslip_lines (tenant_id, payslip_id, position, label, amount) VALUES ($1, $2, $3, $4, $5);

-- name: ListPayslips :many
SELECT p.id, p.member_id, m.display_name, o.name AS outlet, p.month, p.kind, p.rate, p.days, p.recorded_days, p.base, p.commission, p.total, p.created_at, p.voided_at, e.method
FROM payslips p JOIN memberships m ON m.tenant_id = p.tenant_id AND m.id = p.member_id JOIN outlets o ON o.tenant_id = p.tenant_id AND o.id = p.outlet_id JOIN expenses e ON e.tenant_id = p.tenant_id AND e.id = p.expense_id
WHERE p.tenant_id = $1 AND p.business_id = $2 AND (sqlc.narg(member)::uuid IS NULL OR p.member_id = sqlc.narg(member)::uuid) AND (sqlc.narg(month)::date IS NULL OR p.month = sqlc.narg(month)::date)
ORDER BY p.month DESC, p.created_at DESC LIMIT 500;

-- name: ListPayslipLines :many
SELECT payslip_id, label, amount FROM payslip_lines WHERE tenant_id = $1 AND payslip_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY payslip_id, position;

-- name: VoidPayslip :execrows
UPDATE payslips SET voided_at = now() WHERE tenant_id = $1 AND expense_id = $2 AND voided_at IS NULL;
