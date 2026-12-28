-- +goose Up
-- Penerima pesanan di usaha makan boleh mencatat pesanan di Dapur, sama seperti di papan kategori lain. Peran yang sudah diubah pemiliknya tidak disentuh.
ALTER TABLE roles NO FORCE ROW LEVEL SECURITY;
ALTER TABLE role_modules NO FORCE ROW LEVEL SECURITY;
UPDATE role_modules m SET level = 'edit' FROM roles r
  WHERE r.tenant_id = m.tenant_id AND r.id = m.role_id AND r.code = 'order_taker' AND r.version = 1 AND m.module_key = 'dapur' AND m.level = 'view';
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;

-- +goose Down
ALTER TABLE roles NO FORCE ROW LEVEL SECURITY;
ALTER TABLE role_modules NO FORCE ROW LEVEL SECURITY;
UPDATE role_modules m SET level = 'view' FROM roles r
  WHERE r.tenant_id = m.tenant_id AND r.id = m.role_id AND r.code = 'order_taker' AND r.version = 1 AND m.module_key = 'dapur' AND m.level = 'edit';
ALTER TABLE role_modules FORCE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
