-- +goose Up
-- Barang pelanggan yang diambil sedikit-sedikit.
CREATE TABLE industry_work.pickups (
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

ALTER TABLE industry_work.pickups ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_work.pickups FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_work.pickups USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT ON industry_work.pickups TO bantu_industry_work;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_work.pickups ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_work.pickups;
