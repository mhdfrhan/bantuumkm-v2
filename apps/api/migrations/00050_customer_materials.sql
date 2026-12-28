-- Bahan titipan pelanggan. Cuma catatan di pesanannya, jadi tidak pernah masuk stok, modal, atau nilai barang usaha.
-- +goose Up
-- used, left, dan damaged diisi bersamaan, dan jumlahnya harus sama dengan yang diterima.
-- +goose StatementBegin
CREATE FUNCTION materials_ok(materials jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN jsonb_typeof(materials) <> 'array' THEN false ELSE jsonb_array_length(materials) <= 20
    AND (SELECT coalesce(bool_and(coalesce(char_length(x ->> 'name') BETWEEN 1 AND 80 AND char_length(x ->> 'unit') BETWEEN 1 AND 20
        AND CASE WHEN x ->> 'received' ~ '^[0-9]{1,12}([.][0-9]{1,3})?$' THEN (x ->> 'received')::numeric > 0 ELSE false END
        AND CASE WHEN NOT x ?| ARRAY['used', 'left', 'damaged'] THEN true
          WHEN x ->> 'used' ~ '^[0-9]{1,12}([.][0-9]{1,3})?$' AND x ->> 'left' ~ '^[0-9]{1,12}([.][0-9]{1,3})?$' AND x ->> 'damaged' ~ '^[0-9]{1,12}([.][0-9]{1,3})?$'
            THEN (x ->> 'used')::numeric + (x ->> 'left')::numeric + (x ->> 'damaged')::numeric = (x ->> 'received')::numeric ELSE false END, false)), true)
      FROM jsonb_array_elements(materials) AS x) END
$$;
-- +goose StatementEnd
ALTER TABLE orders ADD COLUMN materials jsonb NOT NULL DEFAULT '[]' CONSTRAINT orders_materials_ok CHECK (materials_ok(materials));
GRANT UPDATE (materials) ON orders TO bantu_app;

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE orders NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM orders WHERE materials <> '[]') INTO found;
  IF found THEN RAISE EXCEPTION 'masih ada bahan titipan pelanggan yang tercatat, jadi tidak bisa mundur'; END IF;
  ALTER TABLE orders FORCE ROW LEVEL SECURITY;
END $$;
-- +goose StatementEnd
ALTER TABLE orders DROP CONSTRAINT orders_materials_ok, DROP COLUMN materials;
DROP FUNCTION materials_ok;
