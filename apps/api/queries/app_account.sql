-- name: InsertAppSession :one
INSERT INTO identity.app_sessions (user_id, device_hash, platform, device_name, salt, remember, access_until, expires_at)
VALUES (sqlc.arg(user_id), sqlc.arg(device_hash), sqlc.arg(platform), sqlc.arg(device_name), sqlc.arg(salt), sqlc.arg(remember)::boolean,
  now() + make_interval(secs => sqlc.arg(access_seconds)::integer), now() + CASE WHEN sqlc.arg(remember)::boolean THEN interval '180 days' ELSE interval '24 hours' END)
RETURNING id, generation, access_until;

-- name: ReplaceAppSession :exec
UPDATE identity.app_sessions SET revoked_at = now(), revoked_for = 'replaced' WHERE user_id = $1 AND device_hash = $2 AND revoked_at IS NULL;

-- name: FindAppSession :one
SELECT s.id, s.user_id, u.display_name, s.salt, s.generation, s.settled, s.pin_hash, (s.locked_at IS NOT NULL)::boolean AS locked, (s.access_until > now())::boolean AS fresh,
  (s.last_seen_at < now() - interval '1 minute')::boolean AS needs_touch
FROM identity.app_sessions s JOIN identity.users u ON u.id = s.user_id
WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.status = 'active';

-- name: LockAppSession :one
-- Penyegaran bersamaan antre di baris ini, jadi putarannya tidak pernah naik dua kali.
SELECT s.generation, s.settled, (s.locked_at IS NOT NULL)::boolean AS locked FROM identity.app_sessions s WHERE s.id = $1 AND s.revoked_at IS NULL FOR UPDATE;

-- name: TurnAppSession :one
UPDATE identity.app_sessions SET generation = $2, settled = false, locked_at = NULL, last_seen_at = now(), access_until = now() + make_interval(secs => sqlc.arg(access_seconds)::integer),
  expires_at = CASE WHEN remember THEN now() + interval '180 days' ELSE expires_at END
WHERE id = $1 AND revoked_at IS NULL RETURNING access_until;

-- name: TouchAppSession :execrows
-- Tiap dipakai masanya mulai lagi dari awal. Cuma 180 hari tanpa dibuka sama sekali yang membuatnya habis.
UPDATE identity.app_sessions SET settled = true, last_seen_at = now(), expires_at = CASE WHEN remember THEN now() + interval '180 days' ELSE expires_at END WHERE id = $1 AND generation = $2 AND revoked_at IS NULL AND locked_at IS NULL;

-- name: ShutAppSession :execrows
-- Yang meninggalkan HP ini berhenti dikirimi di sini. HP-nya didaftarkan lagi waktu dia balik.
WITH p AS (DELETE FROM identity.push_devices d USING identity.app_sessions a WHERE a.id = $1 AND a.user_id = $2 AND a.pin_hash IS NOT NULL AND d.user_id = a.user_id AND d.device_hash = a.device_hash)
UPDATE identity.app_sessions SET locked_at = coalesce(locked_at, now()) WHERE app_sessions.id = $1 AND app_sessions.user_id = $2 AND pin_hash IS NOT NULL AND revoked_at IS NULL;

-- name: SetAppPin :execrows
UPDATE identity.app_sessions SET pin_hash = $3 WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL;

-- name: EndAppSession :execrows
-- Perangkatnya langsung berhenti menerima notifikasi buat orang ini.
WITH p AS (DELETE FROM identity.push_devices d USING identity.app_sessions a WHERE a.id = $1 AND d.user_id = a.user_id AND d.device_hash = a.device_hash)
UPDATE identity.app_sessions SET revoked_at = now(), revoked_for = $2 WHERE app_sessions.id = $1 AND revoked_at IS NULL;

-- name: AppDevice :one
-- Nomor perangkat boleh dari sesinya atau dari kunci sidik jarinya, asal miliknya sendiri.
SELECT device_hash FROM identity.app_sessions s WHERE s.id = $1 AND s.user_id = $2
UNION SELECT device_hash FROM identity.app_keys k WHERE k.id = $1 AND k.user_id = $2 LIMIT 1;

-- name: EndAppDevice :exec
WITH p AS (DELETE FROM identity.push_devices WHERE push_devices.user_id = sqlc.arg(user_id) AND push_devices.device_hash = sqlc.arg(device_hash)),
  s AS (UPDATE identity.app_sessions SET revoked_at = now(), revoked_for = 'removed' WHERE app_sessions.user_id = sqlc.arg(user_id) AND app_sessions.device_hash = sqlc.arg(device_hash) AND revoked_at IS NULL),
  k AS (UPDATE identity.app_keys SET revoked_at = now() WHERE app_keys.user_id = sqlc.arg(user_id) AND app_keys.device_hash = sqlc.arg(device_hash) AND revoked_at IS NULL)
UPDATE identity.known_devices SET revoked_at = now() WHERE known_devices.user_id = sqlc.arg(user_id) AND known_devices.token_hash = sqlc.arg(device_hash) AND revoked_at IS NULL;

-- name: ListAppDevices :many
SELECT coalesce(s.id, k.id)::uuid AS id, coalesce(s.platform, k.platform)::text AS platform, coalesce(s.device_name, k.device_name)::text AS name,
  coalesce(s.last_seen_at, k.last_used_at, k.created_at)::timestamptz AS last_seen_at, (s.id IS NOT NULL)::boolean AS signed_in, (k.id IS NOT NULL)::boolean AS fingerprint, coalesce(s.device_hash, k.device_hash)::bytea AS device_hash
FROM (SELECT * FROM identity.app_sessions a WHERE a.user_id = $1 AND a.revoked_at IS NULL AND a.expires_at > now()) s
FULL JOIN (SELECT * FROM identity.app_keys b WHERE b.user_id = $1 AND b.revoked_at IS NULL) k ON k.device_hash = s.device_hash
ORDER BY 4 DESC LIMIT 50;

-- name: InsertAppKey :one
WITH old AS (UPDATE identity.app_keys SET revoked_at = now() WHERE app_keys.user_id = $1 AND app_keys.device_hash = $2 AND revoked_at IS NULL)
INSERT INTO identity.app_keys (user_id, device_hash, platform, device_name, public_key) VALUES ($1, $2, $3, $4, $5) RETURNING id;

-- name: EndAppKey :execrows
UPDATE identity.app_keys SET revoked_at = now() WHERE user_id = $1 AND device_hash = $2 AND revoked_at IS NULL;

-- name: EndUserKeys :exec
UPDATE identity.app_keys SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;

-- name: InsertAppChallenge :execrows
WITH stale AS (DELETE FROM identity.app_challenges WHERE app_challenges.expires_at < now() - interval '1 hour')
INSERT INTO identity.app_challenges (id, key_id, nonce) SELECT sqlc.arg(id), k.id, sqlc.arg(nonce) FROM identity.app_keys k WHERE k.id = sqlc.arg(key_id) AND k.revoked_at IS NULL;

-- name: TakeAppChallenge :one
-- Sekali pakai, benar atau salah tanda tangannya.
UPDATE identity.app_challenges c SET used_at = now() FROM identity.app_keys k JOIN identity.users u ON u.id = k.user_id
WHERE c.id = $1 AND c.key_id = $2 AND c.used_at IS NULL AND c.expires_at > now() AND k.id = c.key_id AND k.revoked_at IS NULL AND u.status = 'active'
RETURNING c.nonce, k.public_key, k.user_id, k.device_hash;

-- name: UseAppKey :exec
UPDATE identity.app_keys SET last_used_at = now() WHERE id = $1;
