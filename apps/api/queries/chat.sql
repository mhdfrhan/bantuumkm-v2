-- name: ReadChat :one
SELECT * FROM identity.chat_channel;

-- name: LinkChat :exec
-- Nomor yang tiba-tiba berganti mematikan jawabannya sampai dinyalakan lagi dari admin.
UPDATE identity.chat_channel SET link = sqlc.arg(link)::text, phone_e164 = sqlc.narg(phone)::text, link_at = CASE WHEN link = sqlc.arg(link)::text THEN link_at ELSE now() END,
  enabled = enabled AND phone_e164 IS NOT DISTINCT FROM sqlc.narg(phone)::text,
  stop_reason = CASE WHEN enabled AND phone_e164 IS DISTINCT FROM sqlc.narg(phone)::text THEN CASE WHEN sqlc.narg(phone)::text IS NULL THEN 'logged_out' ELSE 'replaced' END ELSE stop_reason END,
  stopped_at = CASE WHEN enabled AND phone_e164 IS DISTINCT FROM sqlc.narg(phone)::text THEN now() ELSE stopped_at END
WHERE link <> sqlc.arg(link)::text OR phone_e164 IS DISTINCT FROM sqlc.narg(phone)::text;

-- name: ChatDown :exec
UPDATE identity.chat_channel SET link = 'down', link_at = now() WHERE link = 'up';

-- name: StopChat :exec
UPDATE identity.chat_channel SET enabled = false, stop_reason = sqlc.arg(reason)::text, stopped_at = now(), stop_until = sqlc.narg(until);

-- name: SwitchChat :execrows
UPDATE identity.chat_channel SET enabled = sqlc.arg(enabled)::boolean, stop_reason = NULL, stopped_at = NULL, stop_until = NULL WHERE NOT sqlc.arg(enabled)::boolean OR link = 'up';

-- name: UnlinkChat :exec
UPDATE identity.chat_channel SET enabled = false, link = 'empty', phone_e164 = NULL, link_at = now(), stop_reason = NULL, stopped_at = NULL, stop_until = NULL;

-- name: ChatDay :one
SELECT count(*) AS used, coalesce(max(attempted_at), 'epoch')::timestamptz AS last_at FROM identity.login_attempts WHERE purpose = 'chat_day' AND attempted_at > now() - interval '1 day';

-- name: ReadPerson :one
SELECT * FROM identity.chat_people WHERE person = $1;

-- name: GreetPerson :exec
INSERT INTO identity.chat_people (person, greeted_at) VALUES ($1, now()) ON CONFLICT (person) DO UPDATE SET greeted_at = now(), seen_at = now();

-- name: QuietPerson :exec
-- Selama tim yang membalas, AI diam buat orang ini.
INSERT INTO identity.chat_people (person, quiet_until) VALUES ($1, now() + interval '12 hours') ON CONFLICT (person) DO UPDATE SET quiet_until = now() + interval '12 hours', seen_at = now();

-- name: InsertQuestion :exec
INSERT INTO identity.chat_questions (question, reason, phone_e164) VALUES ($1, $2, $3);

-- name: ListQuestions :many
SELECT * FROM identity.chat_questions WHERE done_at IS NULL ORDER BY phone_e164 IS NULL, created_at DESC LIMIT 200;

-- name: CountQuestions :one
SELECT count(*) FILTER (WHERE phone_e164 IS NOT NULL) AS waiting, count(*) FILTER (WHERE reason <> 'asked') AS open FROM identity.chat_questions WHERE done_at IS NULL;

-- name: SettleQuestion :execrows
-- Nomornya langsung dibuang begitu urusannya selesai.
UPDATE identity.chat_questions SET done_at = now(), phone_e164 = NULL WHERE id = $1 AND done_at IS NULL;

-- name: SweepChat :execrows
WITH people AS (DELETE FROM identity.chat_people WHERE chat_people.seen_at < now() - interval '30 days')
DELETE FROM identity.chat_questions WHERE chat_questions.phone_e164 IS NULL AND chat_questions.created_at < now() - interval '30 days';

-- name: LastChatTest :one
-- Percobaan yang dibalas nomor obrolan langsung ditutup, jadi tidak tertukar dengan percobaan nomor kode.
SELECT coalesce(max(replied_at), 'epoch')::timestamptz AS at FROM identity.wa_codes WHERE purpose = 'test' AND closed_at IS NOT NULL;
