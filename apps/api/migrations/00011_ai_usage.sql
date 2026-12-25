-- +goose Up
-- Berapa kali satu ruang usaha memakai isi otomatis dalam sehari, supaya biayanya tidak bocor. Tulisan orangnya tidak pernah disimpan.
CREATE TABLE ai_usage (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  day date NOT NULL,
  used integer NOT NULL CHECK (used > 0),
  PRIMARY KEY (tenant_id, day)
);
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON ai_usage USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (used) ON ai_usage TO bantu_app;

-- +goose Down
-- Cuma hitungan pemakaian harian, bukan catatan usaha.
DROP TABLE ai_usage;
