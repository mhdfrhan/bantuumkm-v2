-- +goose Up
-- Tim cuma melihat berapa yang macet, bukan kabarnya buat siapa atau isinya apa.
GRANT SELECT (state, why, attempts, created_at, done_at) ON identity.push_outbox TO bantu_admin;

-- +goose Down
REVOKE SELECT (state, why, attempts, created_at, done_at) ON identity.push_outbox FROM bantu_admin;
