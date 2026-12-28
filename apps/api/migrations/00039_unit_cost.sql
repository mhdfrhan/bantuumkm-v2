-- +goose Up
-- Modal per satuan disimpan sampai seperseribu rupiah. Gula Rp12.500 per kg modalnya Rp12,5 per gram, bukan Rp13.
-- Yang dibulatkan ke rupiah cuma hasil akhirnya, satu kali per baris.
CREATE DOMAIN unit_cost AS numeric(18, 3);
ALTER TABLE products ALTER COLUMN cost TYPE unit_cost, ALTER COLUMN recipe_benchmark TYPE unit_cost;
ALTER TABLE stock_transfer_lines ALTER COLUMN cost TYPE unit_cost;
ALTER TABLE sale_lines ALTER COLUMN cost TYPE unit_cost, ALTER COLUMN labor TYPE unit_cost;
ALTER TABLE order_lines ALTER COLUMN cost TYPE unit_cost, ALTER COLUMN labor TYPE unit_cost;

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM products WHERE cost <> trunc(cost) OR recipe_benchmark <> trunc(recipe_benchmark)) OR EXISTS (SELECT 1 FROM stock_transfer_lines WHERE cost <> trunc(cost))
    OR EXISTS (SELECT 1 FROM sale_lines WHERE cost <> trunc(cost) OR labor <> trunc(labor)) OR EXISTS (SELECT 1 FROM order_lines WHERE cost <> trunc(cost) OR labor <> trunc(labor)) THEN
    RAISE EXCEPTION 'Migrasi 00039 tidak bisa mundur selama ada modal yang punya pecahan rupiah.';
  END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE order_lines ALTER COLUMN cost TYPE rupiah, ALTER COLUMN labor TYPE rupiah;
ALTER TABLE sale_lines ALTER COLUMN cost TYPE rupiah, ALTER COLUMN labor TYPE rupiah;
ALTER TABLE stock_transfer_lines ALTER COLUMN cost TYPE rupiah;
ALTER TABLE products ALTER COLUMN cost TYPE rupiah, ALTER COLUMN recipe_benchmark TYPE rupiah;
DROP DOMAIN unit_cost;
