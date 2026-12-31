-- +goose Up
-- Pembeli bisa bilang barangnya sampai, ada masalah, atau mau batal. Yang tidak ditanggapi tetap terlihat di toko, dan yang sudah lama dikirim dianggap sampai.
ALTER TABLE store_requests
  ADD COLUMN trouble_at timestamptz,
  ADD COLUMN trouble_note text CHECK (char_length(trouble_note) BETWEEN 1 AND 200),
  -- Hitungan sampai sendiri diulang dari sini sesudah masalahnya beres.
  ADD COLUMN settled_at timestamptz,
  ADD COLUMN cancel_asked_at timestamptz,
  ADD COLUMN cancel_reason text CHECK (char_length(cancel_reason) BETWEEN 1 AND 160),
  ADD COLUMN cancel_refused_at timestamptz,
  -- Uang muka yang dilihat pembeli waktu memesan. Diganti di pengaturan toko sesudahnya tidak mengubah yang ini.
  ADD COLUMN deposit rupiah NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  ADD CONSTRAINT store_requests_trouble_check CHECK ((trouble_at IS NULL) = (trouble_note IS NULL)),
  ADD CONSTRAINT store_requests_cancel_check CHECK ((cancel_asked_at IS NULL) = (cancel_reason IS NULL) AND (cancel_refused_at IS NULL OR cancel_asked_at IS NOT NULL));
GRANT UPDATE (trouble_at, trouble_note, settled_at, cancel_asked_at, cancel_reason, cancel_refused_at) ON store_requests TO bantu_app;
CREATE INDEX store_requests_person_idx ON store_requests (tenant_id, business_id, phone_key);

ALTER TABLE orders ADD COLUMN deposit_due rupiah NOT NULL DEFAULT 0 CHECK (deposit_due >= 0);
GRANT UPDATE (deposit_due) ON orders TO bantu_app;

-- Tahap yang dimajukan pembeli atau dihitung sendiri tidak punya karyawan yang menekan.
ALTER TABLE order_stages ALTER COLUMN actor_id DROP NOT NULL,
  ADD COLUMN by_whom text CHECK (by_whom IN ('buyer', 'auto')),
  ADD CONSTRAINT order_stages_actor_check CHECK ((actor_id IS NULL) <> (by_whom IS NULL));

-- Nomor yang diblokir satu toko. Cuma sidik nomornya, dan tidak pernah berlaku di toko lain.
CREATE TABLE store_blocks (
  tenant_id uuid NOT NULL,
  business_id uuid NOT NULL,
  phone_key bytea NOT NULL CHECK (octet_length(phone_key) = 32),
  blocked_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, business_id, phone_key),
  FOREIGN KEY (tenant_id, business_id) REFERENCES stores (tenant_id, business_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, blocked_by) REFERENCES memberships (tenant_id, id)
);
ALTER TABLE store_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_blocks FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON store_blocks USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, DELETE ON store_blocks TO bantu_app;

-- Pesanan toko yang sudah diterima dan masih jalan, dengan jam masuk tahapnya dan apa yang perlu dicek orang.
CREATE VIEW store_open_orders WITH (security_invoker = true) AS
SELECT r.tenant_id, r.business_id, r.outlet_id, r.id AS request_id, r.order_id, r.decided_by, r.receive, o.stage, (o.paid >= o.total)::boolean AS paid, r.trouble_at,
  greatest(t.at, r.settled_at)::timestamptz AS since,
  (CASE WHEN r.cancel_asked_at IS NOT NULL AND r.cancel_refused_at IS NULL THEN 'cancel'
    WHEN r.trouble_at IS NOT NULL THEN 'trouble'
    WHEN o.stage = 'Diterima' AND o.paid < o.total THEN 'arrived'
    WHEN o.stage = 'Pesanan masuk' AND o.paid < o.total AND r.decided_at < now() - interval '24 hours' THEN 'unpaid'
    WHEN o.stage = 'Siap diambil' AND t.at < now() - interval '3 days' THEN 'waiting'
  END)::text AS need
FROM store_requests r JOIN orders o ON o.tenant_id = r.tenant_id AND o.id = r.order_id
JOIN LATERAL (SELECT max(s.created_at)::timestamptz AS at FROM order_stages s WHERE s.tenant_id = o.tenant_id AND s.order_id = o.id AND s.stage = o.stage) t ON true
WHERE r.status = 'accepted' AND o.closed_at IS NULL AND o.cancelled_at IS NULL AND o.deleted_at IS NULL;
GRANT SELECT ON store_open_orders TO bantu_app;

-- Aktivitas biasa dibuang sesudah 60 hari. Yang soal uang, stok, harga, dan akses tidak ada di daftar ini, jadi tidak pernah ikut.
-- +goose StatementBegin
CREATE FUNCTION forget_activity(p_tenant uuid) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
DECLARE n bigint;
BEGIN
  IF p_tenant IS DISTINCT FROM app_tenant() THEN
    RETURN 0;
  END IF;
  DELETE FROM audit_events WHERE tenant_id = p_tenant AND occurred_at < now() - interval '60 days' AND action IN
    ('product.code', 'logo.set', 'logo.drop', 'table.open', 'table.close', 'table.codes', 'store.create', 'store.open', 'store.publish', 'store.address', 'store.track', 'booking.link', 'booking.open_day', 'booking.close_day', 'class.save');
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION forget_activity(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION forget_activity(uuid) TO bantu_app;

-- +goose Down
DROP FUNCTION forget_activity(uuid);
DROP VIEW store_open_orders;
DROP TABLE store_blocks;
DELETE FROM order_stages WHERE actor_id IS NULL;
ALTER TABLE order_stages DROP CONSTRAINT order_stages_actor_check, DROP COLUMN by_whom, ALTER COLUMN actor_id SET NOT NULL;
ALTER TABLE orders DROP COLUMN deposit_due;
DROP INDEX store_requests_person_idx;
ALTER TABLE store_requests DROP COLUMN trouble_at, DROP COLUMN trouble_note, DROP COLUMN settled_at, DROP COLUMN cancel_asked_at, DROP COLUMN cancel_reason, DROP COLUMN cancel_refused_at, DROP COLUMN deposit;
