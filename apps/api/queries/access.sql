-- name: SetScope :exec
-- Nilai true membuat konteks hilang saat transaksi selesai.
SELECT set_config('app.user_id', sqlc.arg(user_id)::text, true), set_config('app.tenant_id', sqlc.arg(tenant_id)::text, true);

-- name: LockTenant :exec
-- Perintah yang mengubah akses, jatah, atau pengaturan satu ruang usaha berjalan bergantian.
SELECT pg_advisory_xact_lock(3, hashtext(sqlc.arg(tenant_id)::uuid::text));

-- name: ListMyMemberships :many
SELECT t.id AS tenant_id, t.name AS tenant_name, t.closing_at
FROM memberships m JOIN tenants t ON t.id = m.tenant_id
WHERE m.user_id = $1 AND m.status = 'active' AND t.status = 'active' AND (t.closing_at IS NULL OR t.closing_by = m.user_id)
ORDER BY t.name, t.id;

-- name: FindActiveMembership :one
-- ahead adalah jumlah karyawan aktif yang lebih dulu ditambahkan, dipakai waktu jatah paketnya menyusut.
SELECT m.id, m.access_version, m.display_name,
  (SELECT count(*) FROM memberships x WHERE x.tenant_id = m.tenant_id AND x.status = 'active' AND (x.created_at, x.id) < (m.created_at, m.id)
    AND NOT EXISTS (SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id WHERE a.tenant_id = x.tenant_id AND a.membership_id = x.id AND r.is_owner)) AS ahead
FROM memberships m JOIN tenants t ON t.id = m.tenant_id
WHERE m.tenant_id = $1 AND m.user_id = $2 AND m.status = 'active' AND t.status = 'active' AND (t.closing_at IS NULL OR t.closing_by = m.user_id);

-- name: ListAssignments :many
SELECT a.business_id, a.outlet_id, r.id AS role_id, r.code, r.name, r.is_owner, r.max_discount_pct,
  ARRAY(SELECT rm.module_key || ':' || rm.level FROM role_modules rm WHERE rm.tenant_id = r.tenant_id AND rm.role_id = r.id ORDER BY 1)::text[] AS modules,
  ARRAY(SELECT rs.special FROM role_specials rs WHERE rs.tenant_id = r.tenant_id AND rs.role_id = r.id ORDER BY 1)::text[] AS specials
FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
WHERE a.tenant_id = $1 AND a.membership_id = $2 AND r.deleted_at IS NULL;

-- name: InsertAudit :exec
INSERT INTO audit_events (tenant_id, actor_user_id, business_id, outlet_id, action, object_id, changes, request_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: ListRoles :many
SELECT r.id, r.code, r.name, r.description, r.is_owner, r.max_discount_pct, r.version,
  ARRAY(SELECT rm.module_key || ':' || rm.level FROM role_modules rm WHERE rm.tenant_id = r.tenant_id AND rm.role_id = r.id ORDER BY 1)::text[] AS modules,
  ARRAY(SELECT rs.special FROM role_specials rs WHERE rs.tenant_id = r.tenant_id AND rs.role_id = r.id ORDER BY 1)::text[] AS specials,
  (SELECT count(*) FROM role_assignments a JOIN memberships m ON m.tenant_id = a.tenant_id AND m.id = a.membership_id
    WHERE a.tenant_id = r.tenant_id AND a.role_id = r.id AND m.status <> 'revoked') AS used_by
FROM roles r WHERE r.tenant_id = $1 AND r.deleted_at IS NULL
ORDER BY r.is_owner DESC, r.code IS NULL, r.id;

-- name: InsertRole :exec
INSERT INTO roles (tenant_id, id, code, name, description, max_discount_pct) VALUES ($1, $2, $3, $4, $5, $6);

-- name: UpdateRole :execrows
UPDATE roles SET name = $3, description = $4, max_discount_pct = $5, version = version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL AND NOT is_owner;

-- name: DeleteRole :execrows
UPDATE roles SET deleted_at = now(), deleted_by = $3, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL AND code IS NULL;

-- name: RestoreRole :execrows
UPDATE roles SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeRole :execrows
UPDATE roles SET name = 'Dihapus', description = '', max_discount_pct = 0, purged_at = now(), version = version + 1
WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: ClearRoleModules :exec
DELETE FROM role_modules WHERE tenant_id = $1 AND role_id = $2;

-- name: ClearRoleSpecials :exec
DELETE FROM role_specials WHERE tenant_id = $1 AND role_id = $2;

-- name: InsertRoleModules :exec
INSERT INTO role_modules (tenant_id, role_id, module_key, level) SELECT $1, $2, unnest(sqlc.arg(modules)::text[]), unnest(sqlc.arg(levels)::text[]);

-- name: InsertRoleSpecials :exec
INSERT INTO role_specials (tenant_id, role_id, special) SELECT $1, $2, unnest(sqlc.arg(specials)::text[]);

-- name: BumpAccessForRole :exec
UPDATE memberships m SET access_version = access_version + 1
WHERE m.tenant_id = $1 AND EXISTS (SELECT 1 FROM role_assignments a WHERE a.tenant_id = m.tenant_id AND a.membership_id = m.id AND a.role_id = $2);

-- name: ListStaff :many
-- Pemilik tidak ikut, dia bukan karyawan.
SELECT m.id, m.user_id, m.status, m.display_name, m.phone_e164, m.title, m.joined_at, m.work_days, m.work_start, m.work_end, m.version,
  a.business_id, a.outlet_id, a.role_id
FROM memberships m
JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
WHERE m.tenant_id = $1 AND a.business_id = sqlc.arg(business_id)::uuid AND m.status <> 'revoked' AND NOT r.is_owner
ORDER BY m.created_at DESC, m.id;

-- name: CountActiveStaff :one
-- Jatah karyawan berlaku untuk seluruh ruang usaha.
SELECT count(*) FROM memberships m
WHERE m.tenant_id = $1 AND m.status = 'active'
  AND NOT EXISTS (SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id WHERE a.tenant_id = m.tenant_id AND a.membership_id = m.id AND r.is_owner);

-- name: PhoneInTenant :one
SELECT EXISTS (SELECT 1 FROM memberships WHERE tenant_id = $1 AND phone_e164 = $2 AND status <> 'revoked' AND id <> sqlc.arg(except_id));

-- name: InsertMembership :exec
INSERT INTO memberships (tenant_id, id, user_id, display_name, phone_e164, title, joined_at) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: InsertAssignment :exec
INSERT INTO role_assignments (tenant_id, membership_id, role_id, business_id, outlet_id) VALUES ($1, $2, $3, $4, $5);

-- name: UpdateStaff :execrows
UPDATE memberships SET display_name = $3, phone_e164 = $4, status = $5, work_days = $6, work_start = $7, work_end = $8, version = version + 1, access_version = access_version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status <> 'revoked';

-- name: MoveStaff :execrows
UPDATE role_assignments SET outlet_id = $4 WHERE tenant_id = $1 AND membership_id = $2 AND business_id = $3;

-- name: SetStaffRole :execrows
UPDATE role_assignments SET role_id = $4 WHERE tenant_id = $1 AND membership_id = $2 AND business_id = $3;

-- name: SetStaffTitle :execrows
UPDATE memberships SET title = $3, version = version + 1, access_version = access_version + 1
WHERE tenant_id = $1 AND id = $2 AND version = sqlc.arg(expected_version) AND status <> 'revoked';

-- name: RevokeStaff :execrows
UPDATE memberships SET status = 'revoked', deleted_at = now(), deleted_by = $3, version = version + 1, access_version = access_version + 1 WHERE tenant_id = $1 AND id = $2 AND status <> 'revoked';

-- name: RestoreStaff :execrows
-- Pulih dalam keadaan nonaktif, jadi aksesnya baru hidup lagi setelah dinyalakan sendiri.
UPDATE memberships SET status = 'inactive', deleted_at = NULL, deleted_by = NULL, version = version + 1, access_version = access_version + 1
WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeStaff :execrows
-- Data orangnya dibuang. Barisnya tinggal supaya catatan lama yang menunjuk ke sini tetap utuh.
UPDATE memberships SET display_name = 'Karyawan lama', phone_e164 = NULL, user_id = NULL, joined_at = NULL, title = '', work_days = NULL, work_start = NULL, work_end = NULL,
  purged_at = now(), version = version + 1, access_version = access_version + 1
WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: ListTrash :many
SELECT x.kind, x.id, x.business_id, x.outlet_id, x.name, x.deleted_at,
  coalesce((SELECT d.display_name FROM memberships d WHERE d.tenant_id = sqlc.arg(tenant_id) AND d.user_id = x.deleted_by ORDER BY d.created_at LIMIT 1), '')::text AS deleted_by
FROM (
  SELECT 'staff'::text AS kind, m.id, a.business_id, a.outlet_id, m.display_name AS name, m.deleted_at, m.deleted_by
  FROM memberships m JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
  WHERE m.tenant_id = sqlc.arg(tenant_id) AND m.deleted_at IS NOT NULL AND m.purged_at IS NULL
  UNION ALL
  SELECT 'role', r.id, NULL, NULL, r.name, r.deleted_at, r.deleted_by FROM roles r
  WHERE r.tenant_id = sqlc.arg(tenant_id) AND r.deleted_at IS NOT NULL AND r.purged_at IS NULL
  UNION ALL
  SELECT 'outlet', o.id, o.business_id, o.id, o.name, o.deleted_at, o.deleted_by FROM outlets o
  WHERE o.tenant_id = sqlc.arg(tenant_id) AND o.deleted_at IS NOT NULL AND o.purged_at IS NULL
  UNION ALL
  SELECT 'product', x.id, x.business_id, x.outlet_id, x.name, x.deleted_at, x.deleted_by FROM products x WHERE x.tenant_id = sqlc.arg(tenant_id) AND x.deleted_at IS NOT NULL AND x.purged_at IS NULL
  UNION ALL
  SELECT 'customer', x.id, x.business_id, NULL, x.name, x.deleted_at, x.deleted_by FROM customers x WHERE x.tenant_id = sqlc.arg(tenant_id) AND x.deleted_at IS NOT NULL AND x.purged_at IS NULL
  UNION ALL
  SELECT 'supplier', x.id, x.business_id, NULL, x.name, x.deleted_at, x.deleted_by FROM suppliers x WHERE x.tenant_id = sqlc.arg(tenant_id) AND x.deleted_at IS NOT NULL AND x.purged_at IS NULL
  UNION ALL
  SELECT 'recurring', x.id, x.business_id, x.outlet_id, x.description, x.deleted_at, x.deleted_by FROM recurring_costs x WHERE x.tenant_id = sqlc.arg(tenant_id) AND x.deleted_at IS NOT NULL AND x.purged_at IS NULL
  UNION ALL
  SELECT 'held', x.id, x.business_id, x.outlet_id, x.name, x.deleted_at, x.deleted_by FROM held_carts x WHERE x.tenant_id = sqlc.arg(tenant_id) AND x.deleted_at IS NOT NULL AND x.purged_at IS NULL
  UNION ALL
  SELECT 'order', x.id, x.business_id, x.outlet_id, x.number || ' ' || x.title, x.deleted_at, x.deleted_by FROM orders x WHERE x.tenant_id = sqlc.arg(tenant_id) AND x.deleted_at IS NOT NULL AND x.purged_at IS NULL
  UNION ALL
  SELECT x.kind, x.id, x.business_id, x.outlet_id, x.name, x.deleted_at, x.deleted_by FROM room_trash x WHERE x.tenant_id = sqlc.arg(tenant_id)
) x
ORDER BY x.deleted_at DESC, x.id LIMIT 2000;

-- name: FindDeletedStaff :one
SELECT m.id, m.phone_e164, a.business_id, a.outlet_id, a.role_id, (r.deleted_at IS NOT NULL)::boolean AS role_deleted, (o.status = 'archived')::boolean AS outlet_deleted,
  r.is_owner, r.max_discount_pct,
  ARRAY(SELECT rm.module_key || ':' || rm.level FROM role_modules rm WHERE rm.tenant_id = r.tenant_id AND rm.role_id = r.id ORDER BY 1)::text[] AS modules,
  ARRAY(SELECT rs.special FROM role_specials rs WHERE rs.tenant_id = r.tenant_id AND rs.role_id = r.id ORDER BY 1)::text[] AS specials
FROM memberships m
JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
JOIN outlets o ON o.tenant_id = a.tenant_id AND o.business_id = a.business_id AND o.id = a.outlet_id
WHERE m.tenant_id = $1 AND m.id = $2 AND a.business_id = sqlc.arg(business_id)::uuid AND m.deleted_at IS NOT NULL AND m.purged_at IS NULL;

-- name: FindDeletedRole :one
SELECT id, name FROM roles WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: ListAssignees :many
-- Nama yang bisa dipilih sebagai petugas. Peran keuangan tidak ikut mengerjakan pesanan.
SELECT m.id, m.display_name FROM memberships m
JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
WHERE m.tenant_id = $1 AND a.business_id = sqlc.arg(business_id)::uuid AND a.outlet_id = sqlc.arg(outlet_id)::uuid AND m.status = 'active' AND r.code IS DISTINCT FROM 'finance'
ORDER BY m.display_name, m.id;

-- name: FindInvitedStaff :one
SELECT m.id, m.display_name, m.phone_e164, m.title, b.name AS business_name, o.name AS outlet_name, r.name AS role_name, r.description AS role_description, a.business_id, a.outlet_id
FROM memberships m
JOIN role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id
JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
JOIN businesses b ON b.tenant_id = a.tenant_id AND b.id = a.business_id
JOIN outlets o ON o.tenant_id = a.tenant_id AND o.business_id = a.business_id AND o.id = a.outlet_id
JOIN tenants t ON t.id = m.tenant_id
WHERE m.tenant_id = $1 AND m.id = $2 AND m.status = 'active' AND m.user_id IS NULL AND NOT r.is_owner AND r.deleted_at IS NULL AND t.status = 'active';

-- name: JoinStaff :execrows
UPDATE memberships SET user_id = sqlc.arg(user_id)::uuid, joined_at = now(), access_version = access_version + 1, version = version + 1
WHERE tenant_id = $1 AND id = $2 AND user_id IS NULL AND status = 'active';

-- name: ListOpenInvitations :many
SELECT membership_id, expires_at FROM identity.invitations WHERE tenant_id = $1 AND used_at IS NULL AND expires_at > now();
