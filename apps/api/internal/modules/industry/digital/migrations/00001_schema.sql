-- +goose Up
CREATE SCHEMA industry_digital;
GRANT USAGE ON SCHEMA industry_digital TO bantu_industry_digital;

-- +goose Down
DROP SCHEMA industry_digital;
