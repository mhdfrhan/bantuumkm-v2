-- +goose Up
-- Satu kali produksi: bahan yang keluar, berapa yang rusak, dan siapa yang mengesahkan hasilnya.
CREATE TABLE industry_production.batches (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  position smallint NOT NULL,
  planned qty NOT NULL CHECK (planned > 0),
  -- Modal semua bahan waktu dikeluarkan. Kosong kalau ada bahan yang modalnya belum diisi.
  cost rupiah CHECK (cost >= 0),
  issued_by uuid NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  spoiled qty CHECK (spoiled >= 0 AND spoiled <= planned),
  approved_by uuid,
  approved_at timestamptz,
  PRIMARY KEY (tenant_id, order_id, position),
  CHECK ((spoiled IS NULL) = (approved_by IS NULL) AND (spoiled IS NULL) = (approved_at IS NULL)),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, issued_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, approved_by) REFERENCES memberships (tenant_id, id)
);

ALTER TABLE industry_production.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_production.batches FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_production.batches USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (spoiled, approved_by, approved_at) ON industry_production.batches TO bantu_industry_production;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_production.batches ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_production.batches;
