-- name: NextNumber :one
INSERT INTO outlet_counters (tenant_id, business_id, outlet_id, last_number) VALUES ($1, $2, $3, 1)
ON CONFLICT (tenant_id, outlet_id) DO UPDATE SET last_number = outlet_counters.last_number + 1 RETURNING last_number;

-- name: InsertSale :exec
INSERT INTO sales (tenant_id, business_id, outlet_id, id, number, kind, summary, total, debt, discount_kind, discount_value, customer_id, price_group_id, details, serials, origin_id, note, shift_id, actor_id, approver_id,
  salesperson_id, sales_difference, sales_share, order_id, points_spend, points_each, points_worth, points, charges, due_on, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, sqlc.narg(due_on)::date, coalesce(sqlc.narg(sold_at)::timestamptz, clock_timestamp()));

-- name: InsertSaleLines :batchexec
INSERT INTO sale_lines (tenant_id, business_id, outlet_id, sale_id, position, product_id, name, quantity, unit, factor, price, list_price, price_kind, discount_kind, discount_value, note_discount, amount, billed_quantity,
  total, cost, labor, recipe_version, reason, note, points)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25);

-- name: InsertPayments :batchexec
INSERT INTO payments (tenant_id, sale_id, method, amount) VALUES ($1, $2, $3, $4);

-- name: InsertSettlement :exec
INSERT INTO debt_settlements (tenant_id, sale_id, settled_by, amount) VALUES ($1, $2, $3, $4);

-- name: ReduceDebt :one
UPDATE sales SET debt = debt - sqlc.arg(amount)::rupiah WHERE tenant_id = $1 AND id = $2 RETURNING debt;

-- name: AddReturned :one
UPDATE sale_lines SET returned = returned + sqlc.arg(quantity)::qty WHERE tenant_id = $1 AND sale_id = $2 AND position = $3 RETURNING returned;

-- name: ListSales :many
SELECT s.id, s.number, s.created_at, a.display_name AS actor, s.actor_id, s.kind, s.summary, s.total, s.debt, s.discount_kind, s.discount_value, s.customer_id, c.name AS customer, s.price_group_id, s.details, s.note,
  o.number AS origin, v.display_name AS approver, p.display_name AS salesperson, s.sales_difference, s.sales_share, s.order_id, k.number AS order_number, s.points, s.charges, s.due_on,
  coalesce((SELECT sum(e.points) FROM point_entries e WHERE e.tenant_id = s.tenant_id AND e.sale_id = s.id AND e.kind IN ('earn', 'take')), 0)::bigint AS earned,
  EXISTS (SELECT 1 FROM sales r WHERE r.tenant_id = s.tenant_id AND r.origin_id = s.id) AS has_returns
FROM sales s JOIN memberships a ON a.tenant_id = s.tenant_id AND a.id = s.actor_id
LEFT JOIN customers c ON c.tenant_id = s.tenant_id AND c.id = s.customer_id
LEFT JOIN sales o ON o.tenant_id = s.tenant_id AND o.id = s.origin_id
LEFT JOIN memberships v ON v.tenant_id = s.tenant_id AND v.id = s.approver_id
LEFT JOIN memberships p ON p.tenant_id = s.tenant_id AND p.id = s.salesperson_id
LEFT JOIN orders k ON k.tenant_id = s.tenant_id AND k.id = s.order_id
WHERE s.tenant_id = $1 AND s.business_id = $2 AND (sqlc.narg(outlet_id)::uuid IS NULL OR s.outlet_id = sqlc.narg(outlet_id)::uuid) AND (sqlc.narg(id)::uuid IS NULL OR s.id = sqlc.narg(id)::uuid)
  AND (sqlc.narg(customer_id)::uuid IS NULL OR (s.customer_id = sqlc.narg(customer_id)::uuid AND s.kind <> 'deposit'))
  AND (sqlc.narg(only_by)::uuid IS NULL OR s.actor_id = sqlc.narg(only_by)::uuid)
  AND (s.created_at, s.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY s.created_at DESC, s.id DESC LIMIT sqlc.arg(size);

-- name: SumCustomerSales :one
-- Satu kerjaan dihitung sekali walau dibayar beberapa kali.
SELECT count(DISTINCT coalesce(order_id, id)) FILTER (WHERE kind IN ('sale', 'order_payment')) AS visits, coalesce(sum(total) FILTER (WHERE kind IN ('sale', 'return', 'order_payment', 'order_refund')), 0)::rupiah AS total
FROM sales WHERE tenant_id = $1 AND customer_id = sqlc.arg(customer_id)::uuid AND (sqlc.narg(only_by)::uuid IS NULL OR actor_id = sqlc.narg(only_by)::uuid)
  AND (sqlc.narg(outlet_id)::uuid IS NULL OR outlet_id = sqlc.narg(outlet_id)::uuid);

-- name: LoadSaleLines :many
SELECT sale_id, position, product_id, name, quantity, unit, factor, price, list_price, price_kind, discount_kind, discount_value, note_discount, amount, billed_quantity, total, returned, cost, labor, recipe_version, reason, note, points
FROM sale_lines WHERE tenant_id = $1 AND sale_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY sale_id, position;

-- name: LoadPayments :many
SELECT sale_id, method, amount FROM payments WHERE tenant_id = $1 AND sale_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY sale_id, abs(amount) DESC, method;

-- name: FindSoldSerials :many
-- Nomor seri yang notanya sudah dikembalikan semua boleh dijual lagi.
SELECT DISTINCT x::text AS serial FROM sales s CROSS JOIN LATERAL unnest(s.serials) AS x
WHERE s.tenant_id = $1 AND s.business_id = $2 AND s.kind = 'sale' AND s.serials && sqlc.arg(serials)::text[] AND x = ANY(sqlc.arg(serials)::text[])
  AND EXISTS (SELECT 1 FROM sale_lines l WHERE l.tenant_id = s.tenant_id AND l.sale_id = s.id AND l.returned < l.quantity);

-- name: FindActiveMember :one
SELECT m.id, m.display_name FROM memberships m JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
WHERE m.tenant_id = $1 AND m.id = $2 AND a.business_id = sqlc.arg(business_id)::uuid AND m.status = 'active' LIMIT 1;

-- name: ListHeld :many
SELECT h.id, h.name, h.created_at, h.created_by, a.display_name AS actor, h.cart, h.summary, h.gross, h.total, h.approval, h.approval_reason, h.approval_hash, h.decided_by, d.display_name AS decider, h.decision_note
FROM held_carts h JOIN memberships a ON a.tenant_id = h.tenant_id AND a.id = h.created_by LEFT JOIN memberships d ON d.tenant_id = h.tenant_id AND d.id = h.decided_by
WHERE h.tenant_id = $1 AND h.outlet_id = $2 AND h.deleted_at IS NULL AND h.sold_as IS NULL AND (sqlc.narg(id)::uuid IS NULL OR h.id = sqlc.narg(id)::uuid)
ORDER BY h.created_at DESC;

-- name: InsertHeld :exec
INSERT INTO held_carts (tenant_id, business_id, outlet_id, id, name, cart, summary, gross, total, created_by, approval, approval_reason, approval_hash) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13);

-- name: DecideHeld :execrows
UPDATE held_carts SET approval = $4, decided_by = $5, decision_note = $6 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND approval = 'pending' AND deleted_at IS NULL AND sold_as IS NULL;

-- name: SellHeld :execrows
UPDATE held_carts SET sold_as = $4 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL AND sold_as IS NULL;

-- name: TrashHeld :execrows
UPDATE held_carts SET deleted_at = now(), deleted_by = $4 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL AND sold_as IS NULL;

-- name: FindDeletedHeld :one
SELECT outlet_id, name FROM held_carts WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreHeld :execrows
UPDATE held_carts SET deleted_at = NULL, deleted_by = NULL WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeHeld :execrows
UPDATE held_carts SET purged_at = now(), cart = '{}' WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: ListReturnRequests :many
SELECT r.id, r.sale_id, r.request, r.reason, r.value, r.created_by, a.display_name AS actor, r.created_at, s.number, s.summary, s.total
FROM return_requests r JOIN sales s ON s.tenant_id = r.tenant_id AND s.id = r.sale_id JOIN memberships a ON a.tenant_id = r.tenant_id AND a.id = r.created_by
WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND r.status = 'pending' ORDER BY r.created_at DESC;

-- name: InsertReturnRequest :execrows
INSERT INTO return_requests (tenant_id, business_id, outlet_id, id, sale_id, request, reason, value, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
ON CONFLICT (tenant_id, sale_id) WHERE status = 'pending' DO NOTHING;

-- name: DecideReturnRequest :execrows
UPDATE return_requests SET status = $4, decided_by = $5, decided_at = now(), decision_note = $6 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND status = 'pending';

-- name: FindReceiptGeneration :one
SELECT coalesce(max(generation), 0)::integer AS last, coalesce(max(generation) FILTER (WHERE revoked_at IS NULL), 0)::integer AS live FROM identity.receipt_links WHERE tenant_id = $1 AND sqlc.arg(target)::uuid IN (sale_id, order_id, document_id);

-- name: InsertReceiptLink :exec
INSERT INTO identity.receipt_links (code_hash, tenant_id, sale_id, order_id, document_id, generation) VALUES ($1, $2, $3, $4, $5, $6);

-- name: RevokeReceiptLinks :execrows
UPDATE identity.receipt_links SET revoked_at = now() WHERE tenant_id = $1 AND sqlc.arg(target)::uuid IN (sale_id, order_id, document_id) AND revoked_at IS NULL;

-- name: FindReceiptLink :one
SELECT tenant_id, sale_id, order_id, document_id FROM identity.receipt_links WHERE code_hash = $1 AND revoked_at IS NULL;

-- name: FindPublicReceipt :one
SELECT b.id AS business_id, b.name AS business, b.receipt_address, b.receipt_phone, b.receipt_footer, o.name AS outlet, o.timezone, (SELECT count(*) FROM outlets x WHERE x.tenant_id = b.tenant_id AND x.business_id = b.id AND x.status = 'active') AS outlets,
  s.number, s.created_at, s.kind, s.summary, s.total, s.debt, s.points, s.charges
FROM sales s JOIN businesses b ON b.tenant_id = s.tenant_id AND b.id = s.business_id JOIN outlets o ON o.tenant_id = s.tenant_id AND o.id = s.outlet_id
WHERE s.tenant_id = $1 AND s.id = $2 AND b.status = 'active' AND s.kind <> 'deposit';

-- name: LockSaleDebt :one
SELECT debt FROM sales WHERE tenant_id = $1 AND id = $2 FOR UPDATE;
