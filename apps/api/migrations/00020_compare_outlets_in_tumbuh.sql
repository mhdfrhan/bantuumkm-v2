-- +goose Up
-- Bandingin cabang pindah dari Maju ke Tumbuh, keputusan pemilik 26 Des 2026. Maju tetap dapat, karena kuncinya dihitung dari urutan paket.
UPDATE plan_versions SET features = features || ARRAY['banding_cabang'] WHERE plan = 'tumbuh' AND is_current AND NOT 'banding_cabang' = ANY(features);
UPDATE plan_versions SET features = array_remove(features, 'banding_cabang') WHERE plan = 'maju' AND is_current;

-- +goose Down
UPDATE plan_versions SET features = features || ARRAY['banding_cabang'] WHERE plan = 'maju' AND is_current AND NOT 'banding_cabang' = ANY(features);
UPDATE plan_versions SET features = array_remove(features, 'banding_cabang') WHERE plan = 'tumbuh' AND is_current;
