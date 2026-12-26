-- +goose Up
-- Poin pelanggan. Tiap belanja points_spend dapat points_each poin, dan satu poin bernilai points_worth rupiah.
-- Hadiahnya paling besar separuh belanja, supaya salah ketik tidak membuat usahanya rugi.
ALTER TABLE businesses ADD COLUMN points_spend rupiah NOT NULL DEFAULT 10000 CHECK (points_spend BETWEEN 1000 AND 10000000),
  ADD COLUMN points_each integer NOT NULL DEFAULT 100 CHECK (points_each BETWEEN 1 AND 100000),
  ADD COLUMN points_worth integer NOT NULL DEFAULT 1 CHECK (points_worth BETWEEN 1 AND 10000),
  ADD COLUMN points_min integer NOT NULL DEFAULT 1000 CHECK (points_min BETWEEN 1 AND 1000000),
  ADD COLUMN points_months smallint NOT NULL DEFAULT 12 CHECK (points_months BETWEEN 0 AND 60),
  ADD CONSTRAINT businesses_points_reward CHECK (points_each::bigint * points_worth * 2 <= points_spend);
GRANT UPDATE (points_spend, points_each, points_worth, points_min, points_months) ON businesses TO bantu_app;

-- spend, each, dan worth adalah aturan waktu notanya dibuat. each nol berarti nota ini tidak menghasilkan poin.
-- points adalah rupiah yang dibayar pakai poin, atau yang balik di nota retur.
ALTER TABLE sales ADD COLUMN points_spend rupiah NOT NULL DEFAULT 0 CHECK (points_spend >= 0), ADD COLUMN points_each integer NOT NULL DEFAULT 0 CHECK (points_each >= 0),
  ADD COLUMN points_worth integer NOT NULL DEFAULT 0 CHECK (points_worth >= 0), ADD COLUMN points rupiah NOT NULL DEFAULT 0 CHECK (points >= 0),
  ADD CONSTRAINT sales_points_rule CHECK ((points_each = 0) = (points_spend = 0) AND (points = 0 OR kind = 'return' OR (points_worth > 0 AND points % points_worth = 0))),
  ADD CONSTRAINT sales_points_owner CHECK ((points = 0 AND points_each = 0) OR (customer_id IS NOT NULL AND kind IN ('sale', 'return')));
ALTER TABLE sale_lines ADD COLUMN points rupiah NOT NULL DEFAULT 0 CHECK (points >= 0);

CREATE TABLE point_accounts (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  -- Boleh minus kalau poinnya telanjur dipakai, lalu belanjaannya dikembalikan.
  balance bigint NOT NULL DEFAULT 0,
  expires_at timestamptz,
  PRIMARY KEY (tenant_id, customer_id),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id)
);
CREATE TABLE point_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  sale_id uuid,
  kind text NOT NULL CHECK (kind IN ('earn', 'take', 'use', 'back', 'expire')),
  points bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (CASE WHEN kind IN ('earn', 'back') THEN points > 0 ELSE points < 0 END),
  CHECK ((kind = 'expire') = (sale_id IS NULL)),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES sales (tenant_id, id)
);
CREATE INDEX point_entries_customer_idx ON point_entries (tenant_id, customer_id, id DESC);
CREATE INDEX point_entries_sale_idx ON point_entries (tenant_id, sale_id) WHERE sale_id IS NOT NULL;
-- Satu nota cuma bisa memakai poin sekali.
CREATE UNIQUE INDEX point_entries_once_idx ON point_entries (tenant_id, sale_id, kind) WHERE kind IN ('use', 'back');
-- +goose StatementBegin
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['point_accounts', 'point_entries'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (balance, expires_at) ON point_accounts TO bantu_app;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE point_entries NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM point_entries) THEN RAISE EXCEPTION 'poin pelanggan sudah ada isinya, jadi tidak bisa mundur'; END IF; END $$;
-- +goose StatementEnd
DROP TABLE point_entries, point_accounts;
ALTER TABLE sale_lines DROP COLUMN points;
ALTER TABLE sales DROP CONSTRAINT sales_points_owner, DROP CONSTRAINT sales_points_rule, DROP COLUMN points, DROP COLUMN points_spend, DROP COLUMN points_each, DROP COLUMN points_worth;
ALTER TABLE businesses DROP CONSTRAINT businesses_points_reward, DROP COLUMN points_spend, DROP COLUMN points_each, DROP COLUMN points_worth, DROP COLUMN points_min, DROP COLUMN points_months;
