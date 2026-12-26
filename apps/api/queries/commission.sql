-- name: ListCommissionRules :many
SELECT r.id, r.source, r.member_id, m.display_name AS member, r.product_id, p.name AS product, p.outlet_id, r.percent_bp, r.amount FROM commission_rules r
LEFT JOIN memberships m ON m.tenant_id = r.tenant_id AND m.id = r.member_id LEFT JOIN products p ON p.tenant_id = r.tenant_id AND p.id = r.product_id
WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.ended_at IS NULL ORDER BY r.source DESC, r.started_at, r.id;

-- name: EndCommissionRules :execrows
UPDATE commission_rules SET ended_at = sqlc.arg(at)::timestamptz WHERE tenant_id = $1 AND business_id = $2 AND id = ANY(sqlc.arg(ids)::uuid[]) AND ended_at IS NULL;

-- name: InsertCommissionRule :exec
INSERT INTO commission_rules (tenant_id, business_id, id, source, member_id, product_id, percent_bp, amount, created_by, started_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: BumpBusiness :execrows
UPDATE businesses SET version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: CountSoldProducts :one
-- Barang yang bisa dijual di usaha ini. Bahan baku tidak pernah dijual.
SELECT count(*) FROM products WHERE tenant_id = $1 AND business_id = $2 AND id = ANY(sqlc.arg(ids)::uuid[]) AND deleted_at IS NULL AND kind <> 'ingredient';

-- name: IsOwnerMember :one
SELECT EXISTS (SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id WHERE a.tenant_id = $1 AND a.membership_id = $2 AND r.is_owner);

-- name: CommissionRulesAt :many
-- Aturan yang berlaku waktu itu, juga yang sekarang sudah diganti.
SELECT member_id, product_id, percent_bp, amount FROM commission_rules
WHERE tenant_id = $1 AND business_id = $2 AND source = $3 AND started_at <= sqlc.arg(at)::timestamptz AND (ended_at IS NULL OR ended_at > sqlc.arg(at)::timestamptz) AND (member_id IS NULL OR member_id = ANY(sqlc.arg(members)::uuid[]));

-- name: InsertCommissionSource :exec
INSERT INTO commission_sources (tenant_id, business_id, outlet_id, id, sale_id, order_id, member_id, rules_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (tenant_id, id) DO NOTHING;

-- name: LockCommissionSource :one
SELECT outlet_id, sale_id, order_id, member_id, rules_at, split, version FROM commission_sources WHERE tenant_id = $1 AND business_id = $2 AND id = $3 FOR UPDATE;

-- name: SetCommissionSource :exec
UPDATE commission_sources SET member_id = $3, split = $4, version = version + 1 WHERE tenant_id = $1 AND id = $2;

-- name: ListCommissionShares :many
SELECT s.member_id, m.display_name AS member, s.percent FROM commission_shares s JOIN memberships m ON m.tenant_id = s.tenant_id AND m.id = s.member_id WHERE s.tenant_id = $1 AND s.source_id = $2 ORDER BY s.percent DESC, m.display_name, m.id;

-- name: ClearCommissionShares :exec
DELETE FROM commission_shares WHERE tenant_id = $1 AND source_id = $2;

-- name: InsertCommissionShare :exec
INSERT INTO commission_shares (tenant_id, source_id, member_id, percent) VALUES ($1, $2, $3, $4);

-- name: CommissionOfSale :one
SELECT debt FROM sales WHERE tenant_id = $1 AND id = $2 AND kind = 'sale';

-- name: CommissionSaleLines :many
SELECT product_id, quantity, returned, total FROM sale_lines WHERE tenant_id = $1 AND sale_id = $2 ORDER BY position;

-- name: CommissionOfOrder :one
SELECT number, title, total, paid, (closed_at IS NOT NULL AND cancelled_at IS NULL AND deleted_at IS NULL)::boolean AS done FROM orders WHERE tenant_id = $1 AND id = $2;

-- name: CommissionOrderLines :many
SELECT product_id, quantity, total FROM order_lines WHERE tenant_id = $1 AND order_id = $2 ORDER BY position;

-- name: CommissionGiven :many
SELECT member_id, sum(amount)::bigint AS amount FROM commission_entries WHERE tenant_id = $1 AND source_id = $2 GROUP BY member_id;

-- name: AddCommission :exec
INSERT INTO commission_balances (tenant_id, business_id, outlet_id, member_id, balance) VALUES ($1, $2, $3, $4, sqlc.arg(amount))
ON CONFLICT (tenant_id, outlet_id, member_id) DO UPDATE SET balance = commission_balances.balance + excluded.balance;

-- name: InsertCommissionEntry :exec
INSERT INTO commission_entries (tenant_id, business_id, outlet_id, member_id, source_id, payment_id, kind, amount) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: ListCommissions :many
-- Yang masih bekerja di cabang ini, ditambah siapa pun yang masih punya saldo di sini.
SELECT m.id, m.display_name, coalesce(b.balance, 0)::bigint AS balance, b.checked_at, b.checked_balance, c.display_name AS checker,
  EXISTS (SELECT 1 FROM role_assignments a WHERE a.tenant_id = m.tenant_id AND a.membership_id = m.id AND a.outlet_id = sqlc.arg(outlet_id)::uuid AND m.status = 'active') AS working, pay.created_at AS paid_at
FROM memberships m LEFT JOIN commission_balances b ON b.tenant_id = m.tenant_id AND b.member_id = m.id AND b.outlet_id = sqlc.arg(outlet_id)::uuid
LEFT JOIN memberships c ON c.tenant_id = b.tenant_id AND c.id = b.checked_by
LEFT JOIN commission_payments pay ON pay.tenant_id = m.tenant_id AND pay.id = (SELECT e.payment_id FROM commission_entries e WHERE e.tenant_id = m.tenant_id AND e.outlet_id = sqlc.arg(outlet_id)::uuid AND e.member_id = m.id AND e.kind = 'pay' ORDER BY e.id DESC LIMIT 1)
WHERE m.tenant_id = $1 AND (sqlc.narg(staff)::uuid IS NULL OR m.id = sqlc.narg(staff)::uuid)
  AND (b.balance <> 0 OR EXISTS (SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
    WHERE a.tenant_id = m.tenant_id AND a.membership_id = m.id AND a.outlet_id = sqlc.arg(outlet_id)::uuid AND m.status = 'active' AND NOT r.is_owner))
ORDER BY balance DESC, m.display_name, m.id;

-- name: LockCommission :one
SELECT balance FROM commission_balances WHERE tenant_id = $1 AND outlet_id = $2 AND member_id = $3 FOR UPDATE;

-- name: CheckCommission :exec
UPDATE commission_balances SET checked_at = now(), checked_by = $4, checked_balance = balance WHERE tenant_id = $1 AND outlet_id = $2 AND member_id = $3;

-- name: ListCommissionEntries :many
SELECT e.id, e.created_at, e.kind, e.amount, e.source_id, coalesce(s.number, o.number, '')::text AS number, coalesce(s.summary, o.title, '')::text AS title, (o.id IS NOT NULL)::boolean AS is_work, x.method
FROM commission_entries e LEFT JOIN commission_sources c ON c.tenant_id = e.tenant_id AND c.id = e.source_id
LEFT JOIN sales s ON s.tenant_id = c.tenant_id AND s.id = c.sale_id LEFT JOIN orders o ON o.tenant_id = c.tenant_id AND o.id = c.order_id
LEFT JOIN commission_payments p ON p.tenant_id = e.tenant_id AND p.id = e.payment_id LEFT JOIN expenses x ON x.tenant_id = p.tenant_id AND x.id = p.expense_id
WHERE e.tenant_id = $1 AND e.outlet_id = $2 AND e.member_id = $3 ORDER BY e.id DESC LIMIT 200;

-- name: ListNobodyWork :many
-- Kerjaan yang udah beres tapi belum ada yang ngerjainnya. Yang totalnya nol tidak menghasilkan apa-apa.
SELECT c.id, o.number, o.title, o.total, o.closed_at FROM commission_sources c JOIN orders o ON o.tenant_id = c.tenant_id AND o.id = c.order_id
WHERE c.tenant_id = $1 AND c.outlet_id = $2 AND c.member_id IS NULL AND NOT c.split AND o.closed_at IS NOT NULL AND o.cancelled_at IS NULL AND o.deleted_at IS NULL AND o.total > 0 ORDER BY c.rules_at DESC LIMIT 50;

-- name: InsertCommissionPayment :exec
INSERT INTO commission_payments (tenant_id, business_id, outlet_id, id, member_id, amount, expense_id, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: FindCommissionPayment :one
SELECT id, member_id, amount FROM commission_payments WHERE tenant_id = $1 AND expense_id = $2;

-- name: FindCommissionMember :one
SELECT id, display_name FROM memberships WHERE tenant_id = $1 AND id = $2;

-- name: HasCommissionRule :one
SELECT EXISTS (SELECT 1 FROM commission_rules WHERE tenant_id = $1 AND business_id = $2 AND source = $3 AND started_at <= sqlc.arg(at)::timestamptz AND (ended_at IS NULL OR ended_at > sqlc.arg(at)::timestamptz));

-- name: HasCommissionLeft :one
SELECT EXISTS (SELECT 1 FROM commission_balances WHERE tenant_id = $1 AND business_id = $2 AND balance <> 0);
