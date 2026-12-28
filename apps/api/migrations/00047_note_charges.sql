-- +goose Up
-- Tambahan di nota: biaya layanan, ongkir, pajak, dan pembulatan tunai. Semuanya mati sampai pemiliknya menyalakan.
-- rate dalam per seratus persen, jadi 1100 berarti 11%.
-- +goose StatementBegin
CREATE FUNCTION charges_sum(charges jsonb, kind text) RETURNS numeric LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT coalesce(sum((x ->> 'amount')::numeric), 0) FROM jsonb_array_elements(charges) AS x WHERE kind = '' OR x ->> 'kind' = kind
$$;
-- +goose StatementEnd
-- +goose StatementBegin
CREATE FUNCTION charges_ok(charges jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN jsonb_typeof(charges) <> 'array' THEN false ELSE jsonb_array_length(charges) <= 4
    AND (SELECT count(DISTINCT x ->> 'kind') = count(*)
        AND coalesce(bool_and(coalesce(x ->> 'kind' IN ('service', 'delivery', 'tax', 'rounding') AND char_length(x ->> 'name') BETWEEN 1 AND 30
          AND x ->> 'amount' ~ '^-?[0-9]{1,15}$' AND CASE WHEN x ->> 'rate' ~ '^[0-9]{1,4}$' THEN (x ->> 'rate')::integer <= 2000 ELSE false END, false)), true)
      FROM jsonb_array_elements(charges) AS x) END
$$;
-- +goose StatementEnd

ALTER TABLE businesses ADD COLUMN service_rate smallint NOT NULL DEFAULT 0 CHECK (service_rate BETWEEN 0 AND 2000),
  ADD COLUMN tax_name text NOT NULL DEFAULT 'Pajak' CHECK (char_length(tax_name) BETWEEN 1 AND 30),
  ADD COLUMN tax_rate smallint NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 1500),
  ADD COLUMN delivery_on boolean NOT NULL DEFAULT false,
  ADD COLUMN cash_rounding smallint NOT NULL DEFAULT 0 CHECK (cash_rounding IN (0, 100, 500, 1000)),
  ADD COLUMN cash_nearest boolean NOT NULL DEFAULT false;

-- charged jumlah semua tambahannya, tax bagian titipan yang bukan pendapatan usaha. Dihitung database, jadi tidak bisa beda dengan rinciannya.
ALTER TABLE sales ADD COLUMN charges jsonb NOT NULL DEFAULT '[]' CONSTRAINT sales_charges_ok CHECK (charges_ok(charges));
ALTER TABLE sales ADD COLUMN charged rupiah GENERATED ALWAYS AS (charges_sum(charges, '')) STORED, ADD COLUMN tax rupiah GENERATED ALWAYS AS (charges_sum(charges, 'tax')) STORED,
  ADD CONSTRAINT sales_charges_kind CHECK (charges = '[]' OR kind IN ('sale', 'return')),
  ADD CONSTRAINT sales_charges_tax CHECK (CASE kind WHEN 'sale' THEN charges_sum(charges, 'tax') BETWEEN 0 AND total WHEN 'return' THEN charges_sum(charges, 'tax') <= 0 ELSE true END);
ALTER TABLE orders ADD COLUMN charges jsonb NOT NULL DEFAULT '[]' CONSTRAINT orders_charges_ok CHECK (charges_ok(charges));
ALTER TABLE orders ADD COLUMN charged rupiah GENERATED ALWAYS AS (charges_sum(charges, '')) STORED, ADD COLUMN tax rupiah GENERATED ALWAYS AS (charges_sum(charges, 'tax')) STORED,
  ADD CONSTRAINT orders_charges_tax CHECK (charges_sum(charges, 'tax') BETWEEN 0 AND total);
GRANT UPDATE (charges) ON orders TO bantu_app;
GRANT UPDATE (service_rate, tax_name, tax_rate, delivery_on, cash_rounding, cash_nearest) ON businesses TO bantu_app;

-- Beli X gratis Y, buat satuan dasar barang itu.
ALTER TABLE products ADD COLUMN gift_buy smallint CHECK (gift_buy BETWEEN 1 AND 100), ADD COLUMN gift_free smallint CHECK (gift_free BETWEEN 1 AND 100),
  ADD COLUMN gift_from date, ADD COLUMN gift_until date,
  ADD CONSTRAINT products_gift_whole CHECK (num_nulls(gift_buy, gift_free, gift_from, gift_until) IN (0, 4) AND gift_free <= gift_buy AND gift_until >= gift_from);
GRANT UPDATE (gift_buy, gift_free, gift_from, gift_until) ON products TO bantu_app;
ALTER TABLE sale_lines DROP CONSTRAINT sale_lines_price_kind_check, ADD CONSTRAINT sale_lines_price_kind_check CHECK (price_kind IN ('normal', 'wholesale', 'group', 'channel', 'promo', 'peak', 'gift'));
ALTER TABLE order_lines DROP CONSTRAINT order_lines_price_kind_check, ADD CONSTRAINT order_lines_price_kind_check CHECK (price_kind IN ('normal', 'wholesale', 'group', 'channel', 'promo', 'peak', 'gift'));

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE sales NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE orders NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE sale_lines NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE order_lines NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM sales WHERE charges <> '[]') OR EXISTS (SELECT 1 FROM orders WHERE charges <> '[]')
    OR EXISTS (SELECT 1 FROM sale_lines WHERE price_kind = 'gift') OR EXISTS (SELECT 1 FROM order_lines WHERE price_kind = 'gift') INTO found;
  IF found THEN RAISE EXCEPTION 'masih ada nota dengan biaya tambahan atau promo gratis, jadi tidak bisa mundur'; END IF;
  ALTER TABLE sale_lines FORCE ROW LEVEL SECURITY;
  ALTER TABLE order_lines FORCE ROW LEVEL SECURITY;
  ALTER TABLE sales FORCE ROW LEVEL SECURITY;
  ALTER TABLE orders FORCE ROW LEVEL SECURITY;
END $$;
-- +goose StatementEnd
ALTER TABLE sale_lines DROP CONSTRAINT sale_lines_price_kind_check, ADD CONSTRAINT sale_lines_price_kind_check CHECK (price_kind IN ('normal', 'wholesale', 'group', 'channel', 'promo', 'peak'));
ALTER TABLE order_lines DROP CONSTRAINT order_lines_price_kind_check, ADD CONSTRAINT order_lines_price_kind_check CHECK (price_kind IN ('normal', 'wholesale', 'group', 'channel', 'promo', 'peak'));
ALTER TABLE products DROP CONSTRAINT products_gift_whole, DROP COLUMN gift_buy, DROP COLUMN gift_free, DROP COLUMN gift_from, DROP COLUMN gift_until;
ALTER TABLE orders DROP CONSTRAINT orders_charges_tax, DROP COLUMN charged, DROP COLUMN tax, DROP COLUMN charges;
ALTER TABLE sales DROP CONSTRAINT sales_charges_kind, DROP CONSTRAINT sales_charges_tax, DROP COLUMN charged, DROP COLUMN tax, DROP COLUMN charges;
ALTER TABLE businesses DROP COLUMN service_rate, DROP COLUMN tax_name, DROP COLUMN tax_rate, DROP COLUMN delivery_on, DROP COLUMN cash_rounding, DROP COLUMN cash_nearest;
DROP FUNCTION charges_ok, charges_sum;
