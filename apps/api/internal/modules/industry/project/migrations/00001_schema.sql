-- +goose Up
CREATE SCHEMA industry_project;
GRANT USAGE ON SCHEMA industry_project TO bantu_industry_project;

-- +goose Down
DROP SCHEMA industry_project;
