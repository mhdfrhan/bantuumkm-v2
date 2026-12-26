-- +goose Up
-- Komisi karyawan, paket Tumbuh. Alasannya di docs/decisions/0019-komisi.md.
UPDATE plan_versions SET features = features || ARRAY['komisi'] WHERE plan = 'tumbuh' AND is_current AND NOT 'komisi' = ANY(features);
-- Peran bawaan yang sudah ada ikut dapat aksesnya, sama dengan peran bawaan usaha baru. Peran buatan sendiri melihat miliknya.
ALTER TABLE roles NO FORCE ROW LEVEL SECURITY;
ALTER TABLE role_modules NO FORCE ROW LEVEL SECURITY;
INSERT INTO role_modules (tenant_id, role_id, module_key, level)
  SELECT tenant_id, id, 'komisi', CASE code WHEN 'owner' THEN 'manage' WHEN 'manager' THEN 'edit' WHEN 'finance' THEN 'view' ELSE 'own' END FROM roles ON CONFLICT DO NOTHING;
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;

-- Aturan tidak pernah diubah isinya. Mengganti berarti menutup yang lama dan membuat yang baru, jadi komisi lama tetap bisa dihitung ulang dengan aturan waktu itu.
CREATE TABLE commission_rules (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('work', 'sale')),
  -- Kosong berarti semua orang, atau semua barang.
  member_id uuid,
  product_id uuid,
  percent_bp integer CHECK (percent_bp BETWEEN 1 AND 10000),
  amount rupiah CHECK (amount BETWEEN 1 AND 10000000),
  created_by uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ended_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  CHECK (num_nonnulls(percent_bp, amount) = 1),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id),
  -- Barang dicatat per cabang, jadi aturan buat satu barang cuma kena di cabang itu.
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);
CREATE UNIQUE INDEX commission_rules_one_idx ON commission_rules (tenant_id, business_id, source, member_id, product_id) NULLS NOT DISTINCT WHERE ended_at IS NULL;
CREATE INDEX commission_rules_time_idx ON commission_rules (tenant_id, business_id, source, started_at);

-- Satu nota atau kerjaan yang menghasilkan komisi. Barisnya cuma dibuat selama fiturnya nyala, dan rules_at mengunci aturan yang dipakai.
CREATE TABLE commission_sources (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  sale_id uuid,
  order_id uuid,
  -- Kosong berarti belum ada orangnya.
  member_id uuid,
  rules_at timestamptz NOT NULL,
  -- Dibagi sendiri oleh atasan, jadi tidak lagi ikut petugas di kerjaannya.
  split boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  CHECK (num_nonnulls(sale_id, order_id) = 1 AND id = coalesce(sale_id, order_id)),
  CHECK (NOT split OR order_id IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES sales (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX commission_sources_nobody_idx ON commission_sources (tenant_id, outlet_id, rules_at DESC) WHERE member_id IS NULL AND NOT split;

CREATE TABLE commission_shares (
  tenant_id uuid NOT NULL,
  source_id uuid NOT NULL,
  member_id uuid NOT NULL,
  percent smallint NOT NULL CHECK (percent BETWEEN 1 AND 100),
  PRIMARY KEY (tenant_id, source_id, member_id),
  FOREIGN KEY (tenant_id, source_id) REFERENCES commission_sources (tenant_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id)
);

-- Saldo tiap orang di tiap cabang. Boleh minus kalau komisinya telanjur dibayar, lalu notanya dikembalikan.
CREATE TABLE commission_balances (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  member_id uuid NOT NULL,
  balance bigint NOT NULL DEFAULT 0,
  checked_at timestamptz,
  checked_by uuid,
  -- Saldo waktu dicek. Kalau sudah beda, berarti ada yang masuk sesudahnya.
  checked_balance bigint,
  PRIMARY KEY (tenant_id, outlet_id, member_id),
  CHECK (num_nonnulls(checked_at, checked_by, checked_balance) IN (0, 3)),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, checked_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX commission_balances_left_idx ON commission_balances (tenant_id, business_id) WHERE balance <> 0;

CREATE TABLE commission_payments (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  member_id uuid NOT NULL,
  amount rupiah NOT NULL CHECK (amount > 0),
  expense_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, expense_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, expense_id) REFERENCES expenses (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);

-- Buku catatan komisi, cuma bisa ditambah. Jumlahnya selalu sama dengan saldonya.
CREATE TABLE commission_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  member_id uuid NOT NULL,
  source_id uuid,
  payment_id uuid,
  kind text NOT NULL CHECK (kind IN ('earn', 'take', 'pay', 'void')),
  amount bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (CASE WHEN kind IN ('earn', 'void') THEN amount > 0 ELSE amount < 0 END),
  CHECK (CASE WHEN kind IN ('earn', 'take') THEN source_id IS NOT NULL AND payment_id IS NULL ELSE source_id IS NULL AND payment_id IS NOT NULL END),
  FOREIGN KEY (tenant_id, outlet_id, member_id) REFERENCES commission_balances (tenant_id, outlet_id, member_id),
  FOREIGN KEY (tenant_id, source_id) REFERENCES commission_sources (tenant_id, id),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES commission_payments (tenant_id, id)
);
CREATE INDEX commission_entries_member_idx ON commission_entries (tenant_id, outlet_id, member_id, id DESC);
CREATE INDEX commission_entries_source_idx ON commission_entries (tenant_id, source_id) WHERE source_id IS NOT NULL;
-- Satu pembayaran cuma tercatat sekali, dan cuma bisa dibatalkan sekali.
CREATE UNIQUE INDEX commission_entries_payment_idx ON commission_entries (tenant_id, payment_id, kind) WHERE payment_id IS NOT NULL;
-- +goose StatementBegin
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['commission_rules', 'commission_sources', 'commission_shares', 'commission_balances', 'commission_payments', 'commission_entries'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (ended_at) ON commission_rules TO bantu_app;
GRANT UPDATE (member_id, split, version) ON commission_sources TO bantu_app;
GRANT UPDATE (balance, checked_at, checked_by, checked_balance) ON commission_balances TO bantu_app;
GRANT DELETE ON commission_shares TO bantu_app;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE commission_entries NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM commission_entries) THEN RAISE EXCEPTION 'komisi karyawan sudah ada isinya, jadi tidak bisa mundur'; END IF; END $$;
-- +goose StatementEnd
DROP TABLE commission_entries, commission_payments, commission_balances, commission_shares, commission_sources, commission_rules;
ALTER TABLE role_modules NO FORCE ROW LEVEL SECURITY;
DELETE FROM role_modules WHERE module_key = 'komisi';
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
UPDATE plan_versions SET features = array_remove(features, 'komisi') WHERE plan = 'tumbuh' AND is_current;
