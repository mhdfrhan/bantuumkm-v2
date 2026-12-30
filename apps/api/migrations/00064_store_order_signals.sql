-- +goose Up
-- Halaman pesanan pembeli berubah seketika. Tandanya cuma nomor acak pesanan itu, jadi pembeli lain tidak ikut tahu ada yang berubah.
-- +goose StatementBegin
CREATE FUNCTION tell_buyer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE x record;
BEGIN
  IF TG_TABLE_NAME = 'store_requests' THEN
    PERFORM pg_notify('outlet_changes', NEW.tenant_id || '|' || NEW.outlet_id || '|pesan:' || NEW.id);
    RETURN NULL;
  END IF;
  SELECT r.id, r.outlet_id INTO x FROM store_requests r WHERE r.tenant_id = NEW.tenant_id AND r.order_id = NEW.id;
  IF FOUND THEN
    PERFORM pg_notify('outlet_changes', NEW.tenant_id || '|' || x.outlet_id || '|pesan:' || x.id);
  END IF;
  RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER tell_buyer AFTER UPDATE ON store_requests FOR EACH ROW EXECUTE FUNCTION tell_buyer();
CREATE TRIGGER tell_buyer AFTER UPDATE ON orders FOR EACH ROW
  WHEN (OLD.stage IS DISTINCT FROM NEW.stage OR OLD.paid IS DISTINCT FROM NEW.paid OR OLD.cancelled_at IS DISTINCT FROM NEW.cancelled_at OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at) EXECUTE FUNCTION tell_buyer();

-- +goose Down
DROP TRIGGER tell_buyer ON orders;
DROP TRIGGER tell_buyer ON store_requests;
DROP FUNCTION tell_buyer();
