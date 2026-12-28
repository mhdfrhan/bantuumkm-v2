-- Menutup akun dan usaha. Data pribadinya dihapus sesudah 30 hari, catatan uangnya tinggal angka.
-- +goose Up
ALTER TABLE tenants ADD COLUMN closing_at timestamptz, ADD COLUMN closing_by uuid REFERENCES identity.users (id), ADD COLUMN erased_at timestamptz,
  ADD CHECK ((closing_at IS NULL) = (closing_by IS NULL)), ADD CHECK (erased_at IS NULL OR closing_at IS NOT NULL);
GRANT UPDATE (closing_at, closing_by) ON tenants TO bantu_app;
ALTER TABLE identity.users DROP CONSTRAINT users_status_check, ADD CONSTRAINT users_status_check CHECK (status IN ('active', 'blocked', 'closed'));

-- +goose StatementBegin
CREATE FUNCTION guard_closing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.erased_at IS NOT NULL THEN RAISE EXCEPTION 'usaha ini sudah dihapus' USING ERRCODE = '42501'; END IF;
  -- Yang menutup tidak bisa memendekkan masa berubah pikirannya, juga kalau servernya salah hitung.
  IF NEW.closing_at IS DISTINCT FROM OLD.closing_at AND NEW.closing_at IS NOT NULL AND (OLD.closing_at IS NOT NULL OR NEW.closing_at < now() + interval '30 days' - interval '1 minute') THEN
    RAISE EXCEPTION 'masa berubah pikiran tiga puluh hari' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER guard_closing BEFORE UPDATE ON tenants FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION guard_closing();

-- Penjaga ini menahan semua perubahan, termasuk menghapus nama orang. Pengecualiannya cuma jalan di dalam erase_tenant, karena server tidak pernah memakai akun bantu_migrator.
DROP TRIGGER guard_owner ON memberships;
CREATE TRIGGER guard_owner BEFORE UPDATE ON memberships FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION guard_owner_membership();
DROP TRIGGER guard_closed ON cash_shifts;
CREATE TRIGGER guard_closed BEFORE UPDATE ON cash_shifts FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION guard_closed_shift();
DROP TRIGGER guard_decided ON offline_sales;
CREATE TRIGGER guard_decided BEFORE UPDATE ON offline_sales FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION guard_offline_sale();
DROP TRIGGER guard_refund_request ON refund_requests;
CREATE TRIGGER guard_refund_request BEFORE INSERT OR UPDATE ON refund_requests FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION guard_refund_request();
DROP TRIGGER guard_withdrawal ON withdrawals;
CREATE TRIGGER guard_withdrawal BEFORE INSERT OR UPDATE ON withdrawals FOR EACH ROW WHEN (current_user <> 'bantu_migrator') EXECUTE FUNCTION guard_withdrawal();

-- close_account cuma bisa menutup akun orang yang sedang masuk. Nomornya lepas, jadi bisa dipakai daftar lagi.
-- +goose StatementBegin
CREATE FUNCTION identity.close_account() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  me uuid := nullif(current_setting('app.user_id', true), '')::uuid;
  was text := coalesce(current_setting('app.tenant_id', true), '');
  places uuid[];
  t uuid;
BEGIN
  PERFORM 1 FROM identity.users WHERE id = me AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM set_config('app.tenant_id', '', true);
  SELECT coalesce(array_agg(tenant_id), '{}') INTO places FROM public.memberships WHERE user_id = me AND status <> 'revoked';
  FOREACH t IN ARRAY places LOOP
    PERFORM set_config('app.tenant_id', t::text, true);
    IF EXISTS (SELECT 1 FROM public.memberships m JOIN public.role_assignments a ON a.tenant_id = m.tenant_id AND a.membership_id = m.id JOIN public.roles r ON r.tenant_id = a.tenant_id AND r.id = a.role_id
      WHERE m.tenant_id = t AND m.user_id = me AND r.is_owner) THEN
      RAISE EXCEPTION 'usahanya belum ditutup' USING ERRCODE = '42501';
    END IF;
    INSERT INTO public.audit_events (tenant_id, actor_user_id, action, object_id, changes, request_id)
      SELECT t, me, 'staff.left', m.id, '{}', '' FROM public.memberships m WHERE m.tenant_id = t AND m.user_id = me;
    UPDATE public.memberships SET status = 'inactive', access_version = access_version + 1, version = version + 1 WHERE tenant_id = t AND user_id = me AND status = 'active';
  END LOOP;
  PERFORM set_config('app.tenant_id', was, true);
  UPDATE identity.sessions SET revoked_at = now() WHERE user_id = me AND revoked_at IS NULL;
  DELETE FROM identity.push_outbox WHERE user_id = me;
  DELETE FROM identity.push_devices WHERE user_id = me;
  DELETE FROM identity.app_sessions WHERE user_id = me;
  DELETE FROM identity.app_keys WHERE user_id = me;
  DELETE FROM identity.known_devices WHERE user_id = me;
  DELETE FROM identity.backup_codes WHERE user_id = me;
  DELETE FROM identity.factors WHERE user_id = me;
  DELETE FROM identity.email_codes WHERE user_id = me;
  DELETE FROM identity.signups WHERE user_id = me;
  INSERT INTO identity.security_events (user_id, event, request_id) VALUES (me, 'account_closed', '');
  -- Kode negara 999 tidak pernah dipakai, jadi nomor ini tidak mungkin punya orang.
  UPDATE identity.users SET phone_e164 = '+999' || lpad(floor(random() * 1e12)::bigint::text, 12, '0'), phone_verified_at = NULL, display_name = 'Akun ditutup', password_hash = '!', email = NULL, email_verified_at = NULL, status = 'closed' WHERE id = me;
  RETURN true;
END $$;
-- +goose StatementEnd

-- erase_tenant cuma menghapus yang 30 harinya sudah lewat, siapa pun yang memanggil.
-- +goose StatementBegin
CREATE FUNCTION erase_tenant(p uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog, pg_temp AS $$
DECLARE
  was_tenant text := coalesce(current_setting('app.tenant_id', true), '');
  was_user text := coalesce(current_setting('app.user_id', true), '');
  boss uuid;
  x text;
BEGIN
  PERFORM set_config('app.tenant_id', p::text, true);
  SELECT closing_by INTO boss FROM tenants WHERE id = p AND erased_at IS NULL AND closing_at <= now() FOR UPDATE;
  IF NOT FOUND THEN PERFORM set_config('app.tenant_id', was_tenant, true); RETURN false; END IF;

  FOREACH x IN ARRAY ARRAY['identity.receipt_links', 'identity.table_links', 'identity.booking_links', 'identity.screen_keys', 'identity.invitations', 'identity.push_outbox', 'identity.sweeps',
    'attendance_photos', 'attendance_fixes', 'business_logos', 'held_carts', 'booking_requests', 'table_request_lines', 'table_requests', 'notification_recipients', 'notifications', 'notification_settings', 'notification_told',
    'idempotency_keys', 'payout_accounts', 'room_trash'] LOOP
    EXECUTE format('DELETE FROM %s WHERE tenant_id = $1', x) USING p;
  END LOOP;
  -- Jenis usaha punya ruang datanya sendiri, dan belum tentu semuanya terpasang.
  FOREACH x IN ARRAY ARRAY['industry_digital.fulfilments SET reference = NULL', 'industry_project.offers SET scope = ''''', 'industry_rental.handovers SET reason = NULL',
    'industry_repair.estimates SET approved_through = NULL', 'industry_wholesale.receipts SET reason = ''-''',
    'bill_plans SET title = ''Langganan'', status = ''ended''', 'carries SET note = ''''', 'carry_checks SET reason = ''''', 'orders SET materials = ''[]'''] LOOP
    IF to_regclass(split_part(x, ' ', 1)) IS NOT NULL THEN EXECUTE format('UPDATE %s WHERE tenant_id = $1', x) USING p; END IF;
  END LOOP;

  UPDATE customers SET name = 'Pelanggan', sealed_contact = NULL, note = '' WHERE tenant_id = p;
  UPDATE suppliers SET name = 'Pemasok', phone_e164 = NULL, note = '' WHERE tenant_id = p;
  UPDATE attendance_members SET pin_hash = NULL WHERE tenant_id = p;
  UPDATE attendance_records SET reason = '', no_photo_in = NULL, no_photo_out = NULL WHERE tenant_id = p;
  UPDATE sales SET summary = '', details = '{}', serials = '{}', note = NULL WHERE tenant_id = p;
  UPDATE sale_lines SET reason = NULL, note = NULL WHERE tenant_id = p;
  UPDATE orders SET title = 'Kerjaan', customer_name = CASE WHEN customer_name IS NOT NULL THEN 'Pelanggan' END, details = '{}', sealed_details = NULL,
    approval_reason = CASE WHEN approval_reason IS NOT NULL THEN '-' END, cancel_reason = CASE WHEN cancel_reason IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE order_lines SET reason = NULL, note = NULL WHERE tenant_id = p;
  UPDATE order_documents SET sealed_content = NULL WHERE tenant_id = p;
  UPDATE document_settings SET terms = '', signer = '' WHERE tenant_id = p;
  UPDATE booking_settings SET terms = '' WHERE tenant_id = p;
  UPDATE offline_sales SET content = '{}', summary = '', held_reason = CASE WHEN held_reason IS NOT NULL THEN '-' END, decision_note = CASE WHEN decision_note IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE return_requests SET request = '{}', reason = '-', decision_note = CASE WHEN decision_note IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE cash_shifts SET reason = CASE WHEN reason IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE cash_movements SET reason = '' WHERE tenant_id = p;
  UPDATE expenses SET description = 'Pengeluaran', cancel_reason = CASE WHEN cancel_reason IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE recurring_costs SET description = 'Pengeluaran' WHERE tenant_id = p;
  UPDATE purchase_requests SET note = '', decision_note = CASE WHEN decision_note IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE purchase_returns SET reason = '-' WHERE tenant_id = p;
  UPDATE stock_transfers SET note = '', difference = CASE WHEN difference IS NOT NULL THEN '-' END WHERE tenant_id = p;
  UPDATE stock_movements SET reason = '' WHERE tenant_id = p;
  UPDATE hardware_orders SET sealed_address = '', note = '', checks = '[]' WHERE tenant_id = p;
  UPDATE hardware_claims SET problem = 'Datanya udah dihapus', answer = '', again_note = '' WHERE tenant_id = p;
  UPDATE setup_sessions SET note = '' WHERE tenant_id = p;
  UPDATE custom_offers SET note = '', flow = '', news = '' WHERE tenant_id = p;
  UPDATE template_requests SET suggested_name = '-', story = '', answer = '' WHERE tenant_id = p;
  UPDATE support_tickets SET title = '-' WHERE tenant_id = p;
  UPDATE support_messages SET body = '-', author_name = CASE WHEN sender = 'customer' THEN 'Pelanggan' ELSE author_name END WHERE tenant_id = p;
  UPDATE refund_requests SET story = '', answer = '', again_note = '', sent_to = '', summary = NULL WHERE tenant_id = p;
  UPDATE withdrawals SET sealed = '', answer = '' WHERE tenant_id = p;
  UPDATE outlet_devices SET name = 'Perangkat', removed_at = coalesce(removed_at, now()) WHERE tenant_id = p;
  UPDATE kitchen_screens SET name = 'Layar', removed_at = coalesce(removed_at, now()) WHERE tenant_id = p;
  UPDATE audit_events SET changes = '{}' WHERE tenant_id = p;
  UPDATE outlets SET name = 'Cabang' WHERE tenant_id = p;
  UPDATE businesses SET name = 'Usaha yang udah ditutup', receipt_address = '', receipt_phone = '', receipt_footer = '', receipt_design = 'standard', receipt_identity = '{"shape": "soft"}' WHERE tenant_id = p;
  UPDATE memberships SET status = 'revoked', display_name = 'Karyawan', title = '', phone_e164 = NULL, deleted_at = coalesce(deleted_at, now()), purged_at = now(), access_version = access_version + 1, version = version + 1 WHERE tenant_id = p;
  UPDATE tenants SET name = 'Usaha yang udah ditutup', status = 'closed', erased_at = now() WHERE id = p;
  UPDATE backoffice.log SET before = NULL, after = NULL, can_undo = false, body = 'Usaha yang udah ditutup' WHERE item = p::text;
  INSERT INTO backoffice.tenant_notes (tenant_id, removed_at) VALUES (p, now()) ON CONFLICT (tenant_id) DO UPDATE SET note = '', removed_at = coalesce(backoffice.tenant_notes.removed_at, now());

  -- Akun pemiliknya ikut ditutup, kecuali masih bekerja di usaha lain.
  PERFORM set_config('app.user_id', boss::text, true), set_config('app.tenant_id', '', true);
  IF NOT EXISTS (SELECT 1 FROM memberships WHERE user_id = boss AND status = 'active') THEN PERFORM identity.close_account(); END IF;
  PERFORM set_config('app.user_id', was_user, true), set_config('app.tenant_id', was_tenant, true);
  RETURN true;
END $$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION identity.close_account(), erase_tenant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION identity.close_account(), erase_tenant(uuid) TO bantu_app;

-- +goose Down
DROP FUNCTION erase_tenant(uuid), identity.close_account();
DROP TRIGGER guard_withdrawal ON withdrawals;
CREATE TRIGGER guard_withdrawal BEFORE INSERT OR UPDATE ON withdrawals FOR EACH ROW EXECUTE FUNCTION guard_withdrawal();
DROP TRIGGER guard_refund_request ON refund_requests;
CREATE TRIGGER guard_refund_request BEFORE INSERT OR UPDATE ON refund_requests FOR EACH ROW EXECUTE FUNCTION guard_refund_request();
DROP TRIGGER guard_decided ON offline_sales;
CREATE TRIGGER guard_decided BEFORE UPDATE ON offline_sales FOR EACH ROW EXECUTE FUNCTION guard_offline_sale();
DROP TRIGGER guard_closed ON cash_shifts;
CREATE TRIGGER guard_closed BEFORE UPDATE ON cash_shifts FOR EACH ROW EXECUTE FUNCTION guard_closed_shift();
DROP TRIGGER guard_owner ON memberships;
CREATE TRIGGER guard_owner BEFORE UPDATE ON memberships FOR EACH ROW EXECUTE FUNCTION guard_owner_membership();
DROP TRIGGER guard_closing ON tenants;
DROP FUNCTION guard_closing();
ALTER TABLE identity.users DROP CONSTRAINT users_status_check, ADD CONSTRAINT users_status_check CHECK (status IN ('active', 'blocked'));
ALTER TABLE tenants DROP COLUMN erased_at, DROP COLUMN closing_by, DROP COLUMN closing_at;
