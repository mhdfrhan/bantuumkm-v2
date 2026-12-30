-- +goose Up
-- Surat yang lewat masanya tidak dikirim lagi, karena kode di dalamnya sudah mati. Surat lama ikut dianggap lewat sehari sesudah dibuat.
ALTER TABLE identity.mail_outbox
  ADD COLUMN expires_at timestamptz NOT NULL DEFAULT now() + interval '1 day',
  ADD COLUMN next_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN failed_at timestamptz,
  ADD CONSTRAINT mail_outbox_one_end CHECK (sent_at IS NULL OR failed_at IS NULL);
UPDATE identity.mail_outbox SET expires_at = created_at + interval '1 day';
CREATE INDEX mail_outbox_waiting_idx ON identity.mail_outbox (next_at) WHERE sent_at IS NULL AND failed_at IS NULL;
-- Server pelanggan tetap tidak bisa membaca antreannya. Yang bisa diambil cuma surat yang sudah gilirannya, lewat dua pintu ini.
-- +goose StatementBegin
CREATE FUNCTION identity.claim_mail(most integer) RETURNS TABLE (letter bigint, body bytea) LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  -- Yang diambil langsung mundur semenit, jadi server yang mati di tengah tidak membuat suratnya hilang, dan dua server tidak mengirim surat yang sama.
  UPDATE identity.mail_outbox SET next_at = now() + interval '1 minute' WHERE id IN (
    SELECT m.id FROM identity.mail_outbox m WHERE m.sent_at IS NULL AND m.failed_at IS NULL AND m.next_at <= now() AND m.expires_at > now()
    ORDER BY m.next_at LIMIT least(most, 10) FOR UPDATE SKIP LOCKED
  ) RETURNING id, sealed_message;
$$;
-- Isinya dibuang begitu selesai, karena bisa memuat kode dan alamat orang.
CREATE FUNCTION identity.settle_mail(letter bigint, sent boolean) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  UPDATE identity.mail_outbox SET sent_at = CASE WHEN sent THEN now() END, failed_at = CASE WHEN NOT sent THEN now() END, sealed_message = ''
  WHERE id = letter AND sent_at IS NULL AND failed_at IS NULL;
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION identity.claim_mail(integer), identity.settle_mail(bigint, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION identity.claim_mail(integer), identity.settle_mail(bigint, boolean) TO bantu_app;
GRANT SELECT (expires_at, failed_at) ON identity.mail_outbox TO bantu_admin;

-- +goose Down
DROP FUNCTION identity.claim_mail(integer), identity.settle_mail(bigint, boolean);
REVOKE SELECT (expires_at, failed_at) ON identity.mail_outbox FROM bantu_admin;
DROP INDEX identity.mail_outbox_waiting_idx;
ALTER TABLE identity.mail_outbox DROP CONSTRAINT mail_outbox_one_end, DROP COLUMN expires_at, DROP COLUMN next_at, DROP COLUMN failed_at;
