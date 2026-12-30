-- +goose Up
-- Nomor WA buat obrolan, terpisah dari nomor kode. Kalau nomor ini diblokir, lupa kata sandi tetap jalan.
CREATE TABLE identity.chat_channel (
  only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one),
  enabled boolean NOT NULL DEFAULT false,
  link text NOT NULL DEFAULT 'empty' CHECK (link IN ('empty', 'up', 'down')),
  phone_e164 text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  link_at timestamptz NOT NULL DEFAULT now(),
  stop_reason text CHECK (stop_reason IN ('ban', 'limited', 'logged_out', 'replaced', 'refused')),
  stopped_at timestamptz,
  stop_until timestamptz,
  CHECK ((link = 'empty') = (phone_e164 IS NULL)),
  CHECK (NOT enabled OR (stop_reason IS NULL AND link <> 'empty')),
  CHECK ((stop_reason IS NULL) = (stopped_at IS NULL))
);
INSERT INTO identity.chat_channel DEFAULT VALUES;
CREATE TRIGGER guard_chat_channel BEFORE UPDATE ON identity.chat_channel FOR EACH ROW EXECUTE FUNCTION identity.guard_wa_channel();
ALTER TABLE identity.chat_channel ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.chat_channel FORCE ROW LEVEL SECURITY;
CREATE POLICY servers ON identity.chat_channel TO bantu_app, bantu_admin USING (true) WITH CHECK (true);
GRANT SELECT, UPDATE ON identity.chat_channel TO bantu_app, bantu_admin;

-- Yang pernah ngobrol, disimpan sebagai sidik. Nomor dan isi chatnya tidak ada di sini.
CREATE TABLE identity.chat_people (
  person bytea PRIMARY KEY CHECK (octet_length(person) = 32),
  greeted_at timestamptz,
  quiet_until timestamptz,
  seen_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE identity.chat_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.chat_people FORCE ROW LEVEL SECURITY;
CREATE POLICY servers ON identity.chat_people TO bantu_app, bantu_admin USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE ON identity.chat_people TO bantu_app;
GRANT SELECT (seen_at), DELETE ON identity.chat_people TO bantu_admin;

-- Pertanyaan yang belum terjawab, sudah disamarkan. Nomornya cuma ada kalau orangnya minta dibalas tim.
CREATE TABLE identity.chat_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 500),
  reason text NOT NULL CHECK (reason IN ('asked', 'unknown', 'ai_down')),
  phone_e164 text CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  done_at timestamptz,
  CHECK (phone_e164 IS NULL OR (reason = 'asked' AND done_at IS NULL))
);
CREATE INDEX chat_questions_open_idx ON identity.chat_questions (created_at DESC) WHERE done_at IS NULL;
ALTER TABLE identity.chat_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.chat_questions FORCE ROW LEVEL SECURITY;
CREATE POLICY ask ON identity.chat_questions FOR INSERT TO bantu_app WITH CHECK (done_at IS NULL);
CREATE POLICY team ON identity.chat_questions TO bantu_admin USING (true) WITH CHECK (true);
GRANT INSERT (question, reason, phone_e164) ON identity.chat_questions TO bantu_app;
GRANT SELECT, UPDATE (done_at, phone_e164), DELETE ON identity.chat_questions TO bantu_admin;

ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter', 'store_order', 'store_chat', 'store_report', 'wa_request', 'wa_reply', 'wa_day', 'chat_reply', 'chat_day'));

-- Percobaan yang dibalas nomor obrolan langsung ditutup, supaya tidak tertukar dengan percobaan nomor kode.
GRANT SELECT (closed_at) ON identity.wa_codes TO bantu_admin;

-- +goose Down
REVOKE SELECT (closed_at) ON identity.wa_codes FROM bantu_admin;
DELETE FROM identity.login_attempts WHERE purpose IN ('chat_reply', 'chat_day');
ALTER TABLE identity.login_attempts DROP CONSTRAINT login_attempts_purpose_check,
  ADD CONSTRAINT login_attempts_purpose_check CHECK (purpose IN ('login', 'signup', 'mfa', 'email_code', 'reset_password', 'invitation', 'attendance_pin', 'screen_ask', 'screen_code', 'table_order', 'booking', 'app_pin', 'app_key', 'letter', 'store_order', 'store_chat', 'store_report', 'wa_request', 'wa_reply', 'wa_day'));
DROP TABLE identity.chat_questions, identity.chat_people, identity.chat_channel;
