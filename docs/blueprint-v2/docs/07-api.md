# 07 · Kontrak API dan praktik Go
Go + Chi, pgxpool, sqlc, Goose, slog. OpenAPI 3.0.x sebagai kontrak bersama. Gunakan oapi-codegen untuk tipe dan interface Go, openapi-typescript dan openapi-fetch untuk klien TS. Kunci versi alat dan uji regenerasi di CI.

## Konvensi
Awalan /v1. Di bawah ini B = /v1/tenants/{tenantId}/businesses/{businessId} dan O = B/outlets/{outletId}. ID path tidak pernah menjadi bukti akses. Periksa hubungan setiap tingkat.
| Operasi | Izin dan hasil |
|---|---|
| GET /v1/me | Sesi aktif, daftar membership milik sendiri, tidak memuat seluruh data toko |
| GET B/modules | Fitur efektif dan izin sesuai penugasan |
| GET O/catalog?cursor=... | Harga berlaku, versi dan satuan. Sembunyikan modal kecuali diizinkan |
| POST O/shifts | Buka shift terikat laci dan perangkat |
| POST O/sales | sales.create, 201 ketika commit atau hasil tersimpan saat retry |
| POST O/sales/{id}/returns | returns.request, status pending sampai disetujui |
| POST O/sync/batches | Perangkat aktif, cek izin tiap item, hasil per operasi |
| GET B/reports/sales | Irisan outlet berizin, rentang terbatas, tampilkan waktu pembaruan |
| POST /v1/webhooks/{provider}/{channel} | Jalur khusus terverifikasi. Tentukan tenant dari pemetaan rekening server |

Contoh isi POST O/sales disingkat. Sertakan header Idempotency-Key yang stabil untuk satu operasi, selain ID penjualan yang juga unik.
~~~json
{"sale_id":"08cfde62-c10e-4439-97b5-b0c8504d0214","shift_id":"2bf72b85-8a43-42d9-a700-655914737c57","items":[{"unit_id":"68745760-879a-45ef-b388-99635557063b","qty":"0.250","price_version":4}],"payment":{"method":"cash","tendered_idr":"10000"}}
~~~
Kirim uang dan desimal sebagai string kanonik agar tidak kehilangan presisi di JavaScript. Validasi skala, batas angka, tanda, kelipatan dan overflow. Respons berisi sale_id, status, total, kembalian dan nomor nota dari server.

## Kegagalan dan kompatibilitas
400 struktur salah, 401 perlu login, 403 izin aksi kurang, 404 objek tidak ada/tidak boleh terlihat, 409 konflik versi/kunci, 422 aturan bisnis, 429 terlalu banyak permintaan, 503 sementara. Gunakan code, message, request_id, field_errors tanpa stack trace. Contoh PRICE_CHANGED → “Harga berubah. Periksa total sebelum menerima pembayaran.” Untuk uang yang sudah diterima offline gunakan 09.

## Praktik backend
- Handler memvalidasi input. Use case memeriksa izin dan menjalankan aturan. Repository memakai query parameter dan transaksi yang diteruskan. Hindari abstraksi kosong serta global state.
- Propagasikan context, batasi waktu dan ukuran body, tutup rows, tangani error dan rollback. Jangan panggil API eksternal di dalam transaksi terkunci.
- Gunakan pagination cursor stabil, batch query untuk menghindari N+1, batas concurrency dan graceful shutdown. Retry terbatas dengan jeda acak hanya untuk operasi aman diulang.
- Pertahankan kompatibilitas perubahan aditif. Versikan perubahan yang memutus klien, uji antrean versi lama sebelum deprecate. Jangan mengubah kontrak diam-diam.
