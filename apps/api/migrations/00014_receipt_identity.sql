-- +goose Up
-- Hiasan nota: tagline, sosmed, dan bentuk kertasnya. Butuh lisensi brand_receipt, diperiksa server waktu disimpan dan waktu ditampilkan.
ALTER TABLE businesses ADD COLUMN receipt_identity jsonb NOT NULL
  DEFAULT '{"tagline": "", "instagram": "", "tiktok": "", "facebook": "", "website": "", "shape": "soft"}'
  CHECK (jsonb_typeof(receipt_identity) = 'object' AND octet_length(receipt_identity::text) <= 2000 AND receipt_identity ->> 'shape' IN ('soft', 'torn'));
GRANT UPDATE (receipt_identity) ON businesses TO bantu_app;

-- Gaya kelima: warna lembut tanpa garis.
ALTER TABLE businesses DROP CONSTRAINT businesses_receipt_design_check;
ALTER TABLE businesses ADD CONSTRAINT businesses_receipt_design_check CHECK (receipt_design IN ('standard', 'tint', 'bold', 'neat', 'framed'));

-- Logo ditampilkan ke siapa pun yang memegang tautan notanya, jadi tidak dikunci seperti foto absen.
CREATE TABLE business_logos (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  jpeg bytea NOT NULL CHECK (octet_length(jpeg) BETWEEN 1 AND 131072),
  -- Sidik isinya, supaya layar tahu kapan harus mengambil ulang.
  tag text NOT NULL CHECK (char_length(tag) = 16),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, business_id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
ALTER TABLE business_logos ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_logos FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON business_logos USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, DELETE ON business_logos TO bantu_app;
GRANT UPDATE (jpeg, tag, updated_at) ON business_logos TO bantu_app;

-- +goose Down
-- +goose StatementBegin
ALTER TABLE business_logos NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM business_logos) THEN RAISE EXCEPTION 'Migrasi 00014 tidak bisa mundur tanpa kehilangan logo usaha. Pulihkan dari cadangan.'; END IF;
END $$;
-- +goose StatementEnd
DROP TABLE business_logos;
ALTER TABLE businesses DROP COLUMN receipt_identity;
-- Pemilik tabel juga kena RLS, jadi dibuka sebentar supaya semua barisnya kebaca.
ALTER TABLE businesses NO FORCE ROW LEVEL SECURITY;
UPDATE businesses SET receipt_design = 'standard' WHERE receipt_design = 'tint';
ALTER TABLE businesses FORCE ROW LEVEL SECURITY;
ALTER TABLE businesses DROP CONSTRAINT businesses_receipt_design_check;
ALTER TABLE businesses ADD CONSTRAINT businesses_receipt_design_check CHECK (receipt_design IN ('standard', 'bold', 'neat', 'framed'));
