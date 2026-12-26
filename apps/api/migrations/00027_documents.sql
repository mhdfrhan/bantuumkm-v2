-- Dokumen usaha: penawaran, surat kerja, dan serah terima dari satu pesanan. Tiap baris satu versi, dan isinya nggak bisa diubah lagi.
-- +goose Up
UPDATE plan_versions SET features = features || ARRAY['dokumen'] WHERE plan = 'tumbuh' AND is_current AND NOT 'dokumen' = ANY(features);

CREATE TABLE document_settings (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  terms text NOT NULL DEFAULT '' CHECK (char_length(terms) <= 1000),
  signer text NOT NULL DEFAULT '' CHECK (char_length(signer) <= 60),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE document_counters (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('quote', 'work', 'handover')),
  last_number integer NOT NULL CHECK (last_number > 0),
  PRIMARY KEY (tenant_id, business_id, kind),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE TABLE order_documents (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  order_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('quote', 'work', 'handover')),
  number integer NOT NULL CHECK (number > 0),
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 50),
  -- Kop, nama penerima, barang, dan syaratnya, terenkripsi. Kosong berarti pesanannya udah dihapus selamanya.
  sealed_content bytea,
  total rupiah NOT NULL CHECK (total >= 0),
  valid_until date,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, order_id, kind, revision),
  UNIQUE (tenant_id, business_id, kind, number, revision),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id),
  CHECK ((kind = 'quote') = (valid_until IS NOT NULL) AND (accepted_at IS NULL OR kind = 'quote'))
);

-- +goose StatementBegin
CREATE FUNCTION guard_document() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.sealed_content IS NOT NULL AND NEW.sealed_content IS DISTINCT FROM OLD.sealed_content THEN RAISE EXCEPTION 'isi dokumen terkunci' USING ERRCODE = 'check_violation'; END IF;
  IF OLD.accepted_at IS NOT NULL AND NEW.accepted_at IS DISTINCT FROM OLD.accepted_at THEN RAISE EXCEPTION 'persetujuan terkunci' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_locked BEFORE UPDATE ON order_documents FOR EACH ROW EXECUTE FUNCTION guard_document();

-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['document_settings', 'document_counters', 'order_documents'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
GRANT UPDATE (terms, signer, version) ON document_settings TO bantu_app;
GRANT UPDATE (last_number) ON document_counters TO bantu_app;
GRANT UPDATE (sealed_content, accepted_at) ON order_documents TO bantu_app;

ALTER TABLE identity.receipt_links ADD COLUMN document_id uuid,
  DROP CONSTRAINT receipt_links_target_check, ADD CONSTRAINT receipt_links_target_check CHECK (num_nonnulls(sale_id, order_id, document_id) = 1),
  ADD CONSTRAINT receipt_links_document_key UNIQUE (tenant_id, document_id, generation);

-- +goose Down
DELETE FROM identity.receipt_links WHERE document_id IS NOT NULL;
ALTER TABLE identity.receipt_links DROP CONSTRAINT receipt_links_target_check, DROP COLUMN document_id, ADD CONSTRAINT receipt_links_target_check CHECK (num_nonnulls(sale_id, order_id) = 1);
DROP TABLE order_documents, document_counters, document_settings;
DROP FUNCTION guard_document();
UPDATE plan_versions SET features = array_remove(features, 'dokumen') WHERE plan = 'tumbuh' AND is_current;
