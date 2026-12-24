-- +goose Up
-- Sepuluh kategori usaha. Kode dan tabel khasnya ada di internal/modules/industry, satu folder tiap kategori.
-- schema_version diisi perintah migrate. Kalau tertinggal dari kode, server menahan kategori itu saja.
CREATE TABLE business_groups (
  id text PRIMARY KEY CHECK (id ~ '^[a-z]+$'),
  name text NOT NULL,
  schema_version bigint NOT NULL DEFAULT 0 CHECK (schema_version >= 0),
  paused_at timestamptz,
  pause_reason text CHECK (char_length(pause_reason) BETWEEN 3 AND 200),
  CHECK ((paused_at IS NULL) = (pause_reason IS NULL))
);
INSERT INTO business_groups (id, name) VALUES
  ('retail', 'Toko & perdagangan eceran'),
  ('fnb', 'Makanan & minuman'),
  ('work', 'Jasa pengerjaan'),
  ('booking', 'Jasa reservasi'),
  ('repair', 'Bengkel & perbaikan'),
  ('rental', 'Penyewaan aset'),
  ('wholesale', 'Grosir & distribusi'),
  ('production', 'Produksi sederhana'),
  ('project', 'Jasa profesional & lapangan'),
  ('digital', 'Produk digital');

-- Semua tetap draft sampai alurnya di server jadi dan lulus uji.
INSERT INTO business_templates (id, group_id, name) VALUES
  ('kelontong', 'retail', 'Kelontong & sembako'),
  ('minimarket', 'retail', 'Minimarket'),
  ('buah', 'retail', 'Buah dan sayur'),
  ('kain', 'retail', 'Kain dan tekstil'),
  ('bangunan', 'retail', 'Bahan bangunan'),
  ('fashion', 'retail', 'Pakaian dan sepatu'),
  ('kosmetik', 'retail', 'Kosmetik'),
  ('elektronik', 'retail', 'Elektronik & aksesori HP'),
  ('frozen', 'retail', 'Frozen food'),
  ('parfum', 'retail', 'Parfum isi ulang'),
  ('petshop', 'retail', 'Pet shop'),
  ('pertanian', 'retail', 'Toko pertanian'),
  ('online', 'retail', 'Toko online barang fisik'),
  ('kafe', 'fnb', 'Kafe & kedai kopi'),
  ('restoran', 'fnb', 'Restoran & rumah makan'),
  ('gerobak', 'fnb', 'Gerobak & jajanan'),
  ('bakery', 'fnb', 'Toko roti'),
  ('katering', 'fnb', 'Katering'),
  ('cloud_kitchen', 'fnb', 'Dapur pesanan online'),
  ('depot', 'fnb', 'Depot air minum'),
  ('laundry', 'work', 'Laundry kiloan'),
  ('laundry_item', 'work', 'Laundry satuan'),
  ('shoes', 'work', 'Cuci sepatu dan tas'),
  ('print', 'work', 'Percetakan dan fotokopi'),
  ('tailor', 'work', 'Penjahit dan permak'),
  ('wash', 'work', 'Cuci kendaraan'),
  ('barber', 'booking', 'Barbershop'),
  ('salon', 'booking', 'Salon & spa'),
  ('studio', 'booking', 'Studio foto atau musik'),
  ('sport', 'booking', 'Lapangan olahraga'),
  ('groom', 'booking', 'Grooming hewan'),
  ('course', 'booking', 'Kursus dan kelas'),
  ('moto', 'repair', 'Bengkel motor'),
  ('car', 'repair', 'Bengkel mobil'),
  ('phone', 'repair', 'Servis HP'),
  ('computer', 'repair', 'Servis laptop dan komputer'),
  ('appliance', 'repair', 'Servis elektronik rumah'),
  ('vehicle', 'rental', 'Rental motor & mobil'),
  ('camera', 'rental', 'Kamera & lensa'),
  ('camp', 'rental', 'Alat camping'),
  ('event', 'rental', 'Alat pesta'),
  ('costume', 'rental', 'Kostum'),
  ('grocery_wh', 'wholesale', 'Grosir sembako'),
  ('drink', 'wholesale', 'Agen minuman'),
  ('b2b', 'wholesale', 'Pemasok restoran'),
  ('distributor', 'wholesale', 'Distributor umum'),
  ('bread', 'production', 'Produksi roti'),
  ('garment', 'production', 'Konveksi'),
  ('craft', 'production', 'Kerajinan'),
  ('bottle', 'production', 'Minuman kemasan'),
  ('design', 'project', 'Desain grafis'),
  ('webdev', 'project', 'Pembuatan website'),
  ('photo', 'project', 'Fotografi acara'),
  ('clean', 'project', 'Jasa kebersihan'),
  ('consult', 'project', 'Konsultasi'),
  ('pulsa', 'digital', 'Pulsa dan kuota'),
  ('voucher', 'digital', 'Voucher digital')
ON CONFLICT (id) DO UPDATE SET group_id = excluded.group_id, name = excluded.name;
ALTER TABLE business_templates ADD FOREIGN KEY (group_id) REFERENCES business_groups (id);
GRANT SELECT ON business_groups TO bantu_app;

-- Satu nomor kirim untuk satu perintah. Baris ini tersimpan di transaksi yang sama dengan perubahannya.
CREATE TABLE idempotency_keys (
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  operation text NOT NULL CHECK (operation ~ '^[a-z_]+[.][a-z_]+$'),
  key uuid NOT NULL,
  request_hash bytea NOT NULL CHECK (octet_length(request_hash) = 32),
  result json,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, operation, key)
);
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON idempotency_keys USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (result) ON idempotency_keys TO bantu_app;

-- +goose Down
DROP TABLE idempotency_keys;
ALTER TABLE business_templates DROP CONSTRAINT business_templates_group_id_fkey;
DELETE FROM business_templates WHERE id NOT IN ('kelontong', 'laundry');
DROP TABLE business_groups;
