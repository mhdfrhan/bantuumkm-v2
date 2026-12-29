-- +goose Up
-- Pengeluaran BantuUMKM yang bukan modal satu barang: server, gaji, promosi, pajak. Tidak bisa diubah atau dihapus, cuma dibatalkan dengan alasan.
CREATE TABLE backoffice.expenses (
  id uuid PRIMARY KEY,
  spent_on date NOT NULL CHECK (spent_on >= '2020-01-01'),
  kind text NOT NULL CHECK (kind IN ('server', 'gaji', 'layanan', 'promosi', 'pajak', 'lain')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  amount rupiah NOT NULL CHECK (amount BETWEEN 1 AND 1000000000),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  -- monthly: keluar lagi tiap bulan di tanggal yang sama, sampai last_on.
  monthly boolean NOT NULL,
  last_on date,
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  member_name text NOT NULL,
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  cancelled_at timestamptz,
  cancelled_by text,
  cancel_reason text CHECK (char_length(cancel_reason) BETWEEN 1 AND 200),
  CHECK (last_on IS NULL OR (monthly AND last_on >= spent_on)),
  CHECK (num_nulls(cancelled_at, cancelled_by, cancel_reason) IN (0, 3))
);
CREATE INDEX expenses_date_idx ON backoffice.expenses (spent_on DESC, at DESC);
-- Yang sudah berhenti atau batal tidak bisa dihidupkan lagi.
-- +goose StatementBegin
CREATE FUNCTION backoffice.guard_expense() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.cancelled_at IS NOT NULL OR (OLD.last_on IS NOT NULL AND NEW.last_on IS DISTINCT FROM OLD.last_on) THEN
    RAISE EXCEPTION 'pengeluaran ini sudah ditutup' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_expense BEFORE UPDATE ON backoffice.expenses FOR EACH ROW EXECUTE FUNCTION backoffice.guard_expense();
-- Server pelanggan tidak dapat hak apa pun di sini.
GRANT SELECT, INSERT, UPDATE (last_on, cancelled_at, cancelled_by, cancel_reason) ON backoffice.expenses TO bantu_admin;

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN IF EXISTS (SELECT 1 FROM backoffice.expenses) THEN RAISE EXCEPTION 'catatan pengeluaran sudah ada isinya, jadi tidak bisa mundur'; END IF; END $$;
-- +goose StatementEnd
DROP TABLE backoffice.expenses;
DROP FUNCTION backoffice.guard_expense();
