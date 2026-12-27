-- Paket Khusus dibayar di depan: uang bulan pertama jadi titipan sampai modulnya dipakai, dan balik penuh kalau kami tidak sanggup.
-- +goose Up
ALTER TABLE custom_offers DROP CONSTRAINT custom_offers_status_check,
  ADD CONSTRAINT custom_offers_status_check CHECK (status IN ('draft', 'offered', 'awaiting', 'building', 'trying', 'ready', 'running', 'rejected', 'failed')),
  ADD COLUMN flow text NOT NULL DEFAULT '' CHECK (char_length(flow) <= 2000),
  ADD COLUMN excludes text[] NOT NULL DEFAULT '{}' CHECK (cardinality(excludes) <= 20),
  ADD COLUMN due_on date,
  ADD COLUMN offered_at timestamptz,
  ADD COLUMN expires_at timestamptz,
  ADD COLUMN min_months integer NOT NULL DEFAULT 0 CHECK (min_months BETWEEN 0 AND 60),
  -- Tawaran lama yang sudah berjalan tetap dibayar sesudah siap.
  ADD COLUMN prepaid boolean NOT NULL DEFAULT false,
  -- Nomor urut isi yang sudah jadi.
  ADD COLUMN built integer[] NOT NULL DEFAULT '{}',
  ADD COLUMN news text NOT NULL DEFAULT '' CHECK (char_length(news) <= 500),
  ADD COLUMN news_at timestamptz,
  ADD COLUMN trial_until timestamptz,
  ADD COLUMN deposit_invoice uuid,
  ADD FOREIGN KEY (tenant_id, deposit_invoice) REFERENCES billing_invoices (tenant_id, id);
CREATE UNIQUE INDEX custom_offers_deposit_idx ON custom_offers (deposit_invoice) WHERE deposit_invoice IS NOT NULL;
GRANT INSERT (flow, excludes, due_on), UPDATE (flow, excludes, due_on, offered_at, expires_at, min_months, prepaid, built, news, news_at, trial_until) ON custom_offers TO bantu_admin;
GRANT UPDATE (deposit_invoice) ON custom_offers TO bantu_billing;

DROP TRIGGER guard_team_step ON custom_offers;
-- +goose StatementBegin
CREATE FUNCTION guard_offer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE step text := OLD.status || ' ' || NEW.status; late boolean := OLD.expires_at IS NOT NULL AND OLD.expires_at <= now();
BEGIN
  -- Yang sudah disetujui pelanggan tidak bisa diganti isinya.
  IF OLD.status NOT IN ('draft', 'rejected', 'offered') AND NOT (OLD.status = 'awaiting' AND late)
    AND (NEW.name, NEW.items, NEW.rent, NEW.outlet_limit, NEW.staff_limit, NEW.flow, NEW.excludes, NEW.min_months, NEW.prepaid) IS DISTINCT FROM (OLD.name, OLD.items, OLD.rent, OLD.outlet_limit, OLD.staff_limit, OLD.flow, OLD.excludes, OLD.min_months, OLD.prepaid) THEN
    RAISE EXCEPTION 'tawaran yang sudah disetujui terkunci' USING ERRCODE = '42501';
  END IF;
  IF OLD.deposit_invoice IS NOT NULL AND NEW.deposit_invoice IS DISTINCT FROM OLD.deposit_invoice THEN
    RAISE EXCEPTION 'uang titipannya sudah tercatat' USING ERRCODE = '42501';
  END IF;
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  IF current_user = 'bantu_app' AND NOT (step IN ('offered rejected', 'awaiting rejected', 'trying building') OR (step = 'offered awaiting' AND OLD.prepaid AND NOT late) OR (step = 'offered building' AND NOT OLD.prepaid))
    OR current_user = 'bantu_billing' AND NOT step IN ('ready running', 'awaiting building', 'trying running', 'building failed', 'trying failed')
    OR current_user = 'bantu_admin' AND (NEW.status = 'running' OR step = 'awaiting building' OR (NEW.status = 'ready' AND OLD.prepaid) OR (NEW.status = 'trying' AND OLD.deposit_invoice IS NULL)) THEN
    RAISE EXCEPTION 'langkah ini nggak boleh dari sini' USING ERRCODE = '42501';
  END IF;
  IF step = 'awaiting building' AND NEW.deposit_invoice IS NULL THEN RAISE EXCEPTION 'belum ada uang titipannya' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_offer BEFORE UPDATE ON custom_offers FOR EACH ROW EXECUTE FUNCTION guard_offer();

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE custom_offers NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM custom_offers WHERE prepaid) INTO found;
  IF found THEN RAISE EXCEPTION 'Migrasi 00036 tidak bisa mundur selama ada tawaran Paket Khusus yang dibayar di depan.'; END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE custom_offers FORCE ROW LEVEL SECURITY;
DROP TRIGGER guard_offer ON custom_offers;
DROP FUNCTION guard_offer();
CREATE TRIGGER guard_team_step BEFORE UPDATE ON custom_offers FOR EACH ROW EXECUTE FUNCTION guard_team_step();
ALTER TABLE custom_offers DROP CONSTRAINT custom_offers_status_check,
  ADD CONSTRAINT custom_offers_status_check CHECK (status IN ('draft', 'offered', 'building', 'ready', 'running', 'rejected')),
  DROP COLUMN flow, DROP COLUMN excludes, DROP COLUMN due_on, DROP COLUMN offered_at, DROP COLUMN expires_at, DROP COLUMN min_months, DROP COLUMN prepaid, DROP COLUMN built, DROP COLUMN news, DROP COLUMN news_at, DROP COLUMN trial_until, DROP COLUMN deposit_invoice;
