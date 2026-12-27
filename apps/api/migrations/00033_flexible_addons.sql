-- Fitur tambahan yang isinya bisa diatur admin, Tambahan 1 cabang, dan Paket kunjungan yang masuk semua paket.
-- +goose Up
-- quota: menambah jatah apa. most: paling banyak dipunyai, atau dibeli sekaligus kalau berupa kuota dan jasa.
-- refund_days: batas berubah pikiran. Kosong berarti ikut pengaturan umum, nol berarti tidak bisa.
ALTER TABLE addon_versions
  ADD COLUMN quota text CHECK (quota IN ('staff', 'outlet')),
  ADD COLUMN most integer NOT NULL DEFAULT 10 CHECK (most BETWEEN 1 AND 100),
  ADD COLUMN refund_days integer CHECK (refund_days BETWEEN 0 AND 60),
  ADD CONSTRAINT addon_versions_quota_rule CHECK (quota IS NULL OR (billing = 'month' AND scope = 'tenant'));
UPDATE addon_versions SET quota = 'staff' WHERE sku = 'staff5';
INSERT INTO addon_versions (id, sku, version, name, billing, price, scope, unit, pack, needs, status, is_current, quota, most)
VALUES ('outlet1-1', 'outlet1', 1, 'Tambahan 1 cabang', 'month', 59000, 'tenant', 'cabang', 1, 'support', 'public', true, 'outlet', 2);
-- Paket kunjungan masuk semua paket. Yang pernah beli catatannya tetap ada.
UPDATE addon_versions SET status = 'stopped' WHERE sku = 'service_plan';

-- Isi waktu dibayar. Mengganti isinya di katalog tidak mengubah yang sudah dibeli.
ALTER TABLE addon_periods ADD COLUMN pack integer NOT NULL DEFAULT 1 CHECK (pack > 0);
ALTER TABLE addon_periods NO FORCE ROW LEVEL SECURITY;
ALTER TABLE addon_grants NO FORCE ROW LEVEL SECURITY;
ALTER TABLE addon_periods DISABLE TRIGGER guard_period;
UPDATE addon_periods p SET pack = 5 FROM addon_grants g WHERE g.tenant_id = p.tenant_id AND g.id = p.grant_id AND g.sku = 'staff5';
ALTER TABLE addon_periods ENABLE TRIGGER guard_period;
ALTER TABLE addon_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE addon_periods FORCE ROW LEVEL SECURITY;

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE addon_grants NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM addon_grants g JOIN addon_versions v ON v.sku = g.sku AND v.is_current WHERE v.quota IS NOT NULL) INTO found;
  IF found THEN RAISE EXCEPTION 'Migrasi 00033 tidak bisa mundur selama ada jatah tambahan yang dibeli.'; END IF;
  ALTER TABLE addon_grants FORCE ROW LEVEL SECURITY;
END $$;
-- +goose StatementEnd
ALTER TABLE addon_periods DROP COLUMN pack;
DELETE FROM addon_versions WHERE quota IS NOT NULL AND sku <> 'staff5';
UPDATE addon_versions SET status = 'public' WHERE sku = 'service_plan' AND is_current;
ALTER TABLE addon_versions DROP CONSTRAINT addon_versions_quota_rule, DROP COLUMN quota, DROP COLUMN most, DROP COLUMN refund_days;
