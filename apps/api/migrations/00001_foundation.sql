-- +goose Up
CREATE SCHEMA identity;
GRANT USAGE ON SCHEMA identity TO bantu_app;

-- Identitas berlaku lintas ruang usaha, jadi tidak memakai RLS. Penjaganya adalah hak kolom yang sempit.
CREATE TABLE identity.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 text NOT NULL UNIQUE CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  password_hash text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE identity.sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  mfa_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX sessions_user_idx ON identity.sessions (user_id) WHERE revoked_at IS NULL;
-- account_key adalah sidik nomor, bukan nomornya.
CREATE TABLE identity.login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_key bytea NOT NULL,
  ip inet NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  succeeded boolean NOT NULL DEFAULT false
);
CREATE INDEX login_attempts_account_idx ON identity.login_attempts (account_key, attempted_at) WHERE NOT succeeded;
CREATE INDEX login_attempts_ip_idx ON identity.login_attempts (ip, attempted_at) WHERE NOT succeeded;

GRANT SELECT ON identity.users TO bantu_app;
GRANT SELECT, INSERT, UPDATE (last_seen_at, mfa_at, revoked_at) ON identity.sessions TO bantu_app;
GRANT SELECT, INSERT, UPDATE (succeeded) ON identity.login_attempts TO bantu_app;

-- Konteks hanya hidup selama satu transaksi. Kosong berarti tidak ada baris yang terlihat.
CREATE FUNCTION app_tenant() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;
CREATE FUNCTION app_user() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

-- Katalog global, ID mengikuti docs/blueprint-v2/data/templates.json.
CREATE TABLE business_templates (
  id text PRIMARY KEY,
  group_id text NOT NULL,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pilot', 'public', 'retired'))
);
INSERT INTO business_templates (id, group_id, name, status) VALUES
  ('kelontong', 'retail', 'Kelontong & sembako', 'draft'),
  ('laundry', 'work', 'Laundry kiloan', 'draft');

CREATE TABLE permissions (code text PRIMARY KEY);
INSERT INTO permissions (code) VALUES
  ('billing.manage'), ('cash.operate'), ('inventory.read_available'), ('orders.create'), ('orders.handover'),
  ('orders.process'), ('outlet.manage'), ('receipt.reprint'), ('sales.create'), ('sales.read_all'), ('sales.read_own');

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE memberships (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  access_version integer NOT NULL DEFAULT 1 CHECK (access_version > 0),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, user_id)
);
CREATE INDEX memberships_user_idx ON memberships (user_id);
CREATE TABLE businesses (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  template_id text NOT NULL REFERENCES business_templates (id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  PRIMARY KEY (tenant_id, id)
);
CREATE TABLE outlets (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  timezone text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE roles (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text CHECK (code IN ('owner', 'manager', 'cashier', 'inventory', 'finance', 'operator')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 40),
  is_owner boolean GENERATED ALWAYS AS (coalesce(code = 'owner', false)) STORED,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, name),
  UNIQUE (tenant_id, code)
);
CREATE TABLE role_permissions (
  tenant_id uuid NOT NULL,
  role_id uuid NOT NULL,
  permission text NOT NULL REFERENCES permissions (code),
  PRIMARY KEY (tenant_id, role_id, permission),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles (tenant_id, id)
);
-- business_id dan outlet_id kosong berarti seluruh ruang usaha.
CREATE TABLE role_assignments (
  tenant_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL,
  business_id uuid,
  outlet_id uuid,
  PRIMARY KEY (tenant_id, id),
  UNIQUE NULLS NOT DISTINCT (tenant_id, membership_id, role_id, business_id, outlet_id),
  CHECK (outlet_id IS NULL OR business_id IS NOT NULL),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
CREATE TABLE audit_events (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_user_id uuid NOT NULL REFERENCES identity.users (id),
  business_id uuid,
  outlet_id uuid,
  action text NOT NULL,
  object_id uuid NOT NULL,
  changes jsonb NOT NULL,
  request_id text NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE INDEX audit_events_time_idx ON audit_events (tenant_id, occurred_at DESC, id DESC);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses FORCE ROW LEVEL SECURITY;
ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlets FORCE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_scope ON memberships USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON businesses USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON outlets USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON roles USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON role_permissions USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON role_assignments USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON audit_events USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON tenants USING (id = app_tenant()) WITH CHECK (id = app_tenant());
-- Jalur masuk: sebelum memilih ruang usaha, orang hanya melihat keanggotaannya sendiri.
CREATE POLICY own_membership ON memberships FOR SELECT USING (app_tenant() IS NULL AND user_id = app_user());
CREATE POLICY own_tenant ON tenants FOR SELECT USING (
  app_tenant() IS NULL AND EXISTS (SELECT 1 FROM memberships m WHERE m.tenant_id = tenants.id AND m.user_id = app_user() AND m.status = 'active')
);

GRANT SELECT ON business_templates, permissions, tenants, memberships, businesses, outlets, roles, role_permissions, role_assignments TO bantu_app;
GRANT UPDATE (name, version) ON outlets TO bantu_app;
GRANT SELECT, INSERT ON audit_events TO bantu_app;

-- +goose Down
DROP TABLE audit_events, role_assignments, role_permissions, roles, outlets, businesses, memberships, tenants, permissions, business_templates;
DROP FUNCTION app_tenant(), app_user();
DROP TABLE identity.login_attempts, identity.sessions, identity.users;
DROP SCHEMA identity;
