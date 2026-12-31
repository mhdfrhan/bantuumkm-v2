-- name: ListNotifyPeople :many
-- Semua yang bekerja di usaha ini beserta izinnya. Siapa yang dapat dihitung di Go, dengan aturan yang sama dengan layarnya.
SELECT m.id AS member_id, m.user_id::uuid AS user_id, a.business_id, a.outlet_id, r.is_owner, r.max_discount_pct,
  ARRAY(SELECT rm.module_key || ':' || rm.level FROM role_modules rm WHERE rm.tenant_id = r.tenant_id AND rm.role_id = r.id ORDER BY 1)::text[] AS modules,
  ARRAY(SELECT rs.special FROM role_specials rs WHERE rs.tenant_id = r.tenant_id AND rs.role_id = r.id ORDER BY 1)::text[] AS specials
FROM memberships m JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
WHERE m.tenant_id = $1 AND m.status = 'active' AND m.user_id IS NOT NULL AND r.deleted_at IS NULL
ORDER BY m.id;

-- name: InsertNotification :one
INSERT INTO notifications (tenant_id, business_id, outlet_id, kind, event_key, title, summary, details, module, id)
VALUES ($1, sqlc.narg(business_id)::uuid, sqlc.narg(outlet_id)::uuid, $2, $3, $4, $5, $6, sqlc.narg(module)::text, coalesce(sqlc.narg(id)::uuid, gen_random_uuid()))
ON CONFLICT (tenant_id, event_key) DO NOTHING RETURNING id, created_at;

-- name: TakeBackNotification :many
-- Dibuang supaya bisa ditulis lagi dengan nomor yang sama. Penerima dan antreannya ikut hilang.
WITH old AS (DELETE FROM notifications n WHERE n.tenant_id = $1 AND n.event_key = $2 RETURNING n.id),
  queued AS (DELETE FROM identity.push_outbox o USING old WHERE o.tenant_id = $1 AND o.notification_id = old.id)
SELECT id FROM old;

-- name: InsertRecipients :exec
INSERT INTO notification_recipients (tenant_id, notification_id, user_id, created_at) SELECT $1, $2, u, $3 FROM unnest(sqlc.arg(users)::uuid[]) u;

-- name: QueuePush :exec
-- Yang mematikan jenis ini tetap punya riwayatnya, cuma tidak dikirimi. Yang bukan soal satu usaha, misalnya paket, ikut mati kalau dimatikan dari usaha mana pun.
INSERT INTO identity.push_outbox (tenant_id, notification_id, user_id, device_id, kind)
SELECT $1, $2, d.user_id, d.id, $3 FROM identity.push_devices d WHERE d.user_id = ANY(sqlc.arg(users)::uuid[])
  AND NOT EXISTS (SELECT 1 FROM notification_settings s WHERE s.tenant_id = $1 AND (s.business_id = sqlc.narg(business_id)::uuid OR sqlc.narg(business_id)::uuid IS NULL) AND s.user_id = d.user_id AND s.kind = $3)
ON CONFLICT (notification_id, device_id) DO NOTHING;

-- name: ListNotifications :many
SELECT n.id, n.business_id, n.outlet_id, o.name AS outlet, n.kind, n.event_key, n.title, n.summary, n.details, n.module, n.created_at, r.read_at
FROM notification_recipients r JOIN notifications n ON n.tenant_id = r.tenant_id AND n.id = r.notification_id
LEFT JOIN outlets o ON o.tenant_id = n.tenant_id AND o.id = n.outlet_id
WHERE r.tenant_id = $1 AND r.user_id = $2 AND (n.business_id IS NULL OR n.business_id = $3) AND (sqlc.narg(id)::uuid IS NULL OR n.id = sqlc.narg(id)::uuid)
  AND (NOT sqlc.arg(unread)::boolean OR r.read_at IS NULL) AND (r.created_at, r.notification_id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
ORDER BY r.created_at DESC, r.notification_id DESC LIMIT sqlc.arg(size);

-- name: CountUnread :many
SELECT n.kind, n.outlet_id, n.module, count(*) AS total FROM notification_recipients r JOIN notifications n ON n.tenant_id = r.tenant_id AND n.id = r.notification_id
WHERE r.tenant_id = $1 AND r.user_id = $2 AND r.read_at IS NULL AND (n.business_id IS NULL OR n.business_id = $3) GROUP BY n.kind, n.outlet_id, n.module;

-- name: MarkRead :exec
UPDATE notification_recipients r SET read_at = now() FROM notifications n
WHERE n.tenant_id = r.tenant_id AND n.id = r.notification_id AND r.tenant_id = $1 AND r.user_id = $2 AND r.read_at IS NULL AND (n.business_id IS NULL OR n.business_id = $3)
  AND (n.id = ANY(sqlc.arg(ids)::uuid[]) OR r.created_at <= sqlc.narg(until)::timestamptz OR n.module = sqlc.narg(menu)::text);

-- name: DropMyNotifications :one
SELECT drop_my_notifications(sqlc.arg(business_id)::uuid, sqlc.arg(ids)::uuid[], sqlc.arg(seen)::boolean)::bigint AS gone;

-- name: FindMyNotification :one
SELECT n.business_id, n.outlet_id, n.module, n.kind, n.event_key, n.title, n.summary, r.read_at FROM notification_recipients r JOIN notifications n ON n.tenant_id = r.tenant_id AND n.id = r.notification_id
WHERE r.tenant_id = $1 AND r.user_id = $2 AND n.id = $3;

-- name: ListMutedKinds :many
SELECT kind FROM notification_settings WHERE tenant_id = $1 AND business_id = $2 AND user_id = $3 ORDER BY kind;

-- name: UnmuteKinds :exec
DELETE FROM notification_settings WHERE tenant_id = $1 AND business_id = $2 AND user_id = $3;

-- name: MuteKinds :exec
INSERT INTO notification_settings (tenant_id, business_id, user_id, kind) SELECT $1, $2, $3, k FROM unnest(sqlc.arg(kinds)::text[]) k;

-- name: FindBigExpense :one
SELECT coalesce((SELECT big_expense FROM notification_rules WHERE tenant_id = $1 AND business_id = $2), 500000)::rupiah;

-- name: SaveBigExpense :exec
INSERT INTO notification_rules (tenant_id, business_id, big_expense) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, business_id) DO UPDATE SET big_expense = excluded.big_expense;

-- name: ForgetNotifications :execrows
DELETE FROM notifications WHERE tenant_id = $1 AND created_at < now() - make_interval(days => sqlc.arg(days)::integer);

/* Kejadian dari waktu */

-- name: ClaimSweeps :many
UPDATE identity.sweeps SET next_at = now() + make_interval(secs => sqlc.arg(seconds)::integer)
WHERE tenant_id IN (SELECT tenant_id FROM identity.sweeps WHERE next_at <= now() ORDER BY next_at LIMIT sqlc.arg(size) FOR UPDATE SKIP LOCKED) RETURNING tenant_id;

-- name: TellOnce :many
-- Mengembalikan yang belum pernah dikabari, sekaligus menandainya.
INSERT INTO notification_told (tenant_id, business_id, outlet_id, kind, object_id) SELECT $1, $2, $3, $4, u FROM unnest(sqlc.arg(objects)::uuid[]) u
ON CONFLICT (tenant_id, kind, object_id) DO NOTHING RETURNING object_id;

-- name: ForgetRestocked :exec
DELETE FROM notification_told t WHERE t.tenant_id = $1 AND t.outlet_id = $2 AND t.kind = 'stok_menipis' AND NOT EXISTS (
  SELECT 1 FROM products p JOIN stock_balances b ON b.tenant_id = p.tenant_id AND b.product_id = p.id
  WHERE p.tenant_id = t.tenant_id AND p.id = t.object_id AND p.deleted_at IS NULL AND p.tracked AND p.low_stock > 0 AND b.quantity <= p.low_stock);

-- name: ForgetTold :exec
DELETE FROM notification_told WHERE tenant_id = $1 AND kind <> 'stok_menipis' AND told_at < now() - interval '90 days';

-- name: ListLowAll :many
SELECT p.id, p.name, b.quantity, p.base_unit FROM products p JOIN stock_balances b ON b.tenant_id = p.tenant_id AND b.product_id = p.id
WHERE p.tenant_id = $1 AND p.outlet_id = $2 AND p.deleted_at IS NULL AND p.tracked AND p.low_stock > 0 AND b.quantity <= p.low_stock
ORDER BY b.quantity / p.low_stock, p.name, p.id LIMIT 500;

-- name: ListLongShifts :many
SELECT id, opened_by, opened_at FROM cash_shifts WHERE tenant_id = $1 AND outlet_id = $2 AND closed_at IS NULL AND opened_at < now() - interval '12 hours';

-- name: ListOverdue :many
-- Yang sudah lebih dari seminggu lewat tidak dikabari lagi, jadi yang baru pasang tidak langsung dibanjiri.
SELECT o.id, o.module, o.number, o.ends_at::timestamptz AS ends_at FROM orders o
WHERE o.tenant_id = $1 AND o.outlet_id = $2 AND o.module = ANY(sqlc.arg(modules)::text[]) AND o.closed_at IS NULL AND o.cancelled_at IS NULL AND o.deleted_at IS NULL AND NOT o.in_class
  AND o.ends_at < now() - interval '30 minutes' AND o.ends_at > now() - interval '7 days' ORDER BY o.ends_at LIMIT 500;

-- name: ListLatePurchases :many
-- Tanggal datangnya dihitung dari "berapa hari sampai" di Rencana belanja. Belanjaan yang barangnya belum punya aturan itu tidak bisa dinilai telat.
SELECT p.id, s.name AS supplier, ((p.created_at AT TIME ZONE sqlc.arg(timezone)::text)::date + max(r.lead_days)::integer)::date AS expected_on
FROM purchases p JOIN suppliers s ON s.tenant_id = p.tenant_id AND s.id = p.supplier_id
JOIN purchase_lines l ON l.tenant_id = p.tenant_id AND l.purchase_id = p.id AND l.received < l.quantity
JOIN reorder_rules r ON r.tenant_id = l.tenant_id AND r.product_id = l.product_id
WHERE p.tenant_id = $1 AND p.outlet_id = $2 AND p.status IN ('ordered', 'partial') AND p.created_at > now() - interval '75 days'
GROUP BY p.id, p.created_at, s.name HAVING (p.created_at AT TIME ZONE sqlc.arg(timezone)::text)::date + max(r.lead_days)::integer < (now() AT TIME ZONE sqlc.arg(timezone)::text)::date
ORDER BY 3, p.id LIMIT 200;

-- name: ListDueDebts :many
-- Yang sudah lebih dari seminggu lewat tidak dikabari lagi. Yang lunas atau dikembalikan sudah tidak punya sisa.
SELECT s.id, c.name AS customer, s.debt, s.due_on::date AS due_on FROM sales s JOIN customers c ON c.tenant_id = s.tenant_id AND c.id = s.customer_id
WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND s.debt > 0 AND s.due_on <= sqlc.arg(today)::date AND s.due_on > sqlc.arg(today)::date - 7 AND c.deleted_at IS NULL ORDER BY s.due_on, s.created_at, s.id LIMIT 500;

-- name: ToldToday :one
SELECT EXISTS (SELECT 1 FROM notifications WHERE tenant_id = $1 AND event_key = $2);

-- name: DaySummary :one
-- Hari ini dan kemarin di zona cabangnya. Jamnya yang notanya paling banyak.
SELECT count(*) FILTER (WHERE s.created_at >= day_start(sqlc.arg(timezone)::text, 0)) AS notes, count(*) FILTER (WHERE s.created_at < day_start(sqlc.arg(timezone)::text, 0)) AS before,
  coalesce(mode() WITHIN GROUP (ORDER BY extract(hour FROM s.created_at AT TIME ZONE sqlc.arg(timezone)::text)::integer) FILTER (WHERE s.created_at >= day_start(sqlc.arg(timezone)::text, 0)), 0)::integer AS busiest,
  coalesce(sum(y.amount) FILTER (WHERE s.created_at >= day_start(sqlc.arg(timezone)::text, 0)), 0)::rupiah AS income
FROM sales s LEFT JOIN LATERAL (SELECT sum(q.amount) AS amount FROM payments q WHERE q.tenant_id = s.tenant_id AND q.sale_id = s.id AND q.method <> 'credit') y ON true
WHERE s.tenant_id = $1 AND s.outlet_id = $2 AND s.kind IN ('sale', 'order_payment') AND s.created_at >= day_start(sqlc.arg(timezone)::text, 1);

-- name: ListTeamAnswers :many
SELECT m.id, m.author_name, t.title FROM support_messages m JOIN support_tickets t ON t.tenant_id = m.tenant_id AND t.id = m.ticket_id
WHERE m.tenant_id = $1 AND t.business_id = $2 AND m.sender = 'team' AND NOT m.internal AND m.created_at > now() - interval '1 day' ORDER BY m.created_at LIMIT 100;

-- name: ListStoreVerdicts :many
-- Putusan tim soal toko online, dibaca dari catatan yang ditulis bareng putusannya.
SELECT id, coalesce(changes->'after'->>'decision', '')::text AS decision, coalesce(changes->'after'->>'reason', '')::text AS reason FROM audit_events
WHERE tenant_id = $1 AND business_id = $2 AND action = 'store.team' AND occurred_at > now() - interval '1 day' ORDER BY occurred_at LIMIT 20;

/* Perangkat dan antrean kirim */

-- name: SavePushDevice :exec
-- Token yang sama di akun lain berarti HP-nya ganti orang, jadi pindah, bukan dobel. Antrean orang lamanya ikut dibuang.
WITH old AS (DELETE FROM identity.push_devices WHERE push_devices.token_hash <> $4 AND push_devices.device_hash = $2 AND push_devices.user_id = $1),
  moved AS (DELETE FROM identity.push_outbox USING identity.push_devices d WHERE d.id = push_outbox.device_id AND d.token_hash = $4 AND d.user_id <> $1 AND push_outbox.state = 'waiting')
INSERT INTO identity.push_devices (user_id, device_hash, platform, token_hash, sealed_token, sealed_key) VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (token_hash) DO UPDATE SET user_id = excluded.user_id, device_hash = excluded.device_hash, platform = excluded.platform, sealed_token = excluded.sealed_token, sealed_key = excluded.sealed_key, used_at = now();

-- name: DropPushDevice :exec
DELETE FROM identity.push_devices WHERE user_id = $1 AND device_hash = $2;

-- name: HasPushDevice :one
SELECT EXISTS (SELECT 1 FROM identity.push_devices WHERE user_id = $1 AND device_hash = $2);

-- name: TrimPushDevices :exec
-- Paling banyak sepuluh perangkat per orang. Yang paling lama tidak dipakai kalah.
DELETE FROM identity.push_devices WHERE id IN (SELECT d.id FROM identity.push_devices d WHERE d.user_id = $1 ORDER BY d.used_at DESC, d.id OFFSET 10);

-- name: ClaimPushes :many
-- Percobaan berikutnya langsung dipasang, jadi server yang mati di tengah jalan tidak menghilangkan kirimannya.
WITH due AS (SELECT o.id FROM identity.push_outbox o WHERE o.state = 'waiting' AND o.next_at <= now() ORDER BY o.next_at, o.id LIMIT sqlc.arg(size) FOR UPDATE SKIP LOCKED)
UPDATE identity.push_outbox o SET attempts = o.attempts + 1, next_at = now() + make_interval(secs => 30 * (1 << least(o.attempts, 6)))
FROM due, identity.push_devices d WHERE o.id = due.id AND d.id = o.device_id
RETURNING o.id, o.tenant_id, o.notification_id, o.user_id, o.device_id, o.kind, o.attempts, o.created_at, d.platform, d.sealed_token, d.sealed_key, d.user_id AS holder;

-- name: FinishPush :exec
UPDATE identity.push_outbox SET state = $2, why = $3, done_at = now() WHERE id = $1 AND state = 'waiting';

-- name: ForgetPushDevice :exec
DELETE FROM identity.push_devices WHERE id = $1;

-- name: PushedSince :one
-- Yang mendesak tidak ikut dihitung, jadi chat yang ramai tidak menghabiskan jatah kabar lain.
SELECT count(DISTINCT notification_id) FILTER (WHERE kind <> ALL(sqlc.arg(urgent)::text[])) AS total, coalesce(bool_or(device_id = sqlc.arg(device_id)::uuid AND kind = sqlc.arg(kind)::text AND done_at > now() - interval '10 minutes'), false)::boolean AS recent
FROM identity.push_outbox WHERE user_id = $1 AND state = 'sent' AND done_at >= sqlc.arg(since)::timestamptz;

-- name: SweepPushes :execrows
DELETE FROM identity.push_outbox WHERE state <> 'waiting' AND done_at < now() - interval '3 days';

-- name: KnowsDevice :one
-- any_device salah berarti ini pertama kalinya orang itu masuk, jadi bukan perangkat baru yang perlu diwaspadai.
SELECT EXISTS (SELECT 1 FROM identity.known_devices a WHERE a.user_id = $1) AS any_device, EXISTS (SELECT 1 FROM identity.known_devices b WHERE b.user_id = $1 AND b.token_hash = $2) AS this_device;

-- name: ListWaitingChats :many
-- Yang dihitung pesan terakhirnya dari siapa, bukan sudah dibaca atau belum.
SELECT c.id, m.id AS message_id FROM store_chats c
JOIN LATERAL (SELECT x.id, x.member_id FROM store_messages x WHERE x.tenant_id = c.tenant_id AND x.chat_id = c.id ORDER BY x.created_at DESC, x.id DESC LIMIT 1) m ON m.member_id IS NULL
WHERE c.tenant_id = $1 AND c.outlet_id = $2 AND c.blocked_at IS NULL AND c.last_at <= sqlc.arg(before)::timestamptz AND c.last_at > sqlc.arg(after)::timestamptz ORDER BY c.last_at LIMIT 50;

-- name: ListWaitingRequests :many
SELECT r.id, r.number, r.pay, r.created_at FROM store_requests r WHERE r.tenant_id = $1 AND r.outlet_id = $2 AND r.status = 'pending' AND r.created_at <= sqlc.arg(before)::timestamptz AND r.created_at > sqlc.arg(after)::timestamptz
  AND (r.pay = 'whatsapp' OR EXISTS (SELECT 1 FROM store_payments p WHERE p.tenant_id = r.tenant_id AND p.request_id = r.id AND p.status = 'paid')) ORDER BY r.created_at LIMIT 50;

-- name: CountStoreWaits :many
-- Pesanan dan chat toko online yang masih menunggu, tiap cabangnya. Syaratnya sama dengan angka di halaman Toko online.
SELECT outlet_id, sum(orders)::bigint AS orders, sum(chats)::bigint AS chats, sum(ready)::bigint AS ready, sum(checks)::bigint AS checks FROM (
  SELECT r.outlet_id, count(*) AS orders, 0 AS chats, 0 AS ready, 0 AS checks FROM store_requests r WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.status = 'pending' AND r.created_at > sqlc.arg(after)::timestamptz
    AND (r.pay = 'whatsapp' OR EXISTS (SELECT 1 FROM store_payments p WHERE p.tenant_id = r.tenant_id AND p.request_id = r.id AND p.status = 'paid')) GROUP BY r.outlet_id
  UNION ALL SELECT c.outlet_id, 0, count(*), 0, 0 FROM store_chats c WHERE c.tenant_id = $1 AND c.business_id = $2 AND c.staff_unread > 0 AND c.blocked_at IS NULL GROUP BY c.outlet_id
  UNION ALL SELECT v.outlet_id, 0, 0, 0, count(*) FROM store_open_orders v WHERE v.tenant_id = $1 AND v.business_id = $2 AND v.need IS NOT NULL GROUP BY v.outlet_id
  UNION ALL SELECT o.outlet_id, 0, 0, count(*), 0 FROM store_requests r JOIN orders o ON o.tenant_id = r.tenant_id AND o.id = r.order_id
    WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.status = 'accepted' AND o.stage = sqlc.arg(first_stage)::text AND o.closed_at IS NULL AND o.cancelled_at IS NULL AND o.deleted_at IS NULL GROUP BY o.outlet_id
) x GROUP BY outlet_id;

-- name: ForgetActivity :one
SELECT forget_activity($1);
