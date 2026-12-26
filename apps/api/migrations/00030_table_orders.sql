-- Pesan dari meja: pembeli memindai QR, staf menyetujui, baru masuk dapur atau keranjang kasir.
-- +goose Up
UPDATE plan_versions SET features = features || ARRAY['pesan_meja'] WHERE plan = 'tumbuh' AND is_current AND NOT 'pesan_meja' = ANY(features);

CREATE TABLE table_settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  is_open boolean NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
-- Nggak ada nama atau nomor pembelinya. Nomor permintaannya acak dan cuma diketahui HP yang mengirim.
CREATE TABLE table_requests (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  table_number smallint NOT NULL CHECK (table_number BETWEEN 1 AND 999),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  total rupiah NOT NULL CHECK (total >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_by uuid,
  decided_at timestamptz,
  reason text CHECK (char_length(reason) BETWEEN 1 AND 160),
  order_id uuid,
  held_id uuid,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  CHECK ((status = 'pending') = (decided_at IS NULL) AND (decided_at IS NULL) = (decided_by IS NULL) AND (status = 'approved') = (num_nonnulls(order_id, held_id) = 1))
);
CREATE INDEX table_requests_outlet_idx ON table_requests (tenant_id, outlet_id, created_at DESC);
CREATE TABLE table_request_lines (
  tenant_id uuid NOT NULL,
  request_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  quantity smallint NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  total rupiah NOT NULL CHECK (total >= 0),
  note text NOT NULL CHECK (char_length(note) <= 100),
  PRIMARY KEY (tenant_id, request_id, position),
  FOREIGN KEY (tenant_id, request_id) REFERENCES table_requests (tenant_id, id)
);
-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['table_settings', 'table_requests', 'table_request_lines'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (is_open) ON table_settings TO bantu_app;
GRANT UPDATE (status, decided_by, decided_at, reason, order_id, held_id) ON table_requests TO bantu_app;

-- Dicari sebelum ruang usahanya diketahui. Kodenya bisa dibuat ulang dari kunci server, jadi yang disimpan cuma sidiknya.
CREATE TABLE identity.table_links (
  code_hash bytea PRIMARY KEY CHECK (octet_length(code_hash) = 32),
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  table_number smallint NOT NULL,
  generation integer NOT NULL CHECK (generation > 0),
  revoked_at timestamptz,
  UNIQUE (tenant_id, outlet_id, table_number, generation)
);
CREATE UNIQUE INDEX table_links_live_idx ON identity.table_links (tenant_id, outlet_id, table_number) WHERE revoked_at IS NULL;
GRANT SELECT, INSERT, UPDATE (revoked_at) ON identity.table_links TO bantu_app;

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order'));

-- +goose Down
DELETE FROM identity.login_attempts WHERE purpose = 'table_order';
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code'));
DROP TABLE identity.table_links;
DROP TABLE table_request_lines, table_requests, table_settings;
UPDATE plan_versions SET features = array_remove(features, 'pesan_meja') WHERE plan = 'tumbuh' AND is_current;
