-- Toko online: halaman jualan tiap usaha, pesanan pembeli tanpa akun, chat, kurir, dan bayar di halaman. Alasannya di docs/decisions/0027-toko-online.md.
-- +goose Up
-- Peran bawaan yang sudah ada ikut dapat aksesnya, sama dengan peran bawaan usaha baru. Peran buatan sendiri tidak, sampai pemiliknya memberi.
ALTER TABLE roles NO FORCE ROW LEVEL SECURITY;
ALTER TABLE role_modules NO FORCE ROW LEVEL SECURITY;
INSERT INTO role_modules (tenant_id, role_id, module_key, level)
  SELECT tenant_id, id, 'toko_online', CASE code WHEN 'owner' THEN 'manage' WHEN 'manager' THEN 'manage' ELSE 'edit' END FROM roles WHERE code IN ('owner', 'manager', 'cashier', 'order_taker') ON CONFLICT DO NOTHING;
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;

-- Alamatnya dicari sebelum ruang usahanya diketahui. Yang lama tetap milik usaha itu selamanya, jadi tautan lama tidak pernah jatuh ke orang lain.
CREATE TABLE identity.store_addresses (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$' AND slug !~ '--' AND char_length(slug) BETWEEN 3 AND 30),
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  is_current boolean NOT NULL DEFAULT true,
  taken_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX store_addresses_current_idx ON identity.store_addresses (tenant_id, business_id) WHERE is_current;
GRANT SELECT, INSERT, UPDATE (is_current, taken_at) ON identity.store_addresses TO bantu_app;
GRANT SELECT ON identity.store_addresses TO bantu_admin;

-- draft yang lagi disusun, next menunggu dicek tim, live yang dilihat pembeli.
CREATE TABLE stores (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  is_open boolean NOT NULL DEFAULT true,
  draft jsonb NOT NULL,
  next jsonb,
  live jsonb,
  sent_at timestamptz,
  published_at timestamptz,
  -- Ditutup tim. Pemilik tidak bisa membukanya sendiri.
  blocked_at timestamptz,
  review_note text NOT NULL DEFAULT '' CHECK (char_length(review_note) <= 300),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  CHECK ((next IS NULL) = (sent_at IS NULL)),
  CHECK ((live IS NULL) = (published_at IS NULL))
);
CREATE INDEX stores_waiting_idx ON stores (sent_at) WHERE next IS NOT NULL;

-- Server pelanggan cuma boleh mengganti yang tampil kalau judulnya tidak berubah. Terbit pertama dan ganti judul lewat tim.
-- +goose StatementBegin
CREATE FUNCTION guard_store() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF session_user <> 'bantu_app' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.live IS NOT NULL OR NEW.blocked_at IS NOT NULL THEN RAISE EXCEPTION 'toko baru dicek tim dulu' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.blocked_at IS DISTINCT FROM OLD.blocked_at OR NEW.review_note IS DISTINCT FROM OLD.review_note AND NEW.review_note <> '' THEN RAISE EXCEPTION 'cuma tim yang bisa menutup toko' USING ERRCODE = '42501'; END IF;
  IF NEW.live IS DISTINCT FROM OLD.live AND (OLD.live IS NULL OR NEW.live IS NULL OR NEW.live ->> 'title' IS DISTINCT FROM OLD.live ->> 'title') THEN
    RAISE EXCEPTION 'judul toko dicek tim dulu' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_store BEFORE INSERT OR UPDATE ON stores FOR EACH ROW EXECUTE FUNCTION guard_store();

CREATE TABLE store_images (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  large bytea NOT NULL CHECK (octet_length(large) <= 900000),
  small bytea NOT NULL CHECK (octet_length(small) <= 200000),
  width smallint NOT NULL CHECK (width BETWEEN 100 AND 1600),
  height smallint NOT NULL CHECK (height BETWEEN 100 AND 1600),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id)
);
CREATE INDEX store_images_list_idx ON store_images (tenant_id, business_id, created_at DESC);

-- Yang tidak ada barisnya berarti tidak ditampilkan. ways kosong berarti ikut tautan tokonya.
CREATE TABLE store_products (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  product_id uuid NOT NULL,
  is_shown boolean NOT NULL,
  is_featured boolean NOT NULL DEFAULT false,
  story text NOT NULL DEFAULT '' CHECK (char_length(story) <= 800),
  images uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(images) <= 6),
  ways jsonb NOT NULL DEFAULT '[]',
  -- Gram. Dipakai menghitung ongkir otomatis.
  weight integer CHECK (weight BETWEEN 1 AND 50000),
  PRIMARY KEY (tenant_id, product_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);
CREATE INDEX store_products_shown_idx ON store_products (tenant_id, business_id) WHERE is_shown;

-- Permintaan pembeli. Belum menahan stok sebelum diterima. Nama, nomor, dan alamatnya terkunci di sealed_buyer.
CREATE TABLE store_requests (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  number text NOT NULL,
  key_hash bytea NOT NULL CHECK (octet_length(key_hash) = 32),
  phone_key bytea NOT NULL CHECK (octet_length(phone_key) = 32),
  sealed_buyer bytea,
  note text NOT NULL CHECK (char_length(note) <= 200),
  receive text NOT NULL CHECK (receive IN ('pickup', 'courier', 'parcel')),
  area text NOT NULL CHECK (char_length(area) <= 60),
  -- whatsapp: bayarnya diatur berdua lewat WA. online: lewat penyedia bayar milik usahanya.
  pay text NOT NULL CHECK (pay IN ('whatsapp', 'online')),
  goods rupiah NOT NULL CHECK (goods >= 0),
  -- Pajak yang dipasang usahanya, dengan nama yang dilihat pembeli waktu itu.
  extra rupiah NOT NULL CHECK (extra >= 0),
  extra_name text NOT NULL CHECK (char_length(extra_name) <= 40),
  -- Kosong berarti ongkirnya belum pasti dan diisi staf waktu menerima.
  shipping rupiah CHECK (shipping >= 0),
  total rupiah NOT NULL CHECK (total >= 0),
  courier jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  decided_by uuid,
  decided_at timestamptz,
  reason text CHECK (char_length(reason) BETWEEN 1 AND 160),
  order_id uuid,
  shipped_with text CHECK (char_length(shipped_with) BETWEEN 1 AND 40),
  tracking text CHECK (char_length(tracking) BETWEEN 1 AND 60),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, number),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  CHECK ((status = 'pending') = (decided_at IS NULL)),
  CHECK ((status = 'accepted') = (order_id IS NOT NULL)),
  CHECK (status NOT IN ('accepted', 'rejected') OR decided_by IS NOT NULL)
);
CREATE INDEX store_requests_list_idx ON store_requests (tenant_id, business_id, created_at DESC);
CREATE INDEX store_requests_phone_idx ON store_requests (tenant_id, business_id, phone_key) WHERE status = 'pending';
CREATE UNIQUE INDEX store_requests_order_idx ON store_requests (tenant_id, order_id) WHERE order_id IS NOT NULL;
CREATE TABLE store_request_lines (
  tenant_id uuid NOT NULL,
  request_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  quantity smallint NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  price rupiah NOT NULL CHECK (price >= 0),
  total rupiah NOT NULL CHECK (total >= 0),
  note text NOT NULL CHECK (char_length(note) <= 100),
  PRIMARY KEY (tenant_id, request_id, position),
  FOREIGN KEY (tenant_id, request_id) REFERENCES store_requests (tenant_id, id)
);

-- Bayar di halaman toko. Belum ada penyedianya, jadi tabelnya kosong sampai sambungannya dibuka.
CREATE TABLE store_payments (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL,
  request_id uuid NOT NULL,
  provider text NOT NULL,
  amount rupiah NOT NULL CHECK (amount > 0),
  -- check: uangnya masuk tapi pesanannya sudah batal, lewat waktu, atau jumlahnya beda. Diputuskan orang.
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'paid', 'expired', 'check')),
  qr text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  paid_at timestamptz,
  received rupiah,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, request_id) REFERENCES store_requests (tenant_id, id),
  CHECK ((status IN ('paid', 'check')) = (paid_at IS NOT NULL AND received IS NOT NULL)),
  CHECK (status <> 'paid' OR received = amount)
);
CREATE UNIQUE INDEX store_payments_once_idx ON store_payments (tenant_id, request_id) WHERE status IN ('waiting', 'paid');

-- Akun kurir milik usahanya sendiri. Kuncinya terkunci dan tidak pernah dikirim balik ke layar.
CREATE TABLE store_couriers (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('biteship', 'fake')),
  sealed_key bytea NOT NULL,
  origin_area text NOT NULL CHECK (char_length(origin_area) BETWEEN 1 AND 80),
  sealed_origin bytea NOT NULL,
  connected_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id)
);
CREATE TABLE store_shipments (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL,
  request_id uuid NOT NULL,
  provider text NOT NULL,
  service text NOT NULL,
  -- asking: permintaannya sudah berangkat tapi jawabannya belum pasti, jadi tidak boleh dipesan lagi.
  status text NOT NULL DEFAULT 'asking' CHECK (status IN ('asking', 'booked', 'picked', 'moving', 'done', 'trouble', 'failed')),
  reference text,
  cost rupiah,
  booked_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, provider, reference),
  FOREIGN KEY (tenant_id, request_id) REFERENCES store_requests (tenant_id, id)
);
CREATE UNIQUE INDEX store_shipments_once_idx ON store_shipments (tenant_id, request_id) WHERE status <> 'failed';

-- Chat pembeli. Isinya terkunci, dan dihapus 90 hari sesudah pesan terakhir.
CREATE TABLE store_chats (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  key_hash bytea NOT NULL CHECK (octet_length(key_hash) = 32),
  sealed_name bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- Berapa pesan yang belum dibaca tiap sisi. burst naik tiap toko selesai membaca, jadi satu rentetan cuma satu notifikasi.
  staff_unread integer NOT NULL DEFAULT 0 CHECK (staff_unread >= 0),
  buyer_unread integer NOT NULL DEFAULT 0 CHECK (buyer_unread >= 0),
  burst integer NOT NULL DEFAULT 0,
  blocked_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id)
);
CREATE UNIQUE INDEX store_chats_key_idx ON store_chats (tenant_id, business_id, key_hash);
CREATE INDEX store_chats_list_idx ON store_chats (tenant_id, business_id, last_at DESC);
CREATE TABLE store_messages (
  tenant_id uuid NOT NULL,
  chat_id uuid NOT NULL,
  id uuid NOT NULL,
  -- Kosong berarti dari pembelinya.
  member_id uuid,
  sealed_text bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, chat_id) REFERENCES store_chats (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX store_messages_list_idx ON store_messages (tenant_id, chat_id, created_at DESC, id DESC);

-- Berapa kali tombolnya ditekan per hari. Bukan jumlah laku.
CREATE TABLE store_clicks (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  day date NOT NULL,
  way text NOT NULL CHECK (char_length(way) <= 20),
  clicks integer NOT NULL DEFAULT 1 CHECK (clicks > 0),
  PRIMARY KEY (tenant_id, business_id, day, way),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id)
);
CREATE TABLE store_reports (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  reason text NOT NULL CHECK (reason IN ('fraud', 'fake', 'forbidden', 'other')),
  note text NOT NULL CHECK (char_length(note) <= 300),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  done_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id)
);

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stores', 'store_images', 'store_products', 'store_requests', 'store_request_lines', 'store_payments', 'store_couriers', 'store_shipments', 'store_chats', 'store_messages', 'store_clicks', 'store_reports'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (outlet_id, is_open, draft, next, live, sent_at, published_at, review_note, version) ON stores TO bantu_app;
GRANT DELETE ON store_images, store_couriers, store_chats, store_messages TO bantu_app;
GRANT UPDATE (is_shown, is_featured, story, images, ways, weight) ON store_products TO bantu_app;
GRANT UPDATE (status, decided_by, decided_at, reason, order_id, sealed_buyer, shipping, total, shipped_with, tracking) ON store_requests TO bantu_app;
GRANT UPDATE (status, paid_at, received) ON store_payments TO bantu_app;
GRANT UPDATE (provider, sealed_key, origin_area, sealed_origin, connected_at) ON store_couriers TO bantu_app;
GRANT UPDATE (status, reference, cost, updated_at) ON store_shipments TO bantu_app;
GRANT UPDATE (last_at, staff_unread, buyer_unread, burst, blocked_at, sealed_name) ON store_chats TO bantu_app;
GRANT UPDATE (clicks) ON store_clicks TO bantu_app;

-- Tim cuma melihat halamannya, barang yang dipajang, dan laporannya. Pesanan, chat, dan data pembeli tidak ikut.
CREATE POLICY team ON stores TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON store_reports TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON store_images FOR SELECT TO bantu_admin USING (true);
GRANT SELECT ON stores, store_reports, store_images TO bantu_admin;
-- Barangnya cuma yang lagi dipajang, dan kolomnya cuma yang memang dilihat pembeli. Modal, stok, dan barang lain tetap tertutup.
CREATE POLICY team ON store_products FOR SELECT TO bantu_admin USING (is_shown);
CREATE POLICY team_store ON products FOR SELECT TO bantu_admin USING (EXISTS (SELECT 1 FROM store_products s WHERE s.tenant_id = products.tenant_id AND s.product_id = products.id AND s.is_shown));
CREATE POLICY team_store ON product_units FOR SELECT TO bantu_admin USING (EXISTS (SELECT 1 FROM store_products s WHERE s.tenant_id = product_units.tenant_id AND s.product_id = product_units.product_id AND s.is_shown));
GRANT SELECT (tenant_id, business_id, product_id, is_shown, is_featured, story, images, ways) ON store_products TO bantu_admin;
GRANT SELECT (tenant_id, id, kind, name, category, deleted_at) ON products TO bantu_admin;
GRANT SELECT (tenant_id, product_id, id, name, price, position) ON product_units TO bantu_admin;
GRANT UPDATE (next, live, sent_at, published_at, blocked_at, review_note, version) ON stores TO bantu_admin;
GRANT UPDATE (done_at) ON store_reports TO bantu_admin;

-- Tanda ke layar yang lagi terbuka. Chat menyebut nomor percakapannya, jadi pembeli cuma mendengar miliknya.
-- +goose StatementBegin
CREATE FUNCTION tell_chat() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('outlet_changes', NEW.tenant_id || '|' || NEW.outlet_id || '|chat:' || NEW.id);
  RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER tell_change AFTER INSERT OR UPDATE ON store_chats FOR EACH ROW EXECUTE FUNCTION tell_chat();
CREATE TRIGGER tell_change AFTER INSERT OR UPDATE ON store_requests FOR EACH ROW EXECUTE FUNCTION tell_change('toko');

-- Usaha yang datanya dihapus sesudah ditutup ikut kehilangan tokonya. Jalannya di dalam erase_tenant.
-- +goose StatementBegin
CREATE FUNCTION erase_store() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
DECLARE
  was text := coalesce(current_setting('app.tenant_id', true), '');
  x text;
BEGIN
  PERFORM set_config('app.tenant_id', NEW.id::text, true);
  FOREACH x IN ARRAY ARRAY['store_payments', 'store_shipments', 'store_couriers', 'store_request_lines', 'store_requests', 'store_messages', 'store_chats', 'store_clicks', 'store_reports', 'store_products', 'store_images', 'stores'] LOOP
    EXECUTE format('DELETE FROM %I WHERE tenant_id = $1', x) USING NEW.id;
  END LOOP;
  -- Alamatnya tetap dipegang tanpa toko, supaya tidak bisa diambil penipu.
  UPDATE identity.store_addresses SET is_current = false WHERE tenant_id = NEW.id;
  PERFORM set_config('app.tenant_id', was, true);
  RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER erase_store AFTER UPDATE OF erased_at ON tenants FOR EACH ROW WHEN (OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL) EXECUTE FUNCTION erase_store();

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter', 'store_order', 'store_chat', 'store_report'));

-- +goose Down
DROP POLICY team_store ON products;
DROP POLICY team_store ON product_units;
REVOKE SELECT (tenant_id, id, kind, name, category, deleted_at) ON products FROM bantu_admin;
REVOKE SELECT (tenant_id, product_id, id, name, price, position) ON product_units FROM bantu_admin;
DELETE FROM identity.login_attempts WHERE purpose IN ('store_order', 'store_chat', 'store_report');
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter'));
DROP TRIGGER erase_store ON tenants;
DROP FUNCTION erase_store();
DROP TABLE store_reports, store_clicks, store_messages, store_chats, store_shipments, store_couriers, store_payments, store_request_lines, store_requests, store_products, store_images, stores;
DROP TABLE identity.store_addresses;
DROP FUNCTION tell_chat();
DROP FUNCTION guard_store();
ALTER TABLE role_modules NO FORCE ROW LEVEL SECURITY;
DELETE FROM role_modules WHERE module_key = 'toko_online';
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE enabled_modules NO FORCE ROW LEVEL SECURITY;
DELETE FROM enabled_modules WHERE module_key = 'toko_online';
ALTER TABLE enabled_modules FORCE ROW LEVEL SECURITY;
