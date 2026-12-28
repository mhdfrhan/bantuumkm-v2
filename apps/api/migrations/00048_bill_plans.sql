-- Langganan yang ditagih tiap bulan. Tagihannya kerjaan biasa di tahap terakhir, jadi dibayar dan dilaporkan lewat jalan yang sama.
-- +goose Up
-- Tanggal 29 sampai 31 jatuh di hari terakhir kalau bulannya lebih pendek.
CREATE FUNCTION bill_date(month date, day smallint) RETURNS date LANGUAGE sql IMMUTABLE PARALLEL SAFE RETURN month + (least(day, extract(day FROM month + interval '1 month' - interval '1 day')::integer) - 1);

CREATE TABLE bill_plans (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  module text NOT NULL CHECK (module ~ '^[a-z_]{1,20}$'),
  flow text NOT NULL CHECK (flow ~ '^[A-Z][0-9]{1,2}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  customer_id uuid NOT NULL,
  assignee_id uuid,
  price rupiah NOT NULL CHECK (price > 0),
  bill_day smallint NOT NULL CHECK (bill_day BETWEEN 1 AND 31),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  -- Bulan yang belum ditagih, selalu tanggal 1.
  next_month date NOT NULL CHECK (extract(day FROM next_month) = 1),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, assignee_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX bill_plans_outlet_idx ON bill_plans (tenant_id, outlet_id, created_at DESC);
CREATE INDEX bill_plans_customer_idx ON bill_plans (tenant_id, customer_id);
ALTER TABLE bill_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_plans FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON bill_plans USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (title, assignee_id, price, bill_day, status, next_month, version) ON bill_plans TO bantu_app;

ALTER TABLE orders ADD COLUMN subscription_id uuid, ADD COLUMN billed_month date,
  ADD CONSTRAINT orders_billed_check CHECK ((subscription_id IS NULL) = (billed_month IS NULL) AND extract(day FROM billed_month) = 1),
  ADD CONSTRAINT orders_subscription_fkey FOREIGN KEY (tenant_id, business_id, outlet_id, subscription_id) REFERENCES bill_plans (tenant_id, business_id, outlet_id, id);
-- Satu bulan satu tagihan. Yang dibatalkan tetap dihitung, jadi bulan itu tidak ditagih lagi diam-diam.
CREATE UNIQUE INDEX orders_billed_once_idx ON orders (tenant_id, subscription_id, billed_month) WHERE subscription_id IS NOT NULL;

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE bill_plans NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM bill_plans) INTO found;
  IF found THEN RAISE EXCEPTION 'masih ada langganan dan tagihannya, jadi tidak bisa mundur'; END IF;
END $$;
-- +goose StatementEnd
DROP INDEX orders_billed_once_idx;
ALTER TABLE orders DROP CONSTRAINT orders_subscription_fkey, DROP CONSTRAINT orders_billed_check, DROP COLUMN subscription_id, DROP COLUMN billed_month;
DROP TABLE bill_plans;
DROP FUNCTION bill_date;
