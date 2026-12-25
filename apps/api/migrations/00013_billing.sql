-- +goose Up
-- Paket, tagihan, fitur tambahan, bantuan, dan alat kasir.
-- Akun server biasa (bantu_app) cuma bisa membaca catatan uangnya. Yang menulis adalah bantu_billing, dan dia pun ditahan aturan di bawah:
-- tidak ada paket, fitur, atau kuota tanpa tagihan lunas, dan tidak ada tagihan lunas tanpa kabar dari penyedia bayar.
GRANT USAGE ON SCHEMA public TO bantu_billing;

ALTER TABLE plan_versions
  ADD COLUMN price_1 rupiah CHECK (price_1 > 0), ADD COLUMN price_6 rupiah CHECK (price_6 > 0), ADD COLUMN price_12 rupiah CHECK (price_12 > 0),
  ADD CONSTRAINT plan_versions_price_check CHECK ((price_1 IS NULL) = (price_6 IS NULL) AND (price_1 IS NULL) = (price_12 IS NULL));
UPDATE plan_versions SET price_1 = 69000, price_6 = 369000, price_12 = 649000 WHERE id = 'mulai-1';
UPDATE plan_versions SET price_1 = 159000, price_6 = 859000, price_12 = 1499000 WHERE id = 'tumbuh-1';
UPDATE plan_versions SET price_1 = 299000, price_6 = 1599000, price_12 = 2799000 WHERE id = 'maju-1';

-- Katalog fitur tambahan. Yang bukan public belum bisa dibeli siapa pun. needs berisi kemampuan jenis usaha, atau kode fitur tambahan lain.
CREATE TABLE addon_versions (
  id text PRIMARY KEY,
  sku text NOT NULL CHECK (sku ~ '^[a-z0-9_]+$'),
  version integer NOT NULL CHECK (version > 0),
  name text NOT NULL,
  billing text NOT NULL CHECK (billing IN ('month', 'once', 'credit', 'service')),
  price rupiah NOT NULL CHECK (price > 0),
  scope text NOT NULL CHECK (scope IN ('business', 'outlet', 'tenant')),
  unit text NOT NULL,
  pack integer NOT NULL CHECK (pack > 0),
  needs text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'public', 'stopped')),
  is_current boolean NOT NULL,
  UNIQUE (sku, version)
);
CREATE UNIQUE INDEX addon_versions_current_idx ON addon_versions (sku) WHERE is_current;
INSERT INTO addon_versions (id, sku, version, name, billing, price, scope, unit, pack, needs, status, is_current) VALUES
  ('pay_auto-1', 'pay_auto', 1, 'Pembayaran otomatis', 'month', 39000, 'business', 'usaha', 1, 'online', 'draft', true),
  ('delivery-1', 'delivery', 1, 'Kurir terhubung', 'month', 29000, 'business', 'usaha', 1, 'online', 'draft', true),
  ('ai_dispatch-1', 'ai_dispatch', 1, 'Asisten kirim AI', 'credit', 25000, 'business', '100 saran', 100, 'delivery', 'draft', true),
  ('ai_message-1', 'ai_message', 1, 'Asisten pesan AI', 'credit', 19000, 'business', '100 draf', 100, 'online', 'draft', true),
  ('wa_auto-1', 'wa_auto', 1, 'Pesan WhatsApp otomatis', 'month', 25000, 'business', 'usaha', 1, 'online', 'draft', true),
  ('wa_credits-1', 'wa_credits', 1, 'Kuota pesan', 'credit', 35000, 'business', '100 pesan', 100, 'wa_auto', 'draft', true),
  ('ai_summary-1', 'ai_summary', 1, 'Ringkasan usaha AI', 'credit', 29000, 'business', '50 ringkasan', 50, 'online', 'draft', true),
  ('loyalty-1', 'loyalty', 1, 'Pelanggan setia', 'month', 29000, 'business', 'usaha', 1, 'customers', 'draft', true),
  ('storefront-1', 'storefront', 1, 'Katalog dan pesanan online', 'month', 39000, 'business', 'usaha', 1, 'online', 'draft', true),
  ('qr_order-1', 'qr_order', 1, 'Pesan dari meja', 'month', 29000, 'outlet', 'outlet', 1, 'table', 'draft', true),
  ('kds-1', 'kds', 1, 'Layar dapur', 'month', 25000, 'outlet', 'outlet', 1, 'kitchen', 'draft', true),
  ('booking_online-1', 'booking_online', 1, 'Reservasi online', 'month', 35000, 'business', 'usaha', 1, 'booking', 'draft', true),
  ('commission-1', 'commission', 1, 'Komisi otomatis', 'month', 25000, 'business', 'usaha', 1, 'staff', 'draft', true),
  ('advanced_stock-1', 'advanced_stock', 1, 'Stok lanjutan', 'month', 39000, 'business', 'usaha', 1, 'inventory', 'draft', true),
  ('multichannel-1', 'multichannel', 1, 'Sinkron toko online', 'month', 59000, 'business', 'usaha', 1, 'inventory', 'draft', true),
  ('service_plan-1', 'service_plan', 1, 'Paket kunjungan', 'month', 29000, 'business', 'usaha', 1, 'customers', 'public', true),
  ('reports_plus-1', 'reports_plus', 1, 'Analisis lanjutan', 'month', 35000, 'tenant', 'ruang', 1, 'reports', 'draft', true),
  ('staff5-1', 'staff5', 1, 'Tambahan 5 staf', 'month', 19000, 'tenant', 'ruang', 5, 'staff', 'public', true),
  ('brand_receipt-1', 'brand_receipt', 1, 'Desain nota premium', 'once', 49000, 'business', 'usaha', 1, 'receipt', 'public', true),
  ('labels-1', 'labels', 1, 'Cetak label lanjutan', 'once', 79000, 'business', 'usaha', 1, 'inventory', 'draft', true),
  ('documents-1', 'documents', 1, 'Dokumen usaha khusus', 'once', 69000, 'business', 'usaha', 1, 'receipt', 'draft', true),
  ('scale_link-1', 'scale_link', 1, 'Koneksi timbangan', 'once', 119000, 'outlet', 'outlet', 1, 'weight', 'draft', true),
  ('setup-1', 'setup', 1, 'Bantuan atur usaha', 'service', 149000, 'tenant', 'sesi', 1, 'support', 'public', true),
  ('migration-1', 'migration', 1, 'Migrasi katalog', 'service', 99000, 'business', '1000 baris', 1000, 'support', 'public', true);

-- Satu tagihan ke BantuUMKM. request adalah yang dipilih pemilik, lines dan total hitungan server waktu tagihannya dibuat.
CREATE TABLE billing_invoices (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL,
  business_id uuid NOT NULL,
  number text NOT NULL UNIQUE CHECK (number ~ '^BU[0-9]{6}-[A-Z0-9]{6}$'),
  order_ref text NOT NULL UNIQUE CHECK (order_ref ~ '^BU-[0-9a-f-]{36}$'),
  -- Yang sejalur tidak boleh ada dua yang menunggu dibayar.
  lane text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('plan', 'custom', 'addon', 'hardware')),
  request jsonb NOT NULL,
  lines jsonb NOT NULL,
  total rupiah NOT NULL CHECK (total > 0),
  -- Masa terakhir yang jadi dasar hitungan potongannya. Kalau sudah berubah, potongannya tidak boleh dipakai.
  basis_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'review', 'paid', 'failed', 'expired', 'cancelled', 'refunded')),
  method text CHECK (method ~ '^[a-z0-9_]{1,40}$'),
  created_by uuid NOT NULL REFERENCES identity.users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  applied_at timestamptz,
  held_reason text,
  -- Halaman bayar dari penyedianya.
  pay_url text CHECK (pay_url LIKE 'https://%'),
  disputed_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  CHECK (expires_at > created_at),
  CHECK ((status IN ('paid', 'refunded')) = (paid_at IS NOT NULL)),
  CHECK (applied_at IS NULL OR paid_at IS NOT NULL)
);
CREATE UNIQUE INDEX billing_invoices_open_idx ON billing_invoices (tenant_id, lane) WHERE status IN ('pending', 'review');
CREATE INDEX billing_invoices_time_idx ON billing_invoices (tenant_id, created_at DESC, id);

-- Kabar dari penyedia bayar datang tanpa ruang usaha. Dua tabel ini cuma terbaca bantu_billing.
CREATE TABLE billing_order_refs (
  order_ref text PRIMARY KEY,
  tenant_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id)
);
CREATE TABLE billing_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider text NOT NULL,
  fingerprint bytea NOT NULL CHECK (octet_length(fingerprint) = 32),
  order_ref text NOT NULL,
  invoice_id uuid,
  provider_status text NOT NULL,
  status text NOT NULL,
  amount rupiah NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('accepted', 'ignored', 'unknown_order', 'wrong_amount')),
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, fingerprint)
);
CREATE INDEX billing_events_invoice_idx ON billing_events (invoice_id) WHERE invoice_id IS NOT NULL;

-- Satu baris satu masa yang sudah dibayar. Naik paket menutup sisanya dan menulis baris baru, jadi riwayatnya tetap utuh.
ALTER TABLE subscriptions
  ADD COLUMN invoice_id uuid,
  ADD COLUMN paid_from timestamptz,
  ADD COLUMN price rupiah CHECK (price >= 0),
  ADD COLUMN anchor_day smallint CHECK (anchor_day BETWEEN 1 AND 31),
  ADD COLUMN offer_id uuid,
  ADD COLUMN replaced_at timestamptz,
  ADD COLUMN replaced_by uuid,
  ADD CONSTRAINT subscriptions_invoice_fkey FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id),
  ADD CONSTRAINT subscriptions_replaced_fkey FOREIGN KEY (tenant_id, replaced_by) REFERENCES billing_invoices (tenant_id, id),
  ADD CONSTRAINT subscriptions_paid_check CHECK (num_nonnulls(invoice_id, paid_from, price, anchor_day) = CASE WHEN kind = 'paid' THEN 4 ELSE 0 END),
  ADD CONSTRAINT subscriptions_from_check CHECK (paid_from >= start_at AND paid_from < end_at),
  ADD CONSTRAINT subscriptions_replaced_check CHECK ((replaced_at IS NULL) = (replaced_by IS NULL)),
  DROP CONSTRAINT subscriptions_tenant_id_start_at_key;
CREATE UNIQUE INDEX subscriptions_start_idx ON subscriptions (tenant_id, start_at) WHERE replaced_at IS NULL;

-- Hak fitur tambahan. Masa berlakunya di addon_periods, jadi memperpanjang tidak mengubah catatan lama.
CREATE TABLE addon_grants (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sku text NOT NULL,
  business_id uuid,
  outlet_id uuid,
  quantity integer NOT NULL CHECK (quantity > 0),
  -- Yang boleh dipunyai lebih dari satu: blok karyawan dan jasa.
  many boolean NOT NULL,
  bought_at timestamptz NOT NULL,
  anchor_day smallint NOT NULL CHECK (anchor_day BETWEEN 1 AND 31),
  remind boolean NOT NULL DEFAULT false,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  CHECK (outlet_id IS NULL OR business_id IS NOT NULL)
);
CREATE UNIQUE INDEX addon_grants_once_idx ON addon_grants (tenant_id, sku, business_id, outlet_id) NULLS NOT DISTINCT WHERE NOT many;
CREATE TABLE addon_periods (
  tenant_id uuid NOT NULL,
  grant_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz CHECK (end_at > start_at),
  revoked_at timestamptz,
  PRIMARY KEY (tenant_id, grant_id, invoice_id),
  FOREIGN KEY (tenant_id, grant_id) REFERENCES addon_grants (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id)
);
CREATE INDEX addon_periods_invoice_idx ON addon_periods (tenant_id, invoice_id);

-- Kuota yang dibeli per paket. Saldonya tidak bisa minus, dan satu pemakaian cuma terpotong sekali.
CREATE TABLE credit_wallets (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  sku text NOT NULL,
  balance integer NOT NULL CHECK (balance >= 0),
  PRIMARY KEY (tenant_id, business_id, sku),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE credit_entries (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  sku text NOT NULL,
  operation text NOT NULL CHECK (char_length(operation) BETWEEN 1 AND 100),
  delta integer NOT NULL CHECK (delta <> 0),
  invoice_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, business_id, sku, operation),
  FOREIGN KEY (tenant_id, business_id, sku) REFERENCES credit_wallets (tenant_id, business_id, sku),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id),
  CHECK (delta < 0 OR invoice_id IS NOT NULL)
);

-- Obrolan dengan tim BantuUMKM.
CREATE TABLE support_tickets (
  tenant_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  number text NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  category text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'working', 'waiting', 'done')),
  invoice_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, number),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id)
);
CREATE TABLE support_messages (
  tenant_id uuid NOT NULL,
  ticket_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- Yang ditulis server biasa cuma boleh atas nama pelanggan atau sistem. Balasan tim ditulis admin di Fase 7.
  sender text NOT NULL CHECK (sender IN ('customer', 'team', 'system')),
  author_id uuid,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 80),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  PRIMARY KEY (tenant_id, ticket_id, id),
  FOREIGN KEY (tenant_id, ticket_id) REFERENCES support_tickets (tenant_id, id),
  FOREIGN KEY (tenant_id, author_id) REFERENCES memberships (tenant_id, id),
  CHECK ((sender = 'customer') = (author_id IS NOT NULL))
);
-- Tawaran Paket Khusus di dalam obrolannya. Harga dan jatahnya cuma diisi tim, server biasa cuma bisa mencatat jawabannya.
CREATE TABLE custom_offers (
  tenant_id uuid NOT NULL,
  ticket_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  items text[] NOT NULL CHECK (cardinality(items) BETWEEN 1 AND 20),
  rent rupiah NOT NULL CHECK (rent >= 250000),
  outlet_limit integer NOT NULL CHECK (outlet_limit > 0),
  staff_limit integer NOT NULL CHECK (staff_limit > 0),
  status text NOT NULL DEFAULT 'offered' CHECK (status IN ('offered', 'building', 'ready', 'running', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  PRIMARY KEY (tenant_id, ticket_id),
  FOREIGN KEY (tenant_id, ticket_id) REFERENCES support_tickets (tenant_id, id)
);
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_offer_fkey FOREIGN KEY (tenant_id, offer_id) REFERENCES custom_offers (tenant_id, ticket_id);
-- Kabar dari tim ke semua pemilik. Diisi admin di Fase 7.
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  important boolean NOT NULL DEFAULT false,
  -- Kosong berarti buat semua jenis usaha.
  groups text[] NOT NULL DEFAULT '{}',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  is_on boolean NOT NULL DEFAULT false,
  CHECK (ends_at > starts_at)
);

-- Pesanan alat kasir. Harga, kurir, dan nomor resinya cuma diisi tim.
CREATE TABLE hardware_orders (
  tenant_id uuid NOT NULL,
  id uuid NOT NULL,
  business_id uuid NOT NULL,
  number text NOT NULL,
  lines jsonb NOT NULL,
  devices jsonb NOT NULL,
  sealed_address bytea NOT NULL,
  note text NOT NULL CHECK (char_length(note) <= 300),
  total rupiah CHECK (total > 0),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'quoted', 'paid', 'preparing', 'shipped', 'received', 'done', 'cancelled')),
  courier text NOT NULL DEFAULT '',
  tracking text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, number),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  CHECK (total IS NOT NULL OR status IN ('requested', 'cancelled'))
);
CREATE TABLE hardware_history (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, created_at),
  FOREIGN KEY (tenant_id, order_id) REFERENCES hardware_orders (tenant_id, id)
);
CREATE TABLE hardware_warranties (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  device text NOT NULL,
  until date NOT NULL,
  PRIMARY KEY (tenant_id, order_id, device),
  FOREIGN KEY (tenant_id, order_id) REFERENCES hardware_orders (tenant_id, id)
);
CREATE TABLE hardware_claims (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  device text NOT NULL,
  problem text NOT NULL CHECK (char_length(problem) BETWEEN 10 AND 500),
  status text NOT NULL DEFAULT 'checking' CHECK (status IN ('checking', 'repairing', 'replaced', 'rejected')),
  answer text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id, device) REFERENCES hardware_warranties (tenant_id, order_id, device)
);
CREATE UNIQUE INDEX hardware_claims_open_idx ON hardware_claims (tenant_id, order_id, device) WHERE status = 'checking';

-- Gaya nota. Selain standard butuh lisensi brand_receipt, diperiksa server waktu disimpan dan waktu ditampilkan.
ALTER TABLE businesses ADD COLUMN receipt_design text NOT NULL DEFAULT 'standard' CHECK (receipt_design IN ('standard', 'bold', 'neat', 'framed'));
GRANT UPDATE (receipt_design) ON businesses TO bantu_app;

-- Kabar bayar dicatat atas nama sistem, karena tidak ada orang yang menekan tombolnya.
ALTER TABLE audit_events ALTER COLUMN actor_user_id DROP NOT NULL,
  ADD CONSTRAINT audit_events_actor_check CHECK (actor_user_id IS NOT NULL OR action LIKE 'billing.%');

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['billing_invoices', 'addon_grants', 'addon_periods', 'credit_wallets', 'credit_entries', 'support_tickets', 'support_messages', 'custom_offers', 'hardware_orders', 'hardware_history', 'hardware_warranties', 'hardware_claims'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
  END LOOP;
END $$;

-- Lapisan terakhir kalau kode server salah. Semua aturan ini juga berlaku buat bantu_billing.
CREATE FUNCTION guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' OR NEW.applied_at IS NOT NULL THEN RAISE EXCEPTION 'tagihan baru harus menunggu dibayar' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status', 'method', 'paid_at', 'applied_at', 'held_reason', 'disputed_at', 'pay_url']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'method', 'paid_at', 'applied_at', 'held_reason', 'disputed_at', 'pay_url'])
    OR (OLD.paid_at IS NOT NULL AND NEW.paid_at IS DISTINCT FROM OLD.paid_at) OR (OLD.applied_at IS NOT NULL AND NEW.applied_at IS DISTINCT FROM OLD.applied_at) THEN
    RAISE EXCEPTION 'isi tagihan tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  IF NEW.status <> OLD.status THEN
    -- Kurungnya wajib, supaya THEN di dalamnya tidak dikira milik IF.
    IF NOT (CASE OLD.status WHEN 'pending' THEN NEW.status <> 'refunded' WHEN 'review' THEN NEW.status IN ('paid', 'failed', 'expired', 'cancelled')
      WHEN 'paid' THEN NEW.status = 'refunded' WHEN 'refunded' THEN false ELSE NEW.status = 'paid' END) THEN
      RAISE EXCEPTION 'status tagihan tidak bisa dari % ke %', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('paid', 'refunded') AND NOT EXISTS (SELECT 1 FROM billing_events e WHERE e.invoice_id = NEW.id AND e.order_ref = NEW.order_ref AND e.status = NEW.status AND e.amount = NEW.total AND e.outcome = 'accepted') THEN
      RAISE EXCEPTION 'belum ada kabar dari penyedia bayar' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION guard_benefit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.invoice_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM billing_invoices i WHERE i.tenant_id = NEW.tenant_id AND i.id = NEW.invoice_id AND i.status = 'paid' AND i.applied_at IS NULL) THEN
    RAISE EXCEPTION 'tagihannya belum lunas atau sudah pernah dipasang' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION guard_subscription() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.kind = 'trial' THEN
    IF (to_jsonb(NEW) - 'plan_version_id') IS DISTINCT FROM (to_jsonb(OLD) - 'plan_version_id') THEN RAISE EXCEPTION 'masa coba cuma bisa ganti paket' USING ERRCODE = '42501'; END IF;
  ELSIF (to_jsonb(NEW) - ARRAY['replaced_at', 'replaced_by']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['replaced_at', 'replaced_by']) THEN
    RAISE EXCEPTION 'masa yang sudah dibayar tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION guard_period() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(NEW) - 'revoked_at') IS DISTINCT FROM (to_jsonb(OLD) - 'revoked_at') OR OLD.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'masa fitur tidak bisa diubah' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- Langkah yang boleh dilakukan akun server. Langkah tim dikerjakan akun admin di Fase 7, jadi tidak ditahan di sini.
CREATE FUNCTION guard_team_step() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE step text := OLD.status || ' ' || NEW.status;
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  IF current_user = 'bantu_app' AND NOT step = ANY (CASE TG_TABLE_NAME
      WHEN 'custom_offers' THEN ARRAY['offered building', 'offered rejected']
      ELSE ARRAY['requested cancelled', 'quoted cancelled', 'shipped received', 'received done'] END)
    OR current_user = 'bantu_billing' AND NOT step = ANY (CASE TG_TABLE_NAME WHEN 'custom_offers' THEN ARRAY['ready running'] ELSE ARRAY['quoted paid'] END) THEN
    RAISE EXCEPTION 'langkah ini cuma bisa dari tim' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_invoice BEFORE INSERT OR UPDATE ON billing_invoices FOR EACH ROW EXECUTE FUNCTION guard_invoice();
CREATE TRIGGER guard_benefit BEFORE INSERT ON subscriptions FOR EACH ROW EXECUTE FUNCTION guard_benefit();
CREATE TRIGGER guard_benefit BEFORE INSERT ON addon_periods FOR EACH ROW EXECUTE FUNCTION guard_benefit();
CREATE TRIGGER guard_benefit BEFORE INSERT ON credit_entries FOR EACH ROW WHEN (NEW.delta > 0) EXECUTE FUNCTION guard_benefit();
CREATE TRIGGER guard_subscription BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION guard_subscription();
CREATE TRIGGER guard_period BEFORE UPDATE ON addon_periods FOR EACH ROW EXECUTE FUNCTION guard_period();
CREATE TRIGGER guard_team_step BEFORE UPDATE ON custom_offers FOR EACH ROW EXECUTE FUNCTION guard_team_step();
CREATE TRIGGER guard_team_step BEFORE UPDATE ON hardware_orders FOR EACH ROW EXECUTE FUNCTION guard_team_step();

GRANT SELECT ON addon_versions, announcements, billing_invoices, addon_grants, addon_periods, credit_wallets, credit_entries, custom_offers, hardware_orders, hardware_history, hardware_warranties, hardware_claims, support_tickets, support_messages TO bantu_app;
GRANT INSERT ON support_tickets TO bantu_app;
GRANT UPDATE (status, updated_at) ON support_tickets TO bantu_app;
GRANT INSERT ON support_messages TO bantu_app;
CREATE POLICY no_team_voice ON support_messages AS RESTRICTIVE FOR INSERT TO bantu_app WITH CHECK (sender <> 'team');
GRANT UPDATE (status, answered_at) ON custom_offers TO bantu_app;
GRANT INSERT (tenant_id, id, business_id, number, lines, devices, sealed_address, note), UPDATE (status) ON hardware_orders TO bantu_app;
GRANT INSERT ON hardware_history, hardware_warranties TO bantu_app;
GRANT INSERT (tenant_id, order_id, device, problem) ON hardware_claims TO bantu_app;

ALTER POLICY trial_only ON subscriptions TO bantu_app;
GRANT SELECT, INSERT ON billing_events, billing_order_refs, subscriptions, addon_grants, addon_periods, credit_entries, billing_invoices TO bantu_billing;
GRANT UPDATE (status, method, paid_at, applied_at, held_reason, disputed_at, pay_url) ON billing_invoices TO bantu_billing;
GRANT UPDATE (plan_version_id, replaced_at, replaced_by) ON subscriptions TO bantu_billing;
GRANT UPDATE (bought_at, anchor_day, remind) ON addon_grants TO bantu_billing;
GRANT UPDATE (revoked_at) ON addon_periods TO bantu_billing;
GRANT SELECT, INSERT, UPDATE (balance) ON credit_wallets TO bantu_billing;
GRANT SELECT, UPDATE (status) ON custom_offers, hardware_orders TO bantu_billing;
GRANT INSERT ON hardware_history TO bantu_billing;
GRANT SELECT ON plan_versions, addon_versions TO bantu_billing;

-- +goose Down
-- +goose StatementBegin
DO $$
DECLARE t text; found boolean;
BEGIN
  FOREACH t IN ARRAY ARRAY['billing_invoices', 'support_tickets', 'hardware_orders'] LOOP
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I)', t) INTO found;
    IF found THEN RAISE EXCEPTION 'Migrasi 00013 tidak bisa mundur selama % masih ada isinya. Catatan uang dan obrolannya bakal hilang.', t; END IF;
  END LOOP;
END $$;
-- +goose StatementEnd
ALTER TABLE audit_events DROP CONSTRAINT audit_events_actor_check, ALTER COLUMN actor_user_id SET NOT NULL;
ALTER TABLE businesses DROP COLUMN receipt_design;
ALTER POLICY trial_only ON subscriptions TO PUBLIC;
REVOKE ALL ON subscriptions, plan_versions FROM bantu_billing;
DROP TRIGGER guard_benefit ON subscriptions;
DROP TRIGGER guard_subscription ON subscriptions;
DROP INDEX subscriptions_start_idx;
ALTER TABLE subscriptions DROP COLUMN offer_id, DROP COLUMN invoice_id, DROP COLUMN paid_from, DROP COLUMN price, DROP COLUMN anchor_day, DROP COLUMN replaced_at, DROP COLUMN replaced_by, ADD UNIQUE (tenant_id, start_at);
DROP TABLE hardware_claims, hardware_warranties, hardware_history, hardware_orders, announcements, custom_offers, support_messages, support_tickets, credit_entries, credit_wallets, addon_periods, addon_grants, billing_events, billing_order_refs, billing_invoices, addon_versions;
DROP FUNCTION guard_invoice(), guard_benefit(), guard_subscription(), guard_period(), guard_team_step();
ALTER TABLE plan_versions DROP COLUMN price_1, DROP COLUMN price_6, DROP COLUMN price_12;
REVOKE USAGE ON SCHEMA public FROM bantu_billing;
