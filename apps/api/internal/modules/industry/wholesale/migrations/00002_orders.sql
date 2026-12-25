-- +goose Up
-- Kiriman bertahap. Tiap kiriman punya surat jalan sendiri.
CREATE TABLE industry_wholesale.shipments (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  seq smallint NOT NULL CHECK (seq > 0),
  position smallint NOT NULL CHECK (position >= 0),
  quantity qty NOT NULL CHECK (quantity >= 0),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, seq, position),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
-- Yang benar-benar diterima pelanggan kalau beda dari yang dikirim.
CREATE TABLE industry_wholesale.receipts (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  position smallint NOT NULL,
  sent qty NOT NULL CHECK (sent > 0),
  received qty NOT NULL CHECK (received >= 0 AND received <= sent),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 160),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, position),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);

ALTER TABLE industry_wholesale.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_wholesale.shipments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_wholesale.shipments USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT ON industry_wholesale.shipments TO bantu_industry_wholesale;
ALTER TABLE industry_wholesale.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_wholesale.receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_wholesale.receipts USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT ON industry_wholesale.receipts TO bantu_industry_wholesale;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_wholesale.receipts ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_wholesale.shipments ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_wholesale.receipts;
DROP TABLE industry_wholesale.shipments;
