-- Tanda buat layar yang lagi terbuka. Isinya cuma cabang dan bagian yang berubah, tanpa isi pesanannya. PostgreSQL mengirimnya sesudah transaksinya jadi, dan menggabung yang sama.
-- +goose Up
-- +goose StatementBegin
CREATE FUNCTION tell_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('outlet_changes', NEW.tenant_id || '|' || NEW.outlet_id || '|' || CASE TG_ARGV[0] WHEN 'order' THEN to_jsonb(NEW) ->> 'module' ELSE TG_ARGV[0] END);
  RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER tell_change AFTER INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION tell_change('order');
CREATE TRIGGER tell_change AFTER INSERT OR UPDATE ON table_requests FOR EACH ROW EXECUTE FUNCTION tell_change('meja');
CREATE TRIGGER tell_change AFTER INSERT OR UPDATE ON booking_requests FOR EACH ROW EXECUTE FUNCTION tell_change('booking');
-- Tablet yang dicopot harus langsung kosong. Catatan kapan terakhir dilihat tidak ikut memberi tanda.
CREATE TRIGGER tell_change AFTER UPDATE OF removed_at ON kitchen_screens FOR EACH ROW EXECUTE FUNCTION tell_change('dapur');

-- +goose Down
DROP TRIGGER tell_change ON kitchen_screens;
DROP TRIGGER tell_change ON booking_requests;
DROP TRIGGER tell_change ON table_requests;
DROP TRIGGER tell_change ON orders;
DROP FUNCTION tell_change();
