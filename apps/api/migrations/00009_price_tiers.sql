-- +goose Up
-- Satu barang boleh punya beberapa tingkat harga. Beli lebih banyak harus lebih murah, dan itu dijaga di sini juga.
CREATE FUNCTION valid_tiers(tiers jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_typeof(tiers) = 'array' AND jsonb_array_length(tiers) <= 5 AND coalesce((
    SELECT bool_and(least > 0 AND price > 0 AND (above_least IS NULL OR (least > above_least AND price < above_price))) FROM (
      SELECT (x ->> 'min')::numeric AS least, (x ->> 'price')::numeric AS price, lag((x ->> 'min')::numeric) OVER (ORDER BY n) AS above_least, lag((x ->> 'price')::numeric) OVER (ORDER BY n) AS above_price
      FROM jsonb_array_elements(CASE jsonb_typeof(tiers) WHEN 'array' THEN tiers ELSE '[]' END) WITH ORDINALITY AS t (x, n)
    ) y), true)
$$;
ALTER TABLE products ADD COLUMN wholesale jsonb NOT NULL DEFAULT '[]';
-- Harga grosir yang sudah ada jadi tingkat pertamanya, angkanya tidak berubah.
ALTER TABLE products NO FORCE ROW LEVEL SECURITY;
UPDATE products SET wholesale = jsonb_build_array(jsonb_build_object('min', trim_scale(wholesale_min::numeric)::text, 'price', wholesale_price::text)) WHERE wholesale_min IS NOT NULL;
ALTER TABLE products FORCE ROW LEVEL SECURITY;
ALTER TABLE products DROP COLUMN wholesale_min, DROP COLUMN wholesale_price, ADD CONSTRAINT products_wholesale_check CHECK (valid_tiers(wholesale));
GRANT UPDATE (wholesale) ON products TO bantu_app;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE products NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM products WHERE jsonb_array_length(wholesale) > 1) THEN RAISE EXCEPTION 'Migrasi 00009 tidak bisa mundur selama ada barang yang punya lebih dari satu tingkat harga.'; END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE products ADD COLUMN wholesale_min qty CHECK (wholesale_min > 0), ADD COLUMN wholesale_price rupiah CHECK (wholesale_price > 0), ADD CHECK ((wholesale_min IS NULL) = (wholesale_price IS NULL));
UPDATE products SET wholesale_min = (wholesale -> 0 ->> 'min')::numeric, wholesale_price = (wholesale -> 0 ->> 'price')::bigint WHERE wholesale <> '[]';
ALTER TABLE products FORCE ROW LEVEL SECURITY;
ALTER TABLE products DROP COLUMN wholesale;
DROP FUNCTION valid_tiers(jsonb);
GRANT UPDATE (wholesale_min, wholesale_price) ON products TO bantu_app;
