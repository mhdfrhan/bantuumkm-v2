-- +goose Up
-- Versi penawaran, tahap bayar, dan revisi.
CREATE TABLE industry_project.offers (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  version smallint NOT NULL CHECK (version > 0),
  total rupiah NOT NULL CHECK (total >= 0),
  scope text NOT NULL CHECK (char_length(scope) <= 400),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  agreed_at timestamptz,
  PRIMARY KEY (tenant_id, order_id, version),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
-- Tahap bayar cuma rencana pembagian. Uangnya sendiri tercatat sekali di nota.
CREATE TABLE industry_project.terms (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  position smallint NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  amount rupiah NOT NULL CHECK (amount > 0),
  PRIMARY KEY (tenant_id, order_id, position),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id)
);
CREATE TABLE industry_project.revisions (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  used smallint NOT NULL CHECK (used BETWEEN 0 AND 99),
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id)
);

ALTER TABLE industry_project.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_project.offers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_project.offers USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (agreed_at) ON industry_project.offers TO bantu_industry_project;
ALTER TABLE industry_project.terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_project.terms FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_project.terms USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, DELETE ON industry_project.terms TO bantu_industry_project;
ALTER TABLE industry_project.revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_project.revisions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_project.revisions USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (used) ON industry_project.revisions TO bantu_industry_project;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_project.revisions ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_project.terms ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_project.offers ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_project.revisions;
DROP TABLE industry_project.terms;
DROP TABLE industry_project.offers;
