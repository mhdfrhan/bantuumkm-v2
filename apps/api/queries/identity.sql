-- name: LockLoginKeys :exec
-- Percobaan bersamaan antre di sini, jadi tidak bisa menembus batas.
SELECT pg_advisory_xact_lock(1, hashtext(sqlc.arg(purpose)::text || encode(sqlc.arg(account_key)::bytea, 'hex'))), pg_advisory_xact_lock(2, hashtext(sqlc.arg(purpose)::text || sqlc.arg(ip)::inet::text));

-- name: CountAttempts :one
SELECT
  count(*) FILTER (WHERE a.account_key = sqlc.arg(account_key)) AS account_all,
  count(*) FILTER (WHERE a.account_key = sqlc.arg(account_key) AND NOT a.succeeded) AS account_failed,
  count(*) FILTER (WHERE a.ip = sqlc.arg(ip)) AS ip_all,
  count(*) FILTER (WHERE a.ip = sqlc.arg(ip) AND NOT a.succeeded) AS ip_failed
FROM identity.login_attempts a
WHERE a.purpose = sqlc.arg(purpose) AND (a.account_key = sqlc.arg(account_key) OR a.ip = sqlc.arg(ip))
  AND a.attempted_at > now() - make_interval(secs => sqlc.arg(window_seconds)::integer);

-- name: CountMisses :one
-- Salah berturut-turut dalam sehari, dihitung sejak terakhir kali benar.
SELECT count(*) FROM identity.login_attempts a WHERE a.purpose = 'login' AND a.account_key = $1 AND NOT a.succeeded AND a.attempted_at > now() - interval '1 day'
  AND a.id > coalesce((SELECT max(b.id) FROM identity.login_attempts b WHERE b.purpose = 'login' AND b.account_key = $1 AND b.succeeded), 0);

-- name: InsertLoginAttempt :one
INSERT INTO identity.login_attempts (purpose, account_key, ip) VALUES ($1, $2, $3) RETURNING id;

-- name: MarkLoginSucceeded :exec
UPDATE identity.login_attempts SET succeeded = true WHERE id = $1;

-- name: FindUserByPhone :one
SELECT id, password_hash, status FROM identity.users WHERE phone_e164 = $1;

-- name: FindUserByVerifiedEmail :one
SELECT id, phone_e164 FROM identity.users WHERE email = sqlc.arg(email)::text AND email_verified_at IS NOT NULL AND status = 'active';

-- name: FindUser :one
SELECT id, phone_e164, phone_verified_at, display_name, email, email_verified_at, password_hash, (created_at > now() - interval '1 hour')::boolean AS fresh FROM identity.users WHERE id = $1 AND status = 'active';

-- name: InsertUser :execrows
INSERT INTO identity.users (id, phone_e164, display_name, password_hash, email) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (phone_e164) DO NOTHING;

-- name: InsertSignup :execrows
INSERT INTO identity.signups (user_id, tenant_id) VALUES ($1, $2) ON CONFLICT DO NOTHING;

-- name: SetPassword :execrows
UPDATE identity.users SET password_hash = $2 WHERE id = $1;

-- name: SetEmail :execrows
UPDATE identity.users SET email = sqlc.arg(email)::text, email_verified_at = now() WHERE id = $1;

-- name: InsertSession :exec
-- Sesi bertahan selama dipakai, supaya kasir tidak perlu masuk lagi di tengah antrean.
-- Tanpa "ingat saya" sesinya paling lama 24 jam.
INSERT INTO identity.sessions (token_hash, user_id, remember, expires_at)
VALUES (sqlc.arg(token_hash), sqlc.arg(user_id), sqlc.arg(remember)::boolean, now() + CASE WHEN sqlc.arg(remember)::boolean THEN interval '180 days' ELSE interval '24 hours' END);

-- name: FindSession :one
SELECT s.user_id, u.display_name, (s.last_seen_at < now() - interval '1 minute')::boolean AS needs_touch
FROM identity.sessions s JOIN identity.users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
  AND s.last_seen_at > now() - make_interval(days => sqlc.arg(idle_days)::integer) AND u.status = 'active';

-- name: TouchSession :exec
UPDATE identity.sessions SET last_seen_at = now() WHERE token_hash = $1 AND revoked_at IS NULL;

-- name: RevokeSession :many
UPDATE identity.sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL RETURNING remember;

-- name: RevokeUserSessions :exec
WITH app AS (UPDATE identity.app_sessions SET revoked_at = now(), revoked_for = 'cut' WHERE app_sessions.user_id = $1 AND revoked_at IS NULL),
  push AS (DELETE FROM identity.push_devices WHERE push_devices.user_id = $1)
UPDATE identity.sessions SET revoked_at = now() WHERE sessions.user_id = $1 AND revoked_at IS NULL;

-- name: FindKnownDevice :one
SELECT EXISTS (SELECT 1 FROM identity.known_devices d JOIN identity.users u ON u.id = d.user_id
  WHERE d.token_hash = $1 AND u.phone_e164 = $2 AND d.revoked_at IS NULL AND d.last_used_at > now() - interval '180 days');

-- name: CountDeviceSignups :one
-- Usaha lain yang didaftarkan dari perangkat ini tiga bulan terakhir.
SELECT count(*) FROM identity.known_devices k JOIN identity.signups s ON s.user_id = k.user_id
WHERE k.token_hash = sqlc.arg(token_hash) AND s.user_id <> sqlc.arg(user_id) AND s.created_at > now() - interval '90 days';

-- name: SaveKnownDevice :exec
INSERT INTO identity.known_devices (token_hash, user_id) VALUES ($1, $2)
ON CONFLICT (token_hash, user_id) DO UPDATE SET last_used_at = now(), revoked_at = NULL;

-- name: RevokeKnownDevices :exec
UPDATE identity.known_devices SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;

-- name: CloseEmailCodes :exec
UPDATE identity.email_codes SET closed_at = now() WHERE user_id = $1 AND purpose = $2 AND closed_at IS NULL;

-- name: InsertEmailCode :one
INSERT INTO identity.email_codes (user_id, purpose, email, code_hash, expires_at) VALUES ($1, $2, $3, $4, now() + make_interval(mins => sqlc.arg(minutes)::integer)) RETURNING id;

-- name: TryEmailCode :one
-- Percobaannya dihitung sebelum dibandingkan, jadi tebakan bersamaan tetap paling banyak lima.
UPDATE identity.email_codes SET attempts = attempts + 1
WHERE id = $1 AND user_id = $2 AND purpose = $3 AND closed_at IS NULL AND expires_at > now() AND attempts < 5
RETURNING email, code_hash;

-- name: CloseEmailCode :execrows
UPDATE identity.email_codes SET closed_at = now() WHERE id = $1 AND closed_at IS NULL;

-- name: InsertMail :exec
INSERT INTO identity.mail_outbox (sealed_message, expires_at) VALUES ($1, now() + make_interval(mins => sqlc.arg(minutes)::int));

-- name: ClaimMail :many
SELECT letter::bigint AS letter, body::bytea AS body FROM identity.claim_mail(sqlc.arg(most)::int);

-- name: SettleMail :exec
SELECT identity.settle_mail(sqlc.arg(letter)::bigint, sqlc.arg(sent)::boolean);

-- name: InsertSecurityEvent :exec
INSERT INTO identity.security_events (user_id, event, request_id) VALUES ($1, $2, $3);

-- name: SaveInvitation :exec
-- Kode baru langsung mematikan yang lama.
INSERT INTO identity.invitations (tenant_id, membership_id, code_hash, expires_at) VALUES ($1, $2, $3, $4)
ON CONFLICT (tenant_id, membership_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, used_at = NULL;

-- name: FindInvitation :one
SELECT tenant_id, membership_id FROM identity.invitations WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now();

-- name: UseInvitation :execrows
UPDATE identity.invitations SET used_at = now() WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now();

-- name: CloseInvitation :exec
UPDATE identity.invitations SET used_at = now() WHERE tenant_id = $1 AND membership_id = $2 AND used_at IS NULL;
