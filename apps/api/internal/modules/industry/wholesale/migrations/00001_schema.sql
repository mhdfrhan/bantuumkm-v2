-- +goose Up
CREATE SCHEMA industry_wholesale;
GRANT USAGE ON SCHEMA industry_wholesale TO bantu_industry_wholesale;

-- +goose Down
DROP SCHEMA industry_wholesale;
