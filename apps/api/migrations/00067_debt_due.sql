-- +goose Up
-- Tanggal bon harus dibayar, menurut tanggal di cabangnya. Kosong berarti tidak dijanjikan kapan, termasuk semua bon lama.
ALTER TABLE sales ADD COLUMN due_on date CONSTRAINT sales_due_kind CHECK (due_on IS NULL OR kind = 'sale');
CREATE INDEX sales_due_idx ON sales (tenant_id, outlet_id, due_on) WHERE debt > 0 AND due_on IS NOT NULL;

-- +goose Down
DROP INDEX sales_due_idx;
ALTER TABLE sales DROP COLUMN due_on;
