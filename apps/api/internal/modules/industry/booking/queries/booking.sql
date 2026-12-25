-- name: Gap :one
SELECT gap_minutes FROM industry_booking.settings WHERE tenant_id = $1 AND business_id = $2;

-- name: SetGap :exec
INSERT INTO industry_booking.settings (tenant_id, business_id, gap_minutes) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, business_id) DO UPDATE SET gap_minutes = EXCLUDED.gap_minutes;

-- name: ListPeaks :many
SELECT days, starts, ends, kind, value FROM industry_booking.peak_hours WHERE tenant_id = $1 AND business_id = $2 ORDER BY position;

-- name: ClearPeaks :exec
DELETE FROM industry_booking.peak_hours WHERE tenant_id = $1 AND business_id = $2;

-- name: AddPeak :exec
INSERT INTO industry_booking.peak_hours (tenant_id, business_id, position, days, starts, ends, kind, value) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: ListClasses :many
SELECT id, outlet_id, name, capacity, teacher_id, days, starts, ends, version FROM industry_booking.classes WHERE tenant_id = $1 AND business_id = $2 AND deleted_at IS NULL ORDER BY created_at, id;

-- name: AddClass :exec
INSERT INTO industry_booking.classes (tenant_id, business_id, outlet_id, id, name, capacity, teacher_id, days, starts, ends) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);

-- name: UpdateClass :execrows
UPDATE industry_booking.classes SET name = $4, capacity = $5, teacher_id = $6, days = $7, starts = $8, ends = $9, version = version + 1
WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND version = sqlc.arg(expected_version) AND deleted_at IS NULL;

-- name: TrashClass :execrows
UPDATE industry_booking.classes SET deleted_at = now(), version = version + 1 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NULL;

-- name: ListSeats :many
SELECT class_id::uuid AS class_id, order_id FROM industry_booking.seats WHERE tenant_id = $1 AND outlet_id = $2 AND taken AND class_id IS NOT NULL ORDER BY class_id, order_id;

-- name: FindSeats :many
SELECT order_id, class_id FROM industry_booking.seats WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]);

-- name: TakeSeat :exec
INSERT INTO industry_booking.seats (tenant_id, outlet_id, order_id, class_id, meetings) VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (tenant_id, order_id) DO UPDATE SET class_id = EXCLUDED.class_id, meetings = EXCLUDED.meetings, taken = true;

-- name: SetSeat :exec
UPDATE industry_booking.seats SET taken = $3 WHERE tenant_id = $1 AND order_id = $2;

-- name: Attend :exec
INSERT INTO industry_booking.attendance (tenant_id, order_id, day, actor_id) VALUES ($1, $2, $3, $4);

-- name: UndoAttend :execrows
DELETE FROM industry_booking.attendance WHERE tenant_id = $1 AND order_id = $2 AND day = $3;

-- name: ListAttendance :many
SELECT order_id, day FROM industry_booking.attendance WHERE tenant_id = $1 AND order_id = ANY(sqlc.arg(ids)::uuid[]) ORDER BY order_id, day;

-- name: FindPlaceClash :one
SELECT count(*) FROM industry_booking.places WHERE tenant_id = $1 AND outlet_id = $2 AND lower(place) = lower(sqlc.arg(place)::text) AND order_id <> sqlc.arg(order_id)::uuid
  AND starts_at < sqlc.arg(until)::timestamptz AND ends_at > sqlc.arg(since)::timestamptz AND (hold_until IS NULL OR hold_until > now());

-- name: SetPlace :exec
INSERT INTO industry_booking.places (tenant_id, outlet_id, order_id, place, starts_at, ends_at, hold_until) VALUES ($1, $2, $3, $4, $5, $6, $7)
ON CONFLICT (tenant_id, order_id) DO UPDATE SET place = EXCLUDED.place, starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, hold_until = EXCLUDED.hold_until;

-- name: FreePlace :exec
DELETE FROM industry_booking.places WHERE tenant_id = $1 AND order_id = $2;

-- name: CountSeats :one
SELECT count(*) FROM industry_booking.seats WHERE tenant_id = $1 AND class_id = sqlc.arg(class_id)::uuid AND taken AND order_id <> sqlc.arg(order_id)::uuid;

-- name: RestoreClass :execrows
UPDATE industry_booking.classes SET deleted_at = NULL, version = version + 1 WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;

-- name: PurgeClass :execrows
UPDATE industry_booking.classes SET purged_at = now(), name = 'Dihapus' WHERE tenant_id = $1 AND outlet_id = $2 AND id = $3 AND deleted_at IS NOT NULL AND purged_at IS NULL;
