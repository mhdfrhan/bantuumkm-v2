# 06 · Peta database PostgreSQL
Peta logis untuk menulis migrasi bertahap. ID publik UUID. Setiap tabel milik tenant memuat tenant_id NOT NULL. Singkatan T = tenant_id, B = business_id, O = outlet_id. Sertakan kolom lingkup pada FK dan kunci unik yang dirujuk. Gunakan timestamptz untuk kejadian dan zona waktu IANA untuk tanggal bisnis.

~~~mermaid
erDiagram
  USERS ||--o{ MEMBERSHIPS : memiliki
  TENANTS ||--o{ MEMBERSHIPS : membatasi
  TENANTS ||--o{ SUBSCRIPTIONS : riwayat
  TENANTS ||--o{ BUSINESSES : menaungi
  BUSINESSES ||--o{ OUTLETS : memiliki
  BUSINESSES ||--o{ PRODUCTS : mengatur
  PRODUCTS ||--o{ VARIANTS : memiliki
  VARIANTS ||--o{ PRODUCT_UNITS : dikonversi
  OUTLETS ||--o{ SHIFTS : membuka
  SHIFTS ||--o{ SALES : mencatat
  SALES ||--|{ SALE_ITEMS : merinci
  SALES ||--o{ PAYMENTS : dibayar
  VARIANTS ||--o{ SALE_ITEMS : dijual
  OUTLETS ||--o{ STOCK_MOVEMENTS : menyimpan
  VARIANTS ||--o{ STOCK_MOVEMENTS : berubah
~~~

## Kamus tabel minimum
| Kelompok | Tabel dan kolom kunci | Kendala |
|---|---|---|
| Identitas global | users(id, auth_subject, status), sessions(user_id, expires_at, revoked_at) | subjek identitas unik per penerbit |
| Akses | tenants, memberships(T,user_id,status,access_version), role_assignments(membership_id,B,O,role_id), roles, permissions, role_permissions | unik T+user, lingkup peran eksplisit |
| Usaha | businesses(T,id,template), outlets(T,B,id,timezone), enabled_modules(T,B,module_key,enabled) | outlet merujuk (T,B), modul unik per bisnis |
| Paket | plan_versions global, subscriptions(T,plan_version_id,start_at,end_at,status), invoices, subscription_payments | satu periode aktif yang berlaku, simpan harga faktur |
| Terminal | devices(T,B,O,id,public_key,revoked_at), shifts(T,B,O,drawer_id,opened_by,opening_cash,status) | satu shift terbuka per laci |
| Katalog | products(T,B,kind,name), variants(product_id,sku,base_unit), product_units(variant_id,unit,factor,barcode,version), prices(unit_id,O,amount_idr,valid_from) | faktor positif, barcode unik per bisnis bila ada, periode harga tidak tumpang tindih |
| Inventori | stock_movements(T,B,O,variant_id,delta_base,reason,source_line_id), inventory_balances(T,B,O,variant_id,qty_base,version) | unik gerakan per sumber+jenis+varian+lokasi, saldo unik per lokasi dan varian |
| Penjualan | sales(T,B,O,id,shift_id,device_id,occurred_at,received_at,total_idr,status), sale_items(sale_id,variant_id,qty,factor_snapshot,unit_price_idr,cost_snapshot,discount_idr) | FK ke shift dalam outlet, snapshot wajib termasuk nama/satuan |
| Uang | payments(sale_id,method,provider_ref,amount_idr,status), refunds(payment_id,reason,status), return_items(sale_item_id,qty,condition), cash_movements(shift_id,source,delta_idr) | referensi unik per provider dan rekening merchant, koreksi terkait sumber |
| Operasi | customers(T,B,display_name,contact_encrypted), suppliers, purchases, purchase_items, expenses | indeks T+B, jejak perubahan, kontak opsional |
| Ketahanan | idempotency_keys(T,operation,key,request_hash,result_ref), outbox, processed_events, sync_cursors, audit_events | unik T+operation+key, unik consumer+event, cursor per perangkat dan lingkup |

## Relasi yang perlu diuji
- sales memiliki UNIQUE(tenant_id,business_id,outlet_id,id). sale_items mereferensikan keempat kolom sekaligus. Referensi varian memakai (tenant_id,business_id,variant_id). Terapkan pola ini ke semua relasi yang relevan.
- Predikat daftar transaksi memakai T+B+O dan urutan occurred_at DESC,id DESC. Indeks sesuai pola itu. Tambah indeks parsial outbox tertunda. Ukur query sebelum menambah indeks.
- Uang akhir rupiah BIGINT. Kuantitas, konversi, persentase dan biaya per satuan memakai NUMERIC presisi tetap. Jangan gunakan float. Jangan hapus berantai transaksi. Arsipkan entitas katalog.
- Tabel lanjutan per kebutuhan: recipes, recipe_lines, work_orders, appointments, rental_assets, rental_contracts, production_batches, stock_transfers. Definisikan status, sumber mutasi serta aturan konflik sebelum migrasi.
