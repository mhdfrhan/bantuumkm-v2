-- +goose Up
CREATE SCHEMA industry_work;
GRANT USAGE ON SCHEMA industry_work TO bantu_industry_work;

-- +goose Down
DROP SCHEMA industry_work;
