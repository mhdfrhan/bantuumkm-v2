-- +goose Up
-- Laporan detail dan tanya AI dibuka di paket Maju, keputusan pemilik 26 Des 2026. Yang sudah membayar Maju ikut dapat, karena kuncinya dihitung dari urutan paket.
UPDATE plan_versions SET features = features || ARRAY['laporan_detail', 'tanya_ai'] WHERE plan = 'maju' AND is_current AND NOT features && ARRAY['laporan_detail', 'tanya_ai'];
-- Pertanyaan ke AI punya jatah sendiri, terpisah dari isi otomatis. Yang disimpan cuma hitungannya, bukan pertanyaannya.
ALTER TABLE ai_usage DROP CONSTRAINT ai_usage_used_check, ALTER COLUMN used SET DEFAULT 0,
  ADD COLUMN asked integer NOT NULL DEFAULT 0, ADD CONSTRAINT ai_usage_count_check CHECK (used >= 0 AND asked >= 0 AND used + asked > 0);
GRANT UPDATE (asked) ON ai_usage TO bantu_app;

-- +goose Down
REVOKE UPDATE (asked) ON ai_usage FROM bantu_app;
DELETE FROM ai_usage WHERE used = 0;
ALTER TABLE ai_usage DROP CONSTRAINT ai_usage_count_check, DROP COLUMN asked, ALTER COLUMN used DROP DEFAULT, ADD CONSTRAINT ai_usage_used_check CHECK (used > 0);
UPDATE plan_versions SET features = array_remove(array_remove(features, 'laporan_detail'), 'tanya_ai') WHERE plan = 'maju';
