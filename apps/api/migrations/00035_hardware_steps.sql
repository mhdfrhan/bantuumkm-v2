-- Alat dibeli ke pemasok sesudah dibayar, dites sebelum dikirim, dan laporan rusaknya punya jalan pulang-pergi.
-- +goose Up
ALTER TABLE hardware_orders DROP CONSTRAINT hardware_orders_status_check,
  ADD CONSTRAINT hardware_orders_status_check CHECK (status IN ('requested', 'quoted', 'paid', 'ordered', 'preparing', 'shipped', 'received', 'done', 'cancelled')),
  ADD COLUMN supplier text NOT NULL DEFAULT '' CHECK (char_length(supplier) <= 80),
  -- Modal asli dari pemasok. Kosong berarti memakai modal umum.
  ADD COLUMN cost rupiah CHECK (cost >= 0),
  ADD COLUMN arrives_on date,
  ADD COLUMN eta date,
  ADD COLUMN track_url text NOT NULL DEFAULT '' CHECK (track_url = '' OR (track_url ~ '^https://[^[:space:]<>"]+$' AND char_length(track_url) <= 300)),
  -- Daftar uji disalin waktu mulai disetel, jadi mengganti katalog tidak mengubah pesanan yang jalan.
  ADD COLUMN checks jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(checks) = 'array' AND octet_length(checks::text) <= 60000);
GRANT UPDATE (supplier, cost, arrives_on, eta, track_url, checks) ON hardware_orders TO bantu_admin;

-- Yang datang rusak bisa dilaporkan sebelum garansinya mulai, jadi tidak lagi menunjuk ke baris garansi.
ALTER TABLE hardware_claims DROP CONSTRAINT hardware_claims_tenant_id_order_id_device_fkey, DROP CONSTRAINT hardware_claims_status_check,
  ADD FOREIGN KEY (tenant_id, order_id) REFERENCES hardware_orders (tenant_id, id),
  ADD CONSTRAINT hardware_claims_status_check CHECK (status IN ('checking', 'remote', 'sending', 'repairing', 'replaced', 'money', 'rejected', 'finished')),
  ADD COLUMN kind text NOT NULL DEFAULT 'warranty' CHECK (kind IN ('arrival', 'warranty')),
  ADD COLUMN fault text NOT NULL DEFAULT 'broken' CHECK (fault IN ('broken', 'wrong', 'missing')),
  ADD COLUMN out_courier text NOT NULL DEFAULT '' CHECK (char_length(out_courier) <= 40), ADD COLUMN out_tracking text NOT NULL DEFAULT '' CHECK (char_length(out_tracking) <= 60),
  ADD COLUMN home_courier text NOT NULL DEFAULT '' CHECK (char_length(home_courier) <= 40), ADD COLUMN home_tracking text NOT NULL DEFAULT '' CHECK (char_length(home_tracking) <= 60),
  ADD COLUMN again smallint NOT NULL DEFAULT 0 CHECK (again IN (0, 1)), ADD COLUMN again_note text NOT NULL DEFAULT '' CHECK (char_length(again_note) <= 500);
DROP INDEX hardware_claims_open_idx;
CREATE UNIQUE INDEX hardware_claims_open_idx ON hardware_claims (tenant_id, order_id, device, serial) WHERE status IN ('checking', 'remote', 'sending');
GRANT INSERT (serial, kind, fault), UPDATE (status, out_courier, out_tracking, again, again_note) ON hardware_claims TO bantu_app;
GRANT UPDATE (home_courier, home_tracking) ON hardware_claims TO bantu_admin;

-- +goose StatementBegin
CREATE FUNCTION guard_claim() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE step text := OLD.status || ' ' || NEW.status;
BEGIN
  IF session_user = 'bantu_admin' THEN
    IF NOT (split_part(step, ' ', 1) IN ('checking', 'remote', 'sending')) THEN RAISE EXCEPTION 'laporannya sudah dijawab' USING ERRCODE = '42501'; END IF;
  ELSIF NOT (step IN ('sending sending', 'remote finished', 'repairing finished', 'replaced finished') OR (step = 'rejected checking' AND OLD.again = 0 AND NEW.again = 1)) OR (step <> 'rejected checking' AND NEW.again <> OLD.again) THEN
    RAISE EXCEPTION 'langkah ini cuma bisa dari tim' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_claim BEFORE UPDATE ON hardware_claims FOR EACH ROW EXECUTE FUNCTION guard_claim();

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE hardware_orders NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE hardware_claims NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM hardware_orders WHERE status = 'ordered' OR supplier <> '' OR checks <> '[]') OR EXISTS (SELECT 1 FROM hardware_claims WHERE kind = 'arrival' OR status IN ('remote', 'sending', 'money', 'finished')) INTO found;
  IF found THEN RAISE EXCEPTION 'Migrasi 00035 tidak bisa mundur selama ada alat yang dibeli ke pemasok atau laporan rusak yang jalan.'; END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE hardware_orders FORCE ROW LEVEL SECURITY;
ALTER TABLE hardware_claims FORCE ROW LEVEL SECURITY;
DROP TRIGGER guard_claim ON hardware_claims;
DROP FUNCTION guard_claim();
DROP INDEX hardware_claims_open_idx;
CREATE UNIQUE INDEX hardware_claims_open_idx ON hardware_claims (tenant_id, order_id, device) WHERE status = 'checking';
ALTER TABLE hardware_claims DROP CONSTRAINT hardware_claims_tenant_id_order_id_fkey, DROP CONSTRAINT hardware_claims_status_check,
  ADD FOREIGN KEY (tenant_id, order_id, device) REFERENCES hardware_warranties (tenant_id, order_id, device),
  ADD CONSTRAINT hardware_claims_status_check CHECK (status IN ('checking', 'repairing', 'replaced', 'rejected')),
  DROP COLUMN kind, DROP COLUMN fault, DROP COLUMN out_courier, DROP COLUMN out_tracking, DROP COLUMN home_courier, DROP COLUMN home_tracking, DROP COLUMN again, DROP COLUMN again_note;
ALTER TABLE hardware_orders DROP CONSTRAINT hardware_orders_status_check,
  ADD CONSTRAINT hardware_orders_status_check CHECK (status IN ('requested', 'quoted', 'paid', 'preparing', 'shipped', 'received', 'done', 'cancelled')),
  DROP COLUMN supplier, DROP COLUMN cost, DROP COLUMN arrives_on, DROP COLUMN eta, DROP COLUMN track_url, DROP COLUMN checks;
