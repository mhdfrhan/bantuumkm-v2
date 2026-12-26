-- Rencana beli: saran dari penjualan 30 hari terakhir, lalu pengajuan yang disetujui jadi belanjaan biasa.
-- +goose Up
UPDATE plan_versions SET features = features || ARRAY['stok_lanjutan'] WHERE plan = 'maju' AND is_current AND NOT 'stok_lanjutan' = ANY(features);

-- Satuan beli dan lama kirim pemasoknya. Yang belum diatur memakai satuan dasar dan 2 hari.
CREATE TABLE reorder_rules (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  product_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  lead_days smallint NOT NULL CHECK (lead_days BETWEEN 0 AND 60),
  PRIMARY KEY (tenant_id, product_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE TABLE purchase_requests (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  note text NOT NULL CHECK (char_length(note) <= 160),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text CHECK (char_length(decision_note) BETWEEN 1 AND 160),
  purchase_id uuid,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, purchase_id) REFERENCES purchases (tenant_id, business_id, outlet_id, id),
  CHECK ((status = 'pending') = (decided_at IS NULL) AND (decided_at IS NULL) = (decided_by IS NULL) AND (status = 'approved') = (purchase_id IS NOT NULL))
);
CREATE INDEX purchase_requests_outlet_idx ON purchase_requests (tenant_id, outlet_id, created_at DESC);
CREATE TABLE purchase_request_lines (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  request_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  quantity qty NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (tenant_id, request_id, position),
  UNIQUE (tenant_id, request_id, product_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, request_id) REFERENCES purchase_requests (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['reorder_rules', 'purchase_requests', 'purchase_request_lines'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (unit_id, lead_days) ON reorder_rules TO bantu_app;
GRANT UPDATE (status, decided_by, decided_at, decision_note, purchase_id) ON purchase_requests TO bantu_app;

-- +goose Down
DROP TABLE purchase_request_lines, purchase_requests, reorder_rules;
UPDATE plan_versions SET features = array_remove(features, 'stok_lanjutan') WHERE plan = 'maju' AND is_current;
