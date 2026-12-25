-- Dijalankan sekali per database oleh admin PostgreSQL, sebelum migrasi:
--   psql -d bantuumkm -f roles.sql
-- Kata sandi sengaja tidak ada di sini. Pasang lewat perintah \password.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bantu_migrator') THEN CREATE ROLE bantu_migrator LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bantu_app') THEN CREATE ROLE bantu_app LOGIN; END IF;
  -- Server admin, dan akun yang cuma membaca buat bikin cadangan. Dua-duanya tidak dipakai server pelanggan.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bantu_admin') THEN CREATE ROLE bantu_admin LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bantu_backup') THEN CREATE ROLE bantu_backup LOGIN; END IF;
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('GRANT CONNECT, CREATE ON DATABASE %I TO bantu_migrator', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO bantu_app, bantu_admin, bantu_backup', current_database());
END $$;
ALTER ROLE bantu_migrator NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
ALTER ROLE bantu_app NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
ALTER ROLE bantu_admin NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
-- Melewati RLS karena harus menyalin semua ruang usaha, tapi cuma bisa membaca.
ALTER ROLE bantu_backup NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS;
ALTER ROLE bantu_backup SET default_transaction_read_only = on;
GRANT pg_read_all_data TO bantu_backup;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO bantu_migrator;
GRANT USAGE ON SCHEMA public TO bantu_app;

-- Satu akun tanpa login untuk tiap kategori usaha. Kode kategori berjalan memakai akun ini, jadi tidak bisa menyentuh
-- uang, stok, akun orang, atau tabel kategori lain. INHERIT FALSE membuat server tidak otomatis memegang haknya. Butuh PostgreSQL 16 ke atas.
DO $$
DECLARE g text;
BEGIN
  FOREACH g IN ARRAY ARRAY['retail', 'fnb', 'work', 'booking', 'repair', 'rental', 'wholesale', 'production', 'project', 'digital'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bantu_industry_' || g) THEN EXECUTE format('CREATE ROLE %I', 'bantu_industry_' || g); END IF;
    EXECUTE format('ALTER ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', 'bantu_industry_' || g);
    EXECUTE format('GRANT %I TO bantu_app WITH INHERIT FALSE, SET TRUE', 'bantu_industry_' || g);
  END LOOP;
END $$;

-- Satu-satunya akun yang bisa menulis tagihan, masa paket, dan hak fitur tambahan. Dipakai internal/billing sebentar saja di dalam transaksinya.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bantu_billing') THEN CREATE ROLE bantu_billing; END IF;
  ALTER ROLE bantu_billing NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  GRANT bantu_billing TO bantu_app WITH INHERIT FALSE, SET TRUE;
  GRANT bantu_billing TO bantu_admin WITH INHERIT FALSE, SET TRUE;
END $$;

-- Fungsi ini bisa mengganti ruang usaha dan akun database dari dalam sebuah SELECT. Kode kategori tidak boleh memanggilnya.
REVOKE EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) TO bantu_app, bantu_admin, bantu_migrator;
