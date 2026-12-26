-- +goose Up
-- Jatah AI yang gagal dijawab dikembalikan, jadi hitungan satu hari boleh balik ke nol.
ALTER TABLE ai_usage DROP CONSTRAINT ai_usage_count_check, ADD CONSTRAINT ai_usage_count_check CHECK (used >= 0 AND asked >= 0);

-- +goose Down
DELETE FROM ai_usage WHERE used + asked = 0;
ALTER TABLE ai_usage DROP CONSTRAINT ai_usage_count_check, ADD CONSTRAINT ai_usage_count_check CHECK (used >= 0 AND asked >= 0 AND used + asked > 0);
