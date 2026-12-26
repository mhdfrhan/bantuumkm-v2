-- name: FindDocumentSettings :one
SELECT terms, signer, version FROM document_settings WHERE tenant_id = $1 AND business_id = $2;

-- name: SaveDocumentSettings :execrows
INSERT INTO document_settings (tenant_id, business_id, terms, signer) VALUES ($1, $2, $3, $4)
ON CONFLICT (tenant_id, business_id) DO UPDATE SET terms = excluded.terms, signer = excluded.signer, version = document_settings.version + 1 WHERE document_settings.version = sqlc.arg(expected_version)::integer;

-- name: NextDocumentNumber :one
INSERT INTO document_counters (tenant_id, business_id, kind, last_number) VALUES ($1, $2, $3, 1)
ON CONFLICT (tenant_id, business_id, kind) DO UPDATE SET last_number = document_counters.last_number + 1 RETURNING last_number;

-- name: InsertDocument :one
INSERT INTO order_documents (tenant_id, business_id, outlet_id, id, order_id, kind, number, revision, sealed_content, total, valid_until, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING created_at;

-- name: ListDocuments :many
SELECT d.id, d.kind, d.number, d.revision, d.sealed_content, d.total, d.valid_until, d.created_at, d.accepted_at, m.display_name AS maker,
  EXISTS (SELECT 1 FROM identity.receipt_links l WHERE l.tenant_id = d.tenant_id AND l.document_id = d.id AND l.revoked_at IS NULL) AS shared
FROM order_documents d JOIN memberships m ON m.tenant_id = d.tenant_id AND m.id = d.created_by
WHERE d.tenant_id = $1 AND d.order_id = $2 AND d.sealed_content IS NOT NULL ORDER BY d.kind, d.revision DESC;

-- name: FindPublicDocument :one
SELECT d.id, d.business_id, d.outlet_id, d.order_id, d.kind, d.number, d.revision, d.sealed_content, d.total, d.valid_until, d.created_at, d.accepted_at, u.timezone,
  (o.cancelled_at IS NOT NULL)::boolean AS cancelled,
  (d.revision = (SELECT max(x.revision) FROM order_documents x WHERE x.tenant_id = d.tenant_id AND x.order_id = d.order_id AND x.kind = d.kind))::boolean AS latest,
  coalesce(d.valid_until < (now() AT TIME ZONE u.timezone)::date, false)::boolean AS expired
FROM order_documents d JOIN orders o ON o.tenant_id = d.tenant_id AND o.id = d.order_id JOIN outlets u ON u.tenant_id = d.tenant_id AND u.id = d.outlet_id JOIN businesses b ON b.tenant_id = d.tenant_id AND b.id = d.business_id
WHERE d.tenant_id = $1 AND d.id = $2 AND d.sealed_content IS NOT NULL AND o.deleted_at IS NULL AND b.status = 'active';

-- name: AcceptDocument :execrows
UPDATE order_documents SET accepted_at = now() WHERE tenant_id = $1 AND id = $2 AND kind = 'quote' AND accepted_at IS NULL;

-- name: ClearDocuments :exec
UPDATE order_documents SET sealed_content = NULL WHERE tenant_id = $1 AND order_id = $2;
