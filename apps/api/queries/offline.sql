-- name: FindDevice :one
SELECT id, name FROM outlet_devices WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND removed_at IS NULL;

-- name: InsertOfflinePermit :one
INSERT INTO offline_permits (tenant_id, business_id, outlet_id, device_id, shift_id, member_id, key_hash, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7, now() + make_interval(hours => sqlc.arg(hours)::integer))
RETURNING id, issued_at, expires_at;

-- name: FindOfflinePermit :one
SELECT p.id, p.key_hash, p.shift_id, p.member_id, p.issued_at, p.expires_at, (d.removed_at IS NOT NULL)::boolean AS device_removed
FROM offline_permits p JOIN outlet_devices d ON d.tenant_id = p.tenant_id AND d.id = p.device_id
WHERE p.tenant_id = $1 AND p.outlet_id = $2 AND p.id = $3;

-- name: SumOfflinePermit :one
SELECT count(*) AS notes, coalesce(sum(total), 0)::rupiah AS total, coalesce(max(sequence), 0)::integer AS last_sequence,
  coalesce(max(sequence) FILTER (WHERE sequence < sqlc.arg(sequence)::integer), 0)::integer AS previous
FROM offline_sales WHERE tenant_id = $1 AND permit_id = $2;

-- name: FindOfflineSale :one
SELECT f.id, f.permit_id, f.sequence, f.sold_at, f.received_at, f.content, f.content_hash, f.summary, f.total, f.status, f.held_code, f.held_reason, f.decision_note, f.sale_id, s.number, p.member_id, p.shift_id, p.issued_at, p.expires_at
FROM offline_sales f JOIN offline_permits p ON p.tenant_id = f.tenant_id AND p.id = f.permit_id LEFT JOIN sales s ON s.tenant_id = f.tenant_id AND s.id = f.sale_id
WHERE f.tenant_id = $1 AND f.id = $2 AND f.outlet_id = $3;

-- name: OfflineSequenceTaken :one
SELECT EXISTS (SELECT 1 FROM offline_sales WHERE tenant_id = $1 AND (id = $2 OR (permit_id = $3 AND sequence = $4)));

-- name: InsertOfflineSale :exec
INSERT INTO offline_sales (tenant_id, business_id, outlet_id, id, permit_id, sequence, sold_at, sent_by, content, content_hash, summary, total, status, held_code, held_reason, sale_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16);

-- name: ListOfflineReview :many
SELECT f.id, f.sold_at, f.summary, f.total, f.held_reason, p.member_id, m.display_name AS actor
FROM offline_sales f JOIN offline_permits p ON p.tenant_id = f.tenant_id AND p.id = f.permit_id JOIN memberships m ON m.tenant_id = p.tenant_id AND m.id = p.member_id
WHERE f.tenant_id = $1 AND f.outlet_id = $2 AND f.status = 'review' ORDER BY f.sold_at DESC, f.id;

-- name: DecideOfflineSale :execrows
UPDATE offline_sales SET status = $3, sale_id = $4, decided_by = $5, decision_note = $6 WHERE tenant_id = $1 AND id = $2 AND status = 'review';

-- name: FindSoldTwice :one
-- Nota biasa yang nomor kirimnya sama dengan nota tanpa internet ini.
SELECT s.id, s.number, s.total, s.actor_id, s.outlet_id FROM idempotency_keys k JOIN sales s ON s.tenant_id = k.tenant_id AND s.id = (k.result ->> 'ID')::uuid
WHERE k.tenant_id = $1 AND k.operation = 'sale.sell' AND k.key = $2;
