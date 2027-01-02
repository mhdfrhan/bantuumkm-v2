-- name: FindStoreAddress :one
SELECT a.slug, a.tenant_id, a.business_id, a.is_current, coalesce((SELECT c.slug FROM identity.store_addresses c WHERE c.tenant_id = a.tenant_id AND c.business_id = a.business_id AND c.is_current), '')::text AS now
FROM identity.store_addresses a WHERE a.slug = $1;

-- name: ListStoreAddresses :many
SELECT slug, is_current, taken_at FROM identity.store_addresses WHERE tenant_id = $1 AND business_id = $2 ORDER BY taken_at DESC;

-- name: RetireStoreAddress :exec
UPDATE identity.store_addresses SET is_current = false WHERE tenant_id = $1 AND business_id = $2 AND is_current;

-- name: TakeStoreAddress :execrows
-- Alamat yang pernah dipakai usaha lain tidak pernah bisa diambil. Yang pernah dipakai sendiri boleh dipakai lagi.
INSERT INTO identity.store_addresses (slug, tenant_id, business_id) VALUES ($1, $2, $3)
ON CONFLICT (slug) DO UPDATE SET is_current = true, taken_at = clock_timestamp() WHERE store_addresses.tenant_id = excluded.tenant_id AND store_addresses.business_id = excluded.business_id;

-- name: FindStore :one
SELECT s.outlet_id, s.is_open, s.draft, s.next, s.live, s.sent_at, s.published_at, s.blocked_at, s.review_note, s.version, o.name AS outlet
FROM stores s JOIN outlets o ON o.tenant_id = s.tenant_id AND o.id = s.outlet_id WHERE s.tenant_id = $1 AND s.business_id = $2;

-- name: InsertStore :exec
INSERT INTO stores (tenant_id, business_id, outlet_id, draft) VALUES ($1, $2, $3, $4);

-- name: SaveStoreDraft :execrows
UPDATE stores SET draft = $3, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND version = sqlc.arg(was)::integer;

-- name: PublishStore :execrows
UPDATE stores SET live = draft, published_at = clock_timestamp(), next = NULL, sent_at = NULL, review_note = '', version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND version = sqlc.arg(was)::integer;

-- name: SendStore :execrows
UPDATE stores SET next = draft, sent_at = coalesce(sent_at, clock_timestamp()), review_note = '', version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND version = sqlc.arg(was)::integer;

-- name: OpenStore :exec
UPDATE stores SET is_open = $3 WHERE tenant_id = $1 AND business_id = $2;

-- name: ListStoreImages :many
SELECT id, width, height, created_at FROM store_images WHERE tenant_id = $1 AND business_id = $2 ORDER BY created_at DESC, id;

-- name: InsertStoreImage :one
INSERT INTO store_images (tenant_id, business_id, id, large, small, width, height, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING created_at;

-- name: FindStoreImage :one
-- body versi kecil kalau yang besar sudah pindah, jadi selalu ada yang bisa ditampilkan. stored cuma berguna kalau yang besar yang diminta.
SELECT CASE WHEN sqlc.arg(big)::boolean THEN coalesce(large, small) ELSE small END::bytea AS body, stored FROM store_images WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: DeleteStoreImage :execrows
DELETE FROM store_images WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: ListShownProducts :many
SELECT p.id, s.is_featured, s.story, s.images, s.ways, s.weight FROM store_products s JOIN products p ON p.tenant_id = s.tenant_id AND p.id = s.product_id
WHERE s.tenant_id = $1 AND s.business_id = $2 AND p.outlet_id = $3 AND s.is_shown AND p.deleted_at IS NULL AND p.kind <> 'ingredient' ORDER BY p.category NULLS LAST, p.name, p.id LIMIT sqlc.arg(size);

-- name: CountShownProducts :one
SELECT count(*) FROM store_products s JOIN products p ON p.tenant_id = s.tenant_id AND p.id = s.product_id
WHERE s.tenant_id = $1 AND s.business_id = $2 AND s.is_shown AND p.deleted_at IS NULL AND s.product_id <> sqlc.arg(other)::uuid;

-- name: ListProductImages :many
SELECT product_id, images FROM store_products WHERE tenant_id = $1 AND business_id = $2 AND cardinality(images) > 0;

-- name: ListStoreProducts :many
SELECT p.id, p.name, p.category, p.created_at, coalesce((SELECT u.price FROM product_units u WHERE u.tenant_id = p.tenant_id AND u.product_id = p.id ORDER BY u.position LIMIT 1), 0)::rupiah AS price,
  coalesce(s.is_shown, false)::boolean AS is_shown, coalesce(s.is_featured, false)::boolean AS is_featured, coalesce(s.story, '')::text AS story, coalesce(s.images, '{}')::uuid[] AS images, coalesce(s.ways, '[]')::jsonb AS ways, s.weight
FROM products p LEFT JOIN store_products s ON s.tenant_id = p.tenant_id AND s.product_id = p.id
WHERE p.tenant_id = $1 AND p.outlet_id = $2 AND p.deleted_at IS NULL AND p.kind <> 'ingredient' AND (p.created_at, p.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid)
  AND (sqlc.narg(one)::uuid IS NULL OR p.id = sqlc.narg(one)::uuid)
  AND (sqlc.arg(search)::text = '' OR position(lower(sqlc.arg(search)::text) IN lower(p.name)) > 0)
ORDER BY p.created_at DESC, p.id DESC LIMIT sqlc.arg(size);

-- name: SaveStoreProduct :exec
INSERT INTO store_products (tenant_id, business_id, product_id, is_shown, is_featured, story, images, ways, weight) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
ON CONFLICT (tenant_id, product_id) DO UPDATE SET is_shown = excluded.is_shown, is_featured = excluded.is_featured, story = excluded.story, images = excluded.images, ways = excluded.ways, weight = excluded.weight;

-- name: CountStoreRequests :one
SELECT count(*) FILTER (WHERE phone_key = $3) AS same_phone, count(*) AS all_waiting FROM store_requests WHERE tenant_id = $1 AND business_id = $2 AND status = 'pending' AND created_at > sqlc.arg(after)::timestamptz;

-- name: CountWaitingStoreRequests :one
SELECT count(*) FROM store_requests r WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.status = 'pending' AND r.created_at > sqlc.arg(after)::timestamptz
  AND (r.pay = 'whatsapp' OR EXISTS (SELECT 1 FROM store_payments p WHERE p.tenant_id = r.tenant_id AND p.request_id = r.id AND p.status = 'paid'));

-- name: InsertStoreRequest :exec
INSERT INTO store_requests (tenant_id, business_id, outlet_id, id, number, key_hash, phone_key, sealed_buyer, note, receive, area, pay, goods, extra, extra_name, shipping, total, courier, deposit)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19);

-- name: InsertStoreRequestLines :batchexec
INSERT INTO store_request_lines (tenant_id, request_id, position, product_id, unit_id, name, unit, quantity, price, total, note) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);

-- name: ListStoreRequests :many
SELECT r.id, r.outlet_id, r.number, r.key_hash, r.sealed_buyer, r.note, r.receive, r.area, r.pay, r.goods, r.extra, r.extra_name, r.shipping, r.total, r.courier, r.status, r.created_at, r.decided_at, r.reason, r.order_id, r.decided_by, r.shipped_with, r.tracking,
  d.display_name AS decider, o.number AS order_number, o.stage AS order_stage, (o.cancelled_at IS NOT NULL OR o.deleted_at IS NOT NULL)::boolean AS order_cancelled, (o.paid IS NOT NULL AND o.paid >= o.total)::boolean AS order_paid, o.total AS order_total, o.flow AS order_flow, coalesce(o.paid, 0)::rupiah AS order_received,
  r.deposit, r.trouble_at, r.trouble_note, r.cancel_asked_at, r.cancel_reason, r.cancel_refused_at, v.need, v.since,
  -- Catatan orang ini di toko ini saja: berapa kali pernah pesan sebelumnya, dan berapa yang batal.
  (SELECT count(*) FROM store_requests x WHERE x.tenant_id = r.tenant_id AND x.business_id = r.business_id AND x.phone_key = r.phone_key AND x.created_at < r.created_at) AS earlier,
  (SELECT count(*) FROM store_requests x LEFT JOIN orders y ON y.tenant_id = x.tenant_id AND y.id = x.order_id WHERE x.tenant_id = r.tenant_id AND x.business_id = r.business_id AND x.phone_key = r.phone_key AND x.id <> r.id AND (x.status = 'cancelled' OR y.cancelled_at IS NOT NULL)) AS dropped,
  EXISTS (SELECT 1 FROM store_blocks b WHERE b.tenant_id = r.tenant_id AND b.business_id = r.business_id AND b.phone_key = r.phone_key) AS blocked
FROM store_requests r LEFT JOIN store_open_orders v ON v.tenant_id = r.tenant_id AND v.request_id = r.id LEFT JOIN memberships d ON d.tenant_id = r.tenant_id AND d.id = r.decided_by LEFT JOIN orders o ON o.tenant_id = r.tenant_id AND o.id = r.order_id
WHERE r.tenant_id = $1 AND r.business_id = $2 AND (sqlc.narg(one)::uuid IS NULL OR r.id = sqlc.narg(one)::uuid)
  AND (r.pay = 'whatsapp' OR sqlc.narg(one)::uuid IS NOT NULL OR EXISTS (SELECT 1 FROM store_payments p WHERE p.tenant_id = r.tenant_id AND p.request_id = r.id AND p.status IN ('paid', 'check')))
  AND (NOT sqlc.arg(needing)::boolean OR v.need IS NOT NULL)
  AND (r.created_at, r.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid) ORDER BY r.created_at DESC, r.id DESC LIMIT sqlc.arg(size);

-- name: CountStoreChecks :one
SELECT count(*) FROM store_open_orders WHERE tenant_id = $1 AND business_id = $2 AND need IS NOT NULL;

-- name: LoadStoreRequestLines :many
SELECT request_id, product_id, unit_id, name, unit, quantity, price, total, note FROM store_request_lines WHERE tenant_id = $1 AND request_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY request_id, position;

-- name: LockStoreRequest :one
-- Ditahan bareng kabar bayarnya, jadi pesanan yang barusan lunas tidak bisa ikut dibatalkan.
SELECT status FROM store_requests WHERE tenant_id = $1 AND business_id = $2 AND id = $3 FOR UPDATE;

-- name: DecideStoreRequest :execrows
UPDATE store_requests SET status = $4, decided_by = $5, decided_at = clock_timestamp(), reason = $6, order_id = $7, shipping = coalesce(sqlc.narg(ship)::rupiah, shipping), total = coalesce(sqlc.narg(sum)::rupiah, total)
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND status = 'pending';

-- name: TrackStoreRequest :execrows
UPDATE store_requests SET shipped_with = $4, tracking = $5 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND status = 'accepted';

-- name: IsStoreBlocked :one
SELECT EXISTS (SELECT 1 FROM store_blocks WHERE tenant_id = $1 AND business_id = $2 AND phone_key = $3);

-- name: BlockStoreBuyer :exec
INSERT INTO store_blocks (tenant_id, business_id, phone_key, blocked_by) SELECT r.tenant_id, r.business_id, r.phone_key, sqlc.arg(blocked_by)::uuid FROM store_requests r WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.id = $3 ON CONFLICT DO NOTHING;

-- name: UnblockStoreBuyer :exec
DELETE FROM store_blocks b USING store_requests r WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.id = $3 AND b.tenant_id = r.tenant_id AND b.business_id = r.business_id AND b.phone_key = r.phone_key;

-- name: TroubleStoreRequest :execrows
UPDATE store_requests SET trouble_at = clock_timestamp(), trouble_note = $4 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND status = 'accepted' AND trouble_at IS NULL;

-- name: SettleStoreTrouble :execrows
UPDATE store_requests SET trouble_at = NULL, trouble_note = NULL, settled_at = clock_timestamp() WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND trouble_at IS NOT NULL;

-- name: AskStoreCancel :execrows
UPDATE store_requests SET cancel_asked_at = clock_timestamp(), cancel_reason = $4 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND status = 'accepted' AND cancel_asked_at IS NULL;

-- name: RefuseStoreCancel :execrows
UPDATE store_requests SET cancel_refused_at = clock_timestamp() WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND cancel_asked_at IS NOT NULL AND cancel_refused_at IS NULL;

-- name: IsCancelAsked :one
SELECT EXISTS (SELECT 1 FROM store_requests WHERE tenant_id = $1 AND order_id = $2 AND cancel_asked_at IS NOT NULL AND cancel_refused_at IS NULL);

-- name: ListArrivedOrders :many
-- Yang sudah boleh dianggap sampai, atau sudah sampai dan lunas. Yang diambil sendiri dan yang ada masalahnya tidak pernah ikut.
SELECT business_id, outlet_id, request_id, order_id, decided_by, stage FROM store_open_orders WHERE tenant_id = $1 AND (sqlc.narg(one)::uuid IS NULL OR request_id = sqlc.narg(one)::uuid) AND trouble_at IS NULL AND need IS DISTINCT FROM 'cancel' AND receive <> 'pickup'
  AND ((stage = 'Diterima' AND paid) OR (stage = 'Dikirim' AND since < sqlc.arg(now)::timestamptz - make_interval(hours => CASE WHEN receive = 'parcel' THEN sqlc.arg(parcel_hours)::integer WHEN business_id = ANY(sqlc.arg(quick)::uuid[]) THEN sqlc.arg(quick_hours)::integer ELSE sqlc.arg(own_hours)::integer END)))
ORDER BY since LIMIT 200;

-- name: ForgetStoreBuyers :exec
-- Nama, nomor, dan alamatnya dilupakan 30 hari sesudah urusannya selesai.
UPDATE store_requests r SET sealed_buyer = NULL WHERE r.tenant_id = $1 AND r.sealed_buyer IS NOT NULL AND r.created_at < now() - interval '30 days'
  AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.tenant_id = r.tenant_id AND o.id = r.order_id AND o.deleted_at IS NULL AND (o.closed_at IS NULL OR o.closed_at > now() - interval '30 days'));

-- name: ForgetStoreChats :exec
DELETE FROM store_chats WHERE tenant_id = $1 AND last_at < now() - interval '90 days';

-- name: HasOpenStoreOrder :one
SELECT (EXISTS (SELECT 1 FROM store_requests r JOIN orders o ON o.tenant_id = r.tenant_id AND o.id = r.order_id
  WHERE r.tenant_id = $1 AND r.business_id = $2 AND o.deleted_at IS NULL AND (o.closed_at IS NULL OR (o.cancelled_at IS NULL AND o.paid < o.total)))
  -- Yang terlanjur dipesan juga dihitung, jadi masih bisa diterima walau fitur tambahannya barusan habis.
  OR EXISTS (SELECT 1 FROM store_requests r WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.status = 'pending' AND ((r.pay = 'whatsapp' AND r.created_at > now() - interval '24 hours')
    OR EXISTS (SELECT 1 FROM store_payments p WHERE p.tenant_id = r.tenant_id AND p.request_id = r.id AND p.status = 'paid'))))::boolean;

-- name: InsertStorePayment :exec
INSERT INTO store_payments (tenant_id, business_id, id, request_id, provider, amount, qr, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: ListStorePayments :many
SELECT request_id, id, provider, amount, status, qr, expires_at, received FROM store_payments WHERE tenant_id = $1 AND request_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY created_at;

-- name: LockStorePayment :one
SELECT p.id, p.request_id, p.provider, p.amount, p.status, p.expires_at, r.status AS request_status, r.created_at AS request_at FROM store_payments p JOIN store_requests r ON r.tenant_id = p.tenant_id AND r.id = p.request_id
WHERE p.tenant_id = $1 AND p.id = $2 FOR UPDATE OF p, r;

-- name: SettleStorePayment :execrows
UPDATE store_payments SET status = $3, paid_at = clock_timestamp(), received = $4 WHERE tenant_id = $1 AND id = $2 AND status IN ('waiting', 'expired');

-- name: FlagStorePayment :exec
UPDATE store_payments SET status = 'check' WHERE tenant_id = $1 AND request_id = $2 AND status = 'paid';

-- name: SaveStoreCourier :exec
INSERT INTO store_couriers (tenant_id, business_id, provider, sealed_key, origin_area, sealed_origin) VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (tenant_id, business_id) DO UPDATE SET provider = excluded.provider, sealed_key = excluded.sealed_key, origin_area = excluded.origin_area, sealed_origin = excluded.sealed_origin, connected_at = clock_timestamp();

-- name: FindStoreCourier :one
SELECT provider, sealed_key, origin_area, sealed_origin FROM store_couriers WHERE tenant_id = $1 AND business_id = $2;

-- name: DeleteStoreCourier :exec
DELETE FROM store_couriers WHERE tenant_id = $1 AND business_id = $2;

-- name: InsertStoreShipment :exec
INSERT INTO store_shipments (tenant_id, business_id, id, request_id, provider, service, booked_by) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: ListStoreShipments :many
SELECT request_id, id, provider, service, status, reference, cost FROM store_shipments WHERE tenant_id = $1 AND request_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY created_at;

-- name: FindShipmentByReference :one
SELECT id, request_id, status FROM store_shipments WHERE tenant_id = $1 AND business_id = $2 AND provider = $3 AND reference = $4;

-- name: SetStoreShipment :execrows
UPDATE store_shipments SET status = $3, reference = coalesce(sqlc.narg(ref)::text, reference), cost = coalesce(sqlc.narg(fee)::rupiah, cost), updated_at = clock_timestamp() WHERE tenant_id = $1 AND id = $2 AND status <> 'done';

-- name: FindStoreChat :one
SELECT id, key_hash, sealed_name, staff_unread, buyer_unread, burst, blocked_at, outlet_id, buyer_strikes, buyer_until, staff_strikes, staff_until FROM store_chats WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: InsertStoreChat :execrows
INSERT INTO store_chats (tenant_id, business_id, outlet_id, id, key_hash, sealed_name) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING;

-- name: InsertStoreMessage :execrows
INSERT INTO store_messages (tenant_id, chat_id, id, member_id, sealed_text) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING;

-- name: TouchStoreChat :one
UPDATE store_chats SET last_at = clock_timestamp(), staff_unread = staff_unread + CASE WHEN sqlc.arg(from_buyer)::boolean THEN 1 ELSE 0 END, buyer_unread = buyer_unread + CASE WHEN sqlc.arg(from_buyer)::boolean THEN 0 ELSE 1 END
WHERE tenant_id = $1 AND id = $2 RETURNING burst, staff_unread;

-- name: ReadStoreChatAsStaff :exec
UPDATE store_chats SET staff_unread = 0, burst = burst + 1 WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND staff_unread > 0;

-- name: ReadStoreChatAsBuyer :exec
UPDATE store_chats SET buyer_unread = 0 WHERE tenant_id = $1 AND id = $2 AND buyer_unread > 0;

-- name: BlockStoreChat :execrows
UPDATE store_chats SET blocked_at = CASE WHEN sqlc.arg(block)::boolean THEN coalesce(blocked_at, clock_timestamp()) END WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: ListStoreMessages :many
SELECT m.id, m.member_id, m.sealed_text, m.created_at, d.display_name AS sender FROM store_messages m LEFT JOIN memberships d ON d.tenant_id = m.tenant_id AND d.id = m.member_id
WHERE m.tenant_id = $1 AND m.chat_id = $2 AND (m.created_at, m.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid) ORDER BY m.created_at DESC, m.id DESC LIMIT sqlc.arg(size);

-- name: ListStoreChats :many
SELECT c.id, c.sealed_name, c.last_at, c.staff_unread, c.blocked_at, m.id AS message_id, m.member_id, m.sealed_text FROM store_chats c
JOIN LATERAL (SELECT x.id, x.member_id, x.sealed_text FROM store_messages x WHERE x.tenant_id = c.tenant_id AND x.chat_id = c.id ORDER BY x.created_at DESC, x.id DESC LIMIT 1) m ON true
WHERE c.tenant_id = $1 AND c.business_id = $2 AND (c.last_at, c.id) < (sqlc.arg(before)::timestamptz, sqlc.arg(before_id)::uuid) ORDER BY c.last_at DESC, c.id DESC LIMIT sqlc.arg(size);

-- name: LastStoreAddonEnd :one
SELECT max(p.end_at)::timestamptz FROM addon_grants g JOIN addon_periods p ON p.tenant_id = g.tenant_id AND p.grant_id = g.id
WHERE g.tenant_id = $1 AND g.sku = 'storefront' AND (g.business_id IS NULL OR g.business_id = $2) AND p.revoked_at IS NULL AND p.end_at <= now() HAVING max(p.end_at) IS NOT NULL;

-- name: CountUnreadStoreChats :one
SELECT count(*) FROM store_chats WHERE tenant_id = $1 AND business_id = $2 AND staff_unread > 0 AND blocked_at IS NULL;

-- name: CountStoreMessagesSince :one
SELECT count(*) FROM store_messages WHERE tenant_id = $1 AND chat_id = $2 AND (member_id IS NULL) = sqlc.arg(from_buyer)::boolean AND created_at > sqlc.arg(after)::timestamptz;

-- name: HoldStoreChat :exec
UPDATE store_chats SET buyer_strikes = CASE WHEN sqlc.arg(from_buyer)::boolean THEN sqlc.arg(strikes)::smallint ELSE buyer_strikes END, buyer_until = CASE WHEN sqlc.arg(from_buyer)::boolean THEN sqlc.arg(until)::timestamptz ELSE buyer_until END,
  staff_strikes = CASE WHEN sqlc.arg(from_buyer)::boolean THEN staff_strikes ELSE sqlc.arg(strikes)::smallint END, staff_until = CASE WHEN sqlc.arg(from_buyer)::boolean THEN staff_until ELSE sqlc.arg(until)::timestamptz END
WHERE tenant_id = $1 AND id = $2;

-- name: LastBuyerMessage :one
SELECT c.sealed_name, m.id, m.sealed_text FROM store_chats c JOIN store_messages m ON m.tenant_id = c.tenant_id AND m.chat_id = c.id AND m.member_id IS NULL
WHERE c.tenant_id = $1 AND c.id = $2 ORDER BY m.created_at DESC, m.id DESC LIMIT 1;

-- name: PeekStoreRequest :one
SELECT sealed_buyer, total FROM store_requests WHERE tenant_id = $1 AND id = $2;

-- name: AddStoreClick :exec
INSERT INTO store_clicks (tenant_id, business_id, day, way) VALUES ($1, $2, $3, $4) ON CONFLICT (tenant_id, business_id, day, way) DO UPDATE SET clicks = store_clicks.clicks + 1;

-- name: SumStoreClicks :many
SELECT way, sum(clicks)::integer AS clicks FROM store_clicks WHERE tenant_id = $1 AND business_id = $2 AND day > $3 GROUP BY way ORDER BY clicks DESC;

-- name: InsertStoreReport :exec
INSERT INTO store_reports (tenant_id, business_id, id, reason, note, sealed_contact) VALUES ($1, $2, $3, $4, $5, $6);

-- name: FindStoreRequestPlace :one
SELECT r.business_id, r.outlet_id, r.number, (SELECT count(*) FROM store_request_lines l WHERE l.tenant_id = r.tenant_id AND l.request_id = r.id) AS kinds FROM store_requests r WHERE r.tenant_id = $1 AND r.id = $2;

-- name: CountWaitingStores :one
SELECT count(*)::int FROM stores WHERE next IS NOT NULL AND blocked_at IS NULL;

-- name: TeamStores :many
-- Buat admin: yang menunggu dicek dan yang punya laporan lebih dulu.
SELECT s.tenant_id, s.business_id, b.name AS business, coalesce((SELECT a.slug FROM identity.store_addresses a WHERE a.tenant_id = s.tenant_id AND a.business_id = s.business_id AND a.is_current), '')::text AS slug,
  s.next, s.live, s.sent_at, s.published_at, s.blocked_at, s.review_note, s.version,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'alasan', r.reason, 'catatan', r.note, 'waktu', r.created_at, 'kontak', encode(r.sealed_contact, 'base64')) ORDER BY r.created_at DESC), '[]') FROM store_reports r WHERE r.tenant_id = s.tenant_id AND r.business_id = s.business_id AND r.done_at IS NULL)::jsonb AS reports
FROM stores s JOIN businesses b ON b.tenant_id = s.tenant_id AND b.id = s.business_id
WHERE (sqlc.narg(one)::uuid IS NULL OR s.business_id = sqlc.narg(one)::uuid) AND (s.next IS NOT NULL OR s.live IS NOT NULL OR s.blocked_at IS NOT NULL)
ORDER BY s.sent_at NULLS LAST, s.published_at DESC NULLS LAST LIMIT 500;

-- name: TeamApproveStore :execrows
UPDATE stores SET live = next, published_at = clock_timestamp(), next = NULL, sent_at = NULL, review_note = '', version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND version = sqlc.arg(was)::integer AND next IS NOT NULL AND blocked_at IS NULL;

-- name: TeamRefuseStore :execrows
UPDATE stores SET next = NULL, sent_at = NULL, review_note = $3, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND version = sqlc.arg(was)::integer AND next IS NOT NULL;

-- name: TeamBlockStore :execrows
UPDATE stores SET blocked_at = CASE WHEN sqlc.arg(block)::boolean THEN clock_timestamp() END, review_note = $3, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND version = sqlc.arg(was)::integer AND (blocked_at IS NULL) = sqlc.arg(block)::boolean;

-- name: TeamSettleStoreReports :exec
-- Yang meninggalkan kontak cuma ikut selesai kalau tim bilang sudah membalasnya. Kontaknya dibuang saat itu juga.
UPDATE store_reports SET done_at = clock_timestamp(), sealed_contact = NULL WHERE tenant_id = $1 AND business_id = $2 AND done_at IS NULL AND (sqlc.arg(replied)::boolean OR sealed_contact IS NULL);

-- name: TeamStoreItems :many
-- Yang dipajang saja, dengan harga biasanya. Dipakai tim waktu mengecek toko.
SELECT p.id, p.name, coalesce(p.category, '')::text AS category, s.is_featured, s.story, s.images, s.ways,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name, 'price', u.price::text, 'available', true) ORDER BY u.position), '[]') FROM product_units u WHERE u.tenant_id = p.tenant_id AND u.product_id = p.id)::jsonb AS units
FROM store_products s JOIN products p ON p.tenant_id = s.tenant_id AND p.id = s.product_id
WHERE s.business_id = $1 AND s.is_shown AND p.deleted_at IS NULL AND p.kind <> 'ingredient' ORDER BY p.category NULLS LAST, p.name, p.id LIMIT 500;

-- name: TeamStoreImage :one
SELECT small FROM store_images WHERE business_id = $1 AND id = $2;

-- name: FindBuyerOfOrder :one
-- target adalah pesanannya, atau nota bayarnya.
SELECT r.id, r.sealed_buyer FROM store_requests r WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.sealed_buyer IS NOT NULL
  AND r.order_id = coalesce((SELECT s.order_id FROM sales s WHERE s.tenant_id = $1 AND s.id = sqlc.arg(target)::uuid), sqlc.arg(target)::uuid);
