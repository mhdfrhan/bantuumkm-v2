-- name: InsertTenant :exec
INSERT INTO tenants (id, name) VALUES ($1, $2);

-- name: InsertBusiness :exec
INSERT INTO businesses (tenant_id, id, name, template_id, receipt_footer, flows) VALUES ($1, $2, $3, $4, $5, sqlc.narg(flows)::text[]);

-- name: InsertOutlet :exec
INSERT INTO outlets (tenant_id, business_id, id, name, timezone) VALUES ($1, $2, $3, $4, $5);

-- name: InsertTemplateRequest :exec
INSERT INTO template_requests (tenant_id, business_id, suggested_name, story, group_id) VALUES ($1, $2, $3, $4, $5);

-- name: ListReleasedTemplates :many
SELECT id, group_id, name, status FROM business_templates WHERE status IN ('pilot', 'public') ORDER BY group_id, name;

-- name: FindBusiness :one
SELECT b.id, b.name, b.template_id, b.receipt_address, b.receipt_phone, b.receipt_footer, b.receipt_design, b.receipt_identity, coalesce((SELECT l.tag FROM business_logos l WHERE l.tenant_id = b.tenant_id AND l.business_id = b.id), '')::text AS logo_tag, b.sales_mode, b.sales_pct, b.containers, b.points_spend, b.points_each, b.points_worth, b.points_min, b.points_months, b.service_rate, b.tax_name, b.tax_rate, b.delivery_on, b.cash_rounding, b.cash_nearest, b.version, t.group_id, t.status AS template_status, b.flows,
  -- Alur cabang yang beda sendiri, dan alur lama yang kerjaannya belum beres.
  ARRAY(SELECT DISTINCT f FROM outlets o, unnest(o.flows) f WHERE o.tenant_id = b.tenant_id AND o.business_id = b.id AND o.status = 'active')::text[] AS outlet_flows,
  ARRAY(SELECT DISTINCT o.flow FROM orders o WHERE o.tenant_id = b.tenant_id AND o.business_id = b.id AND o.flow IS NOT NULL AND o.deleted_at IS NULL AND o.cancelled_at IS NULL AND (o.closed_at IS NULL OR o.paid < o.total))::text[] AS open_flows
FROM businesses b JOIN business_templates t ON t.id = b.template_id
WHERE b.tenant_id = $1 AND b.id = $2 AND b.status = 'active';

-- name: ListBusinesses :many
SELECT b.id, b.name, b.template_id, b.receipt_address, b.receipt_phone, b.receipt_footer, b.receipt_design, b.sales_mode, b.sales_pct, b.containers, b.version, b.flows
FROM businesses b WHERE b.tenant_id = $1 AND b.status = 'active' ORDER BY b.name, b.id;

-- name: UpdateBusiness :execrows
UPDATE businesses SET name = $3, receipt_address = $4, receipt_phone = $5, receipt_footer = $6, receipt_design = coalesce(sqlc.narg(receipt_design)::text, receipt_design), receipt_identity = coalesce(sqlc.narg(receipt_identity)::jsonb, receipt_identity), version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: SaveLogo :exec
INSERT INTO business_logos (tenant_id, business_id, jpeg, tag) VALUES ($1, $2, $3, $4)
ON CONFLICT (tenant_id, business_id) DO UPDATE SET jpeg = excluded.jpeg, tag = excluded.tag, updated_at = now();

-- name: DropLogo :execrows
DELETE FROM business_logos WHERE tenant_id = $1 AND business_id = $2;

-- name: FindLogo :one
SELECT jpeg FROM business_logos WHERE tenant_id = $1 AND business_id = $2;

-- name: ChangeTemplate :execrows
UPDATE businesses SET template_id = $3, flows = sqlc.narg(flows)::text[], version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: SetBusinessFlows :execrows
UPDATE businesses SET flows = sqlc.arg(flows)::text[], version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: SetOutletFlows :execrows
UPDATE outlets SET flows = sqlc.narg(flows)::text[], version = version + 1
WHERE tenant_id = $1 AND business_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND status = 'active';

-- name: ClearOutletFlows :exec
UPDATE outlets SET flows = NULL, version = version + 1 WHERE tenant_id = $1 AND business_id = $2 AND flows IS NOT NULL;

-- name: ListOutlets :many
SELECT o.business_id, o.id, o.name, o.kind, o.timezone, o.resting_at, o.opens_at, o.closes_at, o.version, o.flows
FROM outlets o WHERE o.tenant_id = $1 AND o.status = 'active' ORDER BY o.created_at, o.id;

-- name: FindOutlet :one
SELECT b.template_id, t.group_id, g.schema_version, (g.paused_at IS NOT NULL)::boolean AS paused, o.id, o.name, o.kind, o.timezone, o.resting_at, o.opens_at, o.closes_at, o.version, o.flows,
  -- Cabang buka yang lebih dulu ditambahkan, dipakai waktu jatah paketnya menyusut.
  (SELECT count(*) FROM outlets x WHERE x.tenant_id = o.tenant_id AND x.status = 'active' AND x.kind = 'branch' AND x.resting_at IS NULL AND (x.created_at, x.id) < (o.created_at, o.id)) AS ahead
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
SELECT id, plan, name, rank, outlet_limit, staff_limit, features, price_1, price_6, price_12, on_sale FROM plan_versions WHERE is_current ORDER BY rank;

-- name: ListPeriods :many
-- Masa yang berlaku sekarang, lalu masa berikutnya yang sudah dibayar.
SELECT s.id, s.kind, s.start_at, s.end_at, s.paid_from, s.price, s.anchor_day, s.offer_id, s.invoice_id, p.plan, p.name, p.rank, p.features,
  coalesce(s.outlet_limit, p.outlet_limit)::integer AS outlet_limit, coalesce(s.staff_limit, p.staff_limit)::integer AS staff_limit
FROM subscriptions s JOIN plan_versions p ON p.id = s.plan_version_id
WHERE s.tenant_id = $1 AND s.replaced_at IS NULL
  AND s.start_at >= (SELECT max(x.start_at) FROM subscriptions x WHERE x.tenant_id = s.tenant_id AND x.replaced_at IS NULL AND x.start_at <= now())
ORDER BY s.start_at;

-- name: ListActiveAddons :many
-- Fitur tambahan yang masanya sedang berjalan. Paket dan syaratnya diperiksa di internal/plan dan internal/workspace.
-- Isinya dari masa yang lagi jalan, jadi mengganti isi di katalog tidak mengubah yang sudah dibeli.
SELECT g.sku, g.business_id, g.outlet_id, v.needs, coalesce(v.quota, '')::text AS quota, p.pack FROM addon_grants g JOIN addon_versions v ON v.sku = g.sku AND v.is_current
JOIN LATERAL (SELECT x.pack FROM addon_periods x WHERE x.tenant_id = g.tenant_id AND x.grant_id = g.id AND x.revoked_at IS NULL AND x.start_at <= now() AND (x.end_at IS NULL OR x.end_at > now()) ORDER BY x.start_at DESC LIMIT 1) p ON true
WHERE g.tenant_id = $1 AND v.billing <> 'service' AND g.held_at IS NULL;

-- name: InsertTrial :exec
-- Lamanya dari pengaturan admin, dan database menolak yang lebih panjang dari itu.
INSERT INTO subscriptions (tenant_id, plan_version_id, kind, start_at, end_at) VALUES ($1, $2, 'trial', now(), now() + make_interval(days => trial_days()));

-- name: FindOwnLimits :one
-- Jatah khusus dari tim, dan tanggal usahanya dihapus kalau lagi ditutup. Jatah kosong berarti ikut paketnya.
SELECT t.closing_at, n.outlet_limit, n.staff_limit FROM tenants t LEFT JOIN backoffice.tenant_notes n ON n.tenant_id = t.id WHERE t.id = $1;

-- name: TenantOpen :one
-- Pintu tanpa akun: nota, menu meja, booking, layar dapur, dan undangan.
SELECT (status = 'active' AND closing_at IS NULL)::boolean FROM tenants WHERE id = $1;

-- name: FindClosing :one
SELECT t.name, t.closing_at, (SELECT count(*) FROM cash_shifts s WHERE s.tenant_id = t.id AND s.closed_at IS NULL) AS open_tills FROM tenants t WHERE t.id = $1;

-- name: StartClosing :execrows
UPDATE tenants SET closing_at = now() + interval '30 days', closing_by = $2 WHERE id = $1 AND closing_at IS NULL;

-- name: StopClosing :execrows
UPDATE tenants SET closing_at = NULL, closing_by = NULL WHERE id = $1 AND closing_at IS NOT NULL;

-- name: ListPendingInvoices :many
SELECT id, business_id FROM billing_invoices WHERE tenant_id = $1 AND status = 'pending' AND expires_at > now() ORDER BY created_at;

-- name: CloseAccount :one
SELECT identity.close_account()::boolean;

-- name: EraseTenant :one
SELECT erase_tenant($1)::boolean;

-- name: CountOpenOutlets :one
SELECT count(*) FROM outlets WHERE tenant_id = $1 AND status = 'active' AND kind = 'branch' AND resting_at IS NULL;

-- name: FindOutletName :one
SELECT name FROM outlets WHERE tenant_id = $1 AND id = $2;
