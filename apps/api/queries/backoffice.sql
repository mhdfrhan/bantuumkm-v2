-- Kueri admin. Cuma dipakai cmd/admin lewat akun bantu_admin, kecuali yang diberi tanda "server pelanggan".

-- name: LockTeam :exec
-- Perubahan tim berjalan bergantian, jadi dua admin tidak saling menimpa.
SELECT pg_advisory_xact_lock(5, 1);

-- name: SetTeam :exec
SELECT set_config('app.team', sqlc.arg(name)::text, true), set_config('app.tenant_id', sqlc.arg(tenant_id)::text, true);

-- name: LoadEdits :many
-- Dipakai juga oleh server pelanggan. Yang boleh dilihatnya dibatasi database.
SELECT collection, id, body, deleted FROM backoffice.documents ORDER BY position;

-- name: SaveDocument :exec
INSERT INTO backoffice.documents (collection, id, body, deleted) VALUES ($1, $2, $3, $4)
ON CONFLICT (collection, id) DO UPDATE SET body = excluded.body, deleted = excluded.deleted, updated_at = now();

-- name: DropDocument :execrows
DELETE FROM backoffice.documents WHERE collection = $1 AND id = $2;

-- name: ListTeamTrash :many
SELECT d.collection, d.id, d.body, d.updated_at,
  coalesce((SELECT l.member_name FROM backoffice.log l WHERE l.collection = d.collection AND l.item = d.id AND l.action = 'hapus' ORDER BY l.at DESC LIMIT 1), '')::text AS by_name
FROM backoffice.documents d WHERE d.deleted ORDER BY d.updated_at DESC LIMIT 1000;

-- name: SaveSecret :exec
INSERT INTO backoffice.secrets (id, sealed) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET sealed = excluded.sealed, updated_at = now();

-- name: FindSecret :one
-- Dipakai juga oleh server pelanggan buat kunci AI.
SELECT sealed FROM backoffice.secrets WHERE id = $1;

-- name: TeamLockKeys :exec
SELECT pg_advisory_xact_lock(6, hashtext(sqlc.arg(purpose)::text || encode(sqlc.arg(account_key)::bytea, 'hex'))), pg_advisory_xact_lock(7, hashtext(sqlc.arg(ip)::inet::text));

-- name: CountTeamAttempts :one
SELECT count(*) FILTER (WHERE account_key = sqlc.arg(account_key)) AS account, count(*) FILTER (WHERE ip = sqlc.arg(ip)) AS from_ip
FROM backoffice.attempts WHERE purpose = sqlc.arg(purpose) AND NOT succeeded AND attempted_at > now() - interval '15 minutes';

-- name: InsertTeamAttempt :one
INSERT INTO backoffice.attempts (purpose, account_key, ip) VALUES ($1, $2, $3) RETURNING id;

-- name: TeamAttemptWorked :exec
UPDATE backoffice.attempts SET succeeded = true WHERE id = $1;

-- name: ListMembers :many
SELECT * FROM backoffice.members WHERE deleted_at IS NULL ORDER BY created_at, id;

-- name: TrashedMembers :many
SELECT * FROM backoffice.members WHERE deleted_at IS NOT NULL AND email NOT LIKE 'dihapus-%' ORDER BY deleted_at DESC;

-- name: FindMember :one
SELECT * FROM backoffice.members WHERE id = $1;

-- name: FindMemberByEmail :one
SELECT * FROM backoffice.members WHERE email = $1 AND deleted_at IS NULL AND active AND ready_at IS NOT NULL;

-- name: InsertMember :exec
INSERT INTO backoffice.members (id, name, email, role_id, active) VALUES ($1, $2, $3, $4, $5);

-- name: UpdateMember :exec
UPDATE backoffice.members SET name = $2, email = $3, role_id = $4, active = $5, deleted_at = sqlc.narg(deleted_at) WHERE id = $1;

-- name: PurgeMember :exec
-- Namanya tetap di catatan lama, tapi akun dan emailnya hilang.
UPDATE backoffice.members SET email = 'dihapus-' || id::text, name = 'Anggota lama', password_hash = NULL, sealed_secret = NULL, ready_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL;

-- name: ReadyMember :exec
UPDATE backoffice.members SET password_hash = $2, sealed_secret = $3, last_step = $4, ready_at = now() WHERE id = $1;

-- name: UseMemberStep :execrows
UPDATE backoffice.members SET last_step = $2 WHERE id = $1 AND last_step < $2;

-- name: MemberSignedIn :exec
UPDATE backoffice.members SET last_login_at = now() WHERE id = $1;

-- name: DropInvites :exec
DELETE FROM backoffice.invites WHERE member_id = $1;

-- name: InsertInvite :exec
INSERT INTO backoffice.invites (token_hash, member_id, sealed_secret, expires_at) VALUES ($1, $2, $3, now() + interval '3 days');

-- name: FindInvite :one
SELECT i.member_id, i.sealed_secret, m.name, m.email FROM backoffice.invites i JOIN backoffice.members m ON m.id = i.member_id
WHERE i.token_hash = $1 AND i.used_at IS NULL AND i.expires_at > now() AND m.active AND m.deleted_at IS NULL;

-- name: UseInvite :execrows
UPDATE backoffice.invites SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL;

-- name: DropMemberCodes :exec
DELETE FROM backoffice.backup_codes WHERE member_id = $1;

-- name: InsertMemberCodes :exec
INSERT INTO backoffice.backup_codes (member_id, code_hash) SELECT $1, unnest(sqlc.arg(hashes)::bytea[]);

-- name: UseMemberCode :execrows
UPDATE backoffice.backup_codes SET used_at = now() WHERE member_id = $1 AND code_hash = $2 AND used_at IS NULL;

-- name: InsertTeamSession :exec
INSERT INTO backoffice.sessions (token_hash, member_id, signed_in, code_at, expires_at)
VALUES (sqlc.arg(token_hash), sqlc.arg(member_id), sqlc.arg(signed_in)::boolean, CASE WHEN sqlc.arg(signed_in)::boolean THEN now() END, now() + CASE WHEN sqlc.arg(signed_in)::boolean THEN interval '12 hours' ELSE interval '10 minutes' END);

-- name: FindTeamSession :one
SELECT s.signed_in, s.active_at, s.code_at, sqlc.embed(m) FROM backoffice.sessions s JOIN backoffice.members m ON m.id = s.member_id
WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND m.active AND m.deleted_at IS NULL AND m.ready_at IS NOT NULL;

-- name: TouchTeamSession :exec
UPDATE backoffice.sessions SET active_at = now(), code_at = CASE WHEN sqlc.arg(coded)::boolean THEN now() ELSE code_at END WHERE token_hash = sqlc.arg(token_hash);

-- name: EndTeamSession :exec
UPDATE backoffice.sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL;

-- name: EndMemberSessions :exec
UPDATE backoffice.sessions SET revoked_at = now() WHERE member_id = $1 AND revoked_at IS NULL;

-- name: InsertLog :one
INSERT INTO backoffice.log (member_id, member_name, menu, collection, item, action, body, reason, before, after, can_undo, request_id)
VALUES ($1, $2, $3, sqlc.narg(collection), sqlc.narg(item), $4, $5, $6, sqlc.narg(before)::jsonb, sqlc.narg(after)::jsonb, $7, $8) RETURNING id;

-- name: FindLog :one
SELECT * FROM backoffice.log WHERE id = $1;

-- name: ListLog :many
SELECT * FROM backoffice.log ORDER BY at DESC, id DESC LIMIT $1;

-- name: LastOpened :one
SELECT EXISTS (SELECT 1 FROM backoffice.log WHERE action = 'buka' AND item = sqlc.arg(item)::text AND member_id = $1 AND at > now() - interval '1 hour');

-- name: AddonPriceLog :many
SELECT item, at, member_name, (before ->> 'harga')::text AS was, (after ->> 'harga')::text AS becomes FROM backoffice.log
WHERE collection = 'tambahan' AND before ->> 'harga' IS DISTINCT FROM after ->> 'harga' AND before IS NOT NULL AND after IS NOT NULL ORDER BY at DESC LIMIT 500;

-- name: ListQueue :many
SELECT * FROM backoffice.queue ORDER BY created_at DESC;

-- name: FindQueue :one
SELECT * FROM backoffice.queue WHERE id = $1;

-- name: SaveQueue :exec
INSERT INTO backoffice.queue (collection, item, body, title, member_id, member_name, starts_at, waits) VALUES ($1, $2, $3, $4, $5, $6, sqlc.narg(starts_at), $7)
ON CONFLICT (collection, item) DO UPDATE SET body = excluded.body, title = excluded.title, member_id = excluded.member_id, member_name = excluded.member_name, created_at = now(), starts_at = excluded.starts_at, waits = excluded.waits;

-- name: QueueApproved :exec
UPDATE backoffice.queue SET waits = 'waktu', starts_at = sqlc.arg(starts_at)::timestamptz WHERE id = $1;

-- name: DropQueue :exec
DELETE FROM backoffice.queue WHERE collection = $1 AND item = $2;

-- name: TeamTenants :many
-- Satu ruang usaha satu baris, dari usaha pertamanya. ponytail: 5.000 terbaru, ganti ke halaman per halaman kalau pelanggannya lebih banyak dari itu.
SELECT t.id, t.created_at, b.id AS business_id, b.name, b.template_id, coalesce(o.user_id, '00000000-0000-0000-0000-000000000000')::uuid AS owner_id, coalesce(o.display_name, '')::text AS owner, coalesce(o.phone_e164, '')::text AS phone, coalesce(o.email, '')::text AS email,
  t.closing_at, t.erased_at, coalesce(n.note, '')::text AS note, n.outlet_limit, n.staff_limit, n.stopped_at, coalesce(n.stop_reason, '')::text AS stop_reason, n.removed_at, n.sessions_cut_at,
  (SELECT count(*) FROM outlets x WHERE x.tenant_id = t.id AND x.status = 'active' AND x.kind = 'branch' AND x.resting_at IS NULL) AS outlets,
  (SELECT count(*) FROM memberships x WHERE x.tenant_id = t.id AND x.status = 'active' AND NOT EXISTS (SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id WHERE a.tenant_id = t.id AND a.membership_id = x.id AND r.is_owner)) AS staff,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nama', x.name) ORDER BY x.created_at, x.id), '[]') FROM outlets x WHERE x.tenant_id = t.id AND x.status = 'active')::jsonb AS branches,
  (SELECT coalesce(sum(i.total), 0) FROM billing_invoices i WHERE i.tenant_id = t.id AND i.status IN ('pending', 'review') AND i.expires_at > now())::bigint AS unpaid
FROM tenants t
JOIN LATERAL (SELECT x.id, x.name, x.template_id FROM businesses x WHERE x.tenant_id = t.id ORDER BY x.id LIMIT 1) b ON true
LEFT JOIN LATERAL (SELECT u.id AS user_id, u.display_name, u.phone_e164, u.email FROM memberships m JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
  JOIN identity.users u ON u.id = m.user_id WHERE m.tenant_id = t.id AND r.is_owner ORDER BY m.created_at LIMIT 1) o ON true
LEFT JOIN backoffice.tenant_notes n ON n.tenant_id = t.id
WHERE sqlc.narg(tenant_id)::uuid IS NULL OR t.id = sqlc.narg(tenant_id)::uuid
ORDER BY t.created_at DESC, t.id LIMIT 5000;

-- name: TeamPeriods :many
SELECT s.tenant_id, s.id, s.kind, s.start_at, s.end_at, s.paid_from, s.price, s.anchor_day, s.offer_id, s.invoice_id, p.plan, p.name, p.rank,
  coalesce(s.outlet_limit, p.outlet_limit)::integer AS outlet_limit, coalesce(s.staff_limit, p.staff_limit)::integer AS staff_limit
FROM subscriptions s JOIN plan_versions p ON p.id = s.plan_version_id
WHERE s.replaced_at IS NULL AND s.start_at >= (SELECT max(x.start_at) FROM subscriptions x WHERE x.tenant_id = s.tenant_id AND x.replaced_at IS NULL AND x.start_at <= now())
ORDER BY s.tenant_id, s.start_at;

-- name: TeamActiveAddons :many
SELECT g.tenant_id, g.sku, g.business_id, g.outlet_id, v.needs, coalesce(v.quota, '')::text AS quota, p.pack FROM addon_grants g JOIN addon_versions v ON v.sku = g.sku AND v.is_current
JOIN LATERAL (SELECT x.pack FROM addon_periods x WHERE x.tenant_id = g.tenant_id AND x.grant_id = g.id AND x.revoked_at IS NULL AND x.start_at <= now() AND (x.end_at IS NULL OR x.end_at > now()) ORDER BY x.start_at DESC LIMIT 1) p ON true
WHERE v.billing <> 'service' AND g.held_at IS NULL;

-- name: TeamGrants :many
SELECT g.tenant_id, g.id, g.sku, g.business_id, g.outlet_id, g.bought_at, g.anchor_day, g.held_at, g.held_reason, coalesce(o.name, '')::text AS outlet_name,
  min(p.start_at)::timestamptz AS since, max(p.end_at) FILTER (WHERE p.revoked_at IS NULL) AS until_at, (count(*) FILTER (WHERE p.revoked_at IS NULL AND p.end_at IS NULL) > 0)::boolean AS endless,
  (count(*) FILTER (WHERE p.revoked_at IS NULL) = 0)::boolean AS gone, max(p.revoked_at) AS gone_at, bool_and(i.kind = 'gift')::boolean AS free,
  coalesce((array_agg(i.request ->> 'price' ORDER BY p.start_at DESC) FILTER (WHERE i.kind <> 'gift'))[1], '0')::text AS price, array_agg(p.invoice_id ORDER BY p.start_at)::uuid[] AS invoices
FROM addon_grants g JOIN addon_periods p ON p.tenant_id = g.tenant_id AND p.grant_id = g.id JOIN billing_invoices i ON i.tenant_id = p.tenant_id AND i.id = p.invoice_id
  LEFT JOIN outlets o ON o.tenant_id = g.tenant_id AND o.id = g.outlet_id
WHERE sqlc.narg(tenant_id)::uuid IS NULL OR g.tenant_id = sqlc.narg(tenant_id)::uuid
GROUP BY g.tenant_id, g.id, o.name ORDER BY g.bought_at DESC, g.id LIMIT 5000;

-- name: FindGrantTenant :one
SELECT tenant_id FROM addon_grants WHERE id = $1;

-- name: HoldGrant :execrows
UPDATE addon_grants SET held_at = sqlc.narg(held_at), held_reason = $3 WHERE tenant_id = $1 AND id = $2;

-- name: SetInvoiceNote :exec
UPDATE billing_invoices SET note = $3 WHERE tenant_id = $1 AND id = $2;

-- name: DropGrant :execrows
UPDATE addon_periods SET revoked_at = now() WHERE tenant_id = $1 AND grant_id = $2 AND revoked_at IS NULL;

-- name: TeamCredits :many
SELECT e.tenant_id, e.sku, e.operation, e.delta, e.created_at, e.invoice_id, coalesce(e.team_name, '')::text AS team_name, e.note, w.balance
FROM credit_entries e JOIN credit_wallets w ON w.tenant_id = e.tenant_id AND w.business_id = e.business_id AND w.sku = e.sku ORDER BY e.created_at DESC LIMIT 5000;

-- name: InsertTeamCredit :exec
INSERT INTO credit_entries (tenant_id, business_id, sku, operation, delta, invoice_id, team_name, note) VALUES ($1, $2, $3, $4, $5, sqlc.narg(invoice_id), $6, $7);

-- name: TeamInvoices :many
SELECT sqlc.embed(i), coalesce(p.by_name, '')::text AS paid_by, coalesce(p.note, '')::text AS paid_note, coalesce(p.provider, (SELECT r.provider FROM billing_order_refs r WHERE r.order_ref = i.pay_ref AND r.invoice_id = i.id), '')::text AS paid_via,
  coalesce((SELECT sum(e.amount) FROM billing_events e WHERE e.invoice_id = i.id AND e.outcome = 'extra'), 0)::rupiah AS extra,
  coalesce((SELECT sum(e.cost) FROM billing_events e WHERE e.invoice_id = i.id), 0)::rupiah AS cost, NOT EXISTS (SELECT 1 FROM billing_events e WHERE e.invoice_id = i.id AND e.cost > 0 AND NOT e.cost_exact) AS cost_exact
FROM billing_invoices i
LEFT JOIN LATERAL (SELECT coalesce(e.team_name, '') AS by_name, e.note, e.provider FROM billing_events e WHERE e.invoice_id = i.id AND e.status = 'paid' AND e.outcome = 'accepted' ORDER BY e.id LIMIT 1) p ON true
WHERE i.kind <> 'gift' AND (sqlc.narg(id)::uuid IS NULL OR i.id = sqlc.narg(id)::uuid) ORDER BY i.created_at DESC, i.id LIMIT 5000;

-- name: PayCosts :many
-- Potongan penyedia bayar yang ditanggung BantuUMKM, satu baris tiap uang masuk. Yang kebayar dobel dan yang nominalnya beda ikut, karena potongannya tetap keluar.
SELECT provider, amount, cost, cost_exact, received_at FROM billing_events WHERE cost > 0 AND received_at >= sqlc.arg(since) ORDER BY id;

-- name: PayWays :many
-- Kabar terakhir dan kode yang masih ditunggu, tiap penyedia.
SELECT p.provider::text AS provider, coalesce((SELECT max(e.received_at) FROM billing_events e WHERE e.provider = p.provider), 'epoch')::timestamptz AS news,
  (SELECT count(*) FROM billing_invoices i JOIN billing_order_refs r ON r.order_ref = i.pay_ref AND r.invoice_id = i.id WHERE r.provider = p.provider AND i.status = 'pending' AND i.pay_until > now()) AS waiting
FROM unnest(sqlc.arg(providers)::text[]) AS p(provider);

-- name: TeamRefunds :many
SELECT * FROM billing_refunds WHERE sqlc.narg(invoice)::uuid IS NULL OR invoice_id = sqlc.narg(invoice)::uuid ORDER BY created_at, id;

-- name: FindRefundInvoice :one
SELECT tenant_id, invoice_id FROM billing_refunds WHERE id = $1;

-- name: FindInvoiceTenant :one
SELECT tenant_id FROM billing_invoices WHERE id = $1;

-- name: InsertTeamInvoice :exec
INSERT INTO billing_invoices (tenant_id, id, business_id, number, order_ref, lane, kind, request, lines, total, basis_id, created_at, expires_at, team_name, promo, note, due_on, terms)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, sqlc.narg(promo), $15, sqlc.narg(due_on), $16);

-- name: CountPromo :one
SELECT count(*) FROM billing_invoices WHERE promo = sqlc.arg(promo)::text AND status NOT IN ('cancelled', 'failed', 'refunded') AND (status <> 'pending' OR expires_at > now());

-- name: PromoUsed :one
SELECT count(*) FROM billing_invoices WHERE promo = sqlc.arg(promo)::text;

-- name: AddonUsed :one
SELECT (SELECT count(DISTINCT g.tenant_id) FROM addon_grants g JOIN addon_periods p ON p.tenant_id = g.tenant_id AND p.grant_id = g.id AND p.revoked_at IS NULL WHERE g.sku = $1) + (SELECT count(DISTINCT w.tenant_id) FROM credit_wallets w WHERE w.sku = $1) AS used,
  (SELECT count(*) FROM billing_invoices i WHERE i.request ->> 'addon' = $1) AS invoices;

-- name: ExtendTrial :execrows
UPDATE subscriptions SET end_at = $2 WHERE tenant_id = $1 AND kind = 'trial' AND replaced_at IS NULL AND end_at < $2;

-- name: TeamTemplateUse :many
SELECT template_id, count(*) AS used FROM businesses GROUP BY template_id;

-- name: TeamPlanUse :many
SELECT p.plan, count(DISTINCT s.tenant_id) AS used FROM subscriptions s JOIN plan_versions p ON p.id = s.plan_version_id WHERE s.replaced_at IS NULL AND s.end_at > now() - interval '60 days' GROUP BY p.plan;

-- name: ListPlanVersions :many
SELECT * FROM plan_versions WHERE is_current ORDER BY rank;

-- name: RetirePlan :execrows
UPDATE plan_versions SET is_current = false WHERE plan = $1 AND is_current;

-- name: InsertPlanVersion :exec
INSERT INTO plan_versions (id, plan, version, name, rank, outlet_limit, staff_limit, features, is_current, price_1, price_6, price_12, on_sale)
SELECT $1 || '-' || v.n, $1, v.n, $2, $3, $4, $5, $6, true, sqlc.narg(price_1), sqlc.narg(price_6), sqlc.narg(price_12), $7 FROM (SELECT coalesce(max(version), 0) + 1 AS n FROM plan_versions WHERE plan = $1) v;

-- name: ListAddonRows :many
SELECT * FROM addon_versions WHERE is_current ORDER BY created_at, id;

-- name: RetireAddon :execrows
UPDATE addon_versions SET is_current = false WHERE sku = $1 AND is_current;

-- name: InsertAddonVersion :exec
INSERT INTO addon_versions (id, sku, version, name, billing, price, scope, unit, pack, needs, status, is_current, on_sale, participants, plans, templates, most, quota, refund_days)
SELECT $1 || '-' || v.n, $1, v.n, $2, $3, $4, $5, $6, $7, $8, $9, true, $10, $11, $12, $13, $14, sqlc.narg(quota), sqlc.narg(refund_days) FROM (SELECT coalesce(max(version), 0) + 1 AS n FROM addon_versions WHERE sku = $1) v;

-- name: TeamAnnouncements :many
SELECT * FROM announcements ORDER BY starts_at DESC, id;

-- name: SaveAnnouncement :exec
INSERT INTO announcements (id, title, body, important, groups, starts_at, ends_at, is_on) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (id) DO UPDATE SET title = excluded.title, body = excluded.body, important = excluded.important, groups = excluded.groups, starts_at = excluded.starts_at, ends_at = excluded.ends_at, is_on = excluded.is_on;

-- name: DropAnnouncement :exec
DELETE FROM announcements WHERE id = $1;

-- name: TeamGroups :many
SELECT id, paused_at, pause_reason FROM business_groups;

-- name: PauseGroup :exec
UPDATE business_groups SET paused_at = CASE WHEN sqlc.narg(reason)::text IS NULL THEN NULL ELSE coalesce(paused_at, now()) END, pause_reason = sqlc.narg(reason) WHERE id = $1;

-- name: TeamRequests :many
SELECT r.tenant_id, r.id, r.created_at, r.story, r.suggested_name, r.group_id, r.status, r.answer, r.business_id, b.name, b.template_id FROM template_requests r JOIN businesses b ON b.tenant_id = r.tenant_id AND b.id = r.business_id ORDER BY r.created_at DESC LIMIT 2000;

-- name: AnswerRequest :exec
UPDATE template_requests SET status = $2, answer = $3 WHERE id = $1;

-- name: TeamTickets :many
SELECT t.*, (SELECT coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'waktu', m.created_at, 'dari', CASE m.sender WHEN 'customer' THEN 'pelanggan' ELSE 'tim' END, 'oleh', m.author_name, 'isi', m.body, 'dalam', m.internal) ORDER BY m.created_at, m.id), '[]')
  FROM support_messages m WHERE m.tenant_id = t.tenant_id AND m.ticket_id = t.id)::jsonb AS messages,
  (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.number), '[]') FROM setup_sessions s WHERE s.tenant_id = t.tenant_id AND s.ticket_id = t.id)::jsonb AS setups
FROM support_tickets t WHERE sqlc.narg(id)::uuid IS NULL OR t.id = sqlc.narg(id)::uuid ORDER BY (t.status = 'done'), t.updated_at DESC, t.id LIMIT 2000;

-- name: UpdateTicket :exec
UPDATE support_tickets SET title = $3, category = $4, status = $5, important = $6, assignee = sqlc.narg(assignee), updated_at = now() WHERE tenant_id = $1 AND id = $2;

-- name: InsertTeamMessage :exec
INSERT INTO support_messages (tenant_id, ticket_id, sender, author_name, body, internal) VALUES ($1, $2, 'team', $3, $4, $5);

-- name: TeamOffers :many
SELECT sqlc.embed(o), (SELECT count(*) FROM subscriptions s WHERE s.tenant_id = o.tenant_id AND s.offer_id = o.ticket_id AND s.replaced_at IS NULL)::integer AS months FROM custom_offers o ORDER BY o.created_at DESC LIMIT 2000;

-- name: SaveOffer :exec
INSERT INTO custom_offers (tenant_id, ticket_id, name, items, rent, outlet_limit, staff_limit, status, note, flow, excludes, due_on) VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft', $8, $9, $10, $11)
ON CONFLICT (tenant_id, ticket_id) DO UPDATE SET name = excluded.name, items = excluded.items, rent = excluded.rent, outlet_limit = excluded.outlet_limit, staff_limit = excluded.staff_limit, note = excluded.note, flow = excluded.flow, excludes = excluded.excludes, due_on = excluded.due_on;

-- name: SendOffer :execrows
UPDATE custom_offers SET status = 'offered', prepaid = true, offered_at = now(), expires_at = $3, min_months = $4, answered_at = NULL, built = '{}', news = '', news_at = NULL WHERE tenant_id = $1 AND ticket_id = $2;

-- name: WorkOffer :execrows
UPDATE custom_offers SET built = $3, news = $4, news_at = $5, due_on = $6 WHERE tenant_id = $1 AND ticket_id = $2 AND status = 'building';

-- name: TryOffer :execrows
UPDATE custom_offers SET status = 'trying', trial_until = $3 WHERE tenant_id = $1 AND ticket_id = $2 AND status = 'building';

-- name: DueTrials :many
-- Masa cobanya lewat tanpa kabar. Yang lagi minta uang balik ditunggu dulu.
SELECT o.tenant_id, o.ticket_id FROM custom_offers o WHERE o.status = 'trying' AND o.trial_until <= sqlc.arg(at)::timestamptz
  AND NOT EXISTS (SELECT 1 FROM refund_requests r WHERE r.tenant_id = o.tenant_id AND r.invoice_id = o.deposit_invoice AND r.status IN ('asked', 'checking', 'second')) LIMIT 200;

-- name: MoveOffer :execrows
UPDATE custom_offers SET status = $3, answered_at = CASE WHEN $3 IN ('awaiting', 'building', 'rejected') THEN coalesce(answered_at, now()) ELSE answered_at END WHERE tenant_id = $1 AND ticket_id = $2;

-- name: TeamOrders :many
SELECT sqlc.embed(o),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('waktu', h.created_at, 'oleh', h.by_name, 'status', h.status, 'ket', h.note) ORDER BY h.created_at), '[]') FROM hardware_history h WHERE h.tenant_id = o.tenant_id AND h.order_id = o.id)::jsonb AS history,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('perangkat', w.device, 'sampai', w.until) ORDER BY w.device), '[]') FROM hardware_warranties w WHERE w.tenant_id = o.tenant_id AND w.order_id = o.id)::jsonb AS warranties,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'waktu', c.created_at, 'perangkat', c.device, 'seri', c.serial, 'masalah', c.problem, 'status', CASE c.status WHEN 'checking' THEN 'dicek' WHEN 'remote' THEN 'jauh' WHEN 'sending' THEN 'kirim' WHEN 'repairing' THEN 'diperbaiki' WHEN 'replaced' THEN 'diganti' WHEN 'money' THEN 'uang' WHEN 'finished' THEN 'selesai' ELSE 'ditolak' END, 'jawaban', c.answer, 'seri_baru', c.new_serial,
    'jenis', CASE c.kind WHEN 'arrival' THEN 'datang' ELSE 'garansi' END, 'rusaknya', CASE c.fault WHEN 'wrong' THEN 'salah' WHEN 'missing' THEN 'kurang' ELSE 'rusak' END, 'kurir_pergi', c.out_courier, 'resi_pergi', c.out_tracking, 'kurir_pulang', c.home_courier, 'resi_pulang', c.home_tracking, 'ulang', c.again > 0, 'catatan_ulang', c.again_note) ORDER BY c.created_at DESC), '[]') FROM hardware_claims c WHERE c.tenant_id = o.tenant_id AND c.order_id = o.id)::jsonb AS claims,
  coalesce((SELECT i.id FROM billing_invoices i WHERE i.tenant_id = o.tenant_id AND i.lane = 'hardware:' || o.id::text ORDER BY i.created_at DESC LIMIT 1), '00000000-0000-0000-0000-000000000000')::uuid AS invoice_id
FROM hardware_orders o WHERE sqlc.narg(id)::uuid IS NULL OR o.id = sqlc.narg(id)::uuid ORDER BY o.created_at DESC, o.id LIMIT 2000;

-- name: InsertTeamOrder :exec
INSERT INTO hardware_orders (tenant_id, id, business_id, number, lines, devices, sealed_address, note) VALUES ($1, $2, $3, $4, $5, $6, $7, '');

-- name: PriceOrder :execrows
UPDATE hardware_orders SET status = 'quoted', total = $3, prices = $4, shipping = $5, eta = $6 WHERE tenant_id = $1 AND id = $2 AND status = 'requested';

-- name: MoveOrder :execrows
UPDATE hardware_orders SET status = sqlc.arg(status), serials = $3, courier = $4, tracking = $5, supplier = $6, cost = sqlc.narg(cost), arrives_on = sqlc.narg(arrives_on), eta = sqlc.narg(eta), track_url = $7, checks = $8 WHERE tenant_id = $1 AND id = $2 AND status = sqlc.arg(old_status);

-- name: InsertTeamHistory :exec
INSERT INTO hardware_history (tenant_id, order_id, status, by_name, note) VALUES ($1, $2, $3, $4, $5);

-- name: InsertTeamClaim :exec
INSERT INTO hardware_claims (tenant_id, order_id, device, problem, serial, kind, fault) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: LateOrders :many
-- Yang pemiliknya diam. Dibaca jadwal server admin.
SELECT o.id, o.status FROM hardware_orders o WHERE o.status = sqlc.arg(status) AND (SELECT max(h.created_at) FROM hardware_history h WHERE h.tenant_id = o.tenant_id AND h.order_id = o.id AND h.status = o.status) <= sqlc.arg(before)::timestamptz LIMIT 200;

-- name: AnswerClaim :execrows
UPDATE hardware_claims SET status = $2, answer = $3, new_serial = $4, home_courier = $5, home_tracking = $6 WHERE id = $1 AND status = sqlc.arg(old_status);

-- name: SerialUsed :many
SELECT o.id, o.number FROM hardware_orders o WHERE o.status <> 'cancelled' AND EXISTS (SELECT 1 FROM jsonb_array_elements(o.serials) s WHERE s ->> 'nomor' = ANY(sqlc.arg(serials)::text[]));

-- name: DeviceOrdered :one
SELECT count(*) FROM hardware_orders o WHERE o.devices ? sqlc.arg(device)::text;

-- name: SaveTenantNote :exec
INSERT INTO backoffice.tenant_notes (tenant_id, note, outlet_limit, staff_limit) VALUES ($1, $2, sqlc.narg(outlet_limit), sqlc.narg(staff_limit))
ON CONFLICT (tenant_id) DO UPDATE SET note = excluded.note, outlet_limit = excluded.outlet_limit, staff_limit = excluded.staff_limit;

-- name: MarkTenant :exec
INSERT INTO backoffice.tenant_notes (tenant_id, stopped_at, stop_reason, removed_at) VALUES ($1, sqlc.narg(stopped_at), $2, sqlc.narg(removed_at))
ON CONFLICT (tenant_id) DO UPDATE SET stopped_at = excluded.stopped_at, stop_reason = excluded.stop_reason, removed_at = excluded.removed_at;

-- name: SetTenantStatus :exec
UPDATE tenants SET status = $2 WHERE id = $1;

-- name: TenantSessionsCut :exec
INSERT INTO backoffice.tenant_notes (tenant_id, sessions_cut_at) VALUES ($1, now()) ON CONFLICT (tenant_id) DO UPDATE SET sessions_cut_at = now();

-- name: RenameTenantBusiness :exec
UPDATE businesses SET name = $3, version = version + 1 WHERE tenant_id = $1 AND id = $2;

-- name: PhoneTaken :one
SELECT EXISTS (SELECT 1 FROM identity.users WHERE phone_e164 = $1 AND id <> $2);

-- name: EmailTaken :one
SELECT EXISTS (SELECT 1 FROM identity.users WHERE email = sqlc.arg(email)::text AND id <> $1);

-- name: UpdateOwner :exec
UPDATE identity.users SET display_name = $2, phone_e164 = $3, email = sqlc.narg(email), email_verified_at = CASE WHEN email IS NOT DISTINCT FROM sqlc.narg(email) THEN email_verified_at END WHERE id = $1;

-- name: UpdateOwnerMembership :exec
UPDATE memberships SET display_name = $2, phone_e164 = $3, version = version + 1 WHERE tenant_id = $1 AND user_id = sqlc.arg(user_id)::uuid AND status <> 'revoked';

-- name: ListArticles :many
SELECT id, slug, title, summary, topic, cover, cover_alt, minutes, status, author_id, author_name, published_at, created_at, updated_at, version, deleted_at FROM backoffice.articles ORDER BY updated_at DESC, id LIMIT 2000;

-- name: FindArticle :one
SELECT * FROM backoffice.articles WHERE id = $1;

-- name: InsertArticle :exec
INSERT INTO backoffice.articles (id, slug, title, summary, topic, cover, cover_alt, body, minutes, author_id, author_name) VALUES ($1, $2, $3, $4, $5, sqlc.narg(cover), $6, $7, $8, $9, $10);

-- name: UpdateArticle :execrows
UPDATE backoffice.articles SET slug = $2, title = $3, summary = $4, topic = $5, cover = sqlc.narg(cover), cover_alt = $6, body = $7, minutes = $8, version = version + 1, updated_at = now() WHERE id = $1 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: MoveArticle :exec
UPDATE backoffice.articles SET status = $2, published_at = sqlc.narg(published_at), deleted_at = sqlc.narg(deleted_at), version = version + 1, updated_at = now() WHERE id = $1;

-- name: PurgeArticle :exec
DELETE FROM backoffice.articles WHERE id = $1 AND deleted_at IS NOT NULL;

-- name: InsertImage :one
INSERT INTO backoffice.images (jpeg, width, height, member_id) VALUES ($1, $2, $3, $4) RETURNING id;

-- name: FindImage :one
-- Dipakai juga oleh server pelanggan, yang cuma bisa membaca gambar di artikel terbit.
SELECT jpeg FROM backoffice.images WHERE id = $1;

-- name: PublicArticles :many
-- Server pelanggan. Yang belum terbit tidak terlihat dari akun databasenya.
SELECT slug, title, summary, topic, cover, cover_alt, minutes, author_name, published_at FROM backoffice.articles WHERE status = 'terbit' AND published_at <= now() AND deleted_at IS NULL
  AND (sqlc.arg(topic)::text = '' OR topic = sqlc.arg(topic)) ORDER BY published_at DESC, id LIMIT sqlc.arg(size) OFFSET sqlc.arg(skip);

-- name: PublicArticle :one
SELECT slug, title, summary, topic, cover, cover_alt, minutes, author_name, published_at, updated_at, body FROM backoffice.articles WHERE slug = $1 AND status = 'terbit' AND published_at <= now() AND deleted_at IS NULL;

-- name: InsertSample :exec
-- Semua program yang jalan mencatat keadaannya.
INSERT INTO backoffice.samples (server, data) VALUES ($1, $2) ON CONFLICT DO NOTHING;

-- name: ListSamples :many
SELECT at, server, data FROM backoffice.samples WHERE at > now() - interval '24 hours' ORDER BY at;

-- name: InsertBackup :one
INSERT INTO backoffice.backups (auto, member_name) VALUES ($1, $2) RETURNING *;

-- name: FinishBackup :exec
UPDATE backoffice.backups SET finished_at = now(), status = $2, file = $3, bytes = $4, rows = $5, tables = $6, digest = $7, problem = $8 WHERE id = $1;

-- name: FindBackup :one
SELECT * FROM backoffice.backups WHERE id = $1;

-- name: BackupChecked :exec
UPDATE backoffice.backups SET checked_at = now(), problem = $2 WHERE id = $1;

-- name: BackupDropped :exec
UPDATE backoffice.backups SET status = 'dihapus' WHERE id = $1;

-- name: BackupOutside :exec
UPDATE backoffice.backups SET outside_tried_at = now(), outside_problem = sqlc.arg(problem), outside_at = CASE WHEN sqlc.arg(problem)::text = '' THEN now() END WHERE id = $1 AND outside_at IS NULL;

-- name: ListBackups :many
SELECT * FROM backoffice.backups ORDER BY started_at DESC LIMIT 200;

-- name: InsertUpkeep :one
INSERT INTO backoffice.upkeep (auto, member_name, ms, result) VALUES ($1, $2, $3, $4) RETURNING *;

-- name: ListUpkeep :many
SELECT * FROM backoffice.upkeep ORDER BY at DESC LIMIT 100;

-- name: SweepSessions :execrows
DELETE FROM identity.sessions WHERE expires_at < now() - interval '7 days' OR revoked_at < now() - interval '30 days' OR last_seen_at < now() - interval '100 days';

-- name: SweepAppSessions :execrows
DELETE FROM identity.app_sessions WHERE expires_at < now() - interval '7 days' OR revoked_at < now() - interval '30 days';

-- name: SweepAttempts :execrows
DELETE FROM identity.login_attempts WHERE attempted_at < now() - interval '30 days';

-- name: SweepCodes :execrows
WITH wa AS (DELETE FROM identity.wa_codes WHERE wa_codes.expires_at < now() - interval '7 days'),
  helps AS (DELETE FROM identity.recovery_helps WHERE recovery_helps.ends_at < now() - interval '90 days')
DELETE FROM identity.email_codes WHERE email_codes.expires_at < now() - interval '1 day';

-- name: SweepTeamSessions :execrows
DELETE FROM backoffice.sessions WHERE expires_at < now() - interval '30 days';

-- name: SweepTeamAttempts :execrows
DELETE FROM backoffice.attempts WHERE attempted_at < now() - interval '30 days';

-- name: SweepSamples :execrows
DELETE FROM backoffice.samples WHERE at < now() - interval '8 days';

-- name: SweepImages :execrows
-- Gambar yang tidak dipakai artikel atau poster mana pun, termasuk yang di Sampah.
DELETE FROM backoffice.images i WHERE i.created_at < now() - interval '2 days' AND NOT EXISTS (SELECT 1 FROM backoffice.articles a WHERE a.cover = i.id OR jsonb_path_exists(a.body, '$.**.src ? (@ == $id)', jsonb_build_object('id', i.id::text)))
  AND NOT EXISTS (SELECT 1 FROM backoffice.documents d WHERE d.collection = 'poster' AND d.body ->> 'gambar' = i.id::text);

-- name: SweepPhotos :execrows
DELETE FROM attendance_photos WHERE expires_at <= now();

-- name: SweepKeys :execrows
DELETE FROM idempotency_keys WHERE created_at < now() - interval '60 days';

-- name: SweepMail :execrows
-- Kode di surat yang seminggu tidak terkirim sudah lama mati, jadi mengirimnya cuma membingungkan.
DELETE FROM identity.mail_outbox WHERE sent_at < now() - interval '30 days' OR failed_at < now() - interval '30 days' OR (sent_at IS NULL AND created_at < now() - interval '7 days');

-- name: SweepLetters :execrows
DELETE FROM backoffice.letters WHERE done_at < now() - interval '180 days';

-- name: SweepTraces :execrows
-- Catatan teknis: kejadian keamanan akun dan perawatan server.
WITH care AS (DELETE FROM backoffice.upkeep WHERE upkeep.at < now() - interval '60 days')
DELETE FROM identity.security_events WHERE security_events.occurred_at < now() - interval '60 days';

-- name: InsertLetter :exec
INSERT INTO backoffice.letters (id, topic, sealed) VALUES ($1, $2, $3);

-- name: ListLetters :many
SELECT * FROM backoffice.letters WHERE (sqlc.narg(id)::uuid IS NULL OR id = sqlc.narg(id)::uuid) ORDER BY done_at IS NOT NULL, created_at DESC LIMIT 300;

-- name: SettleLetter :execrows
UPDATE backoffice.letters SET done_at = CASE WHEN sqlc.arg(done)::boolean THEN now() END, done_by = CASE WHEN sqlc.arg(done)::boolean THEN sqlc.arg(by_name)::text END WHERE id = $1 AND (done_at IS NULL) = sqlc.arg(done)::boolean;

-- name: WaitingMail :one
SELECT count(*) AS waiting, coalesce(min(created_at), now())::timestamptz AS oldest FROM identity.mail_outbox WHERE sent_at IS NULL AND failed_at IS NULL AND expires_at > now();

-- name: LastUpkeep :one
SELECT (max(at) IS NOT NULL)::boolean AS any, coalesce(max(at), 'epoch')::timestamptz AS at FROM backoffice.upkeep WHERE auto;

-- name: StopBrokenBackups :exec
-- Dipanggil waktu server admin menyala. Yang masih jalan berarti terputus di tengah.
UPDATE backoffice.backups SET status = 'gagal', finished_at = now(), problem = 'Terputus sebelum selesai.' WHERE status = 'jalan';

-- name: UpkeepClosed :one
SELECT upkeep_closed();

-- name: DatabaseFacts :one
SELECT f.version::text AS version, f.size::bigint AS size, f.conns::integer AS conns, f.conn_limit::integer AS conn_limit FROM database_facts() f;

-- name: DatabaseTables :many
SELECT t.name::text AS name, t.size::bigint AS size, t.row_count::bigint AS row_count FROM database_tables() t;

-- name: ListCosts :many
SELECT * FROM backoffice.costs ORDER BY id;

-- name: InsertCost :exec
INSERT INTO backoffice.costs (kind, item, amount, note, from_start, member_id, member_name) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: PriceInUse :one
-- Ada yang masih memakainya, termasuk yang sudah bayar buat nanti.
SELECT (EXISTS (SELECT 1 FROM subscriptions s JOIN plan_versions p ON p.id = s.plan_version_id WHERE sqlc.arg(kind)::text = 'plan' AND p.plan = sqlc.arg(item)::text AND s.replaced_at IS NULL AND s.end_at > now())
  OR EXISTS (SELECT 1 FROM addon_grants g JOIN addon_periods x ON x.tenant_id = g.tenant_id AND x.grant_id = g.id WHERE sqlc.arg(kind)::text = 'addon' AND g.sku = sqlc.arg(item)::text AND x.revoked_at IS NULL AND (x.end_at IS NULL OR x.end_at > now())))::boolean;

-- name: SavePriceNotice :exec
INSERT INTO price_notices (kind, item, price_1, price_6, price_12, starts_at, announced_at) VALUES ($1, $2, $3, sqlc.narg(price_6), sqlc.narg(price_12), $4, $5)
ON CONFLICT (kind, item) DO UPDATE SET price_1 = excluded.price_1, price_6 = excluded.price_6, price_12 = excluded.price_12, starts_at = excluded.starts_at, announced_at = excluded.announced_at;

-- name: DropPriceNotice :execrows
DELETE FROM price_notices WHERE kind = $1 AND item = $2;

-- name: ListPriceNotices :many
SELECT * FROM price_notices ORDER BY kind, item;

-- name: ListSpendings :many
SELECT * FROM backoffice.expenses ORDER BY spent_on DESC, at DESC, id;

-- name: InsertSpending :execrows
-- Nomornya dari layar, jadi tombol yang kepencet dua kali cuma mencatat satu.
INSERT INTO backoffice.expenses (id, spent_on, kind, name, amount, note, monthly, member_id, member_name) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING;

-- name: StopSpending :execrows
UPDATE backoffice.expenses SET last_on = $2 WHERE id = $1 AND monthly AND last_on IS NULL AND cancelled_at IS NULL;

-- name: CancelSpending :execrows
UPDATE backoffice.expenses SET cancelled_at = now(), cancelled_by = $2, cancel_reason = $3 WHERE id = $1 AND cancelled_at IS NULL;

-- name: ListAlerts :many
SELECT * FROM backoffice.alerts ORDER BY since, id FOR UPDATE;

-- name: OpenAlerts :many
SELECT id, title, note FROM backoffice.alerts WHERE cleared_at IS NULL AND since <= sqlc.arg(before)::timestamptz ORDER BY since, id;

-- name: SaveAlert :exec
INSERT INTO backoffice.alerts (id, title, note, since, told_at, next_at, cleared_at, owes_end) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (id) DO UPDATE SET title = excluded.title, note = excluded.note, since = excluded.since, told_at = excluded.told_at, next_at = excluded.next_at, cleared_at = excluded.cleared_at, owes_end = excluded.owes_end;

-- name: CountAlertLetters :one
SELECT count(*) FILTER (WHERE at > sqlc.arg(day)::timestamptz) AS day, (count(*) FILTER (WHERE at > sqlc.arg(gap)::timestamptz) > 0)::boolean AS just FROM backoffice.alert_letters;

-- name: InsertAlertLetter :exec
INSERT INTO backoffice.alert_letters (id, at) VALUES ($1, $2);

-- name: SweepAlertLetters :exec
DELETE FROM backoffice.alert_letters WHERE at < $1;

-- name: AlertReaders :many
SELECT email FROM backoffice.members WHERE role_id = 'utama' AND active AND ready_at IS NOT NULL AND deleted_at IS NULL ORDER BY created_at, id LIMIT 3;

-- name: DropAlertLetter :exec
DELETE FROM backoffice.alert_letters WHERE id = $1;

-- name: PushTally :one
-- Yang macet: sudah gagal tiga kali dan belum juga sampai, atau keburu basi karena itu dalam sejam terakhir.
SELECT count(*) FILTER (WHERE state = 'waiting') AS waiting,
  count(*) FILTER (WHERE attempts > 3 AND (state = 'waiting' OR state = 'dropped' AND why = 'basi' AND done_at > now() - interval '1 hour')) AS stuck,
  count(*) FILTER (WHERE state = 'sent' AND done_at > now() - interval '1 day') AS sent
FROM identity.push_outbox;
