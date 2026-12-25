-- +goose Up
-- Laporan, absensi, dan nota yang dijual waktu internet putus. Alasannya di docs/decisions/0008-laporan-absensi-tanpa-internet.md.

-- Awal hari di zona waktu cabangnya. days_ago 0 berarti hari ini.
-- +goose StatementBegin
CREATE FUNCTION day_start(zone text, days_ago integer) RETURNS timestamptz LANGUAGE sql STABLE AS $$
  SELECT (date_trunc('day', now() AT TIME ZONE zone) - make_interval(days => days_ago)) AT TIME ZONE zone
$$;
-- +goose StatementEnd
CREATE INDEX audit_events_business_idx ON audit_events (tenant_id, business_id, occurred_at DESC, id DESC);

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin'));

-- Dibuat waktu pemilik menyalakan absensi. Foto muka cuma wajib kalau pemiliknya memilih begitu.
CREATE TABLE attendance_settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  tolerance smallint NOT NULL DEFAULT 10 CHECK (tolerance BETWEEN 0 AND 120),
  photo_required boolean NOT NULL DEFAULT false,
  since date NOT NULL,
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
-- PIN cuma disimpan sidiknya, dibuat dengan kunci server.
CREATE TABLE attendance_members (
  tenant_id uuid NOT NULL,
  membership_id uuid NOT NULL,
  pin_hash bytea CHECK (octet_length(pin_hash) = 32),
  photo_agreed_at timestamptz,
  PRIMARY KEY (tenant_id, membership_id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES memberships (tenant_id, id)
);
CREATE TABLE attendance_records (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL,
  -- Tanggal di cabangnya waktu masuk. Yang kerjanya lewat tengah malam tetap satu catatan.
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('present', 'leave', 'sick')),
  clock_in timestamptz,
  clock_out timestamptz,
  late_minutes smallint NOT NULL DEFAULT 0 CHECK (late_minutes BETWEEN 0 AND 1440),
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 200),
  -- Diisi kalau foto wajib tapi kameranya tidak bisa dipakai.
  no_photo_in text CHECK (char_length(no_photo_in) BETWEEN 1 AND 200),
  no_photo_out text CHECK (char_length(no_photo_out) BETWEEN 1 AND 200),
  status text NOT NULL CHECK (status IN ('ok', 'pending', 'rejected')),
  decided_by uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, id, membership_id),
  CHECK ((kind = 'present') = (clock_in IS NOT NULL)),
  CHECK (clock_out IS NULL OR clock_out >= clock_in),
  CHECK (kind = 'present' OR (clock_out IS NULL AND late_minutes = 0 AND reason <> '')),
  CHECK (decided_by <> membership_id),
  CHECK (status <> 'rejected' OR decided_by IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id)
);
CREATE UNIQUE INDEX attendance_records_once_idx ON attendance_records (tenant_id, membership_id, day) WHERE status <> 'rejected';
CREATE INDEX attendance_records_day_idx ON attendance_records (tenant_id, business_id, day);
-- Jam sebelum dibetulin. Hanya ditambah, dan tidak bisa untuk catatannya sendiri.
CREATE TABLE attendance_fixes (
  tenant_id uuid NOT NULL,
  record_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL,
  actor_id uuid NOT NULL CHECK (actor_id <> membership_id),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 200),
  old_in timestamptz,
  old_out timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, record_id, membership_id) REFERENCES attendance_records (tenant_id, id, membership_id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX attendance_fixes_record_idx ON attendance_fixes (tenant_id, record_id, created_at);
-- +goose StatementBegin
CREATE FUNCTION guard_attendance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'rejected' THEN RAISE EXCEPTION 'catatan yang sudah ditolak tidak bisa diubah' USING ERRCODE = '42501'; END IF;
  IF ((OLD.clock_in IS NOT NULL AND NEW.clock_in IS DISTINCT FROM OLD.clock_in) OR (OLD.clock_out IS NOT NULL AND NEW.clock_out IS DISTINCT FROM OLD.clock_out) OR NEW.kind <> OLD.kind)
    AND NOT EXISTS (SELECT 1 FROM attendance_fixes f WHERE f.tenant_id = OLD.tenant_id AND f.record_id = OLD.id AND f.created_at = now()
      AND f.old_in IS NOT DISTINCT FROM OLD.clock_in AND f.old_out IS NOT DISTINCT FROM OLD.clock_out) THEN
    RAISE EXCEPTION 'jam absen cuma bisa diubah lewat pembetulan yang tercatat' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_hours BEFORE UPDATE ON attendance_records FOR EACH ROW EXECUTE FUNCTION guard_attendance();
-- Foto wajah dikunci dengan kunci server dan dibuang setelah masa simpannya lewat.
CREATE TABLE attendance_photos (
  tenant_id uuid NOT NULL,
  record_id uuid NOT NULL,
  moment text NOT NULL CHECK (moment IN ('in', 'out')),
  sealed bytea NOT NULL CHECK (octet_length(sealed) <= 131072),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, record_id, moment),
  FOREIGN KEY (tenant_id, record_id) REFERENCES attendance_records (tenant_id, id)
);
CREATE INDEX attendance_photos_expiry_idx ON attendance_photos (tenant_id, expires_at);

-- Izin jualan tanpa internet untuk satu perangkat, satu kasir, dan satu laci yang dibuka waktu masih tersambung.
CREATE TABLE offline_permits (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL,
  shift_id uuid NOT NULL,
  member_id uuid NOT NULL,
  key_hash bytea NOT NULL CHECK (octet_length(key_hash) = 32),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '8 hours'),
  FOREIGN KEY (tenant_id, device_id) REFERENCES outlet_devices (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, shift_id) REFERENCES cash_shifts (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id)
);
-- Bukti kiriman dari perangkat. Isinya tidak pernah berubah, walau notanya ditahan atau tidak jadi dicatat.
CREATE TABLE offline_sales (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  permit_id uuid NOT NULL,
  sequence integer NOT NULL CHECK (sequence > 0),
  sold_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  sent_by uuid NOT NULL,
  content jsonb NOT NULL,
  content_hash bytea NOT NULL CHECK (octet_length(content_hash) = 32),
  summary text NOT NULL CHECK (char_length(summary) <= 2000),
  total rupiah NOT NULL CHECK (total >= 0),
  status text NOT NULL CHECK (status IN ('posted', 'review', 'voided')),
  held_code text CHECK (char_length(held_code) BETWEEN 1 AND 40),
  held_reason text CHECK (char_length(held_reason) BETWEEN 1 AND 300),
  sale_id uuid,
  decided_by uuid,
  decision_note text CHECK (char_length(decision_note) BETWEEN 1 AND 160),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, permit_id, sequence),
  UNIQUE (tenant_id, sale_id),
  CHECK ((status = 'posted') = (sale_id IS NOT NULL)),
  CHECK ((held_code IS NULL) = (held_reason IS NULL) AND (status = 'posted' OR held_code IS NOT NULL)),
  CHECK (CASE WHEN status = 'review' OR held_code IS NULL THEN decided_by IS NULL ELSE decided_by IS NOT NULL END),
  CHECK (status <> 'voided' OR decision_note IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id, outlet_id, permit_id) REFERENCES offline_permits (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, sale_id) REFERENCES sales (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, sent_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX offline_sales_review_idx ON offline_sales (tenant_id, outlet_id, sold_at DESC) WHERE status = 'review';
-- +goose StatementBegin
CREATE FUNCTION guard_offline_sale() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'review' THEN RAISE EXCEPTION 'nota ini sudah diputuskan' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_decided BEFORE UPDATE ON offline_sales FOR EACH ROW EXECUTE FUNCTION guard_offline_sale();

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['attendance_settings', 'attendance_members', 'attendance_records', 'attendance_fixes', 'attendance_photos', 'offline_permits', 'offline_sales'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (tolerance, photo_required, since) ON attendance_settings TO bantu_app;
GRANT UPDATE (pin_hash, photo_agreed_at), DELETE ON attendance_members TO bantu_app;
GRANT UPDATE (kind, clock_in, clock_out, late_minutes, no_photo_out, status, decided_by) ON attendance_records TO bantu_app;
GRANT DELETE ON attendance_photos TO bantu_app;
GRANT UPDATE (status, sale_id, decided_by, decision_note) ON offline_sales TO bantu_app;

-- +goose Down
-- +goose StatementBegin
-- Tanpa ini, kunci per usaha membuat semua tabel terlihat kosong.
ALTER TABLE attendance_records NO FORCE ROW LEVEL SECURITY;
ALTER TABLE offline_sales NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM attendance_records) OR EXISTS (SELECT 1 FROM offline_sales) THEN RAISE EXCEPTION 'Migrasi 00005 tidak bisa mundur tanpa kehilangan absen atau bukti uang. Pulihkan dari cadangan.'; END IF;
END $$;
-- +goose StatementEnd
DROP TABLE offline_sales, offline_permits, attendance_photos, attendance_fixes, attendance_records, attendance_members, attendance_settings;
DROP FUNCTION guard_offline_sale(), guard_attendance(), day_start(text, integer);
DROP INDEX audit_events_business_idx;
DELETE FROM identity.login_attempts WHERE purpose = 'attendance_pin';
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation'));
