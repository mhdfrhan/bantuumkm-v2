-- +goose Up
-- Masa sesi aplikasi HP dihitung dari terakhir dipakai, jadi yang memakainya tidak pernah disuruh masuk lagi.
GRANT UPDATE (expires_at) ON identity.app_sessions TO bantu_app;

-- +goose Down
REVOKE UPDATE (expires_at) ON identity.app_sessions FROM bantu_app;
