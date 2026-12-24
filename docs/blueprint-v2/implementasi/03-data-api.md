# Tambahan ERD dan API v2
Lanjutkan [database inti](../docs/06-data.md) dan [kontrak Go](../docs/07-api.md). Ini peta desain, bukan migrasi siap pakai. Nama properti JSON memakai snake_case. Uang pada HTTP memakai string digit rupiah. File katalog memakai integer untuk nilai konfigurasi kecil.

~~~mermaid
erDiagram
  BUSINESS ||--o{ TEMPLATE_SELECTION : memakai
  TEMPLATE ||--o{ TEMPLATE_SELECTION : dipilih
  SKU ||--o{ OFFER_VERSION : berharga
  INVOICE ||--|{ INVOICE_LINE : berisi
  OFFER_VERSION ||--o{ INVOICE_LINE : snapshot
  INVOICE_LINE ||--o{ GRANT_RECORD : memberikan
  INVOICE_LINE ||--o{ CREDIT_LEDGER : mengisi
  MERCHANT_ORDER ||--o{ PAYMENT_INTENT : meminta
  MERCHANT_ORDER ||--o{ SHIPMENT : mengirim
  SHIPMENT ||--o{ QUOTE : membandingkan
  QUOTE ||--o{ AI_SUGGESTION : dirujuk
~~~

## Tabel dan aturan minimum
Semua data non-global memakai tenant_id dan FK gabungan sesuai dokumen 06. Jangan gunakan scope_id generik tanpa FK. Simpan business_id dan outlet_id sesuai target serta CHECK untuk kombinasi yang sah.
| Tabel | Informasi wajib dan aturan |
|---|---|
| categories, templates, features, template_features | Global berversi, kode tetap, status draft/pilot/public/retired. Pisahkan default_on, configurable dan add_on |
| business_templates, feature_settings | Target bisnis, versi, jawaban, override outlet terbatas, changed_by. Satu konfigurasi aktif per ruang lingkup |
| addon_skus, offer_versions, offer_requirements | Global, cycle, scope_kind, list_price, bundle_qty, valid_from/until, persetujuan publikasi. Tolak dependensi siklik |
| billing_quotes, invoices, invoice_lines | Kunci penawaran unik, target, SKU, jumlah, harga snapshot, diskon, masa layanan, currency, status. Jangan menghitung ulang histori dari harga kini |
| platform_attempts, platform_events | Referensi provider dan akun platform, event unik, hash isi, status, version. Terpisah dari merchant |
| entitlements, grant_history | Satu grant efektif per scope dan SKU kecuali penambah kuota. Periode [awal,akhir), sumber invoice_line unik untuk pemberian yang sama. Sekali beli memiliki akhir kosong |
| quota_wallets, quota_ledger | Satu dompet per tenant+bisnis+SKU. booked, consumed, released, credited, adjusted sebagai kejadian. operation_id dan jenis event unik. Satu hasil terminal per reservasi. Saldo tersedia tidak boleh negatif |
| connections, merchant_accounts | Provider, status verifikasi, merchant_id eksternal, secret_ref, outlet mapping. Kunci vendor disimpan di secret manager |
| merchant_intents, merchant_events, payment_allocations | Order, attempt, provider_ref, jumlah, currency, jenis event, status, reconcile_at. Alokasi bersih tidak melebihi saldo |
| shipments, shipment_quotes, shipment_events | Paket, arah, alamat terenkripsi, hash input, quote_until, nilai, provider_ref, status. Satu booking aktif per paket dan arah |
| ai_runs, message_jobs, consents | Tujuan, versi templat, ID sumber, hasil terstruktur minimum, referensi kuota, status. Cek izin saat pengiriman. Retensi pendek |
| service_tickets, hardware_contracts | Sesi atau nomor seri, target, catatan persetujuan, jenis jual/sewa, tanggal, deposit dan pengembalian terpisah |

## Endpoint lanjutan
T = /v1/tenants/{tenantId}. B dan O seperti dokumen 07. GET hanya membaca. Semua POST bisnis memakai idempotency key, schema ketat, audit dan pengecekan scope. Jangan menerima harga final atau role dari klien.
| Rute | Input → hasil | Izin |
|---|---|---|
| GET /v1/templates | pencarian → kategori yang dirilis | pengguna terverifikasi |
| POST B/config/preview | template_id, jawaban → fitur dan konflik tanpa mengubah data | owner |
| POST B/config/apply | preview_id, expected_version → konfigurasi baru | owner, verifikasi ulang bila sensitif |
| GET O/context | outlet → menu, actions, versi, waktu validasi ulang | anggota outlet |
| GET T/offers | scope → penawaran dan prasyarat | owner |
| POST T/billing/quotes | sku, target, jumlah → quote_id, rincian, expires_at | owner |
| POST T/billing/checkouts | quote_id, renewal_opt_in → invoice_id, langkah bayar | owner + MFA |
| POST T/entitlements/{id}/stop-renewal | expected_version → paid_until | owner + MFA |
| POST O/orders/{id}/payment-intents | metode, versi order → intent dan masa berlaku | payments.create |
| GET O/payment-intents/{id} | status aman untuk klien | payments.read |
| POST O/orders/{id}/shipping-quotes | paket dan tujuan → quote resmi | shipping.quote |
| POST O/orders/{id}/suggestions | quote_ids, prioritas → saran dan saldo | shipping.suggest |
| POST O/orders/{id}/shipments | quote_id, versi, persetujuan → status booking | shipping.book |
| POST O/orders/{id}/messages/draft | jenis pesan dan bahasa → draf | messages.draft |
| POST O/orders/{id}/messages/send | draft_id, versi, consent_ref → message_job | messages.send |
| POST /v1/webhooks/{provider}/{channel} | kanal platform/merchant/shipping → inbox tervalidasi | adapter khusus, bukan sesi pengguna |

Gunakan rute webhook ber-channel ini menggantikan contoh generik 07. Pilihan channel tidak membuktikan identitas. Pemetaan kredensial dan rekening di server harus cocok. Untuk API sensitif, verifikasi transaksi mengikat target dan nilai sesuai [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html).

## Contoh keluaran GET O/context untuk kasir
~~~json
{
  "template_id": "kelontong",
  "entitlement_version": 18,
  "menu": ["sell", "history", "cash", "more"],
  "actions": ["sales.create", "inventory.read_available", "receipt.reprint"],
  "payment_methods": ["cash"],
  "can_manage_billing": false,
  "sync": {"pending": 2, "mode": "cash_only"}
}
~~~
Jangan sertakan harga modal, alasan penolakan izin pihak lain, token koneksi, daftar penawaran, saldo komersial atau menu admin pada respons kasir. Status antrean adalah hasil gabungan konteks server dan penyimpanan lokal, pending di contoh menunjukkan nilai setelah penggabungan klien.
