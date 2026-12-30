-- +goose Up
-- Foto muka absen dan foto besar toko boleh pindah ke R2. Tiap foto ada di satu tempat saja: isinya di sini, atau nama berkasnya di sana.
ALTER TABLE attendance_photos
  ALTER COLUMN sealed DROP NOT NULL,
  ADD COLUMN stored text UNIQUE CHECK (stored ~ '^absen/[0-9a-f]{32}$'),
  ADD CONSTRAINT attendance_photos_one_place CHECK ((sealed IS NULL) <> (stored IS NULL));
ALTER TABLE store_images
  ALTER COLUMN large DROP NOT NULL,
  ADD COLUMN stored text UNIQUE CHECK (stored ~ '^toko/[0-9a-f]{32}$'),
  ADD CONSTRAINT store_images_one_place CHECK ((large IS NULL) <> (stored IS NULL));
GRANT UPDATE (sealed, stored) ON attendance_photos TO bantu_app;
GRANT UPDATE (large, stored) ON store_images TO bantu_app;

-- Yang menunggu dipindah. item nomor absennya atau nomor foto tokonya, moment cuma buat absen.
CREATE TABLE identity.photo_moves (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  photo text NOT NULL CHECK (photo IN ('absen', 'toko')),
  item uuid NOT NULL,
  moment text NOT NULL DEFAULT '',
  since timestamptz NOT NULL DEFAULT now(),
  next_at timestamptz NOT NULL DEFAULT now(),
  problem text NOT NULL DEFAULT '' CHECK (char_length(problem) <= 200),
  PRIMARY KEY (tenant_id, photo, item, moment)
);
CREATE INDEX photo_moves_next_idx ON identity.photo_moves (next_at);
-- Berkas yang harus dihapus di R2 sesudah waktunya. Berkas yang baru mau dikirim juga ditulis di sini dulu, jadi yang putus di tengah tidak tertinggal di sana.
-- place bukan tenant_id, karena daftar ini harus tetap ada sesudah usahanya dikosongkan.
CREATE TABLE identity.photo_drops (
  name text PRIMARY KEY CHECK (name ~ '^(absen|toko)/[0-9a-f]{32}$'),
  place uuid NOT NULL,
  after timestamptz NOT NULL,
  next_at timestamptz NOT NULL DEFAULT now(),
  problem text NOT NULL DEFAULT '' CHECK (char_length(problem) <= 200)
);
CREATE INDEX photo_drops_after_idx ON identity.photo_drops (after);
CREATE INDEX photo_drops_place_idx ON identity.photo_drops (place);
GRANT SELECT, INSERT, UPDATE (next_at, problem), DELETE ON identity.photo_moves TO bantu_app;
GRANT SELECT, INSERT, UPDATE (after, next_at, problem), DELETE ON identity.photo_drops TO bantu_app;
GRANT SELECT ON identity.photo_moves, identity.photo_drops TO bantu_admin;

-- Dijaga di database, jadi jalan hapus mana pun tidak bisa lupa: diganti orangnya, perawatan, usaha ditutup, atau yang dibuat nanti.
-- +goose StatementBegin
CREATE FUNCTION photo_added() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME = 'attendance_photos' THEN
    INSERT INTO identity.photo_moves (tenant_id, photo, item, moment) VALUES (NEW.tenant_id, 'absen', NEW.record_id, NEW.moment) ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO identity.photo_moves (tenant_id, photo, item) VALUES (NEW.tenant_id, 'toko', NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
CREATE FUNCTION photo_gone() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME = 'attendance_photos' THEN
    DELETE FROM identity.photo_moves WHERE tenant_id = OLD.tenant_id AND photo = 'absen' AND item = OLD.record_id AND moment = OLD.moment;
    IF OLD.stored IS NOT NULL THEN
      INSERT INTO identity.photo_drops (name, place, after) VALUES (OLD.stored, OLD.tenant_id, now());
    END IF;
  ELSE
    DELETE FROM identity.photo_moves WHERE tenant_id = OLD.tenant_id AND photo = 'toko' AND item = OLD.id;
    -- Ditahan 30 hari, supaya cadangan yang dipulihkan masih menemukan fotonya. Usaha yang datanya dihapus tidak ditahan.
    IF OLD.stored IS NOT NULL THEN
      INSERT INTO identity.photo_drops (name, place, after) VALUES (OLD.stored, OLD.tenant_id,
        CASE WHEN EXISTS (SELECT 1 FROM tenants WHERE id = OLD.tenant_id AND erased_at IS NOT NULL) THEN now() ELSE now() + interval '30 days' END);
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE FUNCTION photo_place_erased() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
BEGIN
  UPDATE identity.photo_drops SET after = now() WHERE place = NEW.id AND after > now();
  RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER photo_added AFTER INSERT ON attendance_photos FOR EACH ROW EXECUTE FUNCTION photo_added();
CREATE TRIGGER photo_added AFTER INSERT ON store_images FOR EACH ROW EXECUTE FUNCTION photo_added();
CREATE TRIGGER photo_gone AFTER DELETE ON attendance_photos FOR EACH ROW EXECUTE FUNCTION photo_gone();
CREATE TRIGGER photo_gone AFTER DELETE ON store_images FOR EACH ROW EXECUTE FUNCTION photo_gone();
CREATE TRIGGER photo_place_erased AFTER UPDATE OF erased_at ON tenants FOR EACH ROW WHEN (OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL) EXECUTE FUNCTION photo_place_erased();

-- Foto yang sudah ada ikut menunggu. Pemilik tabel juga kena RLS, jadi dibuka sebentar.
ALTER TABLE attendance_photos NO FORCE ROW LEVEL SECURITY;
ALTER TABLE store_images NO FORCE ROW LEVEL SECURITY;
INSERT INTO identity.photo_moves (tenant_id, photo, item, moment) SELECT tenant_id, 'absen', record_id, moment FROM attendance_photos;
INSERT INTO identity.photo_moves (tenant_id, photo, item) SELECT tenant_id, 'toko', id FROM store_images;
ALTER TABLE attendance_photos FORCE ROW LEVEL SECURITY;
ALTER TABLE store_images FORCE ROW LEVEL SECURITY;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE attendance_photos NO FORCE ROW LEVEL SECURITY;
ALTER TABLE store_images NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM attendance_photos WHERE stored IS NOT NULL) OR EXISTS (SELECT 1 FROM store_images WHERE stored IS NOT NULL) OR EXISTS (SELECT 1 FROM identity.photo_drops) THEN
    RAISE EXCEPTION 'Migrasi 00062 tidak bisa mundur selama masih ada foto di R2. Tarik dulu lewat foto-copot.';
  END IF;
END $$;
ALTER TABLE attendance_photos FORCE ROW LEVEL SECURITY;
ALTER TABLE store_images FORCE ROW LEVEL SECURITY;
-- +goose StatementEnd
DROP TRIGGER photo_place_erased ON tenants;
DROP TRIGGER photo_gone ON store_images;
DROP TRIGGER photo_gone ON attendance_photos;
DROP TRIGGER photo_added ON store_images;
DROP TRIGGER photo_added ON attendance_photos;
DROP FUNCTION photo_place_erased(), photo_gone(), photo_added();
DROP TABLE identity.photo_drops, identity.photo_moves;
REVOKE UPDATE (sealed, stored) ON attendance_photos FROM bantu_app;
REVOKE UPDATE (large, stored) ON store_images FROM bantu_app;
ALTER TABLE attendance_photos DROP CONSTRAINT attendance_photos_one_place, DROP COLUMN stored, ALTER COLUMN sealed SET NOT NULL;
ALTER TABLE store_images DROP CONSTRAINT store_images_one_place, DROP COLUMN stored, ALTER COLUMN large SET NOT NULL;
