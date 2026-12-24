-- +goose Up
-- Akun orang. Email dipakai memulihkan akun hanya setelah dicek.
ALTER TABLE identity.users
  ADD COLUMN email text CHECK (email = lower(email) AND char_length(email) BETWEEN 6 AND 254),
  ADD COLUMN email_verified_at timestamptz,
  ADD CONSTRAINT users_verified_email_check CHECK (email_verified_at IS NULL OR email IS NOT NULL);
CREATE UNIQUE INDEX users_verified_email_idx ON identity.users (email) WHERE email_verified_at IS NOT NULL;

-- remember mengikuti pilihan "ingat saya" di halaman masuk.
ALTER TABLE identity.sessions ADD COLUMN remember boolean NOT NULL DEFAULT true;

-- Faktor kedua. passkey tinggal ditambahkan di daftar kind saat dibuat.
CREATE TABLE identity.factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  kind text NOT NULL CHECK (kind IN ('totp')),
  sealed_secret bytea NOT NULL,
  confirmed_at timestamptz,
  last_step bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind)
);
CREATE TABLE identity.backup_codes (
  user_id uuid NOT NULL REFERENCES identity.users (id),
  code_hash bytea NOT NULL CHECK (octet_length(code_hash) = 32),
  used_at timestamptz,
  PRIMARY KEY (user_id, code_hash)
);
-- Kode yang dikirim ke email. Yang disimpan cuma sidiknya, dan sidiknya butuh kunci server.
CREATE TABLE identity.email_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  purpose text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  email text NOT NULL,
  code_hash bytea NOT NULL CHECK (octet_length(code_hash) = 32),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at timestamptz NOT NULL,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_codes_open_idx ON identity.email_codes (user_id, purpose) WHERE closed_at IS NULL;
-- Perangkat yang pernah berhasil masuk punya hitungan percobaan sendiri, jadi orang iseng tidak bisa mengunci pemilik aslinya.
CREATE TABLE identity.known_devices (
  token_hash bytea NOT NULL CHECK (octet_length(token_hash) = 32),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  PRIMARY KEY (token_hash, user_id)
);
CREATE INDEX known_devices_user_idx ON identity.known_devices (user_id) WHERE revoked_at IS NULL;
-- Satu akun hanya bisa membuat satu ruang usaha lewat pendaftaran, walau tombolnya ditekan berkali-kali.
CREATE TABLE identity.signups (
  user_id uuid PRIMARY KEY REFERENCES identity.users (id),
  tenant_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Surat yang menunggu dikirim. Isinya terkunci karena bisa memuat kode.
CREATE TABLE identity.mail_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sealed_message bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
CREATE TABLE identity.security_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES identity.users (id),
  event text NOT NULL CHECK (event ~ '^[a-z_]+$'),
  request_id text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_events_user_idx ON identity.security_events (user_id, occurred_at DESC);
-- Kode undangan dicari sebelum ruang usahanya diketahui, jadi tabelnya di sini dan tidak memuat data orang.
CREATE TABLE identity.invitations (
  tenant_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  code_hash bytea NOT NULL UNIQUE CHECK (octet_length(code_hash) = 32),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  PRIMARY KEY (tenant_id, membership_id)
);

ALTER TABLE identity.login_attempts ADD COLUMN purpose text NOT NULL DEFAULT 'login'
  CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation'));
DROP INDEX identity.login_attempts_account_idx;
DROP INDEX identity.login_attempts_ip_idx;
CREATE INDEX login_attempts_account_idx ON identity.login_attempts (purpose, account_key, attempted_at);
CREATE INDEX login_attempts_ip_idx ON identity.login_attempts (purpose, ip, attempted_at);

-- Tabel akun boleh dicari sebelum orangnya masuk, tapi hanya bisa ditambah dan diubah oleh orang itu sendiri.
ALTER TABLE identity.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.users FORCE ROW LEVEL SECURITY;
CREATE POLICY lookup ON identity.users FOR SELECT USING (true);
CREATE POLICY own_insert ON identity.users FOR INSERT WITH CHECK (id = app_user());
CREATE POLICY own_update ON identity.users FOR UPDATE USING (id = app_user()) WITH CHECK (id = app_user());
ALTER TABLE identity.factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.factors FORCE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON identity.factors USING (user_id = app_user()) WITH CHECK (user_id = app_user());
ALTER TABLE identity.backup_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.backup_codes FORCE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON identity.backup_codes USING (user_id = app_user()) WITH CHECK (user_id = app_user());
ALTER TABLE identity.email_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.email_codes FORCE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON identity.email_codes USING (user_id = app_user()) WITH CHECK (user_id = app_user());

GRANT INSERT (id, phone_e164, display_name, password_hash, email) ON identity.users TO bantu_app;
GRANT UPDATE (password_hash, email, email_verified_at) ON identity.users TO bantu_app;
GRANT SELECT, INSERT, UPDATE (sealed_secret, confirmed_at, last_step, created_at) ON identity.factors TO bantu_app;
GRANT SELECT, INSERT, UPDATE (used_at), DELETE ON identity.backup_codes TO bantu_app;
GRANT SELECT, INSERT, UPDATE (attempts, closed_at) ON identity.email_codes TO bantu_app;
GRANT SELECT, INSERT, UPDATE (last_used_at, revoked_at) ON identity.known_devices TO bantu_app;
GRANT INSERT ON identity.mail_outbox, identity.security_events TO bantu_app;
GRANT SELECT, INSERT ON identity.signups TO bantu_app;
GRANT SELECT, INSERT, UPDATE (code_hash, expires_at, used_at) ON identity.invitations TO bantu_app;

-- Orang di satu ruang usaha. user_id kosong selama undangannya belum diterima. Profil di sini milik usaha itu, bukan akun orangnya.
ALTER TABLE memberships NO FORCE ROW LEVEL SECURITY;
ALTER TABLE memberships
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN display_name text CHECK (char_length(display_name) BETWEEN 1 AND 80),
  ADD COLUMN phone_e164 text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  ADD COLUMN title text NOT NULL DEFAULT '' CHECK (char_length(title) <= 60),
  ADD COLUMN joined_at timestamptz,
  ADD COLUMN work_days smallint[] CHECK (cardinality(work_days) BETWEEN 1 AND 7 AND work_days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  ADD COLUMN work_start time,
  ADD COLUMN work_end time,
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid REFERENCES identity.users (id),
  ADD COLUMN purged_at timestamptz,
  ADD CONSTRAINT memberships_schedule_check CHECK ((work_days IS NULL) = (work_start IS NULL) AND (work_start IS NULL) = (work_end IS NULL) AND work_end > work_start),
  DROP CONSTRAINT memberships_status_check,
  ADD CONSTRAINT memberships_status_check CHECK (status IN ('active', 'inactive', 'revoked')),
  DROP CONSTRAINT memberships_tenant_id_user_id_key;
UPDATE memberships m SET display_name = u.display_name, phone_e164 = u.phone_e164, joined_at = u.created_at FROM identity.users u WHERE u.id = m.user_id;
ALTER TABLE memberships ALTER COLUMN display_name SET NOT NULL;
-- revoked berarti ada di Sampah. Setelah dihapus permanen, nomor WA dan namanya dibuang dan barisnya tinggal penanda.
ALTER TABLE memberships
  ADD CONSTRAINT memberships_trash_check CHECK (deleted_at IS NULL OR status = 'revoked'),
  ADD CONSTRAINT memberships_purge_check CHECK ((purged_at IS NOT NULL) = (phone_e164 IS NULL) AND (purged_at IS NULL OR deleted_at IS NOT NULL));
ALTER TABLE memberships ADD CONSTRAINT memberships_joined_check CHECK ((user_id IS NULL) = (joined_at IS NULL));
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX memberships_user_once_idx ON memberships (tenant_id, user_id) WHERE status <> 'revoked';
CREATE UNIQUE INDEX memberships_phone_once_idx ON memberships (tenant_id, phone_e164) WHERE status <> 'revoked';

-- Izin per menu menggantikan daftar kode. Kode izinnya dihitung dari sini di internal/access.
-- Kalau masih ada izin lama yang tersimpan, migrasi berhenti supaya tidak ada yang hilang diam-diam.
ALTER TABLE role_permissions NO FORCE ROW LEVEL SECURITY;
-- +goose StatementBegin
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM role_permissions) THEN RAISE EXCEPTION 'role_permissions masih berisi. Pindahkan dulu ke role_modules.'; END IF;
END $$;
-- +goose StatementEnd
DROP TABLE role_permissions, permissions;
ALTER TABLE roles
  DROP CONSTRAINT roles_code_check,
  ADD CONSTRAINT roles_code_check CHECK (code IN ('owner', 'manager', 'cashier', 'order_taker', 'inventory', 'finance', 'operator')),
  ADD COLUMN description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 120),
  ADD COLUMN max_discount_pct smallint NOT NULL DEFAULT 0 CHECK (max_discount_pct BETWEEN 0 AND 100),
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid REFERENCES identity.users (id),
  ADD COLUMN purged_at timestamptz,
  ADD CONSTRAINT roles_purge_check CHECK (purged_at IS NULL OR deleted_at IS NOT NULL),
  ADD CONSTRAINT roles_builtin_stays_check CHECK (deleted_at IS NULL OR code IS NULL),
  DROP CONSTRAINT roles_tenant_id_name_key;
CREATE UNIQUE INDEX roles_name_once_idx ON roles (tenant_id, lower(name)) WHERE deleted_at IS NULL;
CREATE TABLE role_modules (
  tenant_id uuid NOT NULL,
  role_id uuid NOT NULL,
  module_key text NOT NULL CHECK (module_key ~ '^[a-z_]{2,40}$'),
  level text NOT NULL CHECK (level IN ('view', 'own', 'edit', 'manage')),
  PRIMARY KEY (tenant_id, role_id, module_key),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles (tenant_id, id)
);
CREATE TABLE role_specials (
  tenant_id uuid NOT NULL,
  role_id uuid NOT NULL,
  special text NOT NULL CHECK (special IN ('revenue', 'cost', 'price', 'export')),
  PRIMARY KEY (tenant_id, role_id, special),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles (tenant_id, id)
);
-- Satu orang punya satu peran di satu tempat, jadi tidak ada izin yang tercampur.
ALTER TABLE role_assignments
  DROP CONSTRAINT role_assignments_tenant_id_membership_id_role_id_business_i_key,
  ADD CONSTRAINT role_assignments_place_key UNIQUE NULLS NOT DISTINCT (tenant_id, membership_id, business_id, outlet_id);

-- Usaha dan cabang. Panjang namanya mengikuti layar.
ALTER TABLE tenants DROP CONSTRAINT tenants_name_check, ADD CONSTRAINT tenants_name_check CHECK (char_length(name) BETWEEN 1 AND 80);
ALTER TABLE roles DROP CONSTRAINT roles_name_check, ADD CONSTRAINT roles_name_check CHECK (char_length(name) BETWEEN 1 AND 40);
ALTER TABLE businesses
  DROP CONSTRAINT businesses_name_check,
  ADD CONSTRAINT businesses_name_check CHECK (char_length(name) BETWEEN 1 AND 80),
  ADD COLUMN receipt_address text NOT NULL DEFAULT '' CHECK (char_length(receipt_address) <= 120),
  ADD COLUMN receipt_phone text NOT NULL DEFAULT '' CHECK (char_length(receipt_phone) <= 30),
  ADD COLUMN receipt_footer text NOT NULL DEFAULT 'Makasih, datang lagi ya' CHECK (char_length(receipt_footer) <= 80),
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0);
ALTER TABLE outlets
  DROP CONSTRAINT outlets_name_check,
  ADD CONSTRAINT outlets_name_check CHECK (char_length(name) BETWEEN 1 AND 60),
  ADD COLUMN kind text NOT NULL DEFAULT 'branch' CHECK (kind IN ('branch', 'warehouse')),
  ADD COLUMN resting_at timestamptz,
  ADD COLUMN opens_at time,
  ADD COLUMN closes_at time,
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid REFERENCES identity.users (id),
  ADD COLUMN purged_at timestamptz,
  ADD CONSTRAINT outlets_trash_check CHECK ((deleted_at IS NOT NULL) = (status = 'archived') AND (purged_at IS NULL OR deleted_at IS NOT NULL)),
  ADD CONSTRAINT outlets_timezone_check CHECK (timezone IN ('Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura')),
  ADD CONSTRAINT outlets_hours_check CHECK ((opens_at IS NULL) = (closes_at IS NULL) AND opens_at <> closes_at);
CREATE UNIQUE INDEX outlets_name_once_idx ON outlets (tenant_id, business_id, lower(name)) WHERE status = 'active';
CREATE TABLE outlet_devices (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  printer_mm smallint CHECK (printer_mm IN (58, 80)),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  removed_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
CREATE INDEX outlet_devices_outlet_idx ON outlet_devices (tenant_id, business_id, outlet_id) WHERE removed_at IS NULL;
CREATE TABLE enabled_modules (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  module_key text NOT NULL CHECK (module_key ~ '^[a-z_]{2,40}$'),
  enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, business_id, module_key),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);

-- Usulan jenis usaha baru dari pendaftaran. Pemiliknya langsung memakai cara kerja terdekat, admin meninjau di Fase 7.
CREATE TABLE template_requests (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  suggested_name text NOT NULL CHECK (char_length(suggested_name) BETWEEN 1 AND 80),
  story text NOT NULL CHECK (char_length(story) <= 500),
  group_id text NOT NULL REFERENCES business_groups (id),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);

-- Paket. Isinya sama dengan packages/data/src/pengaturan.ts dan diperiksa contracts/cek-peta-server.mjs. Harganya menyusul bersama tagihan.
CREATE TABLE plan_versions (
  id text PRIMARY KEY,
  plan text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  name text NOT NULL,
  rank integer NOT NULL,
  outlet_limit integer NOT NULL CHECK (outlet_limit >= 0),
  staff_limit integer NOT NULL CHECK (staff_limit >= 0),
  features text[] NOT NULL,
  is_current boolean NOT NULL,
  UNIQUE (plan, version)
);
CREATE UNIQUE INDEX plan_versions_current_idx ON plan_versions (plan) WHERE is_current;
INSERT INTO plan_versions (id, plan, version, name, rank, outlet_limit, staff_limit, features, is_current) VALUES
  ('mulai-1', 'mulai', 1, 'Mulai', 0, 1, 3, '{}', true),
  ('tumbuh-1', 'tumbuh', 1, 'Tumbuh', 1, 3, 15, '{absensi,resep,batch,kirim_sebagian,termin}', true),
  ('maju-1', 'maju', 1, 'Maju', 2, 8, 40, '{peran_sendiri,banding_cabang,dukungan}', true),
  ('khusus-1', 'khusus', 1, 'Khusus', 3, 0, 0, '{}', true);
-- Satu baris satu masa. Yang berlaku adalah masa terakhir yang sudah mulai.
CREATE TABLE subscriptions (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  plan_version_id text NOT NULL REFERENCES plan_versions (id),
  kind text NOT NULL CHECK (kind IN ('trial', 'paid')),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  outlet_limit integer CHECK (outlet_limit > 0),
  staff_limit integer CHECK (staff_limit > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, start_at),
  CHECK (end_at > start_at)
);
CREATE UNIQUE INDEX subscriptions_one_trial_idx ON subscriptions (tenant_id) WHERE kind = 'trial';

ALTER TABLE role_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE role_specials ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_specials FORCE ROW LEVEL SECURITY;
ALTER TABLE outlet_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlet_devices FORCE ROW LEVEL SECURITY;
ALTER TABLE enabled_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE enabled_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON role_modules USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON role_specials USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON outlet_devices USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON enabled_modules USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
ALTER TABLE template_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON template_requests USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY tenant_scope ON subscriptions USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());

-- Lapisan terakhir kalau kode server salah: pemilik cuma satu, dipasang saat usahanya dibuat, dan tidak bisa dipindah dari menu mana pun.
-- +goose StatementBegin
CREATE FUNCTION guard_owner_assignment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM roles r WHERE r.tenant_id = OLD.tenant_id AND r.id = OLD.role_id AND r.is_owner) THEN
    RAISE EXCEPTION 'penugasan pemilik tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF EXISTS (SELECT 1 FROM roles r WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.role_id AND r.is_owner) THEN
    IF NEW.business_id IS NOT NULL OR EXISTS (
      SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id WHERE a.tenant_id = NEW.tenant_id AND r.is_owner
    ) THEN
      RAISE EXCEPTION 'ruang usaha ini sudah punya pemilik' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_owner BEFORE INSERT OR UPDATE OR DELETE ON role_assignments FOR EACH ROW EXECUTE FUNCTION guard_owner_assignment();
-- +goose StatementBegin
CREATE FUNCTION guard_owner_membership() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.status <> 'active' OR NEW.user_id IS DISTINCT FROM OLD.user_id) AND EXISTS (
    SELECT 1 FROM role_assignments a JOIN roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
    WHERE a.tenant_id = OLD.tenant_id AND a.membership_id = OLD.id AND r.is_owner
  ) THEN
    RAISE EXCEPTION 'pemilik tidak bisa dinonaktifkan' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_owner BEFORE UPDATE ON memberships FOR EACH ROW EXECUTE FUNCTION guard_owner_membership();
-- +goose StatementBegin
CREATE FUNCTION guard_owner_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.is_owner OR NEW.code IS DISTINCT FROM OLD.code OR OLD.purged_at IS NOT NULL THEN
    RAISE EXCEPTION 'peran pemilik tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_owner BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION guard_owner_role();

GRANT SELECT ON plan_versions, role_modules, role_specials, outlet_devices, enabled_modules, subscriptions TO bantu_app;
GRANT INSERT (id, name) ON tenants TO bantu_app;
GRANT INSERT (tenant_id, id, user_id, display_name, phone_e164, title, joined_at) ON memberships TO bantu_app;
GRANT UPDATE (user_id, status, access_version, display_name, phone_e164, title, joined_at, work_days, work_start, work_end, version, deleted_at, deleted_by, purged_at) ON memberships TO bantu_app;
GRANT INSERT (tenant_id, id, name, template_id) ON businesses TO bantu_app;
GRANT UPDATE (name, template_id, receipt_address, receipt_phone, receipt_footer, version) ON businesses TO bantu_app;
GRANT INSERT (tenant_id, business_id, id, name, timezone) ON outlets TO bantu_app;
GRANT UPDATE (status, timezone, resting_at, opens_at, closes_at, deleted_at, deleted_by, purged_at) ON outlets TO bantu_app;
GRANT INSERT (tenant_id, id, code, name, description, max_discount_pct) ON roles TO bantu_app;
GRANT UPDATE (name, description, max_discount_pct, version, deleted_at, deleted_by, purged_at) ON roles TO bantu_app;
GRANT INSERT, DELETE ON role_modules, role_specials TO bantu_app;
GRANT INSERT (tenant_id, membership_id, role_id, business_id, outlet_id), UPDATE (role_id, outlet_id) ON role_assignments TO bantu_app;
GRANT INSERT (tenant_id, business_id, outlet_id, id, name, printer_mm), UPDATE (name, printer_mm, removed_at) ON outlet_devices TO bantu_app;
GRANT INSERT, UPDATE (enabled, updated_at) ON enabled_modules TO bantu_app;
GRANT INSERT (tenant_id, business_id, suggested_name, story, group_id) ON template_requests TO bantu_app;
-- Akun server cuma bisa memasang masa coba. Masa berbayar menunggu jalur tagihan di Fase 6.
GRANT INSERT ON subscriptions TO bantu_app;
CREATE POLICY trial_only ON subscriptions AS RESTRICTIVE FOR INSERT WITH CHECK (kind = 'trial' AND end_at <= start_at + interval '14 days' AND start_at <= now());

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN RAISE EXCEPTION 'Migrasi 00003 tidak bisa mundur tanpa kehilangan data akun. Pulihkan dari cadangan.'; END $$;
-- +goose StatementEnd
