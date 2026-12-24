-- +goose Up
CREATE SCHEMA industry_retail;
GRANT USAGE ON SCHEMA industry_retail TO bantu_industry_retail;

-- +goose Down
DROP SCHEMA industry_retail;
