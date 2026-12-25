-- +goose Up
-- Modal tiap yang dijual BantuUMKM. Cuma bisa ditambah, jadi laporan bulan lalu tidak berubah waktu modalnya naik.
CREATE TABLE backoffice.costs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('paket', 'khusus', 'tambahan', 'perangkat', 'lain')),
  item text NOT NULL CHECK (char_length(item) BETWEEN 1 AND 80),
  amount rupiah NOT NULL CHECK (amount BETWEEN 0 AND 100000000),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  -- Benar kalau catatan sebelumnya salah, jadi penjualan yang lama ikut dihitung pakai angka ini.
  from_start boolean NOT NULL DEFAULT false,
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  member_name text NOT NULL,
  at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX costs_item_idx ON backoffice.costs (kind, item, id);
-- Server pelanggan tidak dapat hak apa pun di sini.
GRANT SELECT, INSERT ON backoffice.costs TO bantu_admin;

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN IF EXISTS (SELECT 1 FROM backoffice.costs) THEN RAISE EXCEPTION 'catatan modal sudah ada isinya, jadi tidak bisa mundur'; END IF; END $$;
-- +goose StatementEnd
DROP TABLE backoffice.costs;
