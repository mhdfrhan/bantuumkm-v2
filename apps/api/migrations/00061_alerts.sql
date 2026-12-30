-- +goose Up
-- Masalah server yang sedang terjadi, supaya tim dikabari sekali per masalah. Isinya cuma nama masalahnya, tanpa data pelanggan.
CREATE TABLE backoffice.alerts (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  note text NOT NULL CHECK (char_length(note) <= 300),
  since timestamptz NOT NULL,
  told_at timestamptz,
  -- Paling cepat boleh dikabari lagi.
  next_at timestamptz NOT NULL,
  cleared_at timestamptz,
  -- Belum dikabari kalau sudah beres.
  owes_end boolean NOT NULL DEFAULT false
);
-- Dihitung supaya masalah yang berkedip tidak menghabiskan jatah email yang juga dipakai kode pelanggan.
CREATE TABLE backoffice.alert_letters (id uuid PRIMARY KEY, at timestamptz NOT NULL);
CREATE INDEX alert_letters_at_idx ON backoffice.alert_letters (at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON backoffice.alerts, backoffice.alert_letters TO bantu_admin;

-- +goose Down
DROP TABLE backoffice.alert_letters;
DROP TABLE backoffice.alerts;
