-- +goose Up
-- Papan kerja sembilan kategori lain sudah jalan di server (Fase 5), jadi pendaftarannya ikut dibuka untuk uji coba.
UPDATE business_templates SET status = 'pilot' WHERE group_id <> 'retail' AND status = 'draft';

-- +goose Down
UPDATE business_templates SET status = 'draft' WHERE group_id <> 'retail' AND status = 'pilot';
