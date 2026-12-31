-- Kerjaan di papan. Semua perubahan ditulis sekaligus lewat SaveOrder, jadi versinya selalu ikut naik.

-- name: InsertOrder :exec
INSERT INTO orders (tenant_id, business_id, outlet_id, id, module, number, title, customer_id, customer_name, stage, starts_at, ends_at, hold_until, assignee_id, in_class, details, sealed_details, total, extra, paid,
  discount_kind, discount_value, price_group_id, approval, approval_reason, approval_by, sale_id, created_by, flow, made_for, made_for_line, points_spend, points_each, charges, subscription_id, billed_month, materials)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37);

-- name: SaveOrder :execrows
UPDATE orders SET title = $4, customer_id = $5, customer_name = $6, stage = $7, starts_at = $8, ends_at = $9, hold_until = $10, assignee_id = $11, in_class = $12, details = $13, sealed_details = $14, ticks = $15, total = $16, extra = $17,
  paid = $18, discount_kind = $19, discount_value = $20, price_group_id = $21, approval = $22, approval_reason = $23, approval_by = $24, decided_by = $25, stock_in = $26, earned_from = $27, earned_until = $28, closed_at = $29,
  cancelled_at = $30, cancelled_by = $31, cancel_reason = $32, charges = $33, materials = $34, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: ListOrders :many
SELECT o.*, coalesce(c.name, o.customer_name, '')::text AS customer, m.display_name AS assignee, q.display_name AS asker, d.display_name AS decider, x.display_name AS canceller,
  EXISTS (SELECT 1 FROM order_lines l WHERE l.tenant_id = o.tenant_id AND l.order_id = o.id AND l.stock_out) AS stock_out,
  ARRAY(SELECT p.made_for_line FROM orders p WHERE p.tenant_id = o.tenant_id AND p.made_for = o.id AND p.cancelled_at IS NULL AND p.deleted_at IS NULL ORDER BY p.made_for_line)::smallint[] AS planned
FROM orders o LEFT JOIN customers c ON c.tenant_id = o.tenant_id AND c.id = o.customer_id
LEFT JOIN memberships m ON m.tenant_id = o.tenant_id AND m.id = o.assignee_id
LEFT JOIN memberships q ON q.tenant_id = o.tenant_id AND q.id = o.approval_by
LEFT JOIN memberships d ON d.tenant_id = o.tenant_id AND d.id = o.decided_by
LEFT JOIN memberships x ON x.tenant_id = o.tenant_id AND x.id = o.cancelled_by
WHERE o.tenant_id = $1 AND o.business_id = $2 AND o.outlet_id = $3 AND o.deleted_at IS NULL
  AND (sqlc.narg(id)::uuid IS NULL OR o.id = sqlc.narg(id)::uuid) AND (sqlc.narg(module)::text IS NULL OR o.module = sqlc.narg(module)::text)
  AND (sqlc.narg(only_by)::uuid IS NULL OR o.assignee_id IS NULL OR o.assignee_id = sqlc.narg(only_by)::uuid)
  AND (sqlc.narg(approval)::text IS NULL OR (o.approval = sqlc.narg(approval)::text AND o.cancelled_at IS NULL))
  AND (sqlc.narg(open)::boolean IS NULL OR sqlc.narg(open)::boolean = (o.cancelled_at IS NULL AND (o.closed_at IS NULL OR o.paid < o.total)))
  AND (o.created_at, o.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY o.created_at DESC, o.id DESC LIMIT sqlc.arg(size);

-- name: LoadOrderLines :many
SELECT order_id, position, product_id, name, quantity, unit, factor, price, list_price, price_kind, discount_kind, discount_value, note_discount, amount, billed_quantity, total, cost, labor, recipe_version, reason, note, stock_out
FROM order_lines WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, position;

-- name: InsertOrderLines :batchexec
INSERT INTO order_lines (tenant_id, business_id, outlet_id, order_id, position, product_id, name, quantity, unit, factor, price, list_price, price_kind, discount_kind, discount_value, note_discount, amount, billed_quantity,
  total, cost, labor, recipe_version, reason, note, stock_out)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25);

-- name: UpdateOrderLines :batchexec
UPDATE order_lines SET quantity = $4, billed_quantity = $5, price = $6, list_price = $7, discount_kind = $8, discount_value = $9, note_discount = $10, total = $11, stock_out = $12, amount = $13 WHERE tenant_id = $1 AND order_id = $2 AND position = $3;

-- name: ClearOrderLines :exec
DELETE FROM order_lines WHERE tenant_id = $1 AND order_id = $2;

-- name: InsertOrderStages :batchexec
INSERT INTO order_stages (tenant_id, order_id, from_stage, stage, actor_id, by_whom) VALUES ($1, $2, $3, $4, $5, $6);

-- name: SetDepositDue :exec
UPDATE orders SET deposit_due = $3 WHERE tenant_id = $1 AND id = $2;

-- name: ListOrderStages :many
-- Kapan tiap tahap terakhir dimasuki.
SELECT DISTINCT ON (order_id, stage) order_id, stage, created_at FROM order_stages WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, stage, id DESC;

-- name: FindStaffClash :one
-- Janji lain dengan orang yang sama. Yang masih ditahan dilepas sendiri kalau waktunya lewat.
SELECT count(*) FROM orders WHERE tenant_id = $1 AND outlet_id = $2 AND module = 'jadwal' AND assignee_id = sqlc.arg(assignee_id)::uuid AND id <> sqlc.arg(id)::uuid AND NOT in_class AND closed_at IS NULL AND deleted_at IS NULL
  AND starts_at < sqlc.arg(until)::timestamptz AND ends_at > sqlc.arg(since)::timestamptz AND (hold_until IS NULL OR hold_until > now());

-- name: FindDriverClash :one
-- Sopir yang sama tidak bisa jalan dua kali di waktu yang sama. Yang telat balik masih dihitung di jalan sampai sekarang.
SELECT count(*) FROM orders WHERE tenant_id = $1 AND outlet_id = $2 AND module = 'sewa' AND flow = ANY(sqlc.arg(flows)::text[]) AND assignee_id = sqlc.arg(assignee_id)::uuid AND id <> sqlc.arg(id)::uuid AND closed_at IS NULL AND deleted_at IS NULL
  AND CASE WHEN stage IN ('Dipakai', 'Dikembalikan', 'Periksa') THEN least(starts_at, now()) ELSE starts_at END < sqlc.arg(until)::timestamptz
  AND CASE WHEN stage IN ('Dipakai', 'Dikembalikan', 'Periksa') THEN greatest(ends_at, now()) ELSE ends_at END > sqlc.arg(since)::timestamptz;

-- name: FindAssignee :one
SELECT m.id, m.display_name, m.work_days, m.work_start, m.work_end FROM memberships m JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
WHERE m.tenant_id = $1 AND m.id = $2 AND a.business_id = sqlc.arg(business_id)::uuid AND (a.outlet_id = sqlc.arg(outlet_id)::uuid OR a.outlet_id IS NULL) AND m.status = 'active' LIMIT 1;

-- name: FindCustomersByName :many
SELECT id FROM customers WHERE tenant_id = $1 AND business_id = $2 AND lower(name) = lower(sqlc.arg(name)::text) AND deleted_at IS NULL LIMIT 2;

-- name: SumOrderDebt :one
-- Sisa bayar kerjaan yang masih jalan. Yang lahir dari nota kasir sudah dihitung di notanya.
SELECT coalesce(sum(total - paid), 0)::rupiah FROM orders WHERE tenant_id = $1 AND customer_id = sqlc.arg(customer_id)::uuid AND (sqlc.narg(skip_id)::uuid IS NULL OR id <> sqlc.narg(skip_id)::uuid)
  AND cancelled_at IS NULL AND deleted_at IS NULL AND sale_id IS NULL AND paid < total;

-- name: ListOrderDebts :many
SELECT customer_id, sum(total - paid)::rupiah AS debt FROM orders
WHERE tenant_id = $1 AND business_id = $2 AND customer_id = ANY(sqlc.arg(customers)::uuid[]) AND cancelled_at IS NULL AND deleted_at IS NULL AND sale_id IS NULL AND paid < total GROUP BY customer_id;

-- name: ListTaken :many
-- Stok yang benar-benar keluar untuk satu kerjaan dan belum balik.
SELECT product_id, (-sum(quantity))::qty AS quantity FROM stock_movements
WHERE tenant_id = $1 AND ((event_id = sqlc.arg(origin)::uuid AND kind = 'order') OR (origin_id = sqlc.arg(origin)::uuid AND kind = 'order_return')) GROUP BY product_id HAVING sum(quantity) < 0 ORDER BY product_id;

-- name: ListOrderIngredients :many
-- Bahan yang keluar buat produksi dan belum balik. Diambil dari catatan stoknya, jadi tidak ikut berubah kalau resepnya diganti.
SELECT coalesce(m.origin_id, m.event_id)::uuid AS order_id, p.name, p.base_unit, (-sum(m.quantity))::qty AS quantity FROM stock_movements m JOIN products p ON p.tenant_id = m.tenant_id AND p.id = m.product_id
WHERE m.tenant_id = $1 AND ((m.event_id = ANY (sqlc.arg(ids)::uuid[]) AND m.kind = 'order') OR (m.origin_id = ANY (sqlc.arg(ids)::uuid[]) AND m.kind = 'order_return'))
GROUP BY 1, p.id, p.name, p.base_unit HAVING sum(m.quantity) < 0 ORDER BY 1, p.name, p.id;

-- name: FindOrderOfSale :one
SELECT id FROM orders WHERE tenant_id = $1 AND sale_id = sqlc.arg(sale_id)::uuid AND cancelled_at IS NULL AND closed_at IS NULL;

-- name: CountOrderMoney :one
SELECT ((SELECT count(*) FROM sales s WHERE s.tenant_id = $1 AND s.order_id = sqlc.arg(order_id)::uuid) + (SELECT count(*) FROM expenses e WHERE e.tenant_id = $1 AND e.order_id = sqlc.arg(order_id)::uuid)
  + (SELECT count(*) FROM stock_movements m WHERE m.tenant_id = $1 AND m.event_id = sqlc.arg(order_id)::uuid))::bigint;

-- name: CountOpenOrders :one
-- Yang belum lunas ikut dihitung, supaya tagihannya tidak hilang dari layar waktu fiturnya dimatikan.
SELECT count(*) FROM orders WHERE tenant_id = $1 AND business_id = $2 AND (sqlc.narg(outlet_id)::uuid IS NULL OR outlet_id = sqlc.narg(outlet_id)::uuid) AND (sqlc.narg(module)::text IS NULL OR module = sqlc.narg(module)::text)
  AND cancelled_at IS NULL AND deleted_at IS NULL AND (closed_at IS NULL OR (sale_id IS NULL AND paid < total));

-- name: HasOrders :one
SELECT EXISTS (SELECT 1 FROM orders WHERE tenant_id = $1 AND business_id = $2 AND deleted_at IS NULL);

-- name: TrashOrder :execrows
UPDATE orders SET deleted_at = now(), deleted_by = $4, version = version + 1 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: FindDeletedOrder :one
SELECT outlet_id, module, number, title FROM orders WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreOrder :execrows
UPDATE orders SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeOrder :execrows
UPDATE orders SET purged_at = now(), customer_name = NULL, customer_id = NULL, sealed_details = NULL, details = '{}', title = 'Dihapus' WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: ListCustomerOrders :many
SELECT o.id, o.outlet_id, o.module, o.number, o.title, o.stage, o.total, o.paid, o.created_at, o.ends_at, (o.cancelled_at IS NOT NULL)::boolean AS cancelled
FROM orders o WHERE o.tenant_id = $1 AND o.business_id = $2 AND o.customer_id = sqlc.arg(customer_id)::uuid AND o.outlet_id = $3 AND o.module = ANY(sqlc.arg(modules)::text[]) AND o.deleted_at IS NULL AND o.sale_id IS NULL
  AND (NOT o.module = ANY(sqlc.arg(own_modules)::text[]) OR o.assignee_id IS NULL OR o.assignee_id = sqlc.arg(me)::uuid)
ORDER BY o.created_at DESC, o.id DESC LIMIT 100;

-- name: FindPublicOrder :one
SELECT b.id AS business_id, b.name AS business, b.receipt_address, b.receipt_phone, b.receipt_footer, u.name AS outlet, u.timezone, (SELECT count(*) FROM outlets x WHERE x.tenant_id = b.tenant_id AND x.business_id = b.id AND x.status = 'active') AS outlets,
  b.template_id, o.module, o.flow, o.sealed_details, o.number, o.created_at, o.title, o.total, o.charges, o.paid, o.stage, o.ends_at, (o.cancelled_at IS NOT NULL)::boolean AS cancelled
FROM orders o JOIN businesses b ON b.tenant_id = o.tenant_id AND b.id = o.business_id JOIN outlets u ON u.tenant_id = o.tenant_id AND u.id = o.outlet_id
WHERE o.tenant_id = $1 AND o.id = $2 AND b.status = 'active' AND o.deleted_at IS NULL;

-- name: DecideOrder :execrows
UPDATE orders SET approval = sqlc.arg(approval)::text, decided_by = sqlc.arg(decided_by)::uuid, total = sqlc.arg(total)::rupiah, charges = sqlc.arg(charges), discount_kind = sqlc.narg(discount_kind)::text, discount_value = sqlc.narg(discount_value)::text, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND approval = 'pending' AND cancelled_at IS NULL AND deleted_at IS NULL;

-- name: CountSameCustomer :one
-- Orang yang sama sudah ada di antara kerjaan ini.
SELECT count(*) FROM orders o LEFT JOIN customers c ON c.tenant_id = o.tenant_id AND c.id = o.customer_id
WHERE o.tenant_id = $1 AND o.id = ANY(sqlc.arg(ids)::uuid[]) AND o.id <> sqlc.arg(id)::uuid AND (o.customer_id = sqlc.narg(customer_id)::uuid OR lower(coalesce(c.name, o.customer_name, '')) = lower(sqlc.arg(name)::text));

-- name: ListMemberNames :many
SELECT id, display_name FROM memberships WHERE tenant_id = $1 AND id = ANY(sqlc.arg(ids)::uuid[]);

-- name: FindOrderRef :one
SELECT number, title FROM orders WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: ListLateOrders :many
SELECT o.id, o.module, o.title, coalesce(c.name, o.customer_name, '')::text AS customer, o.ends_at FROM orders o LEFT JOIN customers c ON c.tenant_id = o.tenant_id AND c.id = o.customer_id
WHERE o.tenant_id = $1 AND o.outlet_id = $2 AND o.module = ANY(sqlc.arg(modules)::text[]) AND o.closed_at IS NULL AND o.deleted_at IS NULL AND NOT o.in_class AND o.ends_at < now() - interval '30 minutes'
  AND (NOT o.module = ANY(sqlc.arg(own_modules)::text[]) OR o.assignee_id IS NULL OR o.assignee_id = sqlc.arg(me)::uuid)
ORDER BY o.ends_at LIMIT sqlc.arg(size);

-- name: CountOrdersOpen :one
SELECT count(*) FROM orders o WHERE o.tenant_id = $1 AND o.outlet_id = $2 AND o.module = ANY(sqlc.arg(modules)::text[]) AND o.closed_at IS NULL AND o.deleted_at IS NULL
  AND (NOT o.module = ANY(sqlc.arg(own_modules)::text[]) OR o.assignee_id IS NULL OR o.assignee_id = sqlc.arg(me)::uuid);

-- name: InsertRoomTrash :exec
INSERT INTO room_trash (tenant_id, business_id, outlet_id, kind, id, name, deleted_by) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: FindRoomTrash :one
SELECT outlet_id, name FROM room_trash WHERE tenant_id = $1 AND business_id = $2 AND kind = $3 AND id = $4;

-- name: DeleteRoomTrash :execrows
DELETE FROM room_trash WHERE tenant_id = $1 AND kind = $2 AND id = $3;

-- name: MoveClassOrders :exec
-- Jadwal peserta yang masih jalan ikut pindah waktu kelasnya diubah.
UPDATE orders SET title = CASE WHEN title = sqlc.arg(old_name)::text THEN sqlc.arg(new_name)::text ELSE title END, starts_at = sqlc.narg(starts_at)::timestamptz, ends_at = sqlc.narg(ends_at)::timestamptz, assignee_id = sqlc.narg(teacher_id)::uuid, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND id = ANY(sqlc.arg(ids)::uuid[]) AND closed_at IS NULL AND deleted_at IS NULL;

-- name: CloseTicket :execrows
-- Tiket dapur dari nota kasir yang seluruh isinya dikembalikan. Uangnya diurus di notanya.
UPDATE orders SET cancelled_at = now(), cancelled_by = sqlc.arg(actor)::uuid, cancel_reason = sqlc.arg(reason)::text, closed_at = now(), version = version + 1
WHERE tenant_id = $1 AND id = $2 AND sale_id IS NOT NULL AND closed_at IS NULL;

-- name: FindSaleNumber :one
SELECT number FROM sales WHERE tenant_id = $1 AND id = $2;

-- name: ListBusyTables :many
SELECT DISTINCT (details ->> 'meja')::text AS table_name FROM orders
WHERE tenant_id = $1 AND outlet_id = $2 AND module = 'dapur' AND details ? 'meja' AND closed_at IS NULL AND cancelled_at IS NULL AND deleted_at IS NULL;

-- name: LockAppNumbers :exec
-- Dua kasir yang mencatat pesanan aplikasi yang sama bersamaan harus antre.
SELECT pg_advisory_xact_lock(5, hashtext(sqlc.arg(outlet_id)::uuid::text));

-- name: FindSameAppNumber :one
-- Nomor aplikasi bisa dipakai lagi di hari lain, jadi yang dihitung sama cuma yang masih jalan atau yang masuk dalam sehari terakhir.
SELECT number FROM orders
WHERE tenant_id = $1 AND outlet_id = $2 AND id <> sqlc.arg(id)::uuid AND details ? 'khas.pesanan_app' AND translate(details ->> 'khas.pesanan_app', '-./_', '') = translate(sqlc.arg(app_number)::text, '-./_', '')
  AND (price_group_id IS NULL OR sqlc.narg(price_group_id)::uuid IS NULL OR price_group_id = sqlc.narg(price_group_id)::uuid)
  AND deleted_at IS NULL AND cancelled_at IS NULL AND (closed_at IS NULL OR created_at > clock_timestamp() - interval '24 hours')
LIMIT 1;

-- name: ListQueueNumbers :many
-- Nomor antrean yang sudah dibagikan di cabang itu hari itu. Yang batal tetap dihitung, karena orangnya telanjur memegang nomornya.
SELECT (details ->> 'antrean')::integer AS number FROM orders
WHERE tenant_id = $1 AND business_id = $2 AND outlet_id = $3 AND module = 'jadwal' AND deleted_at IS NULL AND details ->> 'antrean' ~ '^[0-9]{1,6}$'
  AND coalesce(starts_at, created_at) >= sqlc.arg(since)::timestamptz AND coalesce(starts_at, created_at) < sqlc.arg(until)::timestamptz;
