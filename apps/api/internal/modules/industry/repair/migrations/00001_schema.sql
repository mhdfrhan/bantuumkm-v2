-- +goose Up
CREATE SCHEMA industry_repair;
GRANT USAGE ON SCHEMA industry_repair TO bantu_industry_repair;

-- +goose Down
DROP SCHEMA industry_repair;
