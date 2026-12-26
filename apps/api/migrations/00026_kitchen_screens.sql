-- Layar dapur: tablet tanpa akun yang cuma bisa melihat dan memindah pesanan dapur di satu cabang.
-- +goose Up
UPDATE plan_versions SET features = features || ARRAY['layar_dapur'] WHERE plan = 'tumbuh' AND is_current AND NOT 'layar_dapur' = ANY(features);

CREATE TABLE kitchen_screens (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  removed_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX kitchen_screens_outlet_idx ON kitchen_screens (tenant_id, outlet_id) WHERE removed_at IS NULL;
ALTER TABLE kitchen_screens ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_screens FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON kitchen_screens USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (last_seen_at, removed_at) ON kitchen_screens TO bantu_app;

-- Kunci tablet dicari sebelum ruang usahanya diketahui, jadi tabelnya di sini dan cuma berisi sidik dan nomor.
-- Yang belum dipasang belum punya ruang usaha, dan kodenya tampil di tablet lalu dimasukkan pemilik.
CREATE TABLE identity.screen_keys (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  code_hash bytea UNIQUE CHECK (octet_length(code_hash) = 32),
  code_expires_at timestamptz,
  tenant_id uuid,
  screen_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, screen_id),
  CHECK ((tenant_id IS NULL) = (screen_id IS NULL) AND (tenant_id IS NULL) = (code_hash IS NOT NULL) AND (code_hash IS NULL) = (code_expires_at IS NULL))
);
CREATE INDEX screen_keys_waiting_idx ON identity.screen_keys (code_expires_at) WHERE tenant_id IS NULL;
GRANT SELECT, INSERT, DELETE, UPDATE (code_hash, code_expires_at, tenant_id, screen_id) ON identity.screen_keys TO bantu_app;

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code'));

-- +goose Down
DELETE FROM identity.login_attempts WHERE purpose IN ('screen_ask', 'screen_code');
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin'));
DROP TABLE identity.screen_keys;
DROP TABLE kitchen_screens;
UPDATE plan_versions SET features = array_remove(features, 'layar_dapur') WHERE plan = 'tumbuh' AND is_current;
