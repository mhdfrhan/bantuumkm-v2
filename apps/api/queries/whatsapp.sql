-- name: FindUserByProvenPhone :one
SELECT id, phone_e164 FROM identity.users WHERE phone_e164 = $1 AND phone_verified_at IS NOT NULL AND status = 'active';

-- name: ProvePhone :execrows
UPDATE identity.users SET phone_verified_at = now() WHERE id = $1 AND phone_e164 = $2 AND status = 'active';

-- name: InsertWaCode :exec
INSERT INTO identity.wa_codes (id, user_id, purpose, phone_e164, expires_at) VALUES ($1, sqlc.arg(user_id)::uuid, $2, sqlc.arg(phone)::text, now() + make_interval(mins => sqlc.arg(minutes)::integer));

-- name: InsertWaTest :one
INSERT INTO identity.wa_codes (purpose, expires_at) VALUES ('test', now() + interval '10 minutes') RETURNING id;

-- name: CloseWaCodes :exec
UPDATE identity.wa_codes SET closed_at = now() WHERE user_id = sqlc.arg(user_id)::uuid AND purpose = $1 AND closed_at IS NULL;

-- name: OpenWaCodes :many
-- Yang masih menunggu pesan dari pemilik nomornya.
SELECT id, purpose FROM identity.wa_codes
WHERE user_id = sqlc.arg(user_id)::uuid AND phone_e164 = sqlc.arg(phone)::text AND replied_at IS NULL AND closed_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 20;

-- name: OpenWaTests :many
SELECT id, purpose FROM identity.wa_codes WHERE purpose = 'test' AND replied_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 20;

-- name: AnswerWaCode :execrows
-- Satu permintaan cuma dibalas sekali, walau pesannya sampai dua kali.
UPDATE identity.wa_codes SET code_hash = $2, replied_at = now(), expires_at = now() + make_interval(mins => sqlc.arg(minutes)::integer)
WHERE id = $1 AND replied_at IS NULL AND closed_at IS NULL AND expires_at > now();

-- name: TryWaCode :one
-- Percobaannya dihitung sebelum dibandingkan, jadi tebakan bersamaan tetap paling banyak lima.
UPDATE identity.wa_codes SET attempts = attempts + 1
WHERE id = $1 AND user_id = sqlc.arg(user_id)::uuid AND purpose = $2 AND code_hash IS NOT NULL AND closed_at IS NULL AND expires_at > now() AND attempts < 5
RETURNING phone_e164, code_hash;

-- name: CloseWaCode :execrows
UPDATE identity.wa_codes SET closed_at = now() WHERE id = $1 AND closed_at IS NULL;

-- name: ReadWa :one
SELECT * FROM identity.wa_channel;

-- name: CountWaDay :one
SELECT count(*) FROM identity.login_attempts WHERE purpose = 'wa_day' AND attempted_at > now() - interval '1 day';

-- name: LinkWa :exec
-- Keadaan sambungannya. Nomor yang tiba-tiba berganti mematikan kodenya sampai dinyalakan lagi dari admin.
UPDATE identity.wa_channel SET link = sqlc.arg(link)::text, phone_e164 = sqlc.narg(phone)::text, link_at = CASE WHEN link = sqlc.arg(link)::text THEN link_at ELSE now() END,
  enabled = enabled AND phone_e164 IS NOT DISTINCT FROM sqlc.narg(phone)::text,
  stop_reason = CASE WHEN enabled AND phone_e164 IS DISTINCT FROM sqlc.narg(phone)::text THEN CASE WHEN sqlc.narg(phone)::text IS NULL THEN 'logged_out' ELSE 'replaced' END ELSE stop_reason END,
  stopped_at = CASE WHEN enabled AND phone_e164 IS DISTINCT FROM sqlc.narg(phone)::text THEN now() ELSE stopped_at END
WHERE link <> sqlc.arg(link)::text OR phone_e164 IS DISTINCT FROM sqlc.narg(phone)::text;

-- name: WaDown :exec
UPDATE identity.wa_channel SET link = 'down', link_at = now() WHERE link = 'up';

-- name: StopWa :exec
-- WhatsApp menolak atau membatasi nomornya. Dinyalakan lagi cuma dari admin.
UPDATE identity.wa_channel SET enabled = false, stop_reason = sqlc.arg(reason)::text, stopped_at = now(), stop_until = sqlc.narg(until);

-- name: SwitchWa :execrows
UPDATE identity.wa_channel SET enabled = sqlc.arg(enabled)::boolean, stop_reason = NULL, stopped_at = NULL, stop_until = NULL WHERE NOT sqlc.arg(enabled)::boolean OR link = 'up';

-- name: UnlinkWa :exec
-- Nomornya dilepas dari admin, jadi bukan gangguan.
UPDATE identity.wa_channel SET enabled = false, link = 'empty', phone_e164 = NULL, link_at = now(), stop_reason = NULL, stopped_at = NULL, stop_until = NULL;

-- name: WaCounts :one
SELECT count(*) FILTER (WHERE phone_verified_at IS NOT NULL) AS proven, count(*) AS accounts FROM identity.users WHERE status = 'active';

-- name: LastWaReplies :many
-- Balasan terakhir buat pelanggan, dan buat percobaan dari tim.
SELECT DISTINCT ON (purpose = 'test') (purpose = 'test')::boolean AS test, replied_at FROM identity.wa_codes WHERE replied_at IS NOT NULL AND NOT (purpose = 'test' AND closed_at IS NOT NULL) ORDER BY purpose = 'test', replied_at DESC;
