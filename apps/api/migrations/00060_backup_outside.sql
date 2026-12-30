-- +goose Up
-- Cadangan yang sudah terbukti ada di luar server. outside_at cuma diisi sesudah isinya dibaca lagi dari sana dan sama.
ALTER TABLE backoffice.backups
  ADD COLUMN outside_at timestamptz,
  ADD COLUMN outside_tried_at timestamptz,
  ADD COLUMN outside_problem text NOT NULL DEFAULT '' CHECK (length(outside_problem) <= 200);
GRANT UPDATE (outside_at, outside_tried_at, outside_problem) ON backoffice.backups TO bantu_admin;

-- +goose Down
ALTER TABLE backoffice.backups DROP COLUMN outside_at, DROP COLUMN outside_tried_at, DROP COLUMN outside_problem;
