-- +goose Up
-- Toko online dibuka buat semua usaha, atas permintaan pemilik 31 Des 2026. Versi baru dengan harga yang sama, seperti kalau diubah dari admin.
-- Yang sudah pernah dihentikan tim tidak dibuka lagi.
INSERT INTO addon_versions (id, sku, version, name, billing, price, scope, unit, pack, needs, status, is_current, on_sale, participants, plans, templates, quota, most, refund_days)
SELECT v.sku || '-' || n.next, v.sku, n.next, v.name, v.billing, v.price, v.scope, v.unit, v.pack, v.needs, 'public', false, true, '{}', v.plans, v.templates, v.quota, v.most, v.refund_days
FROM addon_versions v, (SELECT max(version) + 1 AS next FROM addon_versions WHERE sku = 'storefront') n
WHERE v.sku = 'storefront' AND v.is_current AND v.status IN ('draft', 'test');
UPDATE addon_versions SET is_current = false WHERE sku = 'storefront' AND is_current AND status IN ('draft', 'test');
UPDATE addon_versions v SET is_current = true WHERE v.sku = 'storefront' AND v.status = 'public' AND v.version = (SELECT max(version) FROM addon_versions WHERE sku = 'storefront')
  AND NOT EXISTS (SELECT 1 FROM addon_versions x WHERE x.sku = 'storefront' AND x.is_current);

-- +goose Down
-- Kembali ke versi sebelum dibuka. Catatan versinya tetap ada, karena mungkin sudah ada yang membeli.
UPDATE addon_versions SET is_current = false WHERE sku = 'storefront' AND is_current AND status = 'public';
UPDATE addon_versions v SET is_current = true WHERE v.sku = 'storefront' AND v.version = (SELECT max(version) FROM addon_versions WHERE sku = 'storefront' AND status IN ('draft', 'test'))
  AND NOT EXISTS (SELECT 1 FROM addon_versions x WHERE x.sku = 'storefront' AND x.is_current);
