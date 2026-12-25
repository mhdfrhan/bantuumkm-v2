-- +goose Up
-- Nomor pesanan dari aplikasi pesan antar atau marketplace, supaya pesanan yang terkirim ulang gampang dikenali.
CREATE INDEX orders_app_number_idx ON orders (tenant_id, outlet_id, translate(details ->> 'khas.pesanan_app', '-./_', '')) WHERE details ? 'khas.pesanan_app' AND deleted_at IS NULL AND cancelled_at IS NULL;

-- +goose Down
DROP INDEX orders_app_number_idx;
