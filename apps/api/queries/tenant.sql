-- name: InsertTenant :exec
INSERT INTO tenants (id, name) VALUES ($1, $2);

-- name: InsertBusiness :exec
INSERT INTO businesses (tenant_id, id, name, template_id) VALUES ($1, $2, $3, $4);

-- name: InsertOutlet :exec
INSERT INTO outlets (tenant_id, business_id, id, name, timezone) VALUES ($1, $2, $3, $4, $5);

-- name: InsertTemplateRequest :exec
INSERT INTO template_requests (tenant_id, business_id, suggested_name, story, group_id) VALUES ($1, $2, $3, $4, $5);

-- name: ListReleasedTemplates :many
SELECT id, group_id, name, status FROM business_templates WHERE status IN ('pilot', 'public') ORDER BY group_id, name;

-- name: FindBusiness :one
SELECT b.id, b.name, b.template_id, b.receipt_address, b.receipt_phone, b.receipt_footer, b.sales_mode, b.sales_pct, b.containers, b.version, t.group_id, t.status AS template_status
FROM businesses b JOIN business_templates t ON t.id = b.template_id
WHERE b.tenant_id = $1 AND b.id = $2 AND b.status = 'active';

-- name: ListBusinesses :many
SELECT b.id, b.name, b.template_id, b.receipt_address, b.receipt_phone, b.receipt_footer, b.sales_mode, b.sales_pct, b.containers, b.version
FROM businesses b WHERE b.tenant_id = $1 AND b.status = 'active' ORDER BY b.name, b.id;

-- name: UpdateBusiness :execrows
UPDATE businesses SET name = $3, receipt_address = $4, receipt_phone = $5, receipt_footer = $6, version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: ChangeTemplate :execrows
UPDATE businesses SET template_id = $3, version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: ListOutlets :many
SELECT o.business_id, o.id, o.name, o.kind, o.timezone, o.resting_at, o.opens_at, o.closes_at, o.version
FROM outlets o WHERE o.tenant_id = $1 AND o.status = 'active' ORDER BY o.created_at, o.id;

-- name: FindOutlet :one
SELECT b.template_id, t.group_id, g.schema_version, (g.paused_at IS NOT NULL)::boolean AS paused, o.id, o.name, o.kind, o.timezone, o.resting_at, o.opens_at, o.closes_at, o.version
FROM outlets o
JOIN businesses b ON b.tenant_id = o.tenant_id AND b.id = o.business_id
JOIN business_templates t ON t.id = b.template_id
JOIN business_groups g ON g.id = t.group_id
WHERE o.tenant_id = $1 AND o.business_id = $2 AND o.id = $3 AND o.status = 'active' AND b.status = 'active';

-- name: RenameOutlet :one
UPDATE outlets SET name = sqlc.arg(name), version = version + 1
WHERE tenant_id = sqlc.arg(tenant_id) AND business_id = sqlc.arg(business_id) AND id = sqlc.arg(id) AND version = sqlc.arg(expected_version) AND status = 'active'
RETURNING id, name, timezone, version;

-- name: SetOutletSettings :execrows
UPDATE outlets SET timezone = $4, opens_at = $5, closes_at = $6, version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: RestOutlet :execrows
UPDATE outlets SET resting_at = CASE WHEN sqlc.arg(resting)::boolean THEN now() END, version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: ArchiveOutlet :execrows
UPDATE outlets SET status = 'archived', deleted_at = now(), deleted_by = $4, version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: FindDeletedOutlet :one
SELECT id, name FROM outlets WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: RestoreOutlet :execrows
-- Pulih dalam keadaan istirahat, jadi tidak menembus jatah cabang.
UPDATE outlets SET status = 'active', deleted_at = NULL, deleted_by = NULL, resting_at = now(), version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeOutlet :execrows
UPDATE outlets SET name = 'Dihapus', opens_at = NULL, closes_at = NULL, purged_at = now(), version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: CountTrashedStaff :one
SELECT count(*) FROM role_assignments a JOIN memberships m ON m.tenant_id = a.tenant_id AND m.id = a.membership_id
WHERE a.tenant_id = $1 AND (a.role_id = sqlc.arg(id)::uuid OR a.outlet_id = sqlc.arg(id)::uuid) AND m.deleted_at IS NOT NULL AND m.purged_at IS NULL;

-- name: CountOutletStaff :one
SELECT count(*) FROM role_assignments a JOIN memberships m ON m.tenant_id = a.tenant_id AND m.id = a.membership_id
WHERE a.tenant_id = $1 AND a.business_id = sqlc.arg(business_id)::uuid AND a.outlet_id = sqlc.arg(outlet_id)::uuid
  AND m.status <> 'revoked' AND (m.status = 'active' OR sqlc.arg(include_inactive)::boolean);

-- name: ListDevices :many
SELECT outlet_id, id, name, printer_mm, created_at FROM outlet_devices WHERE tenant_id = $1 AND removed_at IS NULL ORDER BY created_at, id;

-- name: InsertDevice :exec
INSERT INTO outlet_devices (tenant_id, business_id, outlet_id, id, name, printer_mm) VALUES ($1, $2, $3, $4, $5, $6);

-- name: UpdateDevice :execrows
UPDATE outlet_devices SET name = $4, printer_mm = $5 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND removed_at IS NULL;

-- name: RemoveDevicesExcept :exec
UPDATE outlet_devices SET removed_at = now() WHERE tenant_id = $1 AND business_id = $2 AND outlet_id = $3 AND removed_at IS NULL AND NOT (id = ANY(sqlc.arg(keep)::uuid[]));

-- name: ListEnabledModules :many
SELECT business_id, module_key FROM enabled_modules WHERE tenant_id = $1 AND enabled ORDER BY business_id, module_key;

-- name: SetModule :exec
INSERT INTO enabled_modules (tenant_id, business_id, module_key, enabled) VALUES ($1, $2, $3, $4)
ON CONFLICT (tenant_id, business_id, module_key) DO UPDATE SET enabled = excluded.enabled, updated_at = now();

-- name: ListPlans :many
SELECT id, plan, name, rank, outlet_limit, staff_limit, features FROM plan_versions WHERE is_current ORDER BY rank;

-- name: FindSubscription :one
-- Masa terakhir yang sudah mulai.
SELECT s.kind, s.start_at, s.end_at, p.plan, p.name, p.rank,
  coalesce(s.outlet_limit, p.outlet_limit)::integer AS outlet_limit, coalesce(s.staff_limit, p.staff_limit)::integer AS staff_limit
FROM subscriptions s JOIN plan_versions p ON p.id = s.plan_version_id
WHERE s.tenant_id = $1 AND s.start_at <= now() ORDER BY s.start_at DESC LIMIT 1;

-- name: InsertTrial :exec
INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at) VALUES ($1, $2, 'trial', now(), now() + interval '14 days');

-- name: CountOpenOutlets :one
SELECT count(*) FROM outlets WHERE tenant_id = $1 AND status = 'active' AND kind = 'branch' AND resting_at IS NULL;

-- name: FindOutletName :one
SELECT name FROM outlets WHERE tenant_id = $1 AND id = $2;
