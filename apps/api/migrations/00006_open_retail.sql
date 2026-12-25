-- +goose Up
-- Toko sudah lengkap dari kasir sampai laporan (Fase 2 sampai 4), jadi pendaftarannya dibuka untuk uji coba. Kategori lain menyusul di Fase 5.
UPDATE business_templates SET status = 'pilot' WHERE group_id = 'retail' AND status = 'draft';

-- +goose Down
UPDATE business_templates SET status = 'draft' WHERE group_id = 'retail' AND status = 'pilot';
