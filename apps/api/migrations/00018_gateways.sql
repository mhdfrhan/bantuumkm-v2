-- +goose Up
-- Penyedia bayar bisa lebih dari satu dan dipilih dari admin. Tiap nomor bayar ingat penyedianya sendiri, jadi memindah pilihan
-- tidak pernah mengganggu tagihan yang halamannya sudah terbuka, dan kabar dari penyedia lain buat nomor itu ditolak.
-- fee: biaya yang ditambahkan ke pelanggan di nomor itu. next_check kosong berarti nomornya sudah selesai atau penyedianya tidak bisa ditanya.
ALTER TABLE billing_order_refs ADD COLUMN provider text CHECK (provider IN ('sumopod', 'midtrans', 'fake')), ADD COLUMN fee rupiah NOT NULL DEFAULT 0 CHECK (fee >= 0),
  ADD COLUMN opened_at timestamptz, ADD COLUMN asked_at timestamptz, ADD COLUMN next_check timestamptz;
-- Yang halamannya belum pernah dibuka dibiarkan kosong, supaya masih bisa dibukakan.
ALTER TABLE billing_invoices NO FORCE ROW LEVEL SECURITY;
UPDATE billing_order_refs r SET provider = coalesce((SELECT e.provider FROM billing_events e WHERE e.order_ref = r.order_ref AND e.provider IN ('sumopod', 'fake') ORDER BY e.id LIMIT 1), 'sumopod')
WHERE EXISTS (SELECT 1 FROM billing_invoices i WHERE i.id = r.invoice_id AND i.tenant_id = r.tenant_id AND i.pay_ref IS NOT NULL);
ALTER TABLE billing_invoices FORCE ROW LEVEL SECURITY;
CREATE INDEX billing_order_refs_check_idx ON billing_order_refs (next_check) WHERE next_check IS NOT NULL;
CREATE INDEX billing_order_refs_invoice_idx ON billing_order_refs (tenant_id, invoice_id);
GRANT UPDATE (provider, fee, opened_at, asked_at, next_check) ON billing_order_refs TO bantu_billing;
GRANT SELECT (order_ref, invoice_id, provider) ON billing_order_refs TO bantu_admin;

-- Nomor yang sudah pernah dikirim ke satu penyedia tidak bisa dipindah ke penyedia lain, dan biayanya tidak bisa diubah belakangan.
-- +goose StatementBegin
CREATE FUNCTION guard_order_ref() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.provider IS NOT NULL AND (NEW.provider IS DISTINCT FROM OLD.provider OR NEW.fee IS DISTINCT FROM OLD.fee) THEN
    RAISE EXCEPTION 'nomor bayar tidak bisa pindah penyedia' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_order_ref BEFORE UPDATE ON billing_order_refs FOR EACH ROW EXECUTE FUNCTION guard_order_ref();

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM billing_order_refs WHERE provider = 'midtrans') THEN RAISE EXCEPTION 'Migrasi 00018 tidak bisa mundur selama ada pembayaran lewat Midtrans.'; END IF;
END $$;
-- +goose StatementEnd
DROP TRIGGER guard_order_ref ON billing_order_refs;
DROP FUNCTION guard_order_ref();
REVOKE SELECT (order_ref, invoice_id, provider) ON billing_order_refs FROM bantu_admin;
DROP INDEX billing_order_refs_invoice_idx, billing_order_refs_check_idx;
ALTER TABLE billing_order_refs DROP COLUMN provider, DROP COLUMN fee, DROP COLUMN opened_at, DROP COLUMN asked_at, DROP COLUMN next_check;
