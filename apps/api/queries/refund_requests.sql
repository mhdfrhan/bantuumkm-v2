-- name: AskedBefore :one
-- Yang sudah dijawab tidak diajukan ulang dengan alasan yang sama. Jalannya minta cek ulang.
SELECT EXISTS (SELECT 1 FROM refund_requests WHERE tenant_id = $1 AND invoice_id = $2 AND reason = $3 AND status = 'refused');

-- name: CountRefunds :one
SELECT count(*) FROM billing_refunds WHERE tenant_id = $1 AND status = 'sent';

-- name: FindPayout :one
SELECT * FROM payout_accounts WHERE tenant_id = $1;

-- name: SetPayout :exec
-- Rekening pertama langsung bisa dipakai. Mengganti yang sudah ada menunggu dulu, supaya akun yang kebobolan tidak langsung menguras.
INSERT INTO payout_accounts (tenant_id, bank, last4, sealed, ready_at, changed_by) VALUES ($1, $2, $3, $4, now(), $5)
ON CONFLICT (tenant_id) DO UPDATE SET bank = EXCLUDED.bank, last4 = EXCLUDED.last4, sealed = EXCLUDED.sealed, ready_at = now() + make_interval(hours => sqlc.arg(wait_hours)::integer), changed_by = EXCLUDED.changed_by, changed_at = now();

-- name: InsertRefundRequest :execrows
INSERT INTO refund_requests (tenant_id, id, business_id, invoice_id, by_team, reason, story, target) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (tenant_id, invoice_id) WHERE status IN ('asked', 'checking', 'second') DO NOTHING;

-- name: OpenRefundRequest :one
-- Yang masih jalan buat tagihan ini: belum diputuskan, atau sudah disetujui tapi uangnya belum dikirim.
SELECT q.* FROM refund_requests q LEFT JOIN billing_refunds r ON r.tenant_id = q.tenant_id AND r.id = q.refund_id
WHERE q.tenant_id = $1 AND q.invoice_id = $2 AND (q.status IN ('asked', 'checking', 'second') OR (q.status = 'approved' AND r.status = 'process')) ORDER BY q.created_at DESC LIMIT 1;

-- name: ListRefundRequests :many
SELECT sqlc.embed(q), i.number, i.total, i.lines, i.lane, coalesce(r.status, '')::text AS refund_status, coalesce(r.method, '')::text AS method, coalesce(r.proof, '')::text AS proof, r.sent_at
FROM refund_requests q JOIN billing_invoices i ON i.tenant_id = q.tenant_id AND i.id = q.invoice_id LEFT JOIN billing_refunds r ON r.tenant_id = q.tenant_id AND r.id = q.refund_id
WHERE (sqlc.narg(tenant)::uuid IS NULL OR q.tenant_id = sqlc.narg(tenant)::uuid) AND (sqlc.narg(id)::uuid IS NULL OR q.id = sqlc.narg(id)::uuid)
ORDER BY (q.status IN ('asked', 'checking', 'second') OR (q.status = 'approved' AND r.status = 'process')) DESC, CASE WHEN q.status IN ('asked', 'checking', 'second') THEN q.created_at END, q.created_at DESC, q.id LIMIT 2000;

-- name: StepRefundRequest :execrows
UPDATE refund_requests SET status = $4, target = $5, again = $6, again_note = $7, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = $3;

-- name: TeamStepRefundRequest :execrows
UPDATE refund_requests SET status = $4, target = $12, taken_by = sqlc.narg(taken_by), taken_name = $5, amount = sqlc.narg(amount), fee = $13, keep = $6, answer = $7, decided_by = sqlc.narg(decided_by), decided_name = $8, decided_at = sqlc.narg(decided_at),
  second_by = sqlc.narg(second_by), second_name = $9, alone = $10, refund_id = sqlc.narg(refund_id), sent_to = $11, failed_at = sqlc.narg(failed_at), version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = $3;

-- name: FindRequestOfRefund :one
SELECT * FROM refund_requests WHERE tenant_id = $1 AND refund_id = $2;

-- name: SaveRefundSummary :exec
UPDATE refund_requests SET summary = $3, summary_at = now() WHERE tenant_id = $1 AND id = $2;

-- name: CountRefundSummaries :one
-- Dihitung dari hari Jakarta, sama buat semua anggota tim.
SELECT count(*) FROM refund_requests WHERE summary_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta';

-- name: PaidBefore :one
-- Paket yang pernah dibayar sebelum tagihan ini. Yang dikasih gratis tidak dihitung.
SELECT count(*) FROM billing_invoices WHERE tenant_id = $1 AND id <> sqlc.arg(id) AND kind IN ('plan', 'custom') AND paid_at < sqlc.arg(paid_at)::timestamptz;

-- name: ReceiptDesigns :one
-- Dipakai berarti gayanya, hiasannya, atau logonya sudah diganti.
SELECT count(*) FROM businesses b WHERE b.tenant_id = $1 AND b.id = $2 AND (b.receipt_design <> 'standard' OR b.receipt_identity <> '{"tagline": "", "instagram": "", "tiktok": "", "facebook": "", "website": "", "shape": "soft"}'::jsonb
  OR EXISTS (SELECT 1 FROM business_logos l WHERE l.tenant_id = b.tenant_id AND l.business_id = b.id));

-- name: SetupsOfInvoice :many
SELECT * FROM setup_sessions WHERE tenant_id = $1 AND invoice_id = $2 ORDER BY number;

-- name: FindBalance :one
SELECT coalesce((SELECT amount FROM balances WHERE tenant_id = $1), 0)::rupiah AS amount;

-- name: InsertBalanceEntry :exec
INSERT INTO balance_entries (tenant_id, kind, amount, ref, note) VALUES ($1, $2, $3, $4, $5);

-- name: ListBalanceEntries :many
SELECT kind, amount, note, created_at FROM balance_entries WHERE tenant_id = $1 ORDER BY id DESC LIMIT 200;

-- name: InsertWithdrawal :execrows
INSERT INTO withdrawals (tenant_id, id, amount, bank, last4, sealed, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (tenant_id) WHERE status IN ('asked', 'approved') DO NOTHING;

-- name: ListWithdrawals :many
SELECT * FROM withdrawals WHERE (sqlc.narg(tenant)::uuid IS NULL OR tenant_id = sqlc.narg(tenant)::uuid) AND (sqlc.narg(id)::uuid IS NULL OR id = sqlc.narg(id)::uuid)
ORDER BY (status IN ('asked', 'approved')) DESC, created_at DESC, id LIMIT 1000;

-- name: CancelWithdrawal :execrows
UPDATE withdrawals SET status = 'cancelled', version = version + 1 WHERE tenant_id = $1 AND id = $2 AND status = 'asked';

-- name: TeamStepWithdrawal :execrows
UPDATE withdrawals SET status = $4, decided_by = sqlc.narg(decided_by), decided_name = $5, decided_at = sqlc.narg(decided_at), sent_by = sqlc.narg(sent_by), sent_name = $6, sent_at = sqlc.narg(sent_at), alone = $7, method = $8, proof = $9, answer = $10, version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = $3;

-- name: BalanceTotal :one
SELECT coalesce(sum(amount), 0)::rupiah FROM balances;

-- name: MoneyOwed :one
-- Uang pelanggan yang masih di kami. Selama ada, usahanya tidak bisa dihapus.
SELECT (EXISTS (SELECT 1 FROM balances b WHERE b.tenant_id = $1 AND b.amount > 0) OR EXISTS (SELECT 1 FROM withdrawals w WHERE w.tenant_id = $1 AND w.status IN ('asked', 'approved'))
  OR EXISTS (SELECT 1 FROM refund_requests q WHERE q.tenant_id = $1 AND q.status IN ('asked', 'checking', 'second')) OR EXISTS (SELECT 1 FROM billing_refunds r WHERE r.tenant_id = $1 AND r.status = 'process'))::boolean;

-- name: AddonSpan :one
SELECT coalesce(min(start_at), 'epoch')::timestamptz AS start_at, coalesce(max(end_at), 'epoch')::timestamptz AS end_at FROM addon_periods WHERE tenant_id = $1 AND invoice_id = $2 AND revoked_at IS NULL;

-- name: ListPayouts :many
SELECT tenant_id, bank, last4, ready_at FROM payout_accounts WHERE sqlc.narg(tenant)::uuid IS NULL OR tenant_id = sqlc.narg(tenant)::uuid;

-- name: WaitingRequests :many
SELECT invoice_id, id, status FROM refund_requests WHERE status IN ('asked', 'checking', 'second') AND (sqlc.narg(invoice)::uuid IS NULL OR invoice_id = sqlc.narg(invoice)::uuid);
