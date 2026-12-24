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

-- name: InsertLoginAttempt :one
INSERT INTO identity.login_attempts (purpose, account_key, ip) VALUES ($1, $2, $3) RETURNING id;

-- name: MarkLoginSucceeded :exec
UPDATE identity.login_attempts SET succeeded = true WHERE id = $1;

-- name: FindUserByPhone :one
SELECT id, password_hash, status FROM identity.users WHERE phone_e164 = $1;

-- name: FindUserByVerifiedEmail :one
SELECT id, phone_e164 FROM identity.users WHERE email = sqlc.arg(email)::text AND email_verified_at IS NOT NULL AND status = 'active';

-- name: FindUser :one
SELECT id, phone_e164, display_name, email, email_verified_at, password_hash FROM identity.users WHERE id = $1 AND status = 'active';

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
INSERT INTO identity.sessions (token_hash, user_id, mfa_at, remember, expires_at)
VALUES (sqlc.arg(token_hash), sqlc.arg(user_id), sqlc.narg(mfa_at), sqlc.arg(remember)::boolean, now() + CASE WHEN sqlc.arg(remember)::boolean THEN interval '180 days' ELSE interval '24 hours' END);

-- name: FindSession :one
SELECT s.user_id, u.display_name, s.mfa_at, (s.last_seen_at < now() - interval '1 minute')::boolean AS needs_touch
FROM identity.sessions s JOIN identity.users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
  AND s.last_seen_at > now() - interval '30 days' AND u.status = 'active';

-- name: TouchSession :exec
UPDATE identity.sessions SET last_seen_at = now() WHERE token_hash = $1 AND revoked_at IS NULL;

-- name: RevokeSession :many
UPDATE identity.sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL RETURNING remember;

-- name: RevokeUserSessions :exec
UPDATE identity.sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;

-- name: FindKnownDevice :one
SELECT EXISTS (SELECT 1 FROM identity.known_devices d JOIN identity.users u ON u.id = d.user_id
  WHERE d.token_hash = $1 AND u.phone_e164 = $2 AND d.revoked_at IS NULL AND d.last_used_at > now() - interval '180 days');

-- name: SaveKnownDevice :exec
INSERT INTO identity.known_devices (token_hash, user_id) VALUES ($1, $2)
ON CONFLICT (token_hash, user_id) DO UPDATE SET last_used_at = now(), revoked_at = NULL;

-- name: RevokeKnownDevices :exec
UPDATE identity.known_devices SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;

-- name: HasFactor :one
SELECT EXISTS (SELECT 1 FROM identity.factors WHERE user_id = $1 AND confirmed_at IS NOT NULL);

-- name: FindFactor :one
SELECT id, sealed_secret, confirmed_at, last_step, (created_at > now() - interval '15 minutes')::boolean AS is_fresh
FROM identity.factors WHERE user_id = $1 AND kind = 'totp';

-- name: SavePendingFactor :execrows
-- Faktor yang sudah aktif tidak bisa ditimpa.
INSERT INTO identity.factors (user_id, kind, sealed_secret) VALUES ($1, 'totp', $2)
ON CONFLICT (user_id, kind) DO UPDATE SET sealed_secret = excluded.sealed_secret, created_at = now(), last_step = 0 WHERE factors.confirmed_at IS NULL;

-- name: ConfirmFactor :execrows
UPDATE identity.factors SET confirmed_at = now(), last_step = $2 WHERE id = $1 AND confirmed_at IS NULL AND sealed_secret = $3;

-- name: UseFactorStep :execrows
-- Kode yang sama atau yang lebih lama tidak bisa dipakai lagi, juga saat dikirim bersamaan.
UPDATE identity.factors SET last_step = $2 WHERE id = $1 AND confirmed_at IS NOT NULL AND last_step < $2;

-- name: DeleteBackupCodes :exec
DELETE FROM identity.backup_codes WHERE user_id = $1;

-- name: InsertBackupCodes :exec
INSERT INTO identity.backup_codes (user_id, code_hash) SELECT $1, unnest(sqlc.arg(hashes)::bytea[]);

-- name: UseBackupCode :execrows
UPDATE identity.backup_codes SET used_at = now() WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL;

-- name: CountBackupCodes :one
SELECT count(*) FROM identity.backup_codes WHERE user_id = $1 AND used_at IS NULL;

-- name: CloseEmailCodes :exec
UPDATE identity.email_codes SET closed_at = now() WHERE user_id = $1 AND purpose = $2 AND closed_at IS NULL;

-- name: InsertEmailCode :one
INSERT INTO identity.email_codes (user_id, purpose, email, code_hash, expires_at) VALUES ($1, $2, $3, $4, now() + interval '15 minutes') RETURNING id;

-- name: TryEmailCode :one
-- Percobaannya dihitung sebelum dibandingkan, jadi tebakan bersamaan tetap paling banyak lima.
UPDATE identity.email_codes SET attempts = attempts + 1
WHERE id = $1 AND user_id = $2 AND purpose = $3 AND closed_at IS NULL AND expires_at > now() AND attempts < 5
RETURNING email, code_hash;

-- name: CloseEmailCode :execrows
UPDATE identity.email_codes SET closed_at = now() WHERE id = $1 AND closed_at IS NULL;

-- name: InsertMail :exec
INSERT INTO identity.mail_outbox (sealed_message) VALUES ($1);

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
