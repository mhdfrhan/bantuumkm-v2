-- name: FindOpenShift :one
SELECT s.id, s.opened_at, s.opening_cash, a.display_name AS opener, s.opened_by FROM cash_shifts s JOIN memberships a ON a.tenant_id = s.tenant_id AND a.id = s.opened_by
WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND s.closed_at IS NULL;

-- name: SumShift :one
SELECT coalesce(sum(amount), 0)::rupiah AS total,
  coalesce(sum(amount) FILTER (WHERE kind IN ('sale', 'debt_payment', 'supplier_refund') OR (kind = 'deposit' AND amount > 0)), 0)::rupiah AS cash_in,
  coalesce(-sum(amount) FILTER (WHERE kind IN ('refund', 'expense', 'expense_cancel', 'supplier') OR (kind = 'deposit' AND amount < 0)), 0)::rupiah AS cash_out
FROM cash_movements WHERE tenant_id = $1 AND shift_id = $2;

-- name: InsertShift :exec
INSERT INTO cash_shifts (tenant_id, business_id, outlet_id, id, opened_by, opening_cash) VALUES ($1, $2, $3, $4, $5, $6);

-- name: CloseShift :execrows
UPDATE cash_shifts SET closed_by = $3, closed_at = clock_timestamp(), expected_cash = $4, counted_cash = $5, reason = $6 WHERE tenant_id = $1 AND id = $2 AND closed_at IS NULL;

-- name: InsertCashMovement :exec
INSERT INTO cash_movements (tenant_id, business_id, outlet_id, shift_id, id, kind, amount, source_id, reason, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: FindCashMovement :one
SELECT shift_id, amount FROM cash_movements WHERE tenant_id = $1 AND kind = $2 AND source_id = $3;

-- name: ListShifts :many
SELECT s.id, s.opened_at, s.opening_cash, a.display_name AS opener, s.closed_at, s.expected_cash, s.counted_cash, s.reason
FROM cash_shifts s JOIN memberships a ON a.tenant_id = s.tenant_id AND a.id = s.opened_by
WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND (sqlc.narg(id)::uuid IS NULL OR s.id = sqlc.narg(id)::uuid) AND (sqlc.narg(only_by)::uuid IS NULL OR s.opened_by = sqlc.narg(only_by)::uuid)
  AND (s.opened_at, s.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY s.opened_at DESC, s.id DESC LIMIT sqlc.arg(size);

-- name: SumShifts :many
SELECT shift_id,
  coalesce(sum(amount) FILTER (WHERE kind IN ('sale', 'debt_payment', 'supplier_refund') OR (kind = 'deposit' AND amount > 0)), 0)::rupiah AS cash_in,
  coalesce(-sum(amount) FILTER (WHERE kind IN ('refund', 'expense', 'expense_cancel', 'supplier') OR (kind = 'deposit' AND amount < 0)), 0)::rupiah AS cash_out,
  coalesce(sum(amount), 0)::rupiah AS total
FROM cash_movements WHERE tenant_id = $1 AND shift_id = ANY(sqlc.arg(ids)::uuid[]) GROUP BY shift_id;

-- name: ListDrawerMoves :many
SELECT m.shift_id, m.id, m.created_at, m.amount, m.reason, a.display_name AS actor FROM cash_movements m JOIN memberships a ON a.tenant_id = m.tenant_id AND a.id = m.actor_id
WHERE m.tenant_id = $1 AND m.shift_id = ANY(sqlc.arg(ids)::uuid[]) AND m.kind IN ('top_up', 'withdraw') ORDER BY m.created_at DESC;

-- name: InsertExpense :exec
INSERT INTO expenses (tenant_id, business_id, outlet_id, id, description, category, amount, method, recurring_id, order_id, actor_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);

-- name: ListExpenses :many
SELECT e.id, e.created_at, e.description, e.category, e.amount, e.method, e.recurring_id, e.order_id, a.display_name AS actor, e.cancel_reason
FROM expenses e JOIN memberships a ON a.tenant_id = e.tenant_id AND a.id = e.actor_id
WHERE e.tenant_id = $1 AND e.outlet_id = $2 AND (sqlc.narg(id)::uuid IS NULL OR e.id = sqlc.narg(id)::uuid) AND (e.created_at, e.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY e.created_at DESC, e.id DESC LIMIT sqlc.arg(size);

-- name: CancelExpense :execrows
UPDATE expenses SET cancelled_at = now(), cancelled_by = $4, cancel_reason = $5 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND cancelled_at IS NULL;

-- name: ListRecurring :many
SELECT id, description, category, amount, every, next_on, version FROM recurring_costs WHERE tenant_id = $1 AND outlet_id = $2 AND deleted_at IS NULL ORDER BY next_on, created_at;

-- name: FindRecurring :one
SELECT id, description, category, amount, every, next_on, version FROM recurring_costs WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: InsertRecurring :exec
INSERT INTO recurring_costs (tenant_id, business_id, outlet_id, id, description, category, amount, every, next_on) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);

-- name: UpdateRecurring :execrows
UPDATE recurring_costs SET description = $4, category = $5, amount = $6, every = $7, next_on = $8, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: TrashRecurring :execrows
UPDATE recurring_costs SET deleted_at = now(), deleted_by = $4, version = version + 1 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: FindDeletedRecurring :one
SELECT outlet_id, description FROM recurring_costs WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreRecurring :execrows
UPDATE recurring_costs SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeRecurring :execrows
UPDATE recurring_costs SET description = 'Dihapus', purged_at = now(), version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;
