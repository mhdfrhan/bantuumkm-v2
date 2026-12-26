-- Booking online: pelanggan memilih jam kosong, jamnya ditahan 2 jam, lalu staf menyetujui jadi jadwal biasa.
-- +goose Up
UPDATE plan_versions SET features = features || ARRAY['booking'] WHERE plan = 'tumbuh' AND is_current AND NOT 'booking' = ANY(features);

-- Jam ditulis sebagai menit sejak tengah malam di zona waktu cabangnya. Hari 0 adalah Minggu.
CREATE TABLE booking_settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  is_open boolean NOT NULL,
  days smallint[] NOT NULL CHECK (cardinality(days) BETWEEN 1 AND 7 AND days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  starts smallint NOT NULL CHECK (starts BETWEEN 0 AND 1439),
  ends smallint NOT NULL CHECK (ends BETWEEN 1 AND 1439 AND ends > starts),
  capacity smallint NOT NULL CHECK (capacity BETWEEN 1 AND 50),
  notice_hours smallint NOT NULL CHECK (notice_hours BETWEEN 0 AND 72),
  horizon_days smallint NOT NULL CHECK (horizon_days BETWEEN 1 AND 60),
  terms text NOT NULL CHECK (char_length(terms) <= 300),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, outlet_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
CREATE TABLE booking_services (
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  minutes smallint NOT NULL CHECK (minutes BETWEEN 10 AND 720),
  PRIMARY KEY (tenant_id, outlet_id, product_id, unit_id),
  FOREIGN KEY (tenant_id, outlet_id) REFERENCES booking_settings (tenant_id, outlet_id)
);
CREATE TABLE booking_closures (
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  day date NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, day),
  FOREIGN KEY (tenant_id, outlet_id) REFERENCES booking_settings (tenant_id, outlet_id)
);
-- Nomor WA-nya terkunci. phone_key cuma sidik per cabang, buat membatasi satu nomor.
CREATE TABLE booking_requests (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  product_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  service text NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  sealed_phone bytea,
  phone_key bytea NOT NULL CHECK (octet_length(phone_key) = 32),
  note text NOT NULL CHECK (char_length(note) <= 200),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  total rupiah NOT NULL CHECK (total >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_by uuid,
  decided_at timestamptz,
  reason text CHECK (char_length(reason) BETWEEN 1 AND 160),
  order_id uuid,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  CHECK ((status = 'pending') = (decided_at IS NULL) AND (decided_at IS NULL) = (decided_by IS NULL) AND (status = 'approved') = (order_id IS NOT NULL))
);
CREATE INDEX booking_requests_time_idx ON booking_requests (tenant_id, outlet_id, starts_at);
CREATE UNIQUE INDEX booking_requests_order_idx ON booking_requests (tenant_id, order_id) WHERE order_id IS NOT NULL;
-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['booking_settings', 'booking_services', 'booking_closures', 'booking_requests'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (is_open, days, starts, ends, capacity, notice_hours, horizon_days, terms, version) ON booking_settings TO bantu_app;
GRANT DELETE ON booking_services, booking_closures TO bantu_app;
GRANT UPDATE (status, decided_by, decided_at, reason, order_id, sealed_phone) ON booking_requests TO bantu_app;

CREATE TABLE identity.booking_links (
  code_hash bytea PRIMARY KEY CHECK (octet_length(code_hash) = 32),
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  generation integer NOT NULL CHECK (generation > 0),
  revoked_at timestamptz,
  UNIQUE (tenant_id, outlet_id, generation)
);
CREATE UNIQUE INDEX booking_links_live_idx ON identity.booking_links (tenant_id, outlet_id) WHERE revoked_at IS NULL;
GRANT SELECT, INSERT, UPDATE (revoked_at) ON identity.booking_links TO bantu_app;

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking'));

-- +goose Down
DELETE FROM identity.login_attempts WHERE purpose = 'booking';
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order'));
DROP TABLE identity.booking_links;
DROP TABLE booking_requests, booking_closures, booking_services, booking_settings;
UPDATE plan_versions SET features = array_remove(features, 'booking') WHERE plan = 'tumbuh' AND is_current;
