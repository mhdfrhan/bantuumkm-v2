-- +goose Up
-- Paket beberapa kali datang memakai catatan jatah yang sama dengan kelas, cuma tanpa kelasnya.
ALTER TABLE industry_booking.seats ALTER COLUMN class_id DROP NOT NULL;

-- +goose Down
-- Ditolak database kalau sudah ada paket yang tercatat.
ALTER TABLE industry_booking.seats ALTER COLUMN class_id SET NOT NULL;
