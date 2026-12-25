-- +goose Up
-- Hasil dari pemasok. Yang belum pasti tidak pernah dikirim ulang.
CREATE TABLE industry_digital.fulfilments (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  order_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('sent', 'uncertain', 'done', 'failed')),
  reference text CHECK (char_length(reference) BETWEEN 1 AND 160),
  actor_id uuid NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  settled_at timestamptz CHECK ((settled_at IS NOT NULL) = (state IN ('done', 'failed'))),
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
-- Satu nomor referensi pemasok cuma untuk satu pesanan.
CREATE UNIQUE INDEX fulfilments_reference_idx ON industry_digital.fulfilments (tenant_id, business_id, lower(reference)) WHERE reference IS NOT NULL;

ALTER TABLE industry_digital.fulfilments ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_digital.fulfilments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_digital.fulfilments USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (state, reference, settled_at) ON industry_digital.fulfilments TO bantu_industry_digital;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_digital.fulfilments ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_digital.fulfilments;
