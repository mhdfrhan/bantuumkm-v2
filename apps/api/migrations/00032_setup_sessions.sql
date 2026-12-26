-- Bantuan atur usaha: pelanggan memilih waktu, tim menjalankan sesinya, lalu pelanggan yang bilang sudah beres atau belum.
-- +goose Up
CREATE TABLE setup_sessions (
  tenant_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  ticket_id uuid NOT NULL,
  -- Kosong berarti dikasih gratis.
  invoice_id uuid,
  number integer NOT NULL CHECK (number > 0),
  status text NOT NULL DEFAULT 'choosing' CHECK (status IN ('choosing', 'proposed', 'offered', 'set', 'running', 'checking', 'done', 'cancelled')),
  options timestamptz[] NOT NULL DEFAULT '{}' CHECK (cardinality(options) <= 3),
  starts_at timestamptz,
  assignee uuid REFERENCES backoffice.members (id),
  assignee_name text NOT NULL DEFAULT '' CHECK (char_length(assignee_name) <= 80),
  ticks text[] NOT NULL DEFAULT '{}' CHECK (cardinality(ticks) <= 20),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  moved integer NOT NULL DEFAULT 0 CHECK (moved >= 0),
  again integer NOT NULL DEFAULT 0 CHECK (again >= 0),
  refund_at timestamptz,
  finished_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, ticket_id, number),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, ticket_id) REFERENCES support_tickets (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing_invoices (tenant_id, id),
  CHECK ((status IN ('proposed', 'offered')) = (cardinality(options) > 0)),
  CHECK (status NOT IN ('set', 'running') OR (starts_at IS NOT NULL AND assignee IS NOT NULL))
);
-- Mulainya selalu jam bulat dan lamanya satu jam, jadi jam mulai yang sama sudah berarti bentrok. Berlaku lintas usaha.
CREATE UNIQUE INDEX setup_sessions_busy_idx ON setup_sessions (assignee, starts_at) WHERE status IN ('set', 'running');
CREATE INDEX setup_sessions_invoice_idx ON setup_sessions (tenant_id, invoice_id);
ALTER TABLE setup_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE setup_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON setup_sessions USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
CREATE POLICY team ON setup_sessions TO bantu_admin USING (true) WITH CHECK (true);

-- Lapisan terakhir kalau kode server salah: akun server pelanggan tidak bisa menjalankan langkah tim, dan yang sudah tutup tidak hidup lagi.
-- +goose StatementBegin
CREATE FUNCTION guard_setup() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE step text := OLD.status || ' ' || NEW.status;
BEGIN
  IF OLD.status IN ('done', 'cancelled')
    OR current_user = 'bantu_billing' AND NEW.status <> 'cancelled'
    OR current_user = 'bantu_app' AND NOT step = ANY (ARRAY['choosing proposed', 'offered proposed', 'offered set', 'set choosing', 'set set', 'checking done', 'checking choosing', 'checking checking'])
    -- Pelanggan cuma bisa memilih waktu yang memang ditawarkan tim.
    OR current_user = 'bantu_app' AND step = 'offered set' AND NOT NEW.starts_at = ANY (OLD.options)
    OR current_user = 'bantu_app' AND step IN ('set set', 'checking checking') AND NEW.starts_at IS DISTINCT FROM OLD.starts_at THEN
    RAISE EXCEPTION 'langkah sesi tidak diizinkan' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_setup BEFORE UPDATE ON setup_sessions FOR EACH ROW EXECUTE FUNCTION guard_setup();
GRANT SELECT ON setup_sessions TO bantu_app, bantu_billing, bantu_admin;
GRANT INSERT ON setup_sessions TO bantu_billing, bantu_admin;
GRANT UPDATE (status, options, starts_at, moved, again, refund_at, version) ON setup_sessions TO bantu_app;
GRANT UPDATE (status, options, version) ON setup_sessions TO bantu_billing;
GRANT UPDATE (status, options, starts_at, assignee, assignee_name, ticks, note, moved, refund_at, finished_at, version) ON setup_sessions TO bantu_admin;
-- Pelanggan sudah boleh menandai penting waktu mengirim, sekarang juga waktu timnya tidak datang.
GRANT UPDATE (important) ON support_tickets TO bantu_app;

-- +goose Down
REVOKE UPDATE (important) ON support_tickets FROM bantu_app;
DROP TABLE setup_sessions;
DROP FUNCTION guard_setup();
