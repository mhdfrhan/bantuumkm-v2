-- +goose Up
-- Harga yang sudah diumumkan tapi belum berlaku. Naiknya paling cepat 30 hari sesudah announced_at.
CREATE TABLE price_notices (
  kind text NOT NULL CHECK (kind IN ('plan', 'addon')),
  item text NOT NULL,
  price_1 rupiah NOT NULL CHECK (price_1 >= 0),
  price_6 rupiah CHECK (price_6 >= 0),
  price_12 rupiah CHECK (price_12 >= 0),
  starts_at timestamptz NOT NULL,
  announced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, item),
  CHECK ((kind = 'plan') = (price_6 IS NOT NULL AND price_12 IS NOT NULL)),
  CHECK (starts_at > announced_at)
);
GRANT SELECT ON price_notices TO bantu_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON price_notices TO bantu_admin;

-- +goose Down
DROP TABLE price_notices;
