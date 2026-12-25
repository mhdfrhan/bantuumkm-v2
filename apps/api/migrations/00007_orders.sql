-- +goose Up
-- Kerjaan yang belum selesai di kasir: pesanan dapur, cucian, janji, servis, sewa, kiriman, produksi, proyek, dan pulsa.
-- Uang, stok, dan harganya di sini. Yang khas tiap kategori ada di kamarnya masing-masing (industry_*).

CREATE TABLE orders (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  id uuid NOT NULL,
  module text NOT NULL CHECK (module ~ '^[a-z_]{1,20}$'),
  number text NOT NULL CHECK (char_length(number) BETWEEN 2 AND 20),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 2000),
  customer_id uuid,
  customer_name text CHECK (char_length(customer_name) BETWEEN 1 AND 80),
  stage text NOT NULL CHECK (char_length(stage) BETWEEN 1 AND 40),
  starts_at timestamptz,
  ends_at timestamptz,
  -- Selama belum lewat, jamnya ditahan sebentar. Kosong berarti sudah pasti.
  hold_until timestamptz,
  assignee_id uuid,
  -- Peserta kelas. Jamnya ikut kelasnya, jadi tidak dihitung bentrok satu per satu.
  in_class boolean NOT NULL DEFAULT false,
  details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details) = 'object'),
  -- Alamat dan nomor tujuan orang, terenkripsi.
  sealed_details bytea,
  ticks text[] NOT NULL DEFAULT '{}' CHECK (cardinality(ticks) <= 60),
  total rupiah NOT NULL CHECK (total >= 0),
  extra rupiah NOT NULL DEFAULT 0 CHECK (extra >= 0 AND extra <= total),
  paid rupiah NOT NULL DEFAULT 0 CHECK (paid >= 0 AND paid <= total),
  discount_kind text CHECK (discount_kind IN ('amount', 'percent')),
  discount_value text CHECK (discount_value ~ '^[0-9]{1,12}([.][0-9]{1,2})?$'),
  price_group_id uuid,
  approval text CHECK (approval IN ('pending', 'approved', 'rejected')),
  approval_reason text CHECK (char_length(approval_reason) BETWEEN 1 AND 200),
  approval_by uuid,
  decided_by uuid,
  stock_in boolean NOT NULL DEFAULT false,
  -- Nota kasir yang melahirkan pesanan ini. Uangnya sudah dihitung di nota itu.
  sale_id uuid,
  -- Kapan jadi penjualan. Sewa terhitung sedikit-sedikit di antara dua waktu ini, yang lain langsung semua.
  earned_from timestamptz,
  earned_until timestamptz,
  closed_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancel_reason text CHECK (char_length(cancel_reason) BETWEEN 1 AND 200),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES identity.users (id),
  purged_at timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, business_id, outlet_id, id),
  UNIQUE (tenant_id, outlet_id, number),
  UNIQUE (tenant_id, sale_id),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at),
  CHECK ((discount_kind IS NULL) = (discount_value IS NULL)),
  CHECK ((approval IS NULL) = (approval_reason IS NULL) AND (approval IS NULL) = (approval_by IS NULL)),
  CHECK (CASE approval WHEN 'pending' THEN decided_by IS NULL ELSE (approval IS NULL) = (decided_by IS NULL) END),
  CHECK ((earned_from IS NULL) = (earned_until IS NULL) AND earned_until >= earned_from),
  CHECK ((cancelled_at IS NULL) = (cancelled_by IS NULL) AND (cancelled_at IS NULL) = (cancel_reason IS NULL)),
  CHECK (cancelled_at IS NULL OR closed_at IS NOT NULL),
  CHECK (deleted_at IS NULL OR (paid = 0 AND sale_id IS NULL AND NOT stock_in AND cancelled_at IS NULL)),
  CHECK (purged_at IS NULL OR (deleted_at IS NOT NULL AND sealed_details IS NULL AND customer_name IS NULL)),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, customer_id) REFERENCES customers (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, price_group_id) REFERENCES price_groups (tenant_id, business_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, sale_id) REFERENCES sales (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, assignee_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, approval_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, cancelled_by) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX orders_list_idx ON orders (tenant_id, outlet_id, module, created_at DESC, id DESC) WHERE deleted_at IS NULL;
-- Yang belum selesai, atau sudah selesai tapi bayarannya kurang.
CREATE INDEX orders_open_idx ON orders (tenant_id, outlet_id, module, created_at DESC, id DESC) WHERE deleted_at IS NULL AND cancelled_at IS NULL AND (closed_at IS NULL OR paid < total);
CREATE INDEX orders_customer_idx ON orders (tenant_id, customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX orders_earned_idx ON orders (tenant_id, outlet_id, earned_until) WHERE earned_from IS NOT NULL;
CREATE INDEX orders_staff_idx ON orders (tenant_id, assignee_id, starts_at) WHERE closed_at IS NULL AND deleted_at IS NULL AND assignee_id IS NOT NULL AND NOT in_class;

-- Bentuknya sama dengan baris nota, supaya hitungan harga dan modalnya satu.
CREATE TABLE order_lines (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  order_id uuid NOT NULL,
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
  cost rupiah CHECK (cost >= 0),
  labor rupiah CHECK (labor >= 0),
  recipe_version integer,
  reason text CHECK (char_length(reason) <= 160),
  note text CHECK (char_length(note) <= 80),
  -- Stoknya sudah keluar. Cuma sekali untuk tiap baris.
  stock_out boolean NOT NULL DEFAULT false,
  PRIMARY KEY (tenant_id, order_id, position),
  FOREIGN KEY (tenant_id, business_id, outlet_id, order_id) REFERENCES orders (tenant_id, business_id, outlet_id, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id, product_id) REFERENCES products (tenant_id, business_id, outlet_id, id)
);
CREATE INDEX order_lines_product_idx ON order_lines (tenant_id, product_id);

-- Tiap pindah tahap dicatat, siapa dan kapan. Cuma bisa ditambah.
CREATE TABLE order_stages (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  id bigint GENERATED ALWAYS AS IDENTITY,
  from_stage text,
  stage text NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);

-- Yang dihapus dari kamar kategori, misalnya kelas. Isinya tetap di kamarnya, di sini cuma supaya terlihat di tab Sampah.
CREATE TABLE room_trash (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('class')),
  id uuid NOT NULL,
  name text NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  deleted_by uuid REFERENCES identity.users (id),
  PRIMARY KEY (tenant_id, kind, id),
  FOREIGN KEY (tenant_id, business_id, outlet_id) REFERENCES outlets (tenant_id, business_id, id)
);

-- Uang muka, pelunasan, dan uang yang dibalikin punya jenis sendiri, jadi tidak pernah terhitung dua kali sebagai penjualan.
ALTER TABLE sales DROP CONSTRAINT sales_kind_check, DROP CONSTRAINT sales_check3, ADD COLUMN order_id uuid,
  ADD CONSTRAINT sales_kind_check CHECK (kind IN ('sale', 'return', 'debt_payment', 'deposit', 'order_payment', 'order_refund')),
  ADD CONSTRAINT sales_sign_check CHECK (kind = 'deposit' OR (kind IN ('return', 'order_refund') AND total <= 0) OR (kind IN ('sale', 'debt_payment', 'order_payment') AND total >= 0)),
  ADD CONSTRAINT sales_order_check CHECK (kind NOT IN ('order_payment', 'order_refund') OR (order_id IS NOT NULL AND debt = 0)),
  ADD CONSTRAINT sales_order_fkey FOREIGN KEY (tenant_id, business_id, outlet_id, order_id) REFERENCES orders (tenant_id, business_id, outlet_id, id);
CREATE INDEX sales_order_idx ON sales (tenant_id, order_id) WHERE order_id IS NOT NULL;

ALTER TABLE cash_movements DROP CONSTRAINT cash_movements_kind_check,
  ADD CONSTRAINT cash_movements_kind_check CHECK (kind IN ('sale', 'refund', 'debt_payment', 'deposit', 'expense', 'expense_cancel', 'supplier', 'supplier_refund', 'top_up', 'withdraw', 'order_payment', 'order_refund'));

ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_kind_check,
  ADD CONSTRAINT stock_movements_kind_check CHECK (kind IN ('opening', 'sale', 'sale_return', 'receive', 'supplier_return', 'adjust', 'damage', 'count', 'batches', 'transfer_out', 'transfer_in', 'transfer_cancel',
    'order', 'order_return', 'produce', 'rental_loss'));

ALTER TABLE expenses ADD COLUMN order_id uuid,
  ADD CONSTRAINT expenses_order_fkey FOREIGN KEY (tenant_id, business_id, outlet_id, order_id) REFERENCES orders (tenant_id, business_id, outlet_id, id);
CREATE INDEX expenses_order_idx ON expenses (tenant_id, order_id) WHERE order_id IS NOT NULL;

ALTER TABLE identity.receipt_links ALTER COLUMN sale_id DROP NOT NULL, ADD COLUMN order_id uuid,
  ADD CONSTRAINT receipt_links_target_check CHECK (num_nonnulls(sale_id, order_id) = 1),
  ADD CONSTRAINT receipt_links_order_key UNIQUE (tenant_id, order_id, generation);

-- Bagian yang sudah jadi penjualan sampai satu waktu.
CREATE FUNCTION earned(total rupiah, since timestamptz, until timestamptz, at timestamptz) RETURNS rupiah LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN since IS NULL OR at < since THEN 0 WHEN at >= until THEN total
    ELSE round(total::numeric * extract(epoch FROM at - since) / extract(epoch FROM until - since)) END::rupiah
$$;
-- Bagian yang jadi penjualan mulai satu waktu sampai sekarang. Jumlah semua rentangnya selalu pas dengan totalnya.
CREATE FUNCTION earned_since(total rupiah, since timestamptz, until timestamptz, start timestamptz) RETURNS rupiah LANGUAGE sql STABLE AS $$
  SELECT (earned(total, since, until, now()) - earned(total, since, until, start - interval '1 microsecond'))::rupiah
$$;

-- +goose StatementBegin
CREATE FUNCTION guard_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Nama orangnya masih boleh dihapus, angkanya tidak bisa diubah.
  IF OLD.cancelled_at IS NOT NULL AND ROW(NEW.stage, NEW.total, NEW.paid, NEW.extra, NEW.earned_from, NEW.cancelled_at, NEW.deleted_at) IS DISTINCT FROM ROW(OLD.stage, OLD.total, OLD.paid, OLD.extra, OLD.earned_from, OLD.cancelled_at, OLD.deleted_at)
  THEN RAISE EXCEPTION 'kerjaan ini sudah dibatalkan' USING ERRCODE = '42501'; END IF;
  IF OLD.stock_in AND NOT NEW.stock_in THEN RAISE EXCEPTION 'hasil produksinya sudah masuk stok' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION guard_order_line() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.stock_out THEN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'stok baris ini sudah keluar' USING ERRCODE = '42501'; END IF;
    IF NOT NEW.stock_out THEN RAISE EXCEPTION 'stok yang sudah keluar tidak bisa dihapus jejaknya' USING ERRCODE = '42501'; END IF;
  END IF;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END $$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['orders', 'order_lines', 'order_stages', 'room_trash'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_scope ON %I USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO bantu_app', t);
  END LOOP;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_cancelled BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION guard_order();
CREATE TRIGGER guard_stock BEFORE UPDATE OR DELETE ON order_lines FOR EACH ROW EXECUTE FUNCTION guard_order_line();
GRANT UPDATE (title, customer_id, customer_name, stage, starts_at, ends_at, hold_until, assignee_id, in_class, details, sealed_details, ticks, total, extra, paid, discount_kind, discount_value, price_group_id,
  approval, approval_reason, approval_by, decided_by, stock_in, earned_from, earned_until, closed_at, version, cancelled_at, cancelled_by, cancel_reason, deleted_at, deleted_by, purged_at) ON orders TO bantu_app;
GRANT UPDATE (quantity, billed_quantity, amount, price, list_price, discount_kind, discount_value, note_discount, total, cost, labor, recipe_version, stock_out), DELETE ON order_lines TO bantu_app;
GRANT DELETE ON room_trash TO bantu_app;

-- +goose Down
-- +goose StatementBegin
-- Tanpa ini, kunci per usaha membuat semua tabel terlihat kosong.
ALTER TABLE orders NO FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM orders) THEN RAISE EXCEPTION 'Migrasi 00007 tidak bisa mundur tanpa kehilangan catatan kerjaan dan uangnya. Pulihkan dari cadangan.'; END IF;
END $$;
-- +goose StatementEnd
DELETE FROM identity.receipt_links WHERE order_id IS NOT NULL;
ALTER TABLE identity.receipt_links DROP COLUMN order_id, ALTER COLUMN sale_id SET NOT NULL;
ALTER TABLE expenses DROP COLUMN order_id;
ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_kind_check,
  ADD CONSTRAINT stock_movements_kind_check CHECK (kind IN ('opening', 'sale', 'sale_return', 'receive', 'supplier_return', 'adjust', 'damage', 'count', 'batches', 'transfer_out', 'transfer_in', 'transfer_cancel'));
ALTER TABLE cash_movements DROP CONSTRAINT cash_movements_kind_check,
  ADD CONSTRAINT cash_movements_kind_check CHECK (kind IN ('sale', 'refund', 'debt_payment', 'deposit', 'expense', 'expense_cancel', 'supplier', 'supplier_refund', 'top_up', 'withdraw'));
ALTER TABLE sales DROP CONSTRAINT sales_sign_check, DROP CONSTRAINT sales_kind_check, DROP COLUMN order_id,
  ADD CONSTRAINT sales_kind_check CHECK (kind IN ('sale', 'return', 'debt_payment', 'deposit')),
  ADD CONSTRAINT sales_check3 CHECK (kind = 'deposit' OR (kind = 'return' AND total <= 0) OR (kind IN ('sale', 'debt_payment') AND total >= 0));
DROP TABLE room_trash, order_stages, order_lines, orders;
DROP FUNCTION earned_since(rupiah, timestamptz, timestamptz, timestamptz), earned(rupiah, timestamptz, timestamptz, timestamptz), guard_order(), guard_order_line();
