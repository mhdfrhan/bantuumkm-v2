-- Uang balik lewat pengajuan yang dicek tim, rekening tujuannya, Saldo, dan pencairan.
-- +goose Up
-- Versi naskah Syarat yang berlaku waktu tagihannya dibuat.
ALTER TABLE billing_invoices ADD COLUMN terms text NOT NULL DEFAULT '' CHECK (char_length(terms) <= 10);

-- Satu rekening buat satu akun usaha. Nomor dan nama pemiliknya terkunci pakai kunci server.
CREATE TABLE payout_accounts (
  tenant_id uuid PRIMARY KEY REFERENCES tenants (id),
  bank text NOT NULL CHECK (char_length(bank) BETWEEN 2 AND 40),
  last4 text NOT NULL CHECK (last4 ~ '^[0-9]{4}$'),
  sealed bytea NOT NULL CHECK (octet_length(sealed) BETWEEN 1 AND 1000),
  -- Rekening yang baru diganti baru bisa dipakai sesudah waktu ini.
  ready_at timestamptz NOT NULL,
  changed_by uuid NOT NULL REFERENCES identity.users (id),
  changed_at timestamptz NOT NULL DEFAULT now()
);

-- Satu pengajuan uang balik. Yang ditulis pelanggan cuma alasan, cerita, dan tujuannya. Sisanya dari server admin.
CREATE TABLE refund_requests (
  tenant_id uuid NOT NULL,
  id uuid NOT NULL,
  business_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  by_team boolean NOT NULL DEFAULT false,
  reason text NOT NULL CHECK (reason IN ('double', 'held', 'changed', 'cancel_order', 'damaged', 'broken', 'undelivered', 'other')),
  story text NOT NULL DEFAULT '' CHECK (char_length(story) <= 1000),
  target text NOT NULL DEFAULT 'bank' CHECK (target IN ('bank', 'balance')),
  status text NOT NULL DEFAULT 'asked' CHECK (status IN ('asked', 'checking', 'second', 'approved', 'refused', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  taken_by uuid REFERENCES backoffice.members (id),
  taken_name text NOT NULL DEFAULT '',
  -- Yang diputuskan. keep: yang sudah didapat dibiarkan jalan.
  amount rupiah CHECK (amount > 0),
  keep boolean NOT NULL DEFAULT false,
  -- Biaya nyata dari pemasok buat alat yang sudah terlanjur dibeli. Pelanggannya ikut melihat.
  fee rupiah NOT NULL DEFAULT 0 CHECK (fee >= 0),
  answer text NOT NULL DEFAULT '' CHECK (char_length(answer) <= 200),
  decided_by uuid REFERENCES backoffice.members (id),
  decided_name text NOT NULL DEFAULT '',
  decided_at timestamptz,
  second_by uuid REFERENCES backoffice.members (id),
  second_name text NOT NULL DEFAULT '',
  -- Di tim cuma ada satu orang yang berhak, jadi yang besar pun diputuskan sendiri. Dicatat apa adanya.
  alone boolean NOT NULL DEFAULT false,
  refund_id uuid,
  -- Terisi begitu tim membuka nomor rekeningnya buat mengirim. Sejak itu tujuannya terkunci, supaya uangnya cuma lewat satu jalan.
  sent_to text NOT NULL DEFAULT '',
  failed_at timestamptz,
  again smallint NOT NULL DEFAULT 0 CHECK (again IN (0, 1)),
  again_note text NOT NULL DEFAULT '' CHECK (char_length(again_note) <= 500),
  summary jsonb,
  summary_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id),
  FOREIGN KEY (tenant_id, refund_id) REFERENCES billing_refunds (tenant_id, id),
  CHECK (second_by IS NULL OR second_by <> decided_by),
  CHECK (status NOT IN ('second', 'approved') OR (amount IS NOT NULL AND decided_by IS NOT NULL)),
  CHECK (status <> 'approved' OR refund_id IS NOT NULL),
  CHECK (status <> 'refused' OR answer <> '')
);
CREATE UNIQUE INDEX refund_requests_open_idx ON refund_requests (tenant_id, invoice_id) WHERE status IN ('asked', 'checking', 'second');
CREATE INDEX refund_requests_time_idx ON refund_requests (created_at DESC);
CREATE UNIQUE INDEX refund_requests_refund_idx ON refund_requests (tenant_id, refund_id) WHERE refund_id IS NOT NULL;

-- Saldo cuma dari uang balik. Isinya selalu jumlah semua baris bukunya, dan dijaga tidak pernah minus.
CREATE TABLE balances (
  tenant_id uuid PRIMARY KEY REFERENCES tenants (id),
  amount rupiah NOT NULL DEFAULT 0 CHECK (amount >= 0)
);
CREATE TABLE withdrawals (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL,
  amount rupiah NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'asked' CHECK (status IN ('asked', 'approved', 'sent', 'refused', 'failed', 'cancelled')),
  -- Salinan rekening waktu diminta, supaya mengganti rekening tidak membelokkan uang yang sudah disetujui.
  bank text NOT NULL,
  last4 text NOT NULL CHECK (last4 ~ '^[0-9]{4}$'),
  sealed bytea NOT NULL,
  created_by uuid NOT NULL REFERENCES identity.users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES backoffice.members (id),
  decided_name text NOT NULL DEFAULT '',
  decided_at timestamptz,
  sent_by uuid REFERENCES backoffice.members (id),
  sent_name text NOT NULL DEFAULT '',
  sent_at timestamptz,
  alone boolean NOT NULL DEFAULT false,
  method text NOT NULL DEFAULT '' CHECK (char_length(method) <= 40),
  proof text NOT NULL DEFAULT '' CHECK (char_length(proof) <= 60),
  answer text NOT NULL DEFAULT '' CHECK (char_length(answer) <= 200),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, id),
  CHECK (status <> 'sent' OR (sent_at IS NOT NULL AND sent_by IS NOT NULL AND method <> '' AND proof <> '')),
  CHECK (status NOT IN ('approved', 'sent') OR decided_by IS NOT NULL),
  CHECK (status NOT IN ('refused', 'failed') OR answer <> '')
);
CREATE UNIQUE INDEX withdrawals_open_idx ON withdrawals (tenant_id) WHERE status IN ('asked', 'approved');
-- ref: catatan uang baliknya, tagihannya, atau pencairannya. Satu kejadian cuma bisa masuk sekali.
CREATE TABLE balance_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  kind text NOT NULL CHECK (kind IN ('refund', 'pay', 'withdraw', 'back')),
  amount rupiah NOT NULL CHECK (amount <> 0),
  ref uuid NOT NULL,
  note text NOT NULL CHECK (char_length(note) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, kind, ref),
  CHECK ((kind IN ('refund', 'back')) = (amount > 0))
);
CREATE INDEX balance_entries_time_idx ON balance_entries (tenant_id, id DESC);

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['payout_accounts', 'refund_requests', 'balances', 'withdrawals', 'balance_entries'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('CREATE POLICY team ON %I TO bantu_admin USING (true) WITH CHECK (true)', t);
    EXECUTE format('GRANT SELECT ON %I TO bantu_app, bantu_billing, bantu_admin', t);
  END LOOP;
END $$;

CREATE FUNCTION guard_refund_request() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE step text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'asked' OR NEW.amount IS NOT NULL OR NEW.taken_by IS NOT NULL OR NEW.decided_by IS NOT NULL OR (NEW.by_team AND session_user <> 'bantu_admin') THEN
      RAISE EXCEPTION 'pengajuan baru harus menunggu dicek' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  step := OLD.status || ' ' || NEW.status;
  IF session_user = 'bantu_admin' THEN
    -- Yang statusnya tetap cuma menyimpan ringkasan.
    IF NOT step = ANY (ARRAY['asked asked', 'second second', 'asked checking', 'checking checking', 'checking second', 'checking approved', 'checking refused', 'second checking', 'second approved', 'second refused', 'approved approved', 'approved cancelled']) THEN
      RAISE EXCEPTION 'langkah pengajuan tidak diizinkan' USING ERRCODE = '42501';
    END IF;
  ELSIF NOT (step = ANY (ARRAY['asked cancelled', 'checking cancelled', 'second cancelled', 'asked asked', 'checking checking', 'second second', 'approved approved'])
    OR (step = 'refused asked' AND OLD.again = 0 AND NEW.again = 1)) OR (step <> 'refused asked' AND NEW.again <> OLD.again) OR (OLD.by_team AND NEW.status <> OLD.status) THEN
    RAISE EXCEPTION 'langkah pengajuan tidak diizinkan' USING ERRCODE = '42501';
  END IF;
  -- Yang sudah disetujui tidak bisa ganti jumlah. Kalau uangnya batal dikirim, catatan uang baliknya ikut dibatalkan.
  IF OLD.status = 'approved' AND (NEW.amount IS DISTINCT FROM OLD.amount OR NEW.decided_by IS DISTINCT FROM OLD.decided_by OR NEW.second_by IS DISTINCT FROM OLD.second_by) THEN
    RAISE EXCEPTION 'keputusan uang balik tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'approved' AND NEW.target <> OLD.target AND (OLD.sent_to <> '' OR EXISTS (SELECT 1 FROM billing_refunds r WHERE r.tenant_id = OLD.tenant_id AND r.id = OLD.refund_id AND r.status = 'sent')) THEN
    RAISE EXCEPTION 'uangnya sudah dikirim' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION guard_withdrawal() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE step text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'asked' OR NEW.decided_by IS NOT NULL OR NEW.sent_by IS NOT NULL THEN RAISE EXCEPTION 'pencairan baru harus menunggu dicek' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  step := OLD.status || ' ' || NEW.status;
  IF (session_user = 'bantu_admin' AND step NOT IN ('asked approved', 'asked refused', 'approved sent', 'approved refused', 'sent failed')) OR (session_user <> 'bantu_admin' AND step <> 'asked cancelled') THEN
    RAISE EXCEPTION 'langkah pencairan tidak diizinkan' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- Tiap baris buku harus punya kejadian aslinya dengan jumlah yang sama. Saldonya ikut berubah di sini, bukan dari kode server.
CREATE FUNCTION write_balance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ok boolean;
BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'buku saldo cuma bisa ditambah' USING ERRCODE = '42501'; END IF;
  SELECT CASE NEW.kind
    WHEN 'refund' THEN session_user = 'bantu_admin' AND EXISTS (SELECT 1 FROM billing_refunds r JOIN refund_requests q ON q.tenant_id = r.tenant_id AND q.refund_id = r.id
      WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.ref AND r.status = 'sent' AND r.amount = NEW.amount AND q.target = 'balance')
    WHEN 'pay' THEN EXISTS (SELECT 1 FROM billing_invoices i WHERE i.tenant_id = NEW.tenant_id AND i.id = NEW.ref AND i.total = -NEW.amount AND i.status = 'pending')
    WHEN 'withdraw' THEN EXISTS (SELECT 1 FROM withdrawals w WHERE w.tenant_id = NEW.tenant_id AND w.id = NEW.ref AND w.amount = -NEW.amount AND w.status = 'asked')
    ELSE EXISTS (SELECT 1 FROM withdrawals w WHERE w.tenant_id = NEW.tenant_id AND w.id = NEW.ref AND w.amount = NEW.amount AND w.status IN ('refused', 'failed', 'cancelled')) END INTO ok;
  IF NOT ok THEN RAISE EXCEPTION 'buku saldo tidak punya kejadian aslinya' USING ERRCODE = '42501'; END IF;
  INSERT INTO balances (tenant_id, amount) VALUES (NEW.tenant_id, 0) ON CONFLICT DO NOTHING;
  UPDATE balances SET amount = amount + NEW.amount WHERE tenant_id = NEW.tenant_id;
  RETURN NEW;
END $$;
CREATE FUNCTION guard_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF pg_trigger_depth() < 2 THEN RAISE EXCEPTION 'saldo cuma berubah lewat bukunya' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- Lunas pakai Saldo cuma sah kalau saldonya memang sudah terpotong.
CREATE FUNCTION guard_balance_pay() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM balance_entries b WHERE b.kind = 'pay' AND b.ref = NEW.invoice_id AND b.amount = -NEW.amount) THEN
    RAISE EXCEPTION 'saldonya belum terpotong' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_refund_request BEFORE INSERT OR UPDATE ON refund_requests FOR EACH ROW EXECUTE FUNCTION guard_refund_request();
CREATE TRIGGER guard_withdrawal BEFORE INSERT OR UPDATE ON withdrawals FOR EACH ROW EXECUTE FUNCTION guard_withdrawal();
CREATE TRIGGER write_balance BEFORE INSERT OR UPDATE OR DELETE ON balance_entries FOR EACH ROW EXECUTE FUNCTION write_balance();
CREATE TRIGGER guard_balance BEFORE INSERT OR UPDATE ON balances FOR EACH ROW EXECUTE FUNCTION guard_balance();
CREATE TRIGGER guard_balance_pay BEFORE INSERT ON billing_events FOR EACH ROW WHEN (NEW.provider = 'saldo') EXECUTE FUNCTION guard_balance_pay();

GRANT INSERT, UPDATE (bank, last4, sealed, ready_at, changed_by, changed_at) ON payout_accounts TO bantu_app;
GRANT INSERT ON refund_requests TO bantu_app, bantu_admin;
GRANT UPDATE (status, target, again, again_note, version) ON refund_requests TO bantu_app;
GRANT UPDATE (status, target, taken_by, taken_name, amount, keep, fee, answer, decided_by, decided_name, decided_at, second_by, second_name, alone, refund_id, sent_to, failed_at, summary, summary_at, version) ON refund_requests TO bantu_admin;
GRANT INSERT, UPDATE (status, version) ON withdrawals TO bantu_app;
GRANT UPDATE (status, decided_by, decided_name, decided_at, sent_by, sent_name, sent_at, alone, method, proof, answer, version) ON withdrawals TO bantu_admin;
GRANT INSERT ON balance_entries TO bantu_billing;
GRANT INSERT, UPDATE (amount) ON balances TO bantu_billing;

-- Bayar pakai Saldo dicatat seperti penyedia bayar sendiri, jadi kabar, masa, dan pencabutannya lewat jalan yang sama.
ALTER TABLE billing_order_refs DROP CONSTRAINT billing_order_refs_provider_check, ADD CONSTRAINT billing_order_refs_provider_check CHECK (provider IN ('sumopod', 'midtrans', 'fake', 'saldo'));

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE found boolean;
BEGIN
  ALTER TABLE refund_requests NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE balance_entries NO FORCE ROW LEVEL SECURITY;
  SELECT EXISTS (SELECT 1 FROM refund_requests) OR EXISTS (SELECT 1 FROM balance_entries) INTO found;
  IF found THEN RAISE EXCEPTION 'Migrasi 00034 tidak bisa mundur selama ada pengajuan uang balik atau saldo.'; END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE billing_order_refs DROP CONSTRAINT billing_order_refs_provider_check, ADD CONSTRAINT billing_order_refs_provider_check CHECK (provider IN ('sumopod', 'midtrans', 'fake'));
DROP TRIGGER guard_balance_pay ON billing_events;
DROP TABLE balance_entries, withdrawals, balances, refund_requests, payout_accounts;
DROP FUNCTION guard_balance_pay(), guard_balance(), write_balance(), guard_withdrawal(), guard_refund_request();
ALTER TABLE billing_invoices DROP COLUMN terms;
