-- +goose Up
-- Kejadian yang perlu diketahui orang. event_key membuat kejadian yang sama cuma tercatat sekali.
CREATE TABLE notifications (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  -- Kosong berarti soal akun atau paket, jadi terlihat dari usaha mana pun di ruang ini.
  business_id uuid,
  outlet_id uuid,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind ~ '^[a-z_]{3,30}$'),
  event_key text NOT NULL CHECK (char_length(event_key) BETWEEN 3 AND 160),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  summary text NOT NULL CHECK (char_length(summary) <= 300),
  -- [{"label","value","needs"}]. needs adalah izin khusus yang wajib dipunyai pembacanya.
  details jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(details) = 'array'),
  module text CHECK (module ~ '^[a-z_]{2,40}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, event_key),
  CHECK (outlet_id IS NULL OR business_id IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
CREATE INDEX notifications_age_idx ON notifications (tenant_id, created_at);

CREATE TABLE notification_recipients (
  tenant_id uuid NOT NULL,
  notification_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES identity.users (id),
  created_at timestamptz NOT NULL,
  read_at timestamptz,
  PRIMARY KEY (tenant_id, user_id, notification_id),
  FOREIGN KEY (tenant_id, notification_id) REFERENCES notifications (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX notification_recipients_list_idx ON notification_recipients (tenant_id, user_id, created_at DESC, notification_id DESC);
CREATE INDEX notification_recipients_event_idx ON notification_recipients (tenant_id, notification_id);

-- Jenis yang pengirimannya dimatikan orangnya. Riwayatnya tetap masuk.
CREATE TABLE notification_settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES identity.users (id),
  kind text NOT NULL CHECK (kind ~ '^[a-z_]{3,30}$'),
  PRIMARY KEY (tenant_id, business_id, user_id, kind),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE notification_rules (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  big_expense rupiah NOT NULL DEFAULT 500000 CHECK (big_expense > 0),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
-- Barang, pesanan, atau belanjaan yang sudah dikabari. Barang dibuang dari sini waktu stoknya cukup lagi, jadi kali berikutnya dikabari lagi.
CREATE TABLE notification_told (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind ~ '^[a-z_]{3,30}$'),
  object_id uuid NOT NULL,
  told_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, kind, object_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['notifications', 'notification_recipients', 'notification_settings', 'notification_rules', 'notification_told'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
  END LOOP;
END $$;
-- +goose StatementEnd
-- Baris penerima cuma bisa dibaca dan ditandai pemiliknya, juga oleh server sendiri. Menulisnya boleh untuk orang lain di usaha yang sama.
CREATE POLICY own_rows ON notification_recipients AS RESTRICTIVE FOR SELECT USING (user_id = app_user());
CREATE POLICY own_marks ON notification_recipients AS RESTRICTIVE FOR UPDATE USING (user_id = app_user()) WITH CHECK (user_id = app_user());

GRANT SELECT, INSERT, DELETE ON notifications TO bantu_app;
GRANT SELECT, INSERT, UPDATE (read_at) ON notification_recipients TO bantu_app;
GRANT SELECT, INSERT, DELETE ON notification_settings, notification_told TO bantu_app;
GRANT SELECT, INSERT, UPDATE (big_expense) ON notification_rules TO bantu_app;

-- Perangkat yang mau dikirimi. Tokennya terkunci. Satu token satu orang: orang lain masuk di perangkat itu berarti tokennya pindah.
CREATE TABLE identity.push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.users (id),
  device_hash bytea NOT NULL CHECK (octet_length(device_hash) = 32),
  platform text NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
  sealed_token bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_devices_user_idx ON identity.push_devices (user_id);

-- Antrean kirim. Isinya cuma nomor dan jenis, tidak ada kalimat, nama, atau uang.
CREATE TABLE identity.push_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  notification_id uuid NOT NULL,
  user_id uuid NOT NULL,
  device_id uuid NOT NULL REFERENCES identity.push_devices (id) ON DELETE CASCADE,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  next_at timestamptz NOT NULL DEFAULT now(),
  attempts smallint NOT NULL DEFAULT 0,
  state text NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'sent', 'dropped')),
  why text CHECK (char_length(why) <= 40),
  done_at timestamptz,
  UNIQUE (notification_id, device_id),
  CHECK ((state = 'waiting') = (done_at IS NULL))
);
CREATE INDEX push_outbox_due_idx ON identity.push_outbox (next_at) WHERE state = 'waiting';
CREATE INDEX push_outbox_day_idx ON identity.push_outbox (user_id, created_at);
GRANT SELECT, INSERT, UPDATE (user_id, device_hash, platform, sealed_token, used_at), DELETE ON identity.push_devices TO bantu_app;
GRANT SELECT, INSERT, UPDATE (attempts, next_at, state, why, done_at), DELETE ON identity.push_outbox TO bantu_app;
GRANT SELECT (id, user_id), DELETE ON identity.push_devices TO bantu_admin;

-- Giliran memeriksa kejadian yang datangnya dari waktu, misalnya kasir belum ditutup. Cuma nomor usaha, tanpa isi.
CREATE TABLE identity.sweeps (
  tenant_id uuid PRIMARY KEY,
  next_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sweeps_due_idx ON identity.sweeps (next_at);
INSERT INTO identity.sweeps (tenant_id) SELECT id FROM tenants;
GRANT SELECT, INSERT, UPDATE (next_at) ON identity.sweeps TO bantu_app;
-- +goose StatementBegin
CREATE FUNCTION add_sweep() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO identity.sweeps (tenant_id) VALUES (NEW.id);
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER add_sweep AFTER INSERT ON tenants FOR EACH ROW EXECUTE FUNCTION add_sweep();

-- +goose Down
DROP TRIGGER add_sweep ON tenants;
DROP FUNCTION add_sweep();
DROP TABLE identity.sweeps, identity.push_outbox, identity.push_devices, notification_told, notification_rules, notification_settings, notification_recipients, notifications;
