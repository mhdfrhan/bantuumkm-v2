-- +goose Up
-- Unit yang dipesan, dibawa, balik, dan dirawat, beserta jaminannya.
CREATE TABLE industry_rental.bookings (
  tenant_id uuid NOT NULL,
  outlet_id uuid NOT NULL,
  order_id uuid NOT NULL,
  position smallint NOT NULL,
  product_id uuid NOT NULL,
  -- Dalam satuan dasar.
  quantity qty NOT NULL CHECK (quantity > 0),
  -- Yang sudah balik dan siap disewakan lagi, atau hilang.
  freed qty NOT NULL DEFAULT 0 CHECK (freed >= 0 AND freed <= quantity),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  out_at timestamptz,
  PRIMARY KEY (tenant_id, order_id, position),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id)
);
CREATE INDEX bookings_unit_idx ON industry_rental.bookings (tenant_id, outlet_id, product_id) WHERE freed < quantity;
CREATE TABLE industry_rental.handovers (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  deposit rupiah NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  method text CHECK (method IN ('cash', 'qris', 'transfer')),
  returned rupiah CHECK (returned >= 0 AND returned <= deposit),
  -- Kenapa jaminannya dipotong atau ada yang tidak balik.
  reason text CHECK (char_length(reason) BETWEEN 1 AND 200),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  settled_at timestamptz,
  settled_by uuid,
  PRIMARY KEY (tenant_id, order_id),
  CHECK (deposit = 0 OR method IS NOT NULL),
  CHECK ((settled_at IS NULL) = (settled_by IS NULL)),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id),
  FOREIGN KEY (tenant_id, settled_by) REFERENCES memberships (tenant_id, id)
);
CREATE TABLE industry_rental.returns (
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  seq smallint NOT NULL CHECK (seq > 0),
  position smallint NOT NULL CHECK (position >= 0),
  quantity qty NOT NULL CHECK (quantity >= 0),
  care boolean NOT NULL DEFAULT false,
  lost boolean NOT NULL DEFAULT false CHECK (NOT (care AND lost)),
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, order_id, seq, position),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships (tenant_id, id)
);

ALTER TABLE industry_rental.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_rental.bookings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_rental.bookings USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (freed, starts_at, ends_at, out_at), DELETE ON industry_rental.bookings TO bantu_industry_rental;
ALTER TABLE industry_rental.handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_rental.handovers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_rental.handovers USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (returned, reason, settled_at, settled_by) ON industry_rental.handovers TO bantu_industry_rental;
ALTER TABLE industry_rental.returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_rental.returns FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON industry_rental.returns USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, UPDATE (care) ON industry_rental.returns TO bantu_industry_rental;

-- +goose Down
-- Ditolak selama masih ada satu catatan pun. Pulihkan dari cadangan, jangan dipaksa mundur.
ALTER TABLE industry_rental.returns ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_rental.handovers ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
ALTER TABLE industry_rental.bookings ADD CONSTRAINT tidak_bisa_mundur_masih_ada_catatan CHECK (false);
DROP TABLE industry_rental.returns;
DROP TABLE industry_rental.handovers;
DROP TABLE industry_rental.bookings;
