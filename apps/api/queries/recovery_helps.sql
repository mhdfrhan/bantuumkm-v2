-- name: InsertHelp :exec
-- Waktunya diisi database.
INSERT INTO identity.recovery_helps (user_id, asked_tenant, asked_business, asked_by, asked_name, reason, solo) VALUES ($1, $2, $3, $4, $5, $6, $7);

-- name: LastHelp :one
-- Tanpa sidik kodenya, karena server admin memang tidak boleh membacanya.
SELECT id, user_id, asked_by, asked_name, reason, solo, asked_at, approved_by, approved_name, ready_at, ends_at, code_ends_at, closed_at, closed_why FROM identity.recovery_helps WHERE user_id = $1 ORDER BY asked_at DESC, id LIMIT 1;

-- name: OpenHelps :many
SELECT id, asked_tenant, asked_by, ready_at FROM identity.recovery_helps WHERE closed_at IS NULL AND ends_at > now() ORDER BY asked_at LIMIT 100;

-- name: ApproveHelp :execrows
UPDATE identity.recovery_helps SET approved_by = sqlc.arg(member)::uuid, approved_name = sqlc.arg(name)::text WHERE id = $1 AND closed_at IS NULL AND approved_by IS NULL AND ends_at > now() AND asked_by <> sqlc.arg(member)::uuid;

-- name: PutHelpCode :one
UPDATE identity.recovery_helps SET code_hash = sqlc.arg(code_hash)::bytea WHERE id = $1 AND closed_at IS NULL AND ready_at <= now() AND ends_at > now() RETURNING code_ends_at::timestamptz AS code_ends_at;

-- name: CloseHelp :execrows
UPDATE identity.recovery_helps SET closed_at = now(), closed_why = sqlc.arg(why)::text WHERE id = $1 AND closed_at IS NULL;

-- name: CloseStaleHelps :exec
-- Yang lewat waktunya ditutup sebelum minta yang baru, karena satu orang cuma boleh punya satu.
UPDATE identity.recovery_helps SET closed_at = now(), closed_why = 'cancelled' WHERE user_id = $1 AND closed_at IS NULL AND ends_at <= now();

-- name: PhoneMovedAt :one
SELECT phone_moved_at FROM identity.users WHERE id = $1;

-- name: WakeSweep :exec
UPDATE identity.sweeps SET next_at = now() WHERE tenant_id = $1;

-- name: MyHelp :one
SELECT id, asked_at, ready_at, code_at FROM identity.recovery_helps WHERE user_id = $1 AND closed_at IS NULL AND ends_at > now();

-- name: TryHelp :one
-- Percobaannya dihitung sebelum dibandingkan, jadi tebakan bersamaan tetap paling banyak sepuluh.
UPDATE identity.recovery_helps SET attempts = attempts + 1 WHERE user_id = $1 AND closed_at IS NULL AND code_ends_at > now() AND attempts < 10 RETURNING id, code_hash;

-- name: EndHelp :one
-- Dipakai atau ditolak pemiliknya. Usahanya disebut lagi buat catatan aktivitas.
UPDATE identity.recovery_helps SET closed_at = now(), closed_why = sqlc.arg(why)::text WHERE user_id = $1 AND closed_at IS NULL AND ends_at > now() AND (sqlc.narg(id)::uuid IS NULL OR id = sqlc.narg(id)::uuid) RETURNING id, asked_tenant, asked_business;

-- name: DropHelps :exec
UPDATE identity.recovery_helps SET closed_at = now(), closed_why = 'recovered' WHERE user_id = $1 AND closed_at IS NULL;
