-- Slip gaji. Uangnya satu pengeluaran biasa, isi slipnya terkunci begitu dibayar.
-- +goose Up
UPDATE plan_versions SET features = features || ARRAY['gaji'] WHERE plan = 'tumbuh' AND is_current AND NOT 'gaji' = ANY(features);

CREATE TABLE salaries (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  member_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('monthly', 'daily')),
  amount rupiah NOT NULL CHECK (amount BETWEEN 1 AND 1000000000),
  PRIMARY KEY (tenant_id, member_id),
  UNIQUE (tenant_id, business_id, member_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, member_id) REFERENCES memberships (tenant_id, id)
);
CREATE TABLE payslips (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  member_id uuid NOT NULL,
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  kind text NOT NULL CHECK (kind IN ('monthly', 'daily')),
  rate rupiah NOT NULL CHECK (rate > 0),
  -- Yang dibayar, dan yang tercatat di absensi waktu itu.
  days smallint CHECK (days BETWEEN 0 AND 31),
  recorded_days smallint CHECK (recorded_days BETWEEN 0 AND 31),
  base rupiah NOT NULL CHECK (base >= 0),
  commission rupiah NOT NULL CHECK (commission >= 0),
  extra rupiah NOT NULL CHECK (extra >= 0),
  cut rupiah NOT NULL CHECK (cut >= 0),
  total rupiah NOT NULL CHECK (total > 0),
  expense_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  voided_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, expense_id),
  CHECK (total = base + commission + extra - cut),
  CHECK (CASE kind WHEN 'daily' THEN days IS NOT NULL AND base = rate * days ELSE days IS NULL AND base = rate END),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, member_id) REFERENCES salaries (tenant_id, business_id, member_id),
  FOREIGN KEY (tenant_id, expense_id) REFERENCES expenses (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
-- Satu orang satu slip tiap bulan. Yang batal nggak dihitung.
CREATE UNIQUE INDEX payslips_once_idx ON payslips (tenant_id, business_id, member_id, month) WHERE voided_at IS NULL;
CREATE TABLE payslip_lines (
  tenant_id uuid NOT NULL,
  payslip_id uuid NOT NULL,
  position smallint NOT NULL,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 60),
  -- Minus berarti potongan.
  amount bigint NOT NULL CHECK (amount <> 0),
  PRIMARY KEY (tenant_id, payslip_id, position),
  FOREIGN KEY (tenant_id, payslip_id) REFERENCES payslips (tenant_id, id)
);
-- +goose StatementBegin
CREATE FUNCTION guard_payslip() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.voided_at IS NOT NULL OR NEW.voided_at IS NULL OR to_jsonb(NEW) - 'voided_at' <> to_jsonb(OLD) - 'voided_at' THEN
    RAISE EXCEPTION 'slip yang sudah dibayar cuma bisa dibatalkan';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_paid BEFORE UPDATE ON payslips FOR EACH ROW EXECUTE FUNCTION guard_payslip();
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['salaries', 'payslips', 'payslip_lines'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (kind, amount) ON salaries TO bantu_app;
GRANT UPDATE (voided_at) ON payslips TO bantu_app;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE payslips NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM payslips) THEN RAISE EXCEPTION 'slip gaji sudah ada isinya, jadi tidak bisa mundur'; END IF; END $$;
-- +goose StatementEnd
DROP TABLE payslip_lines, payslips, salaries;
DROP FUNCTION guard_payslip;
UPDATE plan_versions SET features = array_remove(features, 'gaji') WHERE plan = 'tumbuh' AND is_current;
