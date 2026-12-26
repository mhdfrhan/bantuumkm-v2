-- Kode dalam buat barang yang belum punya kode di kemasannya, dipakai waktu mencetak label. Mengubah barang tetap menulis ulang satuannya.
-- +goose Up
GRANT UPDATE (barcode) ON product_units TO bantu_app;

-- +goose Down
REVOKE UPDATE (barcode) ON product_units FROM bantu_app;
