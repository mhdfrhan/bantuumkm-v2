-- +goose Up
-- Sesi aplikasi HP. Tokennya diturunkan dari garam, nomor putaran, dan kunci server, jadi tidak ada token yang tersimpan di sini.
CREATE TABLE identity.app_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  device_hash bytea NOT NULL CHECK (octet_length(device_hash) = 32),
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  device_name text NOT NULL CHECK (char_length(device_name) BETWEEN 1 AND 60),
  salt bytea NOT NULL CHECK (octet_length(salt) = 32),
  -- Naik tiap token penyegar dipakai. settled berarti token putaran ini sudah pernah dipakai pemiliknya.
  generation integer NOT NULL DEFAULT 1 CHECK (generation > 0),
  settled boolean NOT NULL DEFAULT false,
  access_until timestamptz NOT NULL,
  remember boolean NOT NULL,
  pin_hash bytea CHECK (octet_length(pin_hash) = 32),
  locked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_for text CHECK (revoked_for IN ('logout', 'replaced', 'reused', 'removed', 'cut')),
  CHECK (locked_at IS NULL OR pin_hash IS NOT NULL),
  CHECK ((revoked_at IS NULL) = (revoked_for IS NULL))
);
CREATE UNIQUE INDEX app_sessions_live_idx ON identity.app_sessions (user_id, device_hash) WHERE revoked_at IS NULL;

-- Kunci publik untuk masuk pakai sidik jari. Kunci pribadinya tidak pernah keluar dari HP.
CREATE TABLE identity.app_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  device_hash bytea NOT NULL CHECK (octet_length(device_hash) = 32),
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  device_name text NOT NULL CHECK (char_length(device_name) BETWEEN 1 AND 60),
  public_key bytea NOT NULL UNIQUE CHECK (octet_length(public_key) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX app_keys_live_idx ON identity.app_keys (user_id, device_hash) WHERE revoked_at IS NULL;

CREATE TABLE identity.app_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL REFERENCES identity.app_keys (id),
  nonce bytea NOT NULL CHECK (octet_length(nonce) = 32),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 minutes',
  used_at timestamptz
);
CREATE INDEX app_challenges_expiry_idx ON identity.app_challenges (expires_at);

GRANT SELECT, INSERT, UPDATE (generation, settled, access_until, pin_hash, locked_at, last_seen_at, revoked_at, revoked_for) ON identity.app_sessions TO bantu_app;
GRANT SELECT, INSERT, UPDATE (last_used_at, revoked_at) ON identity.app_keys TO bantu_app;
GRANT SELECT, INSERT, UPDATE (used_at), DELETE ON identity.app_challenges TO bantu_app;
-- Admin cuma bisa mengeluarkan orang dan membuang yang basi. Garamnya tidak kebaca.
GRANT SELECT (id, user_id, platform, device_name, created_at, last_seen_at, expires_at, revoked_at), UPDATE (revoked_at, revoked_for), DELETE ON identity.app_sessions TO bantu_admin;
GRANT SELECT (user_id, revoked_at), UPDATE (revoked_at) ON identity.app_keys TO bantu_admin;

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key'));

-- +goose Down
DELETE FROM identity.login_attempts WHERE purpose IN ('app_pin', 'app_key');
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking'));
DROP TABLE identity.app_challenges, identity.app_keys, identity.app_sessions;
