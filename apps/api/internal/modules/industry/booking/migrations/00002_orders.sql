-- +goose Up
-- Jeda, jam ramai, kelas, kursi, absen, dan tempat yang dipesan.
CREATE TABLE industry_booking.settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  gap_minutes smallint NOT NULL CHECK (gap_minutes BETWEEN 0 AND 120),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
-- Jam ditulis sebagai menit sejak tengah malam di zona waktu cabangnya. Hari 0 adalah Minggu.
CREATE TABLE industry_booking.peak_hours (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  position smallint NOT NULL,
  days smallint[] NOT NULL CHECK (cardinality(days) BETWEEN 1 AND 7 AND days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  starts smallint NOT NULL CHECK (starts BETWEEN 0 AND 1439),
  ends smallint NOT NULL CHECK (ends BETWEEN 1 AND 1439 AND ends > starts),
  kind text NOT NULL CHECK (kind IN ('amount', 'percent')),
  value bigint NOT NULL CHECK (value > 0 AND (kind = 'amount' OR value <= 300)),
  PRIMARY KEY (tenant_id, business_id, position),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE industry_booking.classes (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  capacity smallint NOT NULL CHECK (capacity BETWEEN 1 AND 500),
  teacher_id uuid,
  days smallint[] NOT NULL CHECK (cardinality(days) BETWEEN 1 AND 7 AND days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  starts smallint NOT NULL CHECK (starts BETWEEN 0 AND 1439),
  ends smallint NOT NULL CHECK (ends BETWEEN 1 AND 1439 AND ends > starts),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  deleted_at timestamptz,
  purged_at timestamptz CHECK (purged_at IS NULL OR deleted_at IS NOT NULL),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, teacher_id) REFERENCES memberships (tenant_id, id)
);
CREATE UNIQUE INDEX classes_name_once_idx ON industry_booking.classes (tenant_id, outlet_id, lower(name)) WHERE deleted_at IS NULL;
CREATE TABLE industry_booking.seats (
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  order_id uuid NOT NULL,
  class_id uuid NOT NULL,
  meetings smallint NOT NULL CHECK (meetings BETWEEN 1 AND 999),
  -- Kursinya masih dipegang. Lepas waktu dibatalkan atau paketnya habis.
  taken boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, outlet_id, class_id) REFERENCES industry_booking.classes (tenant_id, outlet_id, id)
);
CREATE INDEX seats_class_idx ON industry_booking.seats (tenant_id, class_id) WHERE taken;
-- Satu peserta cuma bisa hadir sekali di tanggal yang sama.
CREATE TABLE industry_booking.attendance (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  day date NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, day),
  FOREIGN KEY (tenant_id, order_id) REFERENCES industry_booking.seats (tenant_id, order_id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE TABLE industry_booking.places (
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  order_id uuid NOT NULL,
  place text NOT NULL CHECK (char_length(place) BETWEEN 1 AND 160),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  hold_until timestamptz,
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id)
);
CREATE INDEX places_time_idx ON industry_booking.places (tenant_id, outlet_id, lower(place), starts_at);

ALTER TABLE industry_booking.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_booking.settings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_booking.settings USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (gap_minutes) ON industry_booking.settings TO bantu_industry_booking;
ALTER TABLE industry_booking.peak_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_booking.peak_hours FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_booking.peak_hours USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, DELETE ON industry_booking.peak_hours TO bantu_industry_booking;
ALTER TABLE industry_booking.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_booking.classes FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_booking.classes USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (name, capacity, teacher_id, days, starts, ends, version, deleted_at, purged_at) ON industry_booking.classes TO bantu_industry_booking;
ALTER TABLE industry_booking.seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_booking.seats FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_booking.seats USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (class_id, meetings, taken), DELETE ON industry_booking.seats TO bantu_industry_booking;
ALTER TABLE industry_booking.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_booking.attendance FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_booking.attendance USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, DELETE ON industry_booking.attendance TO bantu_industry_booking;
ALTER TABLE industry_booking.places ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_booking.places FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_booking.places USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (place, starts_at, ends_at, hold_until), DELETE ON industry_booking.places TO bantu_industry_booking;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_booking.places ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_booking.attendance ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_booking.seats ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_booking.classes ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_booking.peak_hours ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_booking.settings ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_booking.places;
DROP TABLE industry_booking.attendance;
DROP TABLE industry_booking.seats;
DROP TABLE industry_booking.classes;
DROP TABLE industry_booking.peak_hours;
DROP TABLE industry_booking.settings;
