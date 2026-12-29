-- +goose Up
-- Harga yang kemarin di bawah modalnya, atau kemahalan. Hitungannya di docs/rancangan/rencana-template-dan-harga.md.
-- Cuma kena yang masih draf dan belum pernah diubah tim, jadi yang sudah dijual atau dibeli tidak berubah.
INSERT INTO addon_versions (id, sku, version, name, billing, price, scope, unit, pack, needs, status, is_current, on_sale, participants, plans, templates, quota, most, refund_days)
SELECT v.sku || '-2', v.sku, 2, v.name, v.billing, b.price, v.scope, v.unit, v.pack, v.needs, v.status, false, v.on_sale, v.participants, v.plans, v.templates, v.quota, v.most, v.refund_days
FROM addon_versions v JOIN (VALUES
  ('ai_dispatch', 15000),
  ('ai_message', 15000),
  ('wa_credits', 49000),
  ('migration', 129000)
) b (sku, price) ON v.id = b.sku || '-1' WHERE v.is_current AND v.status = 'draft';
UPDATE addon_versions v SET is_current = false WHERE v.id IN ('ai_dispatch-1', 'ai_message-1', 'wa_credits-1', 'migration-1') AND v.is_current
  AND EXISTS (SELECT 1 FROM addon_versions n WHERE n.sku = v.sku AND n.version = 2);
UPDATE addon_versions v SET is_current = true WHERE v.id IN ('ai_dispatch-2', 'ai_message-2', 'wa_credits-2', 'migration-2')
  AND NOT EXISTS (SELECT 1 FROM addon_versions n WHERE n.sku = v.sku AND n.is_current);

-- +goose Down
UPDATE addon_versions SET is_current = false WHERE id IN ('ai_dispatch-2', 'ai_message-2', 'wa_credits-2', 'migration-2') AND is_current AND status = 'draft';
UPDATE addon_versions v SET is_current = true WHERE v.id IN ('ai_dispatch-1', 'ai_message-1', 'wa_credits-1', 'migration-1')
  AND NOT EXISTS (SELECT 1 FROM addon_versions n WHERE n.sku = v.sku AND n.is_current);
