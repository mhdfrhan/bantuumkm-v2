-- +goose Up
-- Halaman bayar punya umur sendiri, lebih pendek dari tagihannya. Kalau sudah lewat, tagihan yang sama dibukakan halaman baru
-- dengan nomor baru, dan semua nomornya tetap dikenal lewat billing_order_refs.
ALTER TABLE billing_invoices ADD COLUMN pay_ref text, ADD COLUMN pay_fee rupiah CHECK (pay_fee >= 0), ADD COLUMN pay_until timestamptz, ADD COLUMN pay_code text CHECK (char_length(pay_code) <= 1000);
GRANT UPDATE (pay_ref, pay_fee, pay_until, pay_code) ON billing_invoices TO bantu_billing;
-- extra: uang kedua buat tagihan yang sudah lunas. Harus dikembalikan, jadi tidak boleh cuma diabaikan.
ALTER TABLE billing_events DROP CONSTRAINT billing_events_outcome_check,
  ADD CONSTRAINT billing_events_outcome_check CHECK (outcome IN ('accepted', 'ignored', 'unknown_order', 'wrong_amount', 'extra'));

-- Uang balik ke pelanggan. Statusnya dikirim cuma kalau ada nomor buktinya. Baris yang salah dibatalkan, tidak pernah dihapus.
CREATE TABLE billing_refunds (
  tenant_id uuid NOT NULL,
  id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  amount rupiah NOT NULL CHECK (amount > 0),
  -- Uangnya balik semua, jadi tagihannya ikut ditutup.
  whole boolean NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 200),
  status text NOT NULL CHECK (status IN ('process', 'sent', 'cancelled')),
  method text NOT NULL DEFAULT '' CHECK (char_length(method) <= 40),
  proof text NOT NULL DEFAULT '' CHECK (char_length(proof) <= 60),
  team_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_by text,
  sent_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id),
  CHECK (CASE WHEN status = 'sent' THEN sent_at IS NOT NULL AND sent_by IS NOT NULL AND method <> '' AND proof <> '' ELSE sent_at IS NULL AND sent_by IS NULL AND method = '' AND proof = '' END),
  CHECK (NOT whole OR status <> 'cancelled')
);
-- Yang sudah ditandai dikembalikan sebelum ada catatan ini dianggap sudah sampai.
ALTER TABLE billing_invoices NO FORCE ROW LEVEL SECURITY;
INSERT INTO billing_refunds (tenant_id, id, invoice_id, amount, whole, reason, status, method, proof, team_name, created_at, sent_by, sent_at)
SELECT i.tenant_id, gen_random_uuid(), i.id, i.total, true, coalesce(nullif(left(e.note, 200), ''), 'Dikembalikan'), 'sent', 'Catatan lama', i.number, coalesce(e.team_name, 'Penyedia bayar'), e.received_at, coalesce(e.team_name, 'Penyedia bayar'), e.received_at
FROM billing_invoices i JOIN LATERAL (SELECT * FROM billing_events b WHERE b.invoice_id = i.id AND b.status = 'refunded' AND b.outcome = 'accepted' ORDER BY b.id LIMIT 1) e ON true
WHERE i.status = 'refunded' AND i.total > 0;
ALTER TABLE billing_invoices FORCE ROW LEVEL SECURITY;
CREATE INDEX billing_refunds_invoice_idx ON billing_refunds (tenant_id, invoice_id);
ALTER TABLE billing_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_refunds FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON billing_refunds USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY team ON billing_refunds TO bantu_admin USING (true) WITH CHECK (true);
GRANT SELECT ON billing_refunds TO bantu_app, bantu_admin, bantu_billing;
GRANT INSERT, UPDATE (status, method, proof, sent_by, sent_at) ON billing_refunds TO bantu_billing;

-- +goose StatementBegin
CREATE FUNCTION guard_refund() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE loose text[] := ARRAY['status', 'method', 'proof', 'sent_by', 'sent_at']; paid numeric; gone numeric;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF session_user <> 'bantu_admin' THEN RAISE EXCEPTION 'cuma server admin yang bisa mengurus uang balik' USING ERRCODE = '42501'; END IF;
    IF (to_jsonb(NEW) - loose) IS DISTINCT FROM (to_jsonb(OLD) - loose) OR OLD.status = 'cancelled' OR (OLD.status = 'sent' AND NEW.status <> 'process') THEN
      RAISE EXCEPTION 'catatan uang balik tidak bisa diubah' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  -- Tanpa server admin, satu-satunya jalan adalah kabar uang balik yang sah dari penyedia bayar.
  IF session_user <> 'bantu_admin' AND NOT EXISTS (SELECT 1 FROM billing_events e WHERE e.invoice_id = NEW.invoice_id AND e.status = 'refunded' AND e.outcome = 'accepted' AND e.provider <> 'manual') THEN
    RAISE EXCEPTION 'cuma server admin yang bisa mencatat uang balik' USING ERRCODE = '42501';
  END IF;
  SELECT i.total INTO paid FROM billing_invoices i WHERE i.tenant_id = NEW.tenant_id AND i.id = NEW.invoice_id AND i.paid_at IS NOT NULL FOR UPDATE;
  SELECT coalesce(sum(e.amount), 0) + paid INTO paid FROM billing_events e WHERE e.invoice_id = NEW.invoice_id AND e.outcome = 'extra';
  SELECT coalesce(sum(r.amount), 0) INTO gone FROM billing_refunds r WHERE r.tenant_id = NEW.tenant_id AND r.invoice_id = NEW.invoice_id AND r.status <> 'cancelled';
  IF paid IS NULL OR gone + NEW.amount > paid THEN RAISE EXCEPTION 'uang balik lebih besar dari uang yang masuk' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE loose text[] := ARRAY['status', 'method', 'paid_at', 'applied_at', 'held_reason', 'disputed_at', 'pay_url', 'pay_ref', 'pay_fee', 'pay_until', 'pay_code'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' OR NEW.applied_at IS NOT NULL THEN RAISE EXCEPTION 'tagihan baru harus menunggu dibayar' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF session_user = 'bantu_admin' THEN loose := loose || 'note'::text; END IF;
  IF (to_jsonb(NEW) - loose) IS DISTINCT FROM (to_jsonb(OLD) - loose)
    OR (OLD.paid_at IS NOT NULL AND NEW.paid_at IS DISTINCT FROM OLD.paid_at) OR (OLD.applied_at IS NOT NULL AND NEW.applied_at IS DISTINCT FROM OLD.applied_at) THEN
    RAISE EXCEPTION 'isi tagihan tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  IF NEW.status <> OLD.status THEN
    IF NOT (CASE OLD.status WHEN 'pending' THEN NEW.status <> 'refunded' WHEN 'review' THEN NEW.status IN ('paid', 'failed', 'expired', 'cancelled')
      WHEN 'paid' THEN NEW.status = 'refunded' WHEN 'refunded' THEN false ELSE NEW.status = 'paid' END) THEN
      RAISE EXCEPTION 'status tagihan tidak bisa dari % ke %', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('paid', 'refunded') AND NOT EXISTS (SELECT 1 FROM billing_events e JOIN billing_order_refs r ON r.order_ref = e.order_ref AND r.invoice_id = NEW.id
      WHERE e.invoice_id = NEW.id AND e.status = NEW.status AND e.amount = NEW.total AND e.outcome = 'accepted') THEN
      RAISE EXCEPTION 'belum ada kabar dari penyedia bayar' USING ERRCODE = '42501';
    END IF;
    NEW.closed_at := CASE WHEN NEW.status IN ('cancelled', 'expired', 'failed') THEN now() END;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_refund BEFORE INSERT OR UPDATE ON billing_refunds FOR EACH ROW EXECUTE FUNCTION guard_refund();

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE billing_refunds NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM billing_refunds) OR EXISTS (SELECT 1 FROM billing_events WHERE outcome = 'extra') INTO found;
  IF found THEN RAISE EXCEPTION 'Migrasi 00016 tidak bisa mundur selama ada catatan uang balik atau bayar dobel.'; END IF;
END $$;
-- +goose StatementEnd
DROP TABLE billing_refunds;
DROP FUNCTION guard_refund();
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE loose text[] := ARRAY['status', 'method', 'paid_at', 'applied_at', 'held_reason', 'disputed_at', 'pay_url'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' OR NEW.applied_at IS NOT NULL THEN RAISE EXCEPTION 'tagihan baru harus menunggu dibayar' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF session_user = 'bantu_admin' THEN loose := loose || 'note'::text; END IF;
  IF (to_jsonb(NEW) - loose) IS DISTINCT FROM (to_jsonb(OLD) - loose)
    OR (OLD.paid_at IS NOT NULL AND NEW.paid_at IS DISTINCT FROM OLD.paid_at) OR (OLD.applied_at IS NOT NULL AND NEW.applied_at IS DISTINCT FROM OLD.applied_at) THEN
    RAISE EXCEPTION 'isi tagihan tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  IF NEW.status <> OLD.status THEN
    IF NOT (CASE OLD.status WHEN 'pending' THEN NEW.status <> 'refunded' WHEN 'review' THEN NEW.status IN ('paid', 'failed', 'expired', 'cancelled')
      WHEN 'paid' THEN NEW.status = 'refunded' WHEN 'refunded' THEN false ELSE NEW.status = 'paid' END) THEN
      RAISE EXCEPTION 'status tagihan tidak bisa dari % ke %', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('paid', 'refunded') AND NOT EXISTS (SELECT 1 FROM billing_events e WHERE e.invoice_id = NEW.id AND e.order_ref = NEW.order_ref AND e.status = NEW.status AND e.amount = NEW.total AND e.outcome = 'accepted') THEN
      RAISE EXCEPTION 'belum ada kabar dari penyedia bayar' USING ERRCODE = '42501';
    END IF;
    NEW.closed_at := CASE WHEN NEW.status IN ('cancelled', 'expired', 'failed') THEN now() END;
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
ALTER TABLE billing_events DROP CONSTRAINT billing_events_outcome_check,
  ADD CONSTRAINT billing_events_outcome_check CHECK (outcome IN ('accepted', 'ignored', 'unknown_order', 'wrong_amount'));
ALTER TABLE billing_invoices DROP COLUMN pay_ref, DROP COLUMN pay_fee, DROP COLUMN pay_until, DROP COLUMN pay_code;
