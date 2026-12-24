-- +goose Up
CREATE SCHEMA industry_fnb;
GRANT USAGE ON SCHEMA industry_fnb TO bantu_industry_fnb;

-- +goose Down
DROP SCHEMA industry_fnb;
