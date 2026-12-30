-- name: FindAttendanceSettings :one
SELECT tolerance, photo_required, since FROM attendance_settings WHERE tenant_id = $1 AND business_id = $2;

-- name: StartAttendance :exec
-- Dinyalakan lagi berarti dihitung lagi dari hari ini. Pilihan yang dulu tetap dipakai.
INSERT INTO attendance_settings (tenant_id, business_id, since) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, business_id) DO UPDATE SET since = excluded.since;

-- name: UpdateAttendanceSettings :execrows
UPDATE attendance_settings SET tolerance = $3, photo_required = $4 WHERE tenant_id = $1 AND business_id = $2;

-- name: ListAttendanceMembers :many
SELECT membership_id, (pin_hash IS NOT NULL)::boolean AS pin_set, photo_agreed_at FROM attendance_members WHERE tenant_id = $1 AND membership_id = ANY(sqlc.arg(members)::uuid[]);

-- name: FindAttendanceMember :one
SELECT pin_hash, photo_agreed_at FROM attendance_members WHERE tenant_id = $1 AND membership_id = $2;

-- name: SaveAttendancePin :exec
INSERT INTO attendance_members (tenant_id, membership_id, pin_hash) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, membership_id) DO UPDATE SET pin_hash = excluded.pin_hash;

-- name: ClearAttendancePin :execrows
UPDATE attendance_members SET pin_hash = NULL WHERE tenant_id = $1 AND membership_id = $2 AND pin_hash IS NOT NULL;

-- name: AgreeToPhoto :exec
UPDATE attendance_members SET photo_agreed_at = now() WHERE tenant_id = $1 AND membership_id = $2 AND photo_agreed_at IS NULL;

-- name: DropAttendanceMember :exec
DELETE FROM attendance_members WHERE tenant_id = $1 AND membership_id = $2;

-- name: ListAttendance :many
SELECT r.id, r.membership_id, r.outlet_id, r.day, r.kind, r.clock_in, r.clock_out, r.late_minutes, r.reason, r.no_photo_in, r.no_photo_out, r.status,
  EXISTS (SELECT 1 FROM attendance_photos f WHERE f.tenant_id = r.tenant_id AND f.record_id = r.id AND f.moment = 'in' AND f.expires_at > now()) AS photo_in,
  EXISTS (SELECT 1 FROM attendance_photos f WHERE f.tenant_id = r.tenant_id AND f.record_id = r.id AND f.moment = 'out' AND f.expires_at > now()) AS photo_out
FROM attendance_records r
WHERE r.tenant_id = $1 AND r.business_id = $2 AND r.membership_id = ANY(sqlc.arg(members)::uuid[]) AND r.day >= sqlc.arg(first_day)::date AND r.day < sqlc.arg(until_day)::date
  AND (sqlc.narg(id)::uuid IS NULL OR r.id = sqlc.narg(id)::uuid)
ORDER BY r.day DESC, r.created_at DESC, r.id;

-- name: ListAttendanceFixes :many
SELECT f.record_id, f.created_at, a.display_name AS actor, f.reason, f.old_in, f.old_out FROM attendance_fixes f JOIN memberships a ON a.tenant_id = f.tenant_id AND a.id = f.actor_id
WHERE f.tenant_id = $1 AND f.record_id = ANY(sqlc.arg(records)::uuid[]) ORDER BY f.created_at, f.id;

-- name: FindAttendance :one
SELECT id, membership_id, outlet_id, day, kind, clock_in, clock_out, status FROM attendance_records WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: FindAttendanceOn :one
SELECT id, membership_id, outlet_id, day, kind, clock_in, clock_out, status FROM attendance_records WHERE tenant_id = $1 AND membership_id = $2 AND day = $3 AND status <> 'rejected';

-- name: FindOpenAttendance :one
-- Yang lupa absen pulang tidak ikut, supaya besoknya tetap bisa absen masuk.
SELECT id, membership_id, outlet_id, day, kind, clock_in, clock_out, status FROM attendance_records
WHERE tenant_id = $1 AND business_id = $2 AND membership_id = $3 AND kind = 'present' AND status <> 'rejected' AND clock_out IS NULL AND clock_in > sqlc.arg(after)::timestamptz
ORDER BY clock_in DESC LIMIT 1;

-- name: InsertAttendance :exec
INSERT INTO attendance_records (tenant_id, business_id, outlet_id, id, membership_id, day, kind, clock_in, clock_out, late_minutes, reason, no_photo_in, status)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13);

-- name: ClockOut :execrows
UPDATE attendance_records SET clock_out = $3, no_photo_out = $4 WHERE tenant_id = $1 AND id = $2 AND clock_out IS NULL AND status <> 'rejected';

-- name: DecideAttendance :execrows
UPDATE attendance_records SET status = $3, decided_by = $4 WHERE tenant_id = $1 AND id = $2 AND status = 'pending';

-- name: InsertAttendanceFix :exec
INSERT INTO attendance_fixes (tenant_id, record_id, membership_id, actor_id, reason, old_in, old_out) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: FixAttendance :execrows
UPDATE attendance_records SET kind = 'present', clock_in = $3, clock_out = $4, late_minutes = $5, status = 'ok' WHERE tenant_id = $1 AND id = $2 AND status <> 'rejected';

-- name: InsertAttendancePhoto :exec
INSERT INTO attendance_photos (tenant_id, record_id, moment, sealed, expires_at) VALUES ($1, $2, $3, $4, now() + make_interval(days => sqlc.arg(days)::integer));

-- name: FindAttendancePhoto :one
SELECT sealed, stored FROM attendance_photos WHERE tenant_id = $1 AND record_id = $2 AND moment = $3 AND expires_at > now();

-- name: DropOldPhotos :exec
DELETE FROM attendance_photos WHERE tenant_id = $1 AND expires_at <= now();

-- name: DropPhotosOf :exec
DELETE FROM attendance_photos f USING attendance_records r WHERE f.tenant_id = $1 AND r.tenant_id = f.tenant_id AND r.id = f.record_id AND r.membership_id = $2;
