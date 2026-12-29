-- +goose Up
-- Bantuan tim buat pemilik yang lupa kata sandi. Semua waktu dan aturannya dijaga di sini, jadi server admin yang dibajak pun tidak bisa memendekkannya.
CREATE TABLE identity.recovery_helps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  -- Usaha yang dibuka tim waktu memintanya, supaya tercatat di aktivitas usaha itu.
  asked_tenant uuid NOT NULL REFERENCES tenants (id),
  asked_business uuid NOT NULL,
  asked_by uuid NOT NULL REFERENCES backoffice.members (id),
  asked_name text NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 200),
  -- Tidak ada orang kedua yang bisa menyetujui, jadi diganti jeda 24 jam.
  solo boolean NOT NULL,
  asked_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid REFERENCES backoffice.members (id),
  approved_name text,
  approved_at timestamptz,
  ready_at timestamptz,
  ends_at timestamptz NOT NULL DEFAULT now(),
  code_hash bytea CHECK (octet_length(code_hash) = 32),
  code_at timestamptz,
  code_ends_at timestamptz,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 10),
  closed_at timestamptz,
  closed_why text CHECK (closed_why IN ('used', 'refused', 'declined', 'cancelled', 'changed', 'recovered')),
  CHECK (approved_by <> asked_by),
  CHECK (num_nulls(approved_by, approved_name, approved_at) IN (0, 3)),
  CHECK (num_nulls(code_hash, code_at, code_ends_at) IN (0, 3)),
  CHECK ((closed_at IS NULL) = (closed_why IS NULL)),
  CHECK (ready_at IS NULL OR approved_at IS NOT NULL OR ready_at >= asked_at + interval '24 hours'),
  CHECK (code_at IS NULL OR (ready_at IS NOT NULL AND code_at >= ready_at AND code_ends_at <= code_at + interval '30 minutes'))
);
CREATE UNIQUE INDEX recovery_helps_open_idx ON identity.recovery_helps (user_id) WHERE closed_at IS NULL;
CREATE INDEX recovery_helps_user_idx ON identity.recovery_helps (user_id, asked_at DESC);

ALTER TABLE identity.users ADD COLUMN phone_moved_at timestamptz; -- kapan tim mengganti nomor buat masuknya
GRANT SELECT (phone_moved_at) ON identity.users TO bantu_admin;

-- +goose StatementBegin
CREATE FUNCTION identity.guard_recovery_help() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF EXISTS (SELECT 1 FROM identity.users WHERE id = NEW.user_id AND phone_moved_at > now() - interval '24 hours') THEN
      RAISE EXCEPTION 'nomornya baru diganti tim' USING ERRCODE = '42501';
    END IF;
    NEW.asked_at := now();
    NEW.ready_at := CASE WHEN NEW.solo THEN now() + interval '24 hours' END;
    NEW.ends_at := now() + CASE WHEN NEW.solo THEN interval '48 hours' ELSE interval '24 hours' END;
    RETURN NEW;
  END IF;
  IF OLD.closed_at IS NOT NULL THEN RAISE EXCEPTION 'permintaan ini sudah selesai' USING ERRCODE = '42501'; END IF;
  IF NEW.closed_at IS NOT NULL THEN NEW.closed_at := now(); END IF;
  IF NEW.approved_by IS DISTINCT FROM OLD.approved_by THEN
    IF OLD.approved_by IS NOT NULL OR OLD.ends_at <= now() OR NOT EXISTS (SELECT 1 FROM backoffice.members WHERE id = NEW.approved_by AND active AND deleted_at IS NULL AND ready_at <= now() - interval '24 hours') THEN
      RAISE EXCEPTION 'tidak bisa disetujui' USING ERRCODE = '42501';
    END IF;
    NEW.approved_at := now();
    NEW.ready_at := least(OLD.ready_at, now());
    NEW.ends_at := NEW.ready_at + interval '24 hours';
  END IF;
  IF NEW.code_hash IS DISTINCT FROM OLD.code_hash THEN
    IF NEW.ready_at IS NULL OR NEW.ready_at > now() OR NEW.ends_at <= now() THEN RAISE EXCEPTION 'kodenya belum boleh dibuat' USING ERRCODE = '42501'; END IF;
    NEW.code_at := now();
    NEW.code_ends_at := now() + interval '30 minutes';
    NEW.attempts := 0;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_recovery_help BEFORE INSERT OR UPDATE ON identity.recovery_helps FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION identity.guard_recovery_help();

ALTER TABLE identity.recovery_helps ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.recovery_helps FORCE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON identity.recovery_helps USING (user_id = app_user()) WITH CHECK (user_id = app_user());
CREATE POLICY team ON identity.recovery_helps TO bantu_admin USING (true) WITH CHECK (true);
GRANT SELECT, UPDATE (attempts, closed_at, closed_why) ON identity.recovery_helps TO bantu_app;
GRANT SELECT (id, user_id, asked_tenant, asked_business, asked_by, asked_name, reason, solo, asked_at, approved_by, approved_name, approved_at, ready_at, ends_at, code_at, code_ends_at, closed_at, closed_why),
  INSERT (user_id, asked_tenant, asked_business, asked_by, asked_name, reason, solo), UPDATE (approved_by, approved_name, code_hash, closed_at, closed_why), DELETE ON identity.recovery_helps TO bantu_admin;
-- Supaya pemiliknya dikabari dalam hitungan detik, tidak menunggu gilirannya.
GRANT SELECT, UPDATE (next_at) ON identity.sweeps TO bantu_admin;

-- Nomor yang diganti mematikan permintaan yang jalan. Kalau yang mengganti tim, permintaan baru menunggu sehari.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION identity.phone_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164 THEN
    NEW.phone_verified_at := NULL;
    DELETE FROM identity.wa_codes WHERE user_id = OLD.id;
    UPDATE identity.recovery_helps SET closed_at = now(), closed_why = 'changed' WHERE user_id = OLD.id AND closed_at IS NULL;
    IF current_user = 'bantu_admin' THEN NEW.phone_moved_at := now(); END IF;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION identity.phone_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164 THEN
    NEW.phone_verified_at := NULL;
    DELETE FROM identity.wa_codes WHERE user_id = OLD.id;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
REVOKE SELECT, UPDATE (next_at) ON identity.sweeps FROM bantu_admin;
DROP TABLE identity.recovery_helps;
DROP FUNCTION identity.guard_recovery_help();
ALTER TABLE identity.users DROP COLUMN phone_moved_at;
