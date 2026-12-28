-- Poster dari tim. Isinya di backoffice.documents, gambarnya di backoffice.images.
-- +goose Up
-- poster_live: nyala dan tanggalnya masuk hari ini di Jakarta. Isian yang rusak dianggap mati.
-- +goose StatementBegin
CREATE FUNCTION backoffice.poster_live(body jsonb) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT coalesce(body ->> 'nyala' = 'true' AND body ->> 'mulai' <= t.today AND (coalesce(body ->> 'selesai', '') = '' OR body ->> 'selesai' >= t.today), false)
  FROM (SELECT to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS today) t
$$;
-- +goose StatementEnd
-- Server pelanggan cuma melihat poster yang lagi tampil. Yang mati, belum mulai, sudah lewat, dan yang di Sampah tidak terbaca.
CREATE POLICY live_posters ON backoffice.documents FOR SELECT TO bantu_app USING (collection = 'poster' AND NOT deleted AND backoffice.poster_live(body));
CREATE POLICY live_posters ON backoffice.images FOR SELECT TO bantu_app USING (EXISTS (
  SELECT 1 FROM backoffice.documents d WHERE d.collection = 'poster' AND NOT d.deleted AND d.body ->> 'gambar' = images.id::text AND backoffice.poster_live(d.body)));

-- +goose Down
DROP POLICY live_posters ON backoffice.images;
DROP POLICY live_posters ON backoffice.documents;
DROP FUNCTION backoffice.poster_live(jsonb);
