-- +goose Up
-- Inti toko: barang, stok, belanja, kasir, kas, pelanggan, dan pengeluaran. Alasannya di docs/decisions/0007-inti-toko.md.
-- Uang selalu rupiah bulat, jumlah barang tiga angka di belakang koma. Batasnya dipasang di tipenya, jadi berlaku di semua tabel.
CREATE DOMAIN rupiah AS bigint CHECK (VALUE BETWEEN -999999999999999 AND 999999999999999);
CREATE DOMAIN qty AS numeric(15, 3);

ALTER TABLE businesses
  ADD COLUMN sales_mode text NOT NULL DEFAULT 'shop' CHECK (sales_mode IN ('shop', 'sales', 'split')),
  ADD COLUMN sales_pct smallint NOT NULL DEFAULT 0 CHECK (sales_pct BETWEEN 0 AND 100),
  -- Kosong berarti memakai bawaan jenis usahanya.
  ADD COLUMN containers jsonb CHECK (jsonb_typeof(containers) = 'array');

CREATE TABLE price_groups (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
  is_channel boolean NOT NULL,
  position smallint NOT NULL,
  removed_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE UNIQUE INDEX price_groups_name_once_idx ON price_groups (tenant_id, business_id, lower(name)) WHERE removed_at IS NULL;

-- Barang milik satu cabang, karena harga, modal, dan stoknya bisa beda. Cabang baru bisa menyalin daftarnya.
CREATE TABLE products (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('goods', 'service', 'bundle', 'ingredient')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 92),
  category text CHECK (char_length(category) BETWEEN 1 AND 40),
  base_unit text NOT NULL CHECK (char_length(base_unit) BETWEEN 1 AND 20),
  tracked boolean NOT NULL,
  low_stock qty CHECK (low_stock >= 0),
  min_quantity qty CHECK (min_quantity > 0),
  wholesale_min qty CHECK (wholesale_min > 0),
  wholesale_price rupiah CHECK (wholesale_price > 0),
  promo_price rupiah CHECK (promo_price > 0),
  promo_from date,
  promo_until date,
  -- Cuma untuk barang yang stoknya tidak dihitung. Yang dihitung punya tanggal per batch.
  expires_on date,
  -- Modal rata-rata satu satuan dasar. Nol berarti belum diisi.
  cost rupiah NOT NULL DEFAULT 0 CHECK (cost >= 0),
  recipe_yield qty CHECK (recipe_yield > 0),
  recipe_waste qty CHECK (recipe_waste >= 0 AND recipe_waste < 100),
  recipe_version integer CHECK (recipe_version > 0),
  recipe_benchmark rupiah,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES identity.users (id),
  purged_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  CHECK ((wholesale_min IS NULL) = (wholesale_price IS NULL)),
  CHECK ((promo_price IS NULL) = (promo_from IS NULL) AND (promo_from IS NULL) = (promo_until IS NULL) AND promo_until >= promo_from),
  CHECK ((recipe_yield IS NULL) = (recipe_waste IS NULL) AND (recipe_yield IS NULL) = (recipe_version IS NULL)),
  CHECK (purged_at IS NULL OR deleted_at IS NOT NULL)
);
CREATE UNIQUE INDEX products_name_once_idx ON products (tenant_id, outlet_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX products_list_idx ON products (tenant_id, outlet_id, created_at DESC, id) WHERE purged_at IS NULL;

CREATE TABLE product_units (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  product_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
  factor qty NOT NULL CHECK (factor > 0),
  price rupiah NOT NULL CHECK (price > 0),
  barcode text CHECK (char_length(barcode) BETWEEN 1 AND 40),
  position smallint NOT NULL CHECK (position >= 0),
  -- Ikut mati selama barangnya di Sampah, supaya kodenya bisa dipakai barang lain.
  live boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, product_id, position),
  CHECK (position > 0 OR factor = 1),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE UNIQUE INDEX product_units_barcode_idx ON product_units (tenant_id, outlet_id, barcode) WHERE barcode IS NOT NULL AND live;

-- recipe berarti bahan, bundle berarti isi paket. Keduanya selalu barang di cabang yang sama.
CREATE TABLE product_parts (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  product_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('recipe', 'bundle')),
  position smallint NOT NULL,
  part_id uuid NOT NULL,
  quantity qty NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (tenant_id, product_id, kind, position),
  CHECK (part_id <> product_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, part_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE INDEX product_parts_used_idx ON product_parts (tenant_id, part_id);

CREATE TABLE product_costs (
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  position smallint NOT NULL,
  kind text NOT NULL CHECK (kind IN ('material', 'packaging', 'labor', 'vendor', 'other')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  quantity qty NOT NULL CHECK (quantity > 0),
  unit text NOT NULL CHECK (char_length(unit) <= 20),
  cost rupiah NOT NULL CHECK (cost >= 0),
  PRIMARY KEY (tenant_id, product_id, position),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);

CREATE TABLE product_group_prices (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  product_id uuid NOT NULL,
  price_group_id uuid NOT NULL,
  price rupiah NOT NULL CHECK (price > 0),
  PRIMARY KEY (tenant_id, product_id, price_group_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, price_group_id) REFERENCES price_groups (tenant_id, business_id, id)
);

-- Saldo selalu sama dengan jumlah semua gerakannya, dan tidak pernah minus.
CREATE TABLE stock_balances (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity qty NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (tenant_id, product_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE TABLE stock_batches (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  product_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL DEFAULT '' CHECK (char_length(code) <= 40),
  expires_on date,
  quantity qty NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, product_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE INDEX stock_batches_open_idx ON stock_batches (tenant_id, product_id) WHERE quantity > 0;

-- Hanya ditambah. event_id adalah kejadian yang menggerakkannya, origin_id adalah catatan asal kalau barangnya balik.
CREATE TABLE stock_movements (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('opening', 'sale', 'sale_return', 'receive', 'supplier_return', 'adjust', 'damage', 'count', 'batches', 'transfer_out', 'transfer_in', 'transfer_cancel')),
  quantity qty NOT NULL CHECK (quantity <> 0),
  balance qty NOT NULL CHECK (balance >= 0),
  reason text NOT NULL CHECK (char_length(reason) <= 200),
  reference text CHECK (char_length(reference) <= 20),
  event_id uuid NOT NULL,
  line smallint NOT NULL DEFAULT 0,
  origin_id uuid,
  value rupiah,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, event_id, kind, product_id, line),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX stock_movements_product_idx ON stock_movements (tenant_id, product_id, created_at DESC, id DESC);
CREATE INDEX stock_movements_outlet_idx ON stock_movements (tenant_id, outlet_id, created_at DESC, id DESC);
CREATE INDEX stock_movements_origin_idx ON stock_movements (tenant_id, origin_id) WHERE origin_id IS NOT NULL;
-- Tanggal mana yang keluar atau masuk, supaya barang yang balik kembali ke tanggal asalnya.
CREATE TABLE stock_movement_batches (
  tenant_id uuid NOT NULL,
  movement_id uuid NOT NULL,
  batch_id uuid NOT NULL,
  code text NOT NULL,
  expires_on date,
  quantity qty NOT NULL CHECK (quantity <> 0),
  PRIMARY KEY (tenant_id, movement_id, batch_id),
  FOREIGN KEY (tenant_id, movement_id) REFERENCES stock_movements (tenant_id, id)
);
-- Modal barang yang rusak, hilang, atau balik tapi tidak layak jual. Minus kalau hitungan fisiknya lebih.
CREATE TABLE stock_losses (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  event_id uuid NOT NULL,
  value rupiah NOT NULL CHECK (value <> 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, event_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
CREATE INDEX stock_losses_time_idx ON stock_losses (tenant_id, outlet_id, created_at);

-- Kontak pelanggan dikunci dengan kunci server, jadi salinan database saja tidak cukup untuk membacanya.
CREATE TABLE customers (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  sealed_contact bytea,
  credit_limit rupiah CHECK (credit_limit > 0),
  price_group_id uuid,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  last_seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES identity.users (id),
  purged_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, id),
  CHECK (purged_at IS NULL OR (deleted_at IS NOT NULL AND sealed_contact IS NULL)),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id),
  FOREIGN KEY (tenant_id, business_id, price_group_id) REFERENCES price_groups (tenant_id, business_id, id)
);
CREATE INDEX customers_list_idx ON customers (tenant_id, business_id, created_at DESC, id) WHERE deleted_at IS NULL;

-- Satu laci per cabang. Satu laci cuma bisa punya satu kasir yang terbuka.
CREATE TABLE cash_shifts (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  opened_by uuid NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  opening_cash rupiah NOT NULL CHECK (opening_cash >= 0),
  closed_by uuid,
  closed_at timestamptz,
  expected_cash rupiah,
  counted_cash rupiah CHECK (counted_cash >= 0),
  reason text CHECK (char_length(reason) BETWEEN 1 AND 200),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  CHECK ((closed_at IS NULL) = (closed_by IS NULL) AND (closed_at IS NULL) = (expected_cash IS NULL) AND (closed_at IS NULL) = (counted_cash IS NULL)),
  CHECK (closed_at IS NULL OR counted_cash = expected_cash OR reason IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, opened_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, closed_by) REFERENCES memberships (tenant_id, id)
);
CREATE UNIQUE INDEX cash_shifts_one_open_idx ON cash_shifts (tenant_id, outlet_id) WHERE closed_at IS NULL;
CREATE INDEX cash_shifts_time_idx ON cash_shifts (tenant_id, outlet_id, opened_at DESC, id DESC);
-- Semua uang tunai yang keluar masuk laci. Yang lewat QRIS atau transfer tidak ada di sini.
CREATE TABLE cash_movements (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  shift_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('sale', 'refund', 'debt_payment', 'deposit', 'expense', 'expense_cancel', 'supplier', 'supplier_refund', 'top_up', 'withdraw')),
  amount rupiah NOT NULL CHECK (amount <> 0),
  source_id uuid NOT NULL,
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 160),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, kind, source_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, shift_id) REFERENCES cash_shifts (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX cash_movements_shift_idx ON cash_movements (tenant_id, shift_id, created_at);
-- +goose StatementBegin
CREATE FUNCTION guard_cash_movement() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cash_shifts s WHERE s.tenant_id = NEW.tenant_id AND s.id = NEW.shift_id AND s.closed_at IS NULL) THEN
    RAISE EXCEPTION 'kasirnya sudah ditutup' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_open_shift BEFORE INSERT ON cash_movements FOR EACH ROW EXECUTE FUNCTION guard_cash_movement();

CREATE TABLE outlet_counters (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  last_number integer NOT NULL CHECK (last_number > 0),
  PRIMARY KEY (tenant_id, outlet_id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);

-- Semua nota: penjualan, uang kembali, pelunasan, dan jaminan. Tidak pernah dihapus atau diubah nilainya, koreksi selalu nota baru.
CREATE TABLE sales (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  number text NOT NULL CHECK (char_length(number) BETWEEN 2 AND 20),
  kind text NOT NULL CHECK (kind IN ('sale', 'return', 'debt_payment', 'deposit')),
  summary text NOT NULL CHECK (char_length(summary) <= 2000),
  total rupiah NOT NULL,
  -- Sisa yang belum dibayar. Satu-satunya angka yang boleh berubah, dan tiap perubahannya ada di debt_settlements.
  debt rupiah NOT NULL DEFAULT 0 CHECK (debt >= 0),
  discount_kind text CHECK (discount_kind IN ('amount', 'percent')),
  discount_value text CHECK (discount_value ~ '^[0-9]{1,12}([.][0-9]{1,2})?$'),
  customer_id uuid,
  price_group_id uuid,
  details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details) = 'object'),
  serials text[] NOT NULL DEFAULT '{}',
  origin_id uuid,
  note text CHECK (char_length(note) <= 300),
  shift_id uuid,
  actor_id uuid NOT NULL,
  approver_id uuid,
  salesperson_id uuid,
  sales_difference rupiah CHECK (sales_difference >= 0),
  sales_share rupiah CHECK (sales_share >= 0 AND sales_share <= sales_difference),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  UNIQUE (tenant_id, outlet_id, number),
  CHECK ((discount_kind IS NULL) = (discount_value IS NULL)),
  CHECK ((kind = 'return') = (origin_id IS NOT NULL)),
  CHECK (kind = 'deposit' OR (kind = 'return' AND total <= 0) OR (kind IN ('sale', 'debt_payment') AND total >= 0)),
  CHECK (debt = 0 OR (kind = 'sale' AND debt <= total AND customer_id IS NOT NULL)),
  CHECK ((salesperson_id IS NULL) = (sales_difference IS NULL) AND (salesperson_id IS NULL) = (sales_share IS NULL)),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, origin_id) REFERENCES sales (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, shift_id) REFERENCES cash_shifts (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, price_group_id) REFERENCES price_groups (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, approver_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, salesperson_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX sales_time_idx ON sales (tenant_id, outlet_id, created_at DESC, id DESC);
CREATE INDEX sales_customer_idx ON sales (tenant_id, customer_id, created_at DESC) WHERE customer_id IS NOT NULL;
CREATE INDEX sales_debt_idx ON sales (tenant_id, customer_id) WHERE debt > 0;
CREATE INDEX sales_origin_idx ON sales (tenant_id, origin_id) WHERE origin_id IS NOT NULL;
CREATE INDEX sales_serials_idx ON sales USING gin (serials) WHERE kind = 'sale' AND serials <> '{}';

-- Salinan barang saat dijual. Harga dan modal yang berubah besok tidak mengubah nota hari ini.
CREATE TABLE sale_lines (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  name text NOT NULL,
  quantity qty NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  factor qty NOT NULL CHECK (factor > 0),
  price rupiah NOT NULL CHECK (price >= 0),
  list_price rupiah,
  price_kind text NOT NULL CHECK (price_kind IN ('normal', 'wholesale', 'group', 'channel', 'promo', 'peak')),
  discount_kind text CHECK (discount_kind IN ('amount', 'percent')),
  discount_value text CHECK (discount_value ~ '^[0-9]{1,12}([.][0-9]{1,2})?$'),
  note_discount rupiah NOT NULL DEFAULT 0 CHECK (note_discount >= 0),
  amount rupiah,
  billed_quantity qty,
  total rupiah NOT NULL CHECK (total >= 0),
  returned qty NOT NULL DEFAULT 0,
  cost rupiah CHECK (cost >= 0),
  labor rupiah CHECK (labor >= 0),
  recipe_version integer,
  reason text CHECK (char_length(reason) <= 160),
  note text CHECK (char_length(note) <= 80),
  PRIMARY KEY (tenant_id, sale_id, position),
  CHECK (returned BETWEEN 0 AND quantity),
  FOREIGN KEY (tenant_id, business_id, outlet_id, sale_id) REFERENCES sales (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE INDEX sale_lines_product_idx ON sale_lines (tenant_id, product_id);

CREATE TABLE payments (
  tenant_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  method text NOT NULL CHECK (method IN ('cash', 'qris', 'transfer', 'credit')),
  amount rupiah NOT NULL CHECK (amount <> 0),
  PRIMARY KEY (tenant_id, sale_id, method),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES sales (tenant_id, id)
);
-- Nota mana yang utangnya berkurang karena pelunasan atau retur.
CREATE TABLE debt_settlements (
  tenant_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  settled_by uuid NOT NULL,
  amount rupiah NOT NULL CHECK (amount > 0),
  PRIMARY KEY (tenant_id, sale_id, settled_by),
  CHECK (sale_id <> settled_by),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES sales (tenant_id, id),
  FOREIGN KEY (tenant_id, settled_by) REFERENCES sales (tenant_id, id)
);

-- Keranjang yang disimpan. Isinya cuma pilihan orang, harganya selalu dihitung lagi waktu dibayar.
CREATE TABLE held_carts (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  cart jsonb NOT NULL,
  summary text NOT NULL CHECK (char_length(summary) <= 2000),
  gross rupiah NOT NULL,
  total rupiah NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  approval text CHECK (approval IN ('pending', 'approved', 'rejected')),
  approval_reason text CHECK (char_length(approval_reason) BETWEEN 1 AND 200),
  -- Sidik isi yang disetujui. Keranjang yang berubah sedikit saja harus minta lagi.
  approval_hash bytea CHECK (octet_length(approval_hash) = 32),
  decided_by uuid,
  decision_note text CHECK (char_length(decision_note) <= 160),
  sold_as uuid,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES identity.users (id),
  purged_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  CHECK ((approval IS NULL) = (approval_reason IS NULL) AND (approval IS NULL) = (approval_hash IS NULL)),
  CHECK ((coalesce(approval, 'pending') = 'pending') = (decided_by IS NULL) AND decided_by <> created_by),
  CHECK (purged_at IS NULL OR deleted_at IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, sold_as) REFERENCES sales (tenant_id, id)
);
CREATE INDEX held_carts_open_idx ON held_carts (tenant_id, outlet_id, created_at DESC) WHERE deleted_at IS NULL AND sold_as IS NULL;

CREATE TABLE return_requests (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  sale_id uuid NOT NULL,
  request jsonb NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 200),
  value rupiah NOT NULL CHECK (value >= 0),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text CHECK (char_length(decision_note) <= 160),
  PRIMARY KEY (tenant_id, id),
  CHECK ((status = 'pending') = (decided_by IS NULL) AND (decided_by IS NULL) = (decided_at IS NULL)),
  FOREIGN KEY (tenant_id, business_id, outlet_id, sale_id) REFERENCES sales (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id)
);
CREATE UNIQUE INDEX return_requests_once_idx ON return_requests (tenant_id, sale_id) WHERE status = 'pending';

CREATE TABLE container_movements (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  customer_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
  given integer NOT NULL CHECK (given BETWEEN 0 AND 9999),
  back integer NOT NULL CHECK (back BETWEEN 0 AND 9999),
  lost integer NOT NULL CHECK (lost BETWEEN 0 AND 9999),
  deposit rupiah NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  CHECK (given + back + lost > 0),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX container_movements_customer_idx ON container_movements (tenant_id, customer_id, created_at DESC);

CREATE TABLE suppliers (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  phone_e164 text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES identity.users (id),
  purged_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, id),
  CHECK (purged_at IS NULL OR deleted_at IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id) REFERENCES businesses (tenant_id, id)
);
CREATE UNIQUE INDEX suppliers_name_once_idx ON suppliers (tenant_id, business_id, lower(name)) WHERE deleted_at IS NULL;

CREATE TABLE purchases (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'partial', 'received', 'cancelled')),
  due_on date,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, supplier_id) REFERENCES suppliers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX purchases_time_idx ON purchases (tenant_id, outlet_id, updated_at DESC, id DESC);
CREATE INDEX purchases_supplier_idx ON purchases (tenant_id, supplier_id);
-- ordered dan ordered_total tetap menyimpan pesanan awal, walau sisanya dibatalkan.
CREATE TABLE purchase_lines (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  purchase_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  ordered qty NOT NULL CHECK (ordered > 0),
  ordered_total rupiah NOT NULL CHECK (ordered_total > 0),
  quantity qty NOT NULL CHECK (quantity BETWEEN 0 AND ordered),
  total rupiah NOT NULL CHECK (total BETWEEN 0 AND ordered_total),
  received qty NOT NULL DEFAULT 0 CHECK (received BETWEEN 0 AND quantity),
  returned qty NOT NULL DEFAULT 0 CHECK (returned BETWEEN 0 AND received),
  PRIMARY KEY (tenant_id, purchase_id, position),
  FOREIGN KEY (tenant_id, business_id, outlet_id, purchase_id) REFERENCES purchases (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE INDEX purchase_lines_product_idx ON purchase_lines (tenant_id, product_id);
-- Plus berarti dibayar ke pemasok, minus berarti uangnya balik.
CREATE TABLE purchase_payments (
  tenant_id uuid NOT NULL,
  purchase_id uuid NOT NULL,
  id uuid NOT NULL,
  amount rupiah NOT NULL CHECK (amount <> 0),
  method text NOT NULL CHECK (method IN ('cash', 'qris', 'transfer')),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, purchase_id) REFERENCES purchases (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX purchase_payments_purchase_idx ON purchase_payments (tenant_id, purchase_id, created_at);
CREATE TABLE purchase_returns (
  tenant_id uuid NOT NULL,
  purchase_id uuid NOT NULL,
  id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 200),
  value rupiah NOT NULL CHECK (value >= 0),
  summary text NOT NULL CHECK (char_length(summary) <= 2000),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, purchase_id) REFERENCES purchases (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX purchase_returns_purchase_idx ON purchase_returns (tenant_id, purchase_id, created_at);

CREATE TABLE stock_transfers (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  id uuid NOT NULL,
  number text NOT NULL,
  from_outlet uuid NOT NULL,
  to_outlet uuid NOT NULL CHECK (to_outlet <> from_outlet),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'received', 'cancelled')),
  note text NOT NULL CHECK (char_length(note) <= 160),
  difference text CHECK (char_length(difference) BETWEEN 1 AND 160),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  closed_by uuid,
  closed_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, from_outlet, number),
  CHECK ((status = 'sent') = (closed_at IS NULL) AND (closed_at IS NULL) = (closed_by IS NULL)),
  FOREIGN KEY (tenant_id, business_id, from_outlet) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, to_outlet) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, closed_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX stock_transfers_from_idx ON stock_transfers (tenant_id, from_outlet, created_at DESC);
CREATE INDEX stock_transfers_to_idx ON stock_transfers (tenant_id, to_outlet, created_at DESC);
CREATE TABLE stock_transfer_lines (
  tenant_id uuid NOT NULL,
  transfer_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  quantity qty NOT NULL CHECK (quantity > 0),
  received qty CHECK (received BETWEEN 0 AND quantity),
  cost rupiah NOT NULL CHECK (cost >= 0),
  PRIMARY KEY (tenant_id, transfer_id, position),
  UNIQUE (tenant_id, transfer_id, product_id),
  FOREIGN KEY (tenant_id, transfer_id) REFERENCES stock_transfers (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);

CREATE TABLE recurring_costs (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 100),
  category text NOT NULL CHECK (char_length(category) <= 40),
  amount rupiah NOT NULL CHECK (amount > 0),
  every text NOT NULL CHECK (every IN ('week', 'month')),
  next_on date NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES identity.users (id),
  purged_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  CHECK (purged_at IS NULL OR deleted_at IS NOT NULL),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);
CREATE INDEX recurring_costs_outlet_idx ON recurring_costs (tenant_id, outlet_id) WHERE deleted_at IS NULL;
CREATE TABLE expenses (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 100),
  category text NOT NULL CHECK (char_length(category) <= 40),
  amount rupiah NOT NULL CHECK (amount > 0),
  method text NOT NULL CHECK (method IN ('cash', 'qris', 'transfer')),
  recurring_id uuid,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancel_reason text CHECK (char_length(cancel_reason) BETWEEN 1 AND 200),
  PRIMARY KEY (tenant_id, id),
  CHECK ((cancelled_at IS NULL) = (cancelled_by IS NULL) AND (cancelled_at IS NULL) = (cancel_reason IS NULL)),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, recurring_id) REFERENCES recurring_costs (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, cancelled_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX expenses_time_idx ON expenses (tenant_id, outlet_id, created_at DESC, id DESC);

-- Tautan nota untuk pembeli dicari sebelum ruang usahanya diketahui, jadi tabelnya di sini dan cuma berisi nomor.
CREATE TABLE identity.receipt_links (
  code_hash bytea PRIMARY KEY CHECK (octet_length(code_hash) = 32),
  tenant_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  generation integer NOT NULL CHECK (generation > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE (tenant_id, sale_id, generation)
);
GRANT SELECT, INSERT, UPDATE (revoked_at) ON identity.receipt_links TO bantu_app;

-- Pengaman yang sama untuk semua tabel di atas: hanya baris milik ruang usaha yang sedang dibuka.
-- +goose StatementBegin
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['price_groups', 'products', 'product_units', 'product_parts', 'product_costs', 'product_group_prices', 'stock_balances', 'stock_batches', 'stock_movements',
    'stock_movement_batches', 'stock_losses', 'customers', 'cash_shifts', 'cash_movements', 'outlet_counters', 'sales', 'sale_lines', 'payments', 'debt_settlements', 'held_carts',
    'return_requests', 'container_movements', 'suppliers', 'purchases', 'purchase_lines', 'purchase_payments', 'purchase_returns', 'stock_transfers', 'stock_transfer_lines', 'recurring_costs', 'expenses'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd

-- Yang tidak disebut di sini cuma bisa ditambah. Isi satu barang ditulis ulang utuh waktu diubah, jadi rinciannya boleh dihapus.
GRANT UPDATE (sales_mode, sales_pct, containers) ON businesses TO bantu_app;
GRANT UPDATE (name, is_channel, position, removed_at) ON price_groups TO bantu_app;
GRANT UPDATE (kind, name, category, base_unit, tracked, low_stock, min_quantity, wholesale_min, wholesale_price, promo_price, promo_from, promo_until, expires_on, cost,
  recipe_yield, recipe_waste, recipe_version, recipe_benchmark, version, deleted_at, deleted_by, purged_at) ON products TO bantu_app;
GRANT UPDATE (live), DELETE ON product_units TO bantu_app;
GRANT DELETE ON product_parts, product_costs, product_group_prices TO bantu_app;
GRANT UPDATE (quantity) ON stock_balances TO bantu_app;
GRANT UPDATE (code, expires_on, quantity) ON stock_batches TO bantu_app;
GRANT UPDATE (name, sealed_contact, credit_limit, price_group_id, note, last_seen_at, version, deleted_at, deleted_by, purged_at) ON customers TO bantu_app;
GRANT UPDATE (closed_by, closed_at, expected_cash, counted_cash, reason) ON cash_shifts TO bantu_app;
GRANT UPDATE (last_number) ON outlet_counters TO bantu_app;
GRANT UPDATE (debt) ON sales TO bantu_app;
GRANT UPDATE (returned) ON sale_lines TO bantu_app;
GRANT UPDATE (approval, decided_by, decision_note, sold_as, deleted_at, deleted_by, purged_at, cart) ON held_carts TO bantu_app;
GRANT UPDATE (status, decided_by, decided_at, decision_note) ON return_requests TO bantu_app;
GRANT UPDATE (name, phone_e164, note, version, deleted_at, deleted_by, purged_at) ON suppliers TO bantu_app;
GRANT UPDATE (status, updated_at) ON purchases TO bantu_app;
GRANT UPDATE (quantity, total, received, returned) ON purchase_lines TO bantu_app;
GRANT UPDATE (status, difference, closed_by, closed_at) ON stock_transfers TO bantu_app;
GRANT UPDATE (received) ON stock_transfer_lines TO bantu_app;
GRANT UPDATE (description, category, amount, every, next_on, version, deleted_at, deleted_by, purged_at) ON recurring_costs TO bantu_app;
GRANT UPDATE (cancelled_at, cancelled_by, cancel_reason) ON expenses TO bantu_app;

-- Kasir yang sudah ditutup dan nota yang utangnya sudah turun tidak bisa dibuka lagi dari kode mana pun.
-- +goose StatementBegin
CREATE FUNCTION guard_closed_shift() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.closed_at IS NOT NULL THEN RAISE EXCEPTION 'kasir yang sudah ditutup tidak bisa diubah' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_closed BEFORE UPDATE ON cash_shifts FOR EACH ROW EXECUTE FUNCTION guard_closed_shift();
-- +goose StatementBegin
CREATE FUNCTION guard_only_down() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.debt > OLD.debt THEN RAISE EXCEPTION 'utang di nota lama tidak bisa ditambah' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_debt BEFORE UPDATE ON sales FOR EACH ROW EXECUTE FUNCTION guard_only_down();
-- +goose StatementBegin
CREATE FUNCTION guard_returned() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.returned < OLD.returned THEN RAISE EXCEPTION 'retur yang sudah dicatat tidak bisa ditarik' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_returned BEFORE UPDATE ON sale_lines FOR EACH ROW EXECUTE FUNCTION guard_returned();

-- +goose Down
-- +goose StatementBegin
-- Tanpa ini, kunci per usaha membuat semua tabel terlihat kosong.
ALTER TABLE products NO FORCE ROW LEVEL SECURITY;
ALTER TABLE customers NO FORCE ROW LEVEL SECURITY;
ALTER TABLE cash_shifts NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM products) OR EXISTS (SELECT 1 FROM customers) OR EXISTS (SELECT 1 FROM cash_shifts) THEN RAISE EXCEPTION 'Migrasi 00004 tidak bisa mundur tanpa kehilangan catatan uang. Pulihkan dari cadangan.'; END IF;
END $$;
-- +goose StatementEnd
DROP TABLE identity.receipt_links, expenses, recurring_costs, stock_transfer_lines, stock_transfers, purchase_returns, purchase_payments, purchase_lines, purchases, suppliers, container_movements,
  return_requests, held_carts, debt_settlements, payments, sale_lines, sales, outlet_counters, cash_movements, cash_shifts, customers, stock_losses, stock_movement_batches, stock_movements,
  stock_batches, stock_balances, product_group_prices, product_costs, product_parts, product_units, products, price_groups;
DROP FUNCTION guard_cash_movement(), guard_closed_shift(), guard_only_down(), guard_returned();
ALTER TABLE businesses DROP COLUMN sales_mode, DROP COLUMN sales_pct, DROP COLUMN containers;
DROP DOMAIN rupiah, qty;
