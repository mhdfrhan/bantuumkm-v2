-- +goose Up
-- Barang yang benar-benar keluar untuk tiap baris nota. Isi paket dan resep bisa berubah sesudah dijual, jadi retur mengembalikan catatan ini.
-- Nota dari sebelum ini tidak punya catatannya, dan returnya tetap dihitung dari isi sekarang.
CREATE TABLE sale_line_stock (
  tenant_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  quantity qty NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (tenant_id, sale_id, position, product_id),
  FOREIGN KEY (tenant_id, sale_id, position) REFERENCES sale_lines (tenant_id, sale_id, position),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);
ALTER TABLE sale_line_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_line_stock FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON sale_line_stock USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT ON sale_line_stock TO bantu_app;

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM sale_line_stock) THEN RAISE EXCEPTION 'Migrasi 00040 tidak bisa mundur selama ada nota yang memakai catatan ini.'; END IF;
END $$;
-- +goose StatementEnd
DROP TABLE sale_line_stock;
