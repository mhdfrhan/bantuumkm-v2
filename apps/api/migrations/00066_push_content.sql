-- +goose Up
-- Kunci isi notifikasi milik tiap HP. Isinya dikunci sebelum lewat Google, dan cuma HP itu yang bisa membukanya. Kosong berarti aplikasinya versi lama.
ALTER TABLE identity.push_devices ADD COLUMN sealed_key bytea;
GRANT UPDATE (sealed_key) ON identity.push_devices TO bantu_app;

-- Yang mengirim chat bertubi-tubi disuruh menunggu, tiap sisi dihitung sendiri. Makin diulang, makin lama.
ALTER TABLE store_chats
  ADD COLUMN buyer_strikes smallint NOT NULL DEFAULT 0 CHECK (buyer_strikes >= 0), ADD COLUMN buyer_until timestamptz,
  ADD COLUMN staff_strikes smallint NOT NULL DEFAULT 0 CHECK (staff_strikes >= 0), ADD COLUMN staff_until timestamptz;
GRANT UPDATE (buyer_strikes, buyer_until, staff_strikes, staff_until) ON store_chats TO bantu_app;

-- +goose Down
ALTER TABLE store_chats DROP COLUMN buyer_strikes, DROP COLUMN buyer_until, DROP COLUMN staff_strikes, DROP COLUMN staff_until;
ALTER TABLE identity.push_devices DROP COLUMN sealed_key;
