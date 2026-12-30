-- +goose Up
-- Orang boleh menghapus notifikasinya sendiri. Punya orang lain di kejadian yang sama tidak ikut hilang.
-- Kalau tidak ada lagi yang menyimpannya, isinya dikosongkan. Yang tersisa cuma nomor kejadiannya, supaya kabar yang sama tidak lahir lagi, dan itu ikut terbuang 60 hari kemudian.
-- Fungsi di bawah harus tahu masih ada orang lain yang menyimpannya. Di luar fungsi itu, orang tetap cuma melihat punyanya sendiri.
ALTER POLICY own_rows ON notification_recipients USING (user_id = app_user() OR current_user = 'bantu_migrator');
-- +goose StatementBegin
CREATE FUNCTION drop_my_notifications(p_business uuid, p_ids uuid[], p_read boolean) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
DECLARE
  me uuid := app_user();
  here uuid := app_tenant();
  gone uuid[];
BEGIN
  IF me IS NULL OR here IS NULL THEN
    RETURN 0;
  END IF;
  WITH x AS (
    DELETE FROM notification_recipients r USING notifications n
    WHERE n.tenant_id = here AND n.id = r.notification_id AND r.tenant_id = here AND r.user_id = me
      AND (n.business_id IS NULL OR n.business_id = p_business) AND (n.id = ANY(p_ids) OR (p_read AND r.read_at IS NOT NULL))
    RETURNING r.notification_id
  ) SELECT coalesce(array_agg(notification_id), '{}') INTO gone FROM x;
  DELETE FROM identity.push_outbox o WHERE o.tenant_id = here AND o.user_id = me AND o.notification_id = ANY(gone) AND o.state = 'waiting';
  UPDATE notifications n SET title = 'Dihapus', summary = '', details = '[]' WHERE n.tenant_id = here AND n.id = ANY(gone)
    AND NOT EXISTS (SELECT 1 FROM notification_recipients r WHERE r.tenant_id = here AND r.notification_id = n.id);
  RETURN cardinality(gone);
END $$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION drop_my_notifications(uuid, uuid[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION drop_my_notifications(uuid, uuid[], boolean) TO bantu_app;

-- Catatan keamanan akun dan perawatan server dibuang sendiri sesudah 60 hari.
CREATE INDEX security_events_age_idx ON identity.security_events (occurred_at);
GRANT SELECT (occurred_at), DELETE ON identity.security_events TO bantu_admin;
GRANT DELETE ON backoffice.upkeep TO bantu_admin;

-- +goose Down
REVOKE DELETE ON backoffice.upkeep FROM bantu_admin;
REVOKE SELECT (occurred_at), DELETE ON identity.security_events FROM bantu_admin;
DROP INDEX identity.security_events_age_idx;
DROP FUNCTION drop_my_notifications(uuid, uuid[], boolean);
ALTER POLICY own_rows ON notification_recipients USING (user_id = app_user());
