-- +goose Up
-- Versi biaya yang diajukan ke pelanggan, dan klaim garansi ke servis asalnya.
CREATE TABLE industry_repair.estimates (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  version smallint NOT NULL CHECK (version > 0),
  total rupiah NOT NULL CHECK (total > 0),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  approved_at timestamptz,
  approved_through text CHECK (char_length(approved_through) BETWEEN 1 AND 160),
  approved_by uuid,
  PRIMARY KEY (tenant_id, order_id, version),
  CHECK ((approved_at IS NULL) = (approved_by IS NULL)),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, approved_by) REFERENCES memberships (tenant_id, id)
);
CREATE TABLE industry_repair.claims (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  origin_id uuid NOT NULL CHECK (origin_id <> order_id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, origin_id) REFERENCES orders (tenant_id, id)
);

ALTER TABLE industry_repair.estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_repair.estimates FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_repair.estimates USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (approved_at, approved_through, approved_by) ON industry_repair.estimates TO bantu_industry_repair;
ALTER TABLE industry_repair.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_repair.claims FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_repair.claims USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT ON industry_repair.claims TO bantu_industry_repair;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_repair.claims ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_repair.estimates ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_repair.claims;
DROP TABLE industry_repair.estimates;
