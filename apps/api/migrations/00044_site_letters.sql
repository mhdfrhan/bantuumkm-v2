-- Surat dari formulir situs, catatan lama yang ikut dibersihkan, dan jasa yang belum siap dijual.
-- +goose Up
-- Isinya terkunci. Server pelanggan cuma bisa menaruh, server admin cuma bisa membaca dan menandai.
CREATE TABLE backoffice.letters (
  id uuid PRIMARY KEY,
  topic text NOT NULL CHECK (topic IN ('umum', 'modul')),
  sealed bytea NOT NULL CHECK (octet_length(sealed) <= 20000),
  created_at timestamptz NOT NULL DEFAULT now(),
  done_at timestamptz,
  done_by text CHECK (char_length(done_by) BETWEEN 1 AND 80),
  CHECK ((done_at IS NULL) = (done_by IS NULL))
);
CREATE INDEX letters_open_idx ON backoffice.letters (created_at DESC) WHERE done_at IS NULL;
GRANT INSERT (id, topic, sealed) ON backoffice.letters TO bantu_app;
GRANT SELECT, UPDATE (done_at, done_by), DELETE ON backoffice.letters TO bantu_admin;
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter'));

-- Nomor kirim yang sudah dua bulan tidak mungkin dikirim ulang. Yang lebih baru tidak terlihat dari akun perawatan.
CREATE POLICY old_only ON idempotency_keys TO bantu_admin USING (created_at < now() - interval '60 days');
GRANT SELECT (created_at), DELETE ON idempotency_keys TO bantu_admin;
CREATE INDEX idempotency_keys_age_idx ON idempotency_keys (created_at);
GRANT DELETE ON identity.mail_outbox TO bantu_admin;

-- Tempat simpan berkas pelanggan baru ada di Fase 9, jadi jasa pindah data belum bisa dikerjakan.
UPDATE addon_versions SET status = 'draft' WHERE sku = 'migration' AND status = 'public';

-- +goose Down
UPDATE addon_versions SET status = 'public' WHERE id = 'migration-1';
REVOKE DELETE ON identity.mail_outbox FROM bantu_admin;
DROP INDEX idempotency_keys_age_idx;
REVOKE SELECT (created_at), DELETE ON idempotency_keys FROM bantu_admin;
DROP POLICY old_only ON idempotency_keys;
DELETE FROM identity.login_attempts WHERE purpose = 'letter';
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key'));
DROP TABLE backoffice.letters;
