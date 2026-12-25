-- +goose Up
-- Ruang kerja tim BantuUMKM. Akun database bantu_admin dipakai cmd/admin saja. Server pelanggan (bantu_app) cuma bisa membaca
-- isi yang memang tampil ke umum: tulisan, katalog, aturan umum, dan artikel yang sudah terbit.
CREATE SCHEMA backoffice;
GRANT USAGE ON SCHEMA backoffice TO bantu_admin, bantu_app;
GRANT USAGE ON SCHEMA public, identity TO bantu_admin;

CREATE TABLE backoffice.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  email text NOT NULL CHECK (email = lower(email) AND char_length(email) <= 254),
  role_id text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  password_hash text,
  sealed_secret bytea,
  last_step bigint NOT NULL DEFAULT 0,
  -- Terisi setelah kata sandi dan autentikatornya terpasang. Sebelum itu tidak bisa masuk.
  ready_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (ready_at IS NULL OR (password_hash IS NOT NULL AND sealed_secret IS NOT NULL))
);
CREATE UNIQUE INDEX members_email_idx ON backoffice.members (email) WHERE deleted_at IS NULL;
-- Tautan sekali pakai buat menyiapkan akun tim. Yang disimpan cuma sidiknya.
CREATE TABLE backoffice.invites (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  sealed_secret bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE TABLE backoffice.backup_codes (
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  code_hash bytea NOT NULL CHECK (octet_length(code_hash) = 32),
  used_at timestamptz,
  PRIMARY KEY (member_id, code_hash)
);
CREATE TABLE backoffice.sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  -- Sandinya benar saja belum masuk. Kodenya harus benar juga.
  signed_in boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  active_at timestamptz NOT NULL DEFAULT now(),
  code_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX sessions_member_idx ON backoffice.sessions (member_id) WHERE revoked_at IS NULL;
CREATE TABLE backoffice.attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  purpose text NOT NULL,
  account_key bytea NOT NULL,
  ip inet NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  succeeded boolean NOT NULL DEFAULT false
);
CREATE INDEX attempts_idx ON backoffice.attempts (purpose, attempted_at);

-- Suntingan tim atas isi bawaan aplikasi. Yang tidak pernah diubah tidak ada di sini.
CREATE TABLE backoffice.documents (
  collection text NOT NULL CHECK (collection ~ '^[a-z_]{2,30}$'),
  id text NOT NULL CHECK (char_length(id) BETWEEN 1 AND 80),
  body jsonb NOT NULL CHECK (jsonb_typeof(body) = 'object' AND octet_length(body::text) <= 65536),
  deleted boolean NOT NULL DEFAULT false,
  position bigint GENERATED ALWAYS AS IDENTITY,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, id)
);
-- Kunci layanan luar. Isinya terkunci dan tidak pernah dikirim ke layar.
CREATE TABLE backoffice.secrets (
  id text PRIMARY KEY,
  sealed bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Catatan tim. Tidak ada hak mengubah atau menghapusnya.
CREATE TABLE backoffice.log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  member_id uuid REFERENCES backoffice.members (id),
  member_name text NOT NULL,
  menu text NOT NULL,
  collection text,
  item text,
  action text NOT NULL CHECK (action IN ('tambah', 'ubah', 'hapus', 'balik', 'buka', 'masuk')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 200),
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 200),
  before jsonb,
  after jsonb,
  can_undo boolean NOT NULL DEFAULT false,
  request_id text NOT NULL DEFAULT ''
);
CREATE INDEX log_time_idx ON backoffice.log (at DESC, id DESC);
CREATE INDEX log_item_idx ON backoffice.log (collection, item, at DESC);
-- Perubahan yang menunggu waktunya, atau menunggu orang kedua.
CREATE TABLE backoffice.queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection text NOT NULL,
  item text NOT NULL,
  body jsonb NOT NULL,
  title text NOT NULL,
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  member_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  starts_at timestamptz,
  waits text NOT NULL CHECK (waits IN ('waktu', 'setuju')),
  UNIQUE (collection, item),
  CHECK (waits = 'setuju' OR starts_at IS NOT NULL)
);

-- Artikel di situs. body adalah susunan yang sudah diperiksa server, bukan HTML.
CREATE TABLE backoffice.images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jpeg bytea NOT NULL CHECK (octet_length(jpeg) BETWEEN 1 AND 1048576),
  width integer NOT NULL,
  height integer NOT NULL,
  member_id uuid NOT NULL REFERENCES backoffice.members (id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE backoffice.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 90),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 220),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 40),
  cover uuid REFERENCES backoffice.images (id),
  cover_alt text NOT NULL DEFAULT '' CHECK (char_length(cover_alt) <= 160),
  body jsonb NOT NULL DEFAULT '{"type": "doc", "content": []}' CHECK (octet_length(body::text) <= 524288),
  minutes integer NOT NULL DEFAULT 1 CHECK (minutes > 0),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'dicek', 'terbit')),
  author_id uuid NOT NULL REFERENCES backoffice.members (id),
  author_name text NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  deleted_at timestamptz,
  CHECK (status <> 'terbit' OR published_at IS NOT NULL)
);
CREATE UNIQUE INDEX articles_slug_idx ON backoffice.articles (slug);
CREATE INDEX articles_public_idx ON backoffice.articles (published_at DESC) WHERE status = 'terbit' AND deleted_at IS NULL;

-- Keadaan server, ditulis tiap menit oleh tiap program yang jalan.
CREATE TABLE backoffice.samples (
  at timestamptz NOT NULL DEFAULT now(),
  server text NOT NULL,
  data jsonb NOT NULL,
  PRIMARY KEY (server, at)
);
CREATE INDEX samples_time_idx ON backoffice.samples (at DESC);
CREATE TABLE backoffice.backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'jalan' CHECK (status IN ('jalan', 'jadi', 'gagal', 'dihapus')),
  file text NOT NULL DEFAULT '',
  bytes bigint NOT NULL DEFAULT 0,
  rows bigint NOT NULL DEFAULT 0,
  tables integer NOT NULL DEFAULT 0,
  digest text NOT NULL DEFAULT '',
  checked_at timestamptz,
  auto boolean NOT NULL,
  member_name text NOT NULL,
  problem text NOT NULL DEFAULT ''
);
CREATE INDEX backups_time_idx ON backoffice.backups (started_at DESC);
CREATE TABLE backoffice.upkeep (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at timestamptz NOT NULL DEFAULT now(),
  auto boolean NOT NULL,
  member_name text NOT NULL,
  ms integer NOT NULL,
  result jsonb NOT NULL
);

-- Yang cuma perlu diketahui tim tentang satu ruang usaha.
CREATE TABLE backoffice.tenant_notes (
  tenant_id uuid PRIMARY KEY REFERENCES tenants (id),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  outlet_limit integer CHECK (outlet_limit BETWEEN 1 AND 500),
  staff_limit integer CHECK (staff_limit BETWEEN 0 AND 5000),
  stopped_at timestamptz,
  stop_reason text NOT NULL DEFAULT '',
  removed_at timestamptz,
  sessions_cut_at timestamptz,
  CHECK ((outlet_limit IS NULL) = (staff_limit IS NULL))
);

ALTER TABLE backoffice.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.images ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.tenant_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY team ON backoffice.documents TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON backoffice.articles TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON backoffice.images TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON backoffice.secrets TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON backoffice.tenant_notes TO bantu_admin USING (true) WITH CHECK (true);
-- Server pelanggan cuma butuh kunci model AI, dan jatah khusus usahanya sendiri.
CREATE POLICY ai_only ON backoffice.secrets FOR SELECT TO bantu_app USING (id = 'ai');
CREATE POLICY own_limits ON backoffice.tenant_notes FOR SELECT TO bantu_app USING (tenant_id = app_tenant());
CREATE POLICY everyone ON backoffice.documents FOR SELECT TO bantu_app USING (collection IN ('kategori', 'jenis', 'pola', 'modul', 'fitur_paket', 'tambahan', 'perangkat', 'set', 'tulisan', 'tanya', 'pesan', 'sistem'));
CREATE POLICY everyone ON backoffice.articles FOR SELECT TO bantu_app USING (status = 'terbit' AND published_at <= now() AND deleted_at IS NULL);
-- Gambar cuma terbuka lewat artikel yang sudah terbit.
CREATE POLICY everyone ON backoffice.images FOR SELECT TO bantu_app USING (EXISTS (
  SELECT 1 FROM backoffice.articles a WHERE a.cover = images.id OR jsonb_path_exists(a.body, '$.**.src ? (@ == $id)', jsonb_build_object('id', images.id::text))));

GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA backoffice TO bantu_admin;
GRANT UPDATE (name, email, role_id, active, password_hash, sealed_secret, last_step, ready_at, last_login_at, deleted_at) ON backoffice.members TO bantu_admin;
GRANT UPDATE (used_at), DELETE ON backoffice.invites, backoffice.backup_codes TO bantu_admin;
GRANT UPDATE (signed_in, active_at, code_at, revoked_at), DELETE ON backoffice.sessions TO bantu_admin;
GRANT UPDATE (succeeded), DELETE ON backoffice.attempts TO bantu_admin;
GRANT UPDATE (body, deleted, updated_at), DELETE ON backoffice.documents TO bantu_admin;
GRANT UPDATE (sealed, updated_at), DELETE ON backoffice.secrets TO bantu_admin;
GRANT UPDATE (body, title, member_id, member_name, created_at, starts_at, waits), DELETE ON backoffice.queue TO bantu_admin;
GRANT UPDATE (slug, title, summary, topic, cover, cover_alt, body, minutes, status, published_at, updated_at, version, deleted_at), DELETE ON backoffice.articles TO bantu_admin;
GRANT DELETE ON backoffice.images, backoffice.samples TO bantu_admin;
GRANT UPDATE (finished_at, status, file, bytes, rows, tables, digest, checked_at, problem) ON backoffice.backups TO bantu_admin;
GRANT UPDATE (note, outlet_limit, staff_limit, stopped_at, stop_reason, removed_at, sessions_cut_at) ON backoffice.tenant_notes TO bantu_admin;
GRANT SELECT ON backoffice.documents, backoffice.articles, backoffice.images TO bantu_app;
GRANT INSERT ON backoffice.samples TO bantu_app;
GRANT SELECT (tenant_id, outlet_limit, staff_limit) ON backoffice.tenant_notes TO bantu_app;
GRANT SELECT ON backoffice.secrets TO bantu_app;
-- Kalimat penutup nota usaha baru diatur dari admin.
GRANT INSERT (receipt_footer) ON businesses TO bantu_app;

-- Lama masa coba diatur dari admin. Database tetap menahan yang lebih panjang dari itu.
CREATE FUNCTION trial_days() RETURNS integer LANGUAGE sql STABLE
  AS $$ SELECT coalesce((SELECT (body ->> 'nilai')::integer FROM backoffice.documents WHERE collection = 'sistem' AND id = 'trial_hari' AND NOT deleted), 14) $$;
-- Server admin memegang kunci ini selama perawatan yang menutup layanan. Kalau programnya mati di tengah, kuncinya lepas sendiri dan layanannya langsung buka lagi.
CREATE FUNCTION upkeep_closed() RETURNS boolean LANGUAGE sql STABLE
  AS $$ SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND database = (SELECT oid FROM pg_database WHERE datname = current_database()) AND classid = 5 AND objid = 2 AND objsubid = 2) $$;
-- Keadaan database buat menu Server di admin. Katalog PostgreSQL dibaca lewat fungsi karena sqlc tidak mengenalnya.
CREATE FUNCTION database_facts(OUT version text, OUT size bigint, OUT conns integer, OUT conn_limit integer) LANGUAGE sql STABLE
  AS $$ SELECT current_setting('server_version'), pg_database_size(current_database()), (SELECT count(*)::integer FROM pg_stat_activity WHERE datname = current_database()), current_setting('max_connections')::integer $$;
CREATE FUNCTION database_tables() RETURNS TABLE (name text, size bigint, row_count bigint) LANGUAGE sql STABLE
  AS $$ SELECT c.relname::text, pg_total_relation_size(c.oid), greatest(c.reltuples, 0)::bigint FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r' AND n.nspname !~ '^(pg_|information_schema$)' ORDER BY 2 DESC, 1 LIMIT 8 $$;
REVOKE EXECUTE ON FUNCTION database_facts(), database_tables() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION database_facts(), database_tables() TO bantu_admin;
ALTER POLICY trial_only ON subscriptions WITH CHECK (kind = 'trial' AND end_at <= start_at + make_interval(days => trial_days()) AND start_at <= now());

-- Bantuan tim tercatat di aktivitas usahanya. Namanya dipasang server admin di awal transaksi.
CREATE FUNCTION app_team() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.team', true), '') $$;
ALTER TABLE audit_events ADD COLUMN team_name text DEFAULT app_team() CHECK (char_length(team_name) BETWEEN 1 AND 60),
  DROP CONSTRAINT audit_events_actor_check,
  ADD CONSTRAINT audit_events_actor_check CHECK (actor_user_id IS NOT NULL OR team_name IS NOT NULL OR action LIKE 'billing.%');

-- Tagihan dari tim, dan pemberian tim yang nilainya Rp0. Dua-duanya memakai jalur pemasangan yang sama dengan uang sungguhan.
ALTER TABLE billing_invoices ALTER COLUMN created_by DROP NOT NULL,
  ADD COLUMN team_name text CHECK (char_length(team_name) BETWEEN 1 AND 60),
  ADD COLUMN promo text,
  ADD COLUMN note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  ADD COLUMN due_on date,
  -- Kapan tagihannya ditutup tanpa dibayar. Diisi database sendiri.
  ADD COLUMN closed_at timestamptz,
  ADD CONSTRAINT billing_invoices_author_check CHECK (created_by IS NOT NULL OR team_name IS NOT NULL),
  DROP CONSTRAINT billing_invoices_total_check, DROP CONSTRAINT billing_invoices_kind_check,
  ADD CONSTRAINT billing_invoices_kind_check CHECK (kind IN ('plan', 'custom', 'addon', 'hardware', 'gift', 'other')),
  ADD CONSTRAINT billing_invoices_total_check CHECK (CASE WHEN kind = 'gift' THEN total = 0 ELSE total > 0 END);
ALTER TABLE billing_events ADD COLUMN team_name text, ADD COLUMN note text NOT NULL DEFAULT '';
ALTER TABLE addon_grants ADD COLUMN held_at timestamptz, ADD COLUMN held_reason text NOT NULL DEFAULT '';
ALTER TABLE credit_entries ADD COLUMN team_name text, ADD COLUMN note text NOT NULL DEFAULT '';
ALTER TABLE plan_versions ADD COLUMN on_sale boolean NOT NULL DEFAULT true, ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
-- Diberi jarak supaya paket baru bisa disisipkan di tengah.
UPDATE plan_versions SET rank = rank * 1000;
ALTER TABLE addon_versions ADD COLUMN on_sale boolean NOT NULL DEFAULT true, ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN participants uuid[] NOT NULL DEFAULT '{}', ADD COLUMN plans text[] NOT NULL DEFAULT '{}', ADD COLUMN templates text[] NOT NULL DEFAULT '{}',
  DROP CONSTRAINT addon_versions_status_check, ADD CONSTRAINT addon_versions_status_check CHECK (status IN ('draft', 'test', 'public', 'stopped'));

-- session_user tetap akun yang masuk, walau akunnya sedang berganti jadi bantu_billing di tengah transaksi.
-- +goose StatementBegin
CREATE FUNCTION guard_team_money() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF session_user <> 'bantu_admin' THEN RAISE EXCEPTION 'cuma server admin yang bisa mencatat ini' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- Masa coba bisa ditambah harinya oleh tim. Selebihnya sama seperti semula.
CREATE OR REPLACE FUNCTION guard_subscription() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.kind = 'trial' THEN
    IF (to_jsonb(NEW) - ARRAY['plan_version_id', 'end_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['plan_version_id', 'end_at'])
      OR (NEW.end_at <> OLD.end_at AND (session_user <> 'bantu_admin' OR NEW.end_at < OLD.end_at)) THEN RAISE EXCEPTION 'masa coba cuma bisa ganti paket' USING ERRCODE = '42501'; END IF;
  ELSIF (to_jsonb(NEW) - ARRAY['replaced_at', 'replaced_by']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['replaced_at', 'replaced_by']) THEN
    RAISE EXCEPTION 'masa yang sudah dibayar tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
-- Alasan batal ditulis di tagihannya. Isi lainnya tetap tidak bisa diubah.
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
CREATE TRIGGER guard_team_money BEFORE INSERT ON billing_events FOR EACH ROW WHEN (NEW.provider = 'manual') EXECUTE FUNCTION guard_team_money();
CREATE TRIGGER guard_team_money BEFORE INSERT ON billing_invoices FOR EACH ROW WHEN (NEW.kind IN ('gift', 'other') OR NEW.team_name IS NOT NULL) EXECUTE FUNCTION guard_team_money();
GRANT UPDATE (end_at) ON subscriptions TO bantu_billing;
GRANT UPDATE (note) ON billing_invoices TO bantu_billing;
GRANT UPDATE (held_at, held_reason) ON addon_grants TO bantu_billing;

-- Tiket: tingkat, yang memegang, dan catatan antar tim yang tidak pernah terlihat pelanggan.
ALTER TABLE support_tickets ADD COLUMN important boolean NOT NULL DEFAULT false, ADD COLUMN assignee uuid REFERENCES backoffice.members (id);
ALTER TABLE support_messages ADD COLUMN internal boolean NOT NULL DEFAULT false, ADD CHECK (NOT internal OR sender = 'team');
CREATE POLICY no_team_notes ON support_messages AS RESTRICTIVE FOR SELECT TO bantu_app USING (NOT internal);
ALTER TABLE custom_offers DROP CONSTRAINT custom_offers_status_check, DROP CONSTRAINT custom_offers_rent_check,
  ADD CONSTRAINT custom_offers_status_check CHECK (status IN ('draft', 'offered', 'building', 'ready', 'running', 'rejected')),
  ADD CONSTRAINT custom_offers_rent_check CHECK (status IN ('draft', 'rejected') OR rent >= 1000),
  ADD COLUMN note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000);
CREATE POLICY no_drafts ON custom_offers AS RESTRICTIVE FOR SELECT TO bantu_app USING (status <> 'draft');
ALTER TABLE template_requests ADD COLUMN answer text NOT NULL DEFAULT '' CHECK (char_length(answer) <= 500);

-- Pesanan alat: harga tiap baris, ongkir, nomor seri, dan siapa yang mengerjakan langkahnya.
ALTER TABLE hardware_orders ADD COLUMN prices jsonb NOT NULL DEFAULT '[]', ADD COLUMN shipping rupiah NOT NULL DEFAULT 0 CHECK (shipping >= 0), ADD COLUMN serials jsonb NOT NULL DEFAULT '[]';
ALTER TABLE hardware_history ADD COLUMN by_name text NOT NULL DEFAULT '', ADD COLUMN note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200);
ALTER TABLE hardware_claims ADD COLUMN serial text NOT NULL DEFAULT '', ADD COLUMN new_serial text NOT NULL DEFAULT '';

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tenants', 'memberships', 'businesses', 'outlets', 'roles', 'role_assignments', 'enabled_modules', 'subscriptions', 'template_requests', 'business_logos',
    'billing_invoices', 'billing_events', 'addon_grants', 'addon_periods', 'credit_wallets', 'credit_entries', 'support_tickets', 'support_messages', 'custom_offers', 'hardware_orders', 'hardware_history', 'hardware_warranties', 'hardware_claims', 'audit_events'] LOOP
    EXECUTE format('CREATE POLICY team ON %I TO bantu_admin USING (true) WITH CHECK (true)', t);
    EXECUTE format('GRANT SELECT ON %I TO bantu_admin', t);
  END LOOP;
END $$;
-- +goose StatementEnd
-- Barang, nota, pelanggan, dan uang pedagang sengaja tidak ada di daftar ini. Itu cuma bisa dibuka lewat jalur bantuan yang tercatat.
GRANT SELECT ON plan_versions, addon_versions, announcements, business_templates, business_groups TO bantu_admin;
GRANT INSERT, UPDATE (is_current) ON plan_versions, addon_versions TO bantu_admin;
GRANT INSERT, DELETE, UPDATE (title, body, important, groups, starts_at, ends_at, is_on) ON announcements TO bantu_admin;
GRANT UPDATE (status) ON business_templates, tenants TO bantu_admin;
GRANT UPDATE (paused_at, pause_reason) ON business_groups TO bantu_admin;
GRANT UPDATE (name, version) ON businesses TO bantu_admin;
GRANT UPDATE (display_name, phone_e164, version) ON memberships TO bantu_admin;
GRANT UPDATE (status, answer) ON template_requests TO bantu_admin;
GRANT INSERT, UPDATE (status, updated_at, title, category, important, assignee) ON support_tickets TO bantu_admin;
GRANT INSERT ON support_messages, hardware_orders, hardware_history, hardware_warranties, hardware_claims, custom_offers, audit_events TO bantu_admin;
GRANT UPDATE (name, items, rent, outlet_limit, staff_limit, status, answered_at, note) ON custom_offers TO bantu_admin;
GRANT UPDATE (status, total, prices, shipping, serials, courier, tracking) ON hardware_orders TO bantu_admin;
GRANT UPDATE (status, answer, new_serial) ON hardware_claims TO bantu_admin;
-- Sidik sandi, token, dan kunci autentikator pelanggan tidak bisa dibaca akun admin.
GRANT SELECT (id, phone_e164, phone_verified_at, display_name, status, created_at, email, email_verified_at) ON identity.users TO bantu_admin;
GRANT SELECT (user_id, created_at, last_seen_at, expires_at, revoked_at) ON identity.sessions TO bantu_admin;
GRANT SELECT (user_id, kind, confirmed_at) ON identity.factors TO bantu_admin;
GRANT SELECT (user_id, last_used_at, revoked_at) ON identity.known_devices TO bantu_admin;
-- Kerjaan yang masih jalan cuma dilihat alurnya, buat tahu fitur mana yang masih dipakai usahanya.
GRANT SELECT (tenant_id, business_id, flow, deleted_at, cancelled_at, closed_at, paid, total) ON orders TO bantu_admin;
CREATE POLICY team ON orders FOR SELECT TO bantu_admin USING (flow IS NOT NULL AND deleted_at IS NULL AND cancelled_at IS NULL AND (closed_at IS NULL OR paid < total));
GRANT UPDATE (display_name, phone_e164, phone_verified_at, email, email_verified_at, status) ON identity.users TO bantu_admin;
GRANT UPDATE (revoked_at) ON identity.sessions, identity.known_devices TO bantu_admin;
GRANT INSERT ON identity.security_events, identity.mail_outbox TO bantu_admin;
GRANT SELECT (id, created_at, sent_at) ON identity.mail_outbox TO bantu_admin;
-- Perawatan membuang foto absen yang sudah lewat masanya, tanpa bisa melihat fotonya atau menyentuh yang masih berlaku.
CREATE POLICY old_only ON attendance_photos TO bantu_admin USING (expires_at <= now());
GRANT SELECT (expires_at), DELETE ON attendance_photos TO bantu_admin;
GRANT DELETE ON identity.factors, identity.backup_codes, identity.login_attempts, identity.sessions, identity.email_codes, identity.known_devices TO bantu_admin;
GRANT SELECT (id, attempted_at) ON identity.login_attempts TO bantu_admin;
GRANT SELECT (id, user_id, expires_at) ON identity.email_codes TO bantu_admin;
GRANT SELECT (user_id, used_at) ON identity.backup_codes TO bantu_admin;
CREATE POLICY team ON identity.users TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON identity.factors TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON identity.backup_codes TO bantu_admin USING (true) WITH CHECK (true);
CREATE POLICY team ON identity.email_codes TO bantu_admin USING (true) WITH CHECK (true);

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM backoffice.log) OR EXISTS (SELECT 1 FROM backoffice.articles) THEN RAISE EXCEPTION 'Migrasi 00015 tidak bisa mundur tanpa kehilangan catatan tim dan artikel. Pulihkan dari cadangan.'; END IF;
END $$;
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT schemaname, tablename FROM pg_policies WHERE policyname = 'team' AND schemaname <> 'backoffice' LOOP
    EXECUTE format('DROP POLICY team ON %I.%I', r.schemaname, r.tablename);
  END LOOP;
END $$;
-- +goose StatementEnd
REVOKE ALL ON ALL TABLES IN SCHEMA public, identity FROM bantu_admin;
REVOKE USAGE ON SCHEMA public, identity FROM bantu_admin;
DROP TRIGGER guard_team_money ON billing_events;
DROP TRIGGER guard_team_money ON billing_invoices;
DROP FUNCTION guard_team_money();
REVOKE UPDATE (end_at) ON subscriptions FROM bantu_billing;
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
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
-- +goose StatementEnd
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION guard_subscription() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.kind = 'trial' THEN
    IF (to_jsonb(NEW) - 'plan_version_id') IS DISTINCT FROM (to_jsonb(OLD) - 'plan_version_id') THEN RAISE EXCEPTION 'masa coba cuma bisa ganti paket' USING ERRCODE = '42501'; END IF;
  ELSIF (to_jsonb(NEW) - ARRAY['replaced_at', 'replaced_by']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['replaced_at', 'replaced_by']) THEN
    RAISE EXCEPTION 'masa yang sudah dibayar tidak bisa diubah' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
ALTER TABLE hardware_claims DROP COLUMN serial, DROP COLUMN new_serial;
ALTER TABLE hardware_history DROP COLUMN by_name, DROP COLUMN note;
ALTER TABLE hardware_orders DROP COLUMN prices, DROP COLUMN shipping, DROP COLUMN serials;
ALTER TABLE template_requests DROP COLUMN answer;
DROP POLICY no_drafts ON custom_offers;
DROP POLICY old_only ON attendance_photos;
REVOKE INSERT (receipt_footer) ON businesses FROM bantu_app;
ALTER TABLE custom_offers DROP COLUMN note, DROP CONSTRAINT custom_offers_status_check, DROP CONSTRAINT custom_offers_rent_check,
  ADD CONSTRAINT custom_offers_status_check CHECK (status IN ('offered', 'building', 'ready', 'running', 'rejected')), ADD CONSTRAINT custom_offers_rent_check CHECK (rent >= 250000);
DROP POLICY no_team_notes ON support_messages;
ALTER TABLE support_messages DROP COLUMN internal;
ALTER TABLE support_tickets DROP COLUMN important, DROP COLUMN assignee;
ALTER TABLE addon_versions DROP COLUMN on_sale, DROP COLUMN created_at, DROP COLUMN participants, DROP COLUMN plans, DROP COLUMN templates,
  DROP CONSTRAINT addon_versions_status_check, ADD CONSTRAINT addon_versions_status_check CHECK (status IN ('draft', 'public', 'stopped'));
UPDATE plan_versions SET rank = rank / 1000;
ALTER TABLE plan_versions DROP COLUMN on_sale, DROP COLUMN created_at;
ALTER TABLE credit_entries DROP COLUMN team_name, DROP COLUMN note;
ALTER TABLE addon_grants DROP COLUMN held_at, DROP COLUMN held_reason;
ALTER TABLE billing_events DROP COLUMN team_name, DROP COLUMN note;
ALTER TABLE billing_invoices DROP CONSTRAINT billing_invoices_author_check, DROP CONSTRAINT billing_invoices_total_check, DROP CONSTRAINT billing_invoices_kind_check,
  DROP COLUMN team_name, DROP COLUMN promo, DROP COLUMN note, DROP COLUMN due_on, DROP COLUMN closed_at, ALTER COLUMN created_by SET NOT NULL,
  ADD CONSTRAINT billing_invoices_kind_check CHECK (kind IN ('plan', 'custom', 'addon', 'hardware')), ADD CONSTRAINT billing_invoices_total_check CHECK (total > 0);
ALTER TABLE audit_events DROP CONSTRAINT audit_events_actor_check, DROP COLUMN team_name, ADD CONSTRAINT audit_events_actor_check CHECK (actor_user_id IS NOT NULL OR action LIKE 'billing.%');
DROP FUNCTION app_team();
ALTER POLICY trial_only ON subscriptions WITH CHECK (kind = 'trial' AND end_at <= start_at + interval '14 days' AND start_at <= now());
DROP FUNCTION upkeep_closed();
DROP FUNCTION database_facts();
DROP FUNCTION database_tables();
DROP FUNCTION trial_days();
DROP TABLE backoffice.tenant_notes, backoffice.upkeep, backoffice.backups, backoffice.samples, backoffice.articles, backoffice.images, backoffice.queue, backoffice.log, backoffice.secrets, backoffice.documents, backoffice.attempts, backoffice.sessions, backoffice.backup_codes, backoffice.invites, backoffice.members;
DROP SCHEMA backoffice;
