-- name: BillingClock :one
-- Jam database, supaya masa yang mulai sekarang langsung terbaca.
SELECT now()::timestamptz;

-- name: ListAddonVersions :many
SELECT id, sku, name, billing, price, scope, unit, pack, needs, status, on_sale, participants, plans, templates, quota, most, refund_days FROM addon_versions WHERE is_current ORDER BY sku;

-- name: ListGrants :many
SELECT g.id, g.sku, g.business_id, g.outlet_id, g.quantity, g.many, g.bought_at, g.anchor_day, g.remind, (g.held_at IS NOT NULL)::boolean AS held,
  count(p.invoice_id)::integer AS periods, coalesce(max(p.end_at), 'epoch')::timestamptz AS end_at,
  coalesce(max(p.pack) FILTER (WHERE p.start_at <= now() AND (p.end_at IS NULL OR p.end_at > now())), 1)::integer AS pack
FROM addon_grants g LEFT JOIN addon_periods p ON p.tenant_id = g.tenant_id AND p.grant_id = g.id AND p.revoked_at IS NULL
WHERE g.tenant_id = $1 AND (g.business_id IS NULL OR g.business_id = sqlc.arg(business_id)::uuid)
GROUP BY g.tenant_id, g.id ORDER BY g.bought_at DESC, g.id;

-- name: ListWallets :many
SELECT sku, balance FROM credit_wallets WHERE tenant_id = $1 AND business_id = $2 ORDER BY sku;

-- name: BillingZone :one
SELECT timezone FROM outlets WHERE tenant_id = $1 AND business_id = $2 ORDER BY created_at, id LIMIT 1;

-- name: InsertInvoice :exec
INSERT INTO billing_invoices (tenant_id, id, business_id, number, order_ref, lane, kind, request, lines, total, basis_id, created_by, created_at, expires_at, terms)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15);

-- name: InsertOrderRef :exec
INSERT INTO billing_order_refs (order_ref, tenant_id, invoice_id) VALUES ($1, $2, $3);

-- name: FindBillingRef :one
SELECT tenant_id, invoice_id, coalesce(provider, '')::text AS provider, fee, cost FROM billing_order_refs WHERE order_ref = $1;

-- name: SimulatedBills :one
SELECT EXISTS (SELECT 1 FROM billing_order_refs WHERE provider = 'fake')::boolean;

-- name: OpenOrderRef :execrows
-- Dicatat sebelum penyedia bayar dihubungi. Nomor yang sudah punya penyedia tidak dipakai lagi.
UPDATE billing_order_refs SET provider = sqlc.arg(provider)::text, cost = sqlc.arg(cost)::rupiah, opened_at = now(), next_check = CASE WHEN sqlc.arg(watched)::boolean THEN now() + interval '1 minute' END
WHERE order_ref = sqlc.arg(order_ref) AND provider IS NULL;

-- name: ClaimChecks :many
-- Makin lama tagihannya, makin jarang ditanya: dari tiap menit sampai tiap setengah jam. Berhenti dua hari sesudah dibuka, karena halamannya paling lama sehari.
-- SKIP LOCKED: dua server yang jalan bersamaan tidak menanyakan nomor yang sama.
UPDATE billing_order_refs SET asked_at = now(), next_check = CASE WHEN opened_at > now() - interval '2 days' THEN now() + greatest(interval '1 minute', least(interval '30 minutes', (now() - opened_at) / 5)) END
WHERE order_ref IN (SELECT r.order_ref FROM billing_order_refs r WHERE r.next_check <= now() AND r.provider = ANY(sqlc.arg(providers)::text[]) ORDER BY r.next_check LIMIT 20 FOR UPDATE SKIP LOCKED)
RETURNING order_ref, coalesce(provider, '')::text AS provider;

-- name: ClaimInvoiceChecks :many
-- Waktu orangnya lagi menunggu di layar, paling sering tiap sepuluh detik.
UPDATE billing_order_refs SET asked_at = now() WHERE tenant_id = $1 AND invoice_id = $2 AND next_check IS NOT NULL AND (asked_at IS NULL OR asked_at < now() - interval '10 seconds')
RETURNING order_ref, coalesce(provider, '')::text AS provider;

-- name: StopCheck :exec
UPDATE billing_order_refs SET next_check = NULL WHERE order_ref = $1;

-- name: WatchedRefs :many
-- Nomor yang mungkin masih bisa dibayar, buat ditutup di penyedianya.
SELECT order_ref, coalesce(provider, '')::text AS provider FROM billing_order_refs WHERE tenant_id = $1 AND invoice_id = $2 AND next_check IS NOT NULL;

-- name: SetPaidPage :exec
-- Yang dibayar bisa halaman yang lebih lama. Biaya yang dicatat harus biaya halaman itu.
UPDATE billing_invoices SET pay_ref = sqlc.arg(pay_ref), pay_fee = sqlc.arg(pay_fee) WHERE tenant_id = $1 AND id = $2;

-- name: ListInvoices :many
SELECT * FROM billing_invoices WHERE tenant_id = $1 AND (business_id = $2 OR lane = 'plan') ORDER BY created_at DESC, id LIMIT 200;

-- name: FindInvoice :one
SELECT * FROM billing_invoices WHERE tenant_id = $1 AND id = $2;

-- name: FindOpenInvoice :one
SELECT * FROM billing_invoices WHERE tenant_id = $1 AND lane = $2 AND status IN ('pending', 'review');

-- name: HasNewerInvoice :one
-- Tagihan yang ditolak masih bisa dibayar pakai cara lain, asal belum ada penggantinya.
SELECT EXISTS (SELECT 1 FROM billing_invoices n JOIN billing_invoices o ON o.tenant_id = n.tenant_id AND o.lane = n.lane AND o.id <> n.id
  WHERE o.tenant_id = $1 AND o.id = $2 AND n.created_at >= o.created_at AND n.status IN ('pending', 'review', 'paid'));

-- name: MoveInvoice :execrows
UPDATE billing_invoices SET status = sqlc.arg(status), method = coalesce(sqlc.narg(method), method), paid_at = coalesce(paid_at, sqlc.narg(paid_at))
WHERE tenant_id = $1 AND id = $2 AND status = sqlc.arg(old_status);

-- name: SettleInvoice :execrows
-- Terpasang, atau ditahan supaya diperiksa tim.
UPDATE billing_invoices SET applied_at = sqlc.narg(applied_at), held_reason = sqlc.narg(held_reason) WHERE tenant_id = $1 AND id = $2 AND applied_at IS NULL;

-- name: DisputeInvoice :exec
UPDATE billing_invoices SET disputed_at = $3 WHERE tenant_id = $1 AND id = $2;

-- name: OpenPayPage :execrows
-- Nomornya dicatat sebelum penyedia bayar dihubungi, jadi kabar secepat apa pun selalu ketemu tagihannya.
-- Nomor lamanya harus masih sama. Dari dua ketukan bersamaan cuma satu yang boleh membuka kode.
UPDATE billing_invoices SET pay_ref = sqlc.arg(pay_ref), pay_url = NULL, pay_code = NULL, pay_until = NULL WHERE tenant_id = $1 AND id = $2 AND status = 'pending' AND pay_ref IS NOT DISTINCT FROM sqlc.narg(old_ref);

-- name: OrderRefOpening :one
SELECT coalesce(opened_at > now() - interval '5 seconds', false)::boolean AS opening FROM billing_order_refs WHERE order_ref = $1;

-- name: SetPayPage :execrows
UPDATE billing_invoices SET pay_url = sqlc.arg(pay_url), pay_fee = sqlc.arg(pay_fee), pay_code = sqlc.narg(pay_code), pay_until = sqlc.arg(pay_until) WHERE tenant_id = $1 AND id = $2 AND pay_ref = sqlc.arg(pay_ref);

-- name: ClosePayPage :exec
-- Halamannya habis atau gagal. Tagihannya tetap menunggu, jadi nanti dibukakan halaman baru.
UPDATE billing_invoices SET pay_url = NULL, pay_code = NULL, pay_until = NULL WHERE tenant_id = $1 AND id = $2 AND pay_ref = sqlc.arg(pay_ref) AND status = 'pending';

-- name: PaidThrough :one
-- Uang yang sudah masuk lewat nomor ini. Kabar kedua buat nomor yang sama bukan uang baru.
SELECT EXISTS (SELECT 1 FROM billing_events WHERE invoice_id = $1 AND provider = $2 AND order_ref = $3 AND status = 'paid' AND outcome IN ('accepted', 'extra'));

-- name: CostNoted :one
SELECT EXISTS (SELECT 1 FROM billing_events WHERE provider = $1 AND order_ref = $2 AND cost > 0);

-- name: RefundRoom :one
-- extra adalah uang yang kebayar dobel, back yang sudah dibalikin atau lagi diproses.
SELECT coalesce((SELECT sum(e.amount) FROM billing_events e WHERE e.invoice_id = sqlc.arg(invoice_id)::uuid AND e.outcome = 'extra'), 0)::rupiah AS extra,
  coalesce((SELECT sum(r.amount) FROM billing_refunds r WHERE r.tenant_id = sqlc.arg(tenant_id)::uuid AND r.invoice_id = sqlc.arg(invoice_id)::uuid AND r.status <> 'cancelled'), 0)::rupiah AS back;

-- name: InsertRefund :exec
INSERT INTO billing_refunds (tenant_id, id, invoice_id, amount, whole, reason, status, method, proof, team_name, sent_by, sent_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, sqlc.narg(sent_by), sqlc.narg(sent_at));

-- name: FindRefund :one
SELECT * FROM billing_refunds WHERE tenant_id = $1 AND id = $2;

-- name: MoveRefund :execrows
UPDATE billing_refunds SET status = sqlc.arg(status), method = $3, proof = $4, sent_by = sqlc.narg(sent_by), sent_at = sqlc.narg(sent_at)
WHERE tenant_id = $1 AND id = $2 AND status = sqlc.arg(old_status);

-- name: ListRefunds :many
-- Buat pelanggannya: tanpa alasan tim dan nama petugasnya.
SELECT invoice_id, amount, status, method, proof, created_at, sent_at FROM billing_refunds WHERE tenant_id = $1 AND invoice_id = ANY(sqlc.arg(invoices)::uuid[]) AND status <> 'cancelled' ORDER BY created_at, id;

-- name: WasRefunded :one
SELECT EXISTS (SELECT 1 FROM billing_events WHERE invoice_id = $1 AND status IN ('refunded', 'disputed'));

-- name: InsertBillingEvent :execrows
INSERT INTO billing_events (provider, fingerprint, order_ref, invoice_id, provider_status, status, amount, outcome, team_name, note, cost, cost_exact) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, sqlc.narg(team_name), sqlc.arg(note), sqlc.arg(cost), sqlc.arg(cost_exact))
ON CONFLICT (provider, fingerprint) DO NOTHING;

-- name: InsertPeriod :exec
INSERT INTO subscriptions (tenant_id, id, plan_version_id, kind, start_at, end_at, outlet_limit, staff_limit, invoice_id, paid_from, price, anchor_day, offer_id)
VALUES ($1, $2, $3, 'paid', $4, $5, $6, $7, $8, $9, $10, $11, $12);

-- name: ReplacePeriods :execrows
UPDATE subscriptions SET replaced_at = sqlc.arg(at), replaced_by = sqlc.arg(invoice_id) WHERE tenant_id = $1 AND id = ANY(sqlc.arg(ids)::uuid[]) AND kind = 'paid' AND replaced_at IS NULL;

-- name: PeriodsOfInvoice :many
SELECT id, start_at, end_at, replaced_at FROM subscriptions WHERE tenant_id = $1 AND invoice_id = $2 ORDER BY start_at;

-- name: HasLaterPeriod :one
SELECT EXISTS (SELECT 1 FROM subscriptions WHERE tenant_id = $1 AND invoice_id <> sqlc.arg(invoice_id)::uuid AND replaced_at IS NULL AND start_at > sqlc.arg(start_at));

-- name: LaterPeriods :many
-- Masa lain sesudah yang ini, buat uang balik yang dicatat tim.
SELECT s.id, i.id AS invoice_id, (i.kind = 'gift')::boolean AS gift FROM subscriptions s JOIN billing_invoices i ON i.tenant_id = s.tenant_id AND i.id = s.invoice_id
WHERE s.tenant_id = $1 AND i.id <> sqlc.arg(invoice_id)::uuid AND s.replaced_at IS NULL AND s.start_at >= sqlc.arg(start_at);

-- name: LaterAddonPeriods :many
SELECT DISTINCT i.id AS invoice_id, (i.kind = 'gift')::boolean AS gift FROM addon_periods m JOIN addon_periods p ON p.tenant_id = m.tenant_id AND p.grant_id = m.grant_id AND p.invoice_id <> m.invoice_id AND p.start_at > m.start_at AND p.revoked_at IS NULL
  JOIN billing_invoices i ON i.tenant_id = p.tenant_id AND i.id = p.invoice_id
WHERE m.tenant_id = $1 AND m.invoice_id = $2 AND m.revoked_at IS NULL;

-- name: RestorePeriods :exec
-- Uang yang membuka masa baru sudah dikembalikan, jadi masa lamanya jalan lagi.
UPDATE subscriptions SET replaced_at = NULL, replaced_by = NULL WHERE tenant_id = $1 AND replaced_by = sqlc.arg(invoice_id) AND invoice_id <> sqlc.arg(invoice_id);

-- name: SetTrialPlan :execrows
UPDATE subscriptions SET plan_version_id = $2 WHERE tenant_id = $1 AND kind = 'trial';

-- name: InsertGrant :exec
INSERT INTO addon_grants (tenant_id, id, sku, business_id, outlet_id, quantity, many, bought_at, anchor_day, remind) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: UpdateGrant :execrows
UPDATE addon_grants SET bought_at = $3, anchor_day = $4, remind = $5 WHERE tenant_id = $1 AND id = $2;

-- name: SetGrantRemind :execrows
UPDATE addon_grants SET remind = $3 WHERE tenant_id = $1 AND id = $2;

-- name: InsertAddonPeriod :exec
INSERT INTO addon_periods (tenant_id, grant_id, invoice_id, start_at, end_at, pack) VALUES ($1, $2, $3, $4, $5, $6);

-- name: HasLaterAddonPeriod :one
SELECT EXISTS (SELECT 1 FROM addon_periods m JOIN addon_periods p ON p.tenant_id = m.tenant_id AND p.grant_id = m.grant_id AND p.invoice_id <> m.invoice_id AND p.start_at > m.start_at AND p.revoked_at IS NULL
  WHERE m.tenant_id = $1 AND m.invoice_id = $2 AND m.revoked_at IS NULL);

-- name: RevokeAddonPeriods :execrows
UPDATE addon_periods SET revoked_at = $3 WHERE tenant_id = $1 AND invoice_id = $2 AND revoked_at IS NULL;

-- name: AddCredit :exec
INSERT INTO credit_wallets (tenant_id, business_id, sku, balance) VALUES ($1, $2, $3, $4)
ON CONFLICT (tenant_id, business_id, sku) DO UPDATE SET balance = credit_wallets.balance + excluded.balance;

-- name: LockWallet :one
SELECT balance FROM credit_wallets WHERE tenant_id = $1 AND business_id = $2 AND sku = $3 FOR UPDATE;

-- name: TakeCredit :execrows
UPDATE credit_wallets SET balance = balance - sqlc.arg(amount)::integer WHERE tenant_id = $1 AND business_id = $2 AND sku = $3 AND balance >= sqlc.arg(amount)::integer;

-- name: InsertCreditEntry :execrows
INSERT INTO credit_entries (tenant_id, business_id, sku, operation, delta, invoice_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING;

-- name: CreditsOfInvoice :many
SELECT e.business_id, e.sku, e.delta, w.balance FROM credit_entries e JOIN credit_wallets w ON w.tenant_id = e.tenant_id AND w.business_id = e.business_id AND w.sku = e.sku
WHERE e.tenant_id = $1 AND e.invoice_id = sqlc.arg(invoice_id)::uuid AND e.delta > 0;

-- name: FindOffer :one
SELECT * FROM custom_offers WHERE tenant_id = $1 AND ticket_id = $2;

-- name: SetOfferStatus :execrows
UPDATE custom_offers SET status = sqlc.arg(status) WHERE tenant_id = $1 AND ticket_id = $2 AND status = sqlc.arg(old_status);

-- name: AnswerOffer :execrows
UPDATE custom_offers SET status = sqlc.arg(status), answered_at = now() WHERE tenant_id = $1 AND ticket_id = $2 AND status = 'offered' AND (expires_at IS NULL OR expires_at > now());

-- name: HoldDeposit :execrows
-- Uang bulan pertamanya masuk, jadi modulnya mulai dibikin.
UPDATE custom_offers SET status = 'building', deposit_invoice = $3 WHERE tenant_id = $1 AND ticket_id = $2 AND status = 'awaiting';

-- name: FailOffer :execrows
-- Uang titipannya balik semua, jadi modulnya nggak dilanjutin.
UPDATE custom_offers SET status = 'failed' WHERE tenant_id = $1 AND deposit_invoice = $2 AND status IN ('building', 'trying');
