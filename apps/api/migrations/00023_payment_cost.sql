-- +goose Up
-- Biaya QRIS langganan ditanggung BantuUMKM (keputusan pemilik 26 Des 2026). Pelanggan membayar persis harga tagihannya.
-- cost di nomor bayar adalah perkiraan potongannya waktu kodenya dibuat. Kosong berarti kode lama yang biayanya masih dibayar pelanggan lewat fee.
ALTER TABLE billing_order_refs ADD COLUMN cost rupiah CHECK (cost >= 0), ADD CONSTRAINT billing_order_refs_payer CHECK (cost IS NULL OR fee = 0);
-- cost di kabar bayar adalah potongan dari uang yang benar-benar masuk. cost_exact berarti angkanya dari penyedianya sendiri, bukan perkiraan tarif.
ALTER TABLE billing_events ADD COLUMN cost rupiah NOT NULL DEFAULT 0 CHECK (cost >= 0), ADD COLUMN cost_exact boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT billing_events_cost CHECK (cost = 0 OR (status = 'paid' AND provider <> 'manual' AND cost <= amount));
-- Satu nomor cuma bisa dibayar sekali, jadi potongannya juga cuma bisa dicatat sekali.
CREATE UNIQUE INDEX billing_events_cost_idx ON billing_events (provider, order_ref) WHERE cost > 0;
GRANT UPDATE (cost) ON billing_order_refs TO bantu_billing;
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION guard_order_ref() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.provider IS NOT NULL AND (NEW.provider IS DISTINCT FROM OLD.provider OR NEW.fee IS DISTINCT FROM OLD.fee OR NEW.cost IS DISTINCT FROM OLD.cost) THEN
    RAISE EXCEPTION 'nomor bayar tidak bisa pindah penyedia' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM billing_order_refs WHERE cost IS NOT NULL) THEN RAISE EXCEPTION 'Migrasi 00023 tidak bisa mundur selama ada biaya QRIS yang ditanggung BantuUMKM.'; END IF;
END $$;
CREATE OR REPLACE FUNCTION guard_order_ref() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.provider IS NOT NULL AND (NEW.provider IS DISTINCT FROM OLD.provider OR NEW.fee IS DISTINCT FROM OLD.fee) THEN
    RAISE EXCEPTION 'nomor bayar tidak bisa pindah penyedia' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
DROP INDEX billing_events_cost_idx;
ALTER TABLE billing_events DROP CONSTRAINT billing_events_cost, DROP COLUMN cost, DROP COLUMN cost_exact;
ALTER TABLE billing_order_refs DROP CONSTRAINT billing_order_refs_payer, DROP COLUMN cost;
