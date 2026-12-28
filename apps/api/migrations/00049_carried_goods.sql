-- Barang yang dibawa sales keliling atau dititip ke warung. Belum terjual, jadi belum ada uang dan notanya.
-- +goose Up
CREATE TABLE carries (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  number text NOT NULL CHECK (char_length(number) BETWEEN 2 AND 20),
  flow text NOT NULL CHECK (flow ~ '^[A-Z][0-9]{1,2}$'),
  -- Dibawa karyawan, atau dititip di pelanggan.
  member_id uuid,
  customer_id uuid,
  note text NOT NULL CHECK (char_length(note) <= 160),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ended_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, outlet_id, number),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  CHECK (num_nonnulls(member_id, customer_id) = 1),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX carries_outlet_idx ON carries (tenant_id, outlet_id, created_at DESC);
CREATE INDEX carries_customer_idx ON carries (tenant_id, customer_id) WHERE ended_at IS NULL;
-- Harganya dikunci waktu dibawa. Jumlahnya dalam satuan dasar.
CREATE TABLE carry_lines (
  tenant_id uuid NOT NULL,
  carry_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  price rupiah NOT NULL CHECK (price > 0),
  list_price rupiah CHECK (list_price >= 0),
  quantity qty NOT NULL CHECK (quantity > 0),
  sold qty NOT NULL DEFAULT 0 CHECK (sold >= 0),
  returned qty NOT NULL DEFAULT 0 CHECK (returned >= 0),
  lost qty NOT NULL DEFAULT 0 CHECK (lost >= 0),
  PRIMARY KEY (tenant_id, carry_id, position),
  UNIQUE (tenant_id, carry_id, product_id),
  CHECK (sold + returned + lost <= quantity),
  FOREIGN KEY (tenant_id, carry_id) REFERENCES carries (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);
CREATE INDEX carry_lines_product_idx ON carry_lines (tenant_id, product_id);
-- Tiap kali dicek. Yang laku jadi satu nota.
CREATE TABLE carry_checks (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  carry_id uuid NOT NULL,
  id uuid NOT NULL,
  sale_id uuid,
  reason text NOT NULL CHECK (char_length(reason) <= 160),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, sale_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, carry_id) REFERENCES carries (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, sale_id) REFERENCES sales (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX carry_checks_carry_idx ON carry_checks (tenant_id, carry_id, created_at);
-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['carries', 'carry_lines', 'carry_checks'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (ended_at, version) ON carries TO bantu_app;
GRANT UPDATE (sold, returned, lost) ON carry_lines TO bantu_app;
ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_kind_check,
  ADD CONSTRAINT stock_movements_kind_check CHECK (kind IN ('opening', 'sale', 'sale_return', 'receive', 'supplier_return', 'adjust', 'damage', 'count', 'batches', 'transfer_out', 'transfer_in', 'transfer_cancel',
    'order', 'order_return', 'produce', 'rental_loss', 'carry_out', 'carry_in'));

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE carries NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM carries) INTO found;
  IF found THEN RAISE EXCEPTION 'masih ada catatan barang yang dibawa atau dititip, jadi tidak bisa mundur'; END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_kind_check,
  ADD CONSTRAINT stock_movements_kind_check CHECK (kind IN ('opening', 'sale', 'sale_return', 'receive', 'supplier_return', 'adjust', 'damage', 'count', 'batches', 'transfer_out', 'transfer_in', 'transfer_cancel',
    'order', 'order_return', 'produce', 'rental_loss'));
DROP TABLE carry_checks, carry_lines, carries;
