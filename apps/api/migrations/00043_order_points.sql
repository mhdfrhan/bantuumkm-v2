-- Kerjaan dan pesanan ikut dapat poin sesudah beres dan lunas. Aturannya dikunci waktu dicatat, jadi yang lama tidak tiba-tiba dapat poin.
-- +goose Up
ALTER TABLE orders ADD COLUMN points_spend rupiah NOT NULL DEFAULT 0 CHECK (points_spend >= 0), ADD COLUMN points_each integer NOT NULL DEFAULT 0 CHECK (points_each >= 0),
  ADD CONSTRAINT orders_points_rule CHECK ((points_each = 0) = (points_spend = 0));
ALTER TABLE point_entries ADD COLUMN order_id uuid, ADD FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  DROP CONSTRAINT point_entries_check1, ADD CONSTRAINT point_entries_source CHECK (num_nonnulls(sale_id, order_id) = CASE kind WHEN 'expire' THEN 0 ELSE 1 END AND (order_id IS NULL OR kind IN ('earn', 'take')));
CREATE INDEX point_entries_order_idx ON point_entries (tenant_id, order_id) WHERE order_id IS NOT NULL;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE point_entries NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM point_entries WHERE order_id IS NOT NULL) THEN RAISE EXCEPTION 'kerjaan sudah memberi poin, jadi tidak bisa mundur'; END IF; END $$;
-- +goose StatementEnd
ALTER TABLE point_entries DROP CONSTRAINT point_entries_source, DROP COLUMN order_id, ADD CONSTRAINT point_entries_check1 CHECK ((kind = 'expire') = (sale_id IS NULL));
ALTER TABLE point_entries FORCE ROW LEVEL SECURITY;
ALTER TABLE orders DROP CONSTRAINT orders_points_rule, DROP COLUMN points_spend, DROP COLUMN points_each;
