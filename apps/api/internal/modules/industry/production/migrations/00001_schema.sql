-- +goose Up
CREATE SCHEMA industry_production;
GRANT USAGE ON SCHEMA industry_production TO bantu_industry_production;

-- +goose Down
DROP SCHEMA industry_production;
