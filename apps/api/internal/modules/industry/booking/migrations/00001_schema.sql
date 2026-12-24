-- +goose Up
CREATE SCHEMA industry_booking;
GRANT USAGE ON SCHEMA industry_booking TO bantu_industry_booking;

-- +goose Down
DROP SCHEMA industry_booking;
