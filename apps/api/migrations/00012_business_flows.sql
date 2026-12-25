-- +goose Up
-- Alur usaha: urutan kerja dan waktu bayar yang dipilih pemilik. Isinya kode dari internal/catalog/cara-usaha.json, yang pertama jadi alur utama.
-- Kosong berarti belum pernah memilih, jadi tetap memakai urutan lengkap kategorinya.
ALTER TABLE businesses ADD COLUMN flows text[] CHECK (cardinality(flows) BETWEEN 1 AND 10);
-- Cabang yang alurnya beda sendiri. Kosong berarti ikut usahanya.
ALTER TABLE outlets ADD COLUMN flows text[] CHECK (cardinality(flows) BETWEEN 1 AND 10);
GRANT INSERT (flows), UPDATE (flows) ON businesses TO bantu_app;
GRANT UPDATE (flows) ON outlets TO bantu_app;

-- Alur waktu kerjaannya dicatat, dan pesanan yang dibuatkan rencana produksi ini.
-- Sengaja tanpa izin UPDATE: kerjaan yang sudah jalan tidak pernah berganti alur.
ALTER TABLE orders ADD COLUMN flow text CHECK (flow ~ '^[A-Z][0-9]{1,2}$'), ADD COLUMN made_for uuid, ADD COLUMN made_for_line smallint CHECK (made_for_line >= 0),
  ADD CONSTRAINT orders_made_for_check CHECK ((made_for IS NULL) = (made_for_line IS NULL) AND (made_for IS NULL OR (module = 'produksi' AND made_for <> id))),
  ADD CONSTRAINT orders_made_for_fkey FOREIGN KEY (tenant_id, business_id, outlet_id, made_for) REFERENCES orders (tenant_id, business_id, outlet_id, id);
-- Satu barang di satu pesanan cuma punya satu rencana, walau dua orang menekan bersamaan.
CREATE UNIQUE INDEX orders_made_once_idx ON orders (tenant_id, made_for, made_for_line) WHERE made_for IS NOT NULL AND cancelled_at IS NULL AND deleted_at IS NULL;
-- Alur lama yang kerjaannya belum beres. Fiturnya tetap nyala sampai semuanya selesai.
CREATE INDEX orders_flow_open_idx ON orders (tenant_id, business_id, flow) WHERE flow IS NOT NULL AND deleted_at IS NULL AND cancelled_at IS NULL AND (closed_at IS NULL OR paid < total);

-- +goose Down
-- +goose StatementBegin
ALTER TABLE orders NO FORCE ROW LEVEL SECURITY;
ALTER TABLE businesses NO FORCE ROW LEVEL SECURITY;
ALTER TABLE outlets NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM orders WHERE flow IS NOT NULL OR made_for IS NOT NULL) OR EXISTS (SELECT 1 FROM businesses WHERE flows IS NOT NULL) OR EXISTS (SELECT 1 FROM outlets WHERE flows IS NOT NULL)
  THEN RAISE EXCEPTION 'Migrasi 00012 tidak bisa mundur selama ada usaha atau kerjaan yang memakai alur. Syarat bayarnya bakal hilang.'; END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
ALTER TABLE businesses FORCE ROW LEVEL SECURITY;
ALTER TABLE outlets FORCE ROW LEVEL SECURITY;
DROP INDEX orders_flow_open_idx, orders_made_once_idx;
ALTER TABLE orders DROP COLUMN flow, DROP COLUMN made_for, DROP COLUMN made_for_line;
ALTER TABLE outlets DROP COLUMN flows;
ALTER TABLE businesses DROP COLUMN flows;
