-- +goose Up
CREATE SCHEMA industry_rental;
GRANT USAGE ON SCHEMA industry_rental TO bantu_industry_rental;

-- +goose Down
DROP SCHEMA industry_rental;
