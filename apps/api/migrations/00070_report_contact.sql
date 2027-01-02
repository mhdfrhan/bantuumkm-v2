-- +goose Up
-- Pelapor toko boleh meninggalkan nomor WA atau email supaya bisa dikabari. Disimpan terkunci dan dibuang begitu laporannya selesai.
ALTER TABLE store_reports
  ADD COLUMN sealed_contact bytea CHECK (octet_length(sealed_contact) <= 400),
  ADD CONSTRAINT store_reports_contact_check CHECK (done_at IS NULL OR sealed_contact IS NULL);
GRANT UPDATE (sealed_contact) ON store_reports TO bantu_admin;

-- +goose Down
ALTER TABLE store_reports DROP COLUMN sealed_contact;
