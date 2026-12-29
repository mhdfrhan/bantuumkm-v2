-- +goose Up
-- Kode lewat WA. Kita tidak pernah mengirim duluan: orangnya mengirim pesan, baru dibalas kode.
-- Sebelum dibalas, code_hash kosong. Yang test cuma buat tim, jadi tidak punya akun dan nomor.
CREATE TABLE identity.wa_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL CHECK (purpose IN ('verify_phone', 'reset_password', 'test')),
  user_id uuid REFERENCES identity.users (id),
  phone_e164 text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  code_hash bytea CHECK (octet_length(code_hash) = 32),
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  replied_at timestamptz,
  closed_at timestamptz,
  CHECK (num_nulls(user_id, phone_e164) = CASE WHEN purpose = 'test' THEN 2 ELSE 0 END),
  CHECK (code_hash IS NULL OR (replied_at IS NOT NULL AND purpose <> 'test'))
);
CREATE INDEX wa_codes_open_idx ON identity.wa_codes (user_id, created_at DESC) WHERE replied_at IS NULL AND closed_at IS NULL;
ALTER TABLE identity.wa_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.wa_codes FORCE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON identity.wa_codes USING (user_id = app_user()) WITH CHECK (user_id = app_user());
CREATE POLICY answer_test ON identity.wa_codes TO bantu_app USING (purpose = 'test') WITH CHECK (purpose = 'test' AND replied_at IS NOT NULL);
CREATE POLICY team ON identity.wa_codes TO bantu_admin USING (true) WITH CHECK (purpose = 'test');
GRANT SELECT, INSERT, UPDATE (code_hash, attempts, expires_at, replied_at, closed_at) ON identity.wa_codes TO bantu_app;
GRANT SELECT (id, purpose, user_id, created_at, expires_at, replied_at), INSERT (purpose, expires_at), DELETE ON identity.wa_codes TO bantu_admin;

-- Keadaan nomor WA. Cuma satu baris. Menyalakan cuma bisa dari admin, mematikan bisa juga dari server pelanggan.
CREATE TABLE identity.wa_channel (
  only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one),
  enabled boolean NOT NULL DEFAULT false,
  link text NOT NULL DEFAULT 'empty' CHECK (link IN ('empty', 'up', 'down')),
  phone_e164 text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  link_at timestamptz NOT NULL DEFAULT now(),
  stop_reason text CHECK (stop_reason IN ('ban', 'limited', 'logged_out', 'replaced', 'refused')),
  stopped_at timestamptz,
  stop_until timestamptz,
  CHECK ((link = 'empty') = (phone_e164 IS NULL)),
  CHECK (NOT enabled OR (stop_reason IS NULL AND link <> 'empty')),
  CHECK ((stop_reason IS NULL) = (stopped_at IS NULL))
);
INSERT INTO identity.wa_channel DEFAULT VALUES;
-- +goose StatementBegin
CREATE FUNCTION identity.guard_wa_channel() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'bantu_app' AND ((NEW.enabled AND NOT OLD.enabled) OR (OLD.stop_reason IS NOT NULL AND NEW.stop_reason IS NULL)) THEN
    RAISE EXCEPTION 'kode lewat WA cuma bisa dinyalakan dari admin' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_wa_channel BEFORE UPDATE ON identity.wa_channel FOR EACH ROW EXECUTE FUNCTION identity.guard_wa_channel();
ALTER TABLE identity.wa_channel ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.wa_channel FORCE ROW LEVEL SECURITY;
CREATE POLICY servers ON identity.wa_channel TO bantu_app, bantu_admin USING (true) WITH CHECK (true);
GRANT SELECT, UPDATE ON identity.wa_channel TO bantu_app, bantu_admin;

-- Nomor yang diganti harus dibuktikan lagi, siapa pun yang menggantinya. Ini juga membersihkan kode waktu akunnya ditutup.
-- +goose StatementBegin
CREATE FUNCTION identity.phone_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164 THEN
    NEW.phone_verified_at := NULL;
    DELETE FROM identity.wa_codes WHERE user_id = OLD.id;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER phone_changed BEFORE UPDATE OF phone_e164 ON identity.users FOR EACH ROW EXECUTE FUNCTION identity.phone_changed();
GRANT UPDATE (phone_verified_at) ON identity.users TO bantu_app;

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter', 'store_order', 'store_chat', 'store_report', 'wa_request', 'wa_reply', 'wa_day'));
GRANT SELECT (purpose) ON identity.login_attempts TO bantu_admin;

-- +goose Down
REVOKE SELECT (purpose) ON identity.login_attempts FROM bantu_admin;
DELETE FROM identity.login_attempts WHERE purpose IN ('wa_request', 'wa_reply', 'wa_day');
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter', 'store_order', 'store_chat', 'store_report'));
REVOKE UPDATE (phone_verified_at) ON identity.users FROM bantu_app;
DROP TRIGGER phone_changed ON identity.users;
DROP FUNCTION identity.phone_changed();
DROP TABLE identity.wa_channel, identity.wa_codes;
DROP FUNCTION identity.guard_wa_channel();
