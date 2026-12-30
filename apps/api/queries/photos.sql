-- name: ClaimPhotoMove :one
-- Yang diambil langsung mundur lima menit, jadi server yang mati di tengah tidak membuat fotonya terlupa.
UPDATE identity.photo_moves m SET next_at = now() + interval '5 minutes'
FROM (SELECT w.tenant_id, w.photo, w.item, w.moment FROM identity.photo_moves w WHERE w.next_at <= now() ORDER BY w.next_at LIMIT 1 FOR UPDATE SKIP LOCKED) x
WHERE m.tenant_id = x.tenant_id AND m.photo = x.photo AND m.item = x.item AND m.moment = x.moment RETURNING m.tenant_id, m.photo, m.item, m.moment;

-- name: EndPhotoMove :exec
DELETE FROM identity.photo_moves WHERE tenant_id = $1 AND photo = $2 AND item = $3 AND moment = $4;

-- name: MissPhotoMove :exec
UPDATE identity.photo_moves SET next_at = now() + interval '1 minute', problem = $5 WHERE tenant_id = $1 AND photo = $2 AND item = $3 AND moment = $4;

-- name: AttendancePhotoToMove :one
SELECT sealed FROM attendance_photos WHERE tenant_id = $1 AND record_id = $2 AND moment = $3 AND stored IS NULL AND expires_at > now();

-- name: StoreImageToMove :one
SELECT large FROM store_images WHERE tenant_id = $1 AND id = $2 AND stored IS NULL;

-- name: ExpectPhoto :exec
-- Dicatat sebelum dikirim. Kalau tidak jadi dipakai, sejam lagi berkasnya dihapus.
INSERT INTO identity.photo_drops (name, place, after) VALUES ($1, $2, now() + interval '1 hour');

-- name: KeepPhoto :execrows
-- Nol berarti waktunya sudah lewat dan berkasnya mungkin sedang dihapus, jadi tidak boleh dipakai.
DELETE FROM identity.photo_drops WHERE name = $1 AND after > now();

-- name: MoveAttendancePhoto :execrows
UPDATE attendance_photos SET sealed = NULL, stored = sqlc.arg(stored)::text WHERE tenant_id = $1 AND record_id = $2 AND moment = $3 AND stored IS NULL;

-- name: MoveStoreImage :execrows
UPDATE store_images SET large = NULL, stored = sqlc.arg(stored)::text WHERE tenant_id = $1 AND id = $2 AND stored IS NULL;

-- name: DropPhoto :exec
INSERT INTO identity.photo_drops (name, place, after) VALUES ($1, $2, now()) ON CONFLICT (name) DO UPDATE SET after = now();

-- name: ClaimPhotoDrop :one
UPDATE identity.photo_drops SET next_at = now() + interval '5 minutes'
WHERE name = (SELECT d.name FROM identity.photo_drops d WHERE d.after <= now() AND d.next_at <= now() ORDER BY d.after LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING name;

-- name: EndPhotoDrop :exec
DELETE FROM identity.photo_drops WHERE name = $1;

-- name: MissPhotoDrop :exec
UPDATE identity.photo_drops SET next_at = now() + interval '1 minute', problem = $2 WHERE name = $1;

-- name: PhotoTally :one
SELECT (SELECT count(*) FROM identity.photo_moves) AS waiting, coalesce((SELECT min(since) FROM identity.photo_moves), now())::timestamptz AS oldest,
  (SELECT count(*) FROM identity.photo_drops WHERE after < now() - interval '1 hour') AS stuck,
  coalesce((SELECT problem FROM identity.photo_moves WHERE problem <> '' ORDER BY next_at DESC LIMIT 1), (SELECT problem FROM identity.photo_drops WHERE problem <> '' ORDER BY next_at DESC LIMIT 1), '')::text AS problem;

-- name: PhotoPlaces :many
SELECT tenant_id FROM identity.sweeps ORDER BY tenant_id;

-- name: StoredAttendancePhotos :many
SELECT record_id, moment, stored FROM attendance_photos WHERE tenant_id = $1 AND stored IS NOT NULL ORDER BY record_id, moment;

-- name: StoredStoreImages :many
SELECT id, stored FROM store_images WHERE tenant_id = $1 AND stored IS NOT NULL ORDER BY id;

-- name: ReturnAttendancePhoto :execrows
UPDATE attendance_photos SET sealed = sqlc.arg(sealed)::bytea, stored = NULL WHERE tenant_id = $1 AND record_id = $2 AND moment = $3 AND stored = sqlc.arg(stored)::text;

-- name: ReturnStoreImage :execrows
-- Kosong berarti berkasnya sudah tidak ada di R2, jadi yang tersisa cuma versi kecilnya.
UPDATE store_images SET large = coalesce(sqlc.narg(large)::bytea, small), stored = NULL WHERE tenant_id = $1 AND id = $2 AND stored = sqlc.arg(stored)::text;

-- name: DropAttendancePhoto :exec
DELETE FROM attendance_photos WHERE tenant_id = $1 AND record_id = $2 AND moment = $3;

-- name: WaitPhotoMove :exec
INSERT INTO identity.photo_moves (tenant_id, photo, item, moment) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING;

-- name: HurryPhotoDrops :exec
-- Dipakai waktu R2 dilepas, karena sesudahnya tidak ada lagi yang bisa menghapus di sana.
UPDATE identity.photo_drops SET after = least(after, now()), next_at = now();
