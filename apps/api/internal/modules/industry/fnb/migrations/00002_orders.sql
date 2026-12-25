-- +goose Up
-- Jumlah meja dan putaran pesanan. Tiap putaran jadi satu tiket dapur.
CREATE TABLE industry_fnb.settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  tables smallint NOT NULL CHECK (tables BETWEEN 1 AND 60),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE industry_fnb.rounds (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  round smallint NOT NULL CHECK (round > 0),
  first_line smallint NOT NULL CHECK (first_line >= 0),
  lines smallint NOT NULL CHECK (lines > 0),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, round),
  UNIQUE (tenant_id, order_id, first_line),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);

ALTER TABLE industry_fnb.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_fnb.settings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_fnb.settings USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (tables) ON industry_fnb.settings TO bantu_industry_fnb;
ALTER TABLE industry_fnb.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_fnb.rounds FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_fnb.rounds USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT ON industry_fnb.rounds TO bantu_industry_fnb;

-- +goose Down
DROP TABLE industry_fnb.rounds;
DROP TABLE industry_fnb.settings;
