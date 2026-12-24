# Daftar periksa keamanan
Status: **ADA** = kodenya ada dan ujinya lulus. **BELUM DIUJI** = kodenya ada, belum terbukti. **BELUM** = belum dibuat. Tidak ada bagian yang sudah diaudit pihak luar.

| Kontrol | Status | Bukti atau task |
|---|---|---|
| Sandi Argon2id, salt unik, batas hash paralel | ADA | `internal/identity`, tes unit |
| Token sesi acak, database hanya menyimpan hash | ADA | Tes unit token. Tes integrasi di PostgreSQL 18.3, 23 Des 2026 |
| Cookie `__Host-`, Secure, HttpOnly, SameSite | ADA | Tes unit cookie |
| Origin dan token CSRF pada perubahan data | ADA | Tes HTTP |
| Kolom tak dikenal dan body besar ditolak | ADA | Tes HTTP |
| Pesan gagal login sama untuk nomor ada dan tidak ada | ADA | Tes integrasi di PostgreSQL 18.3, 23 Des 2026 |
| Batas percobaan login per akun dan IP | ADA | Tes integrasi di PostgreSQL 18.3, 23 Des 2026 |
| RLS paksa, FK gabungan, konteks lokal transaksi | ADA | Migrasi 00001. Tes integrasi di PostgreSQL 18.3, 23 Des 2026. Uji ikut gagal saat RLS sengaja dimatikan |
| Role runtime tanpa hak bypass | ADA | `infrastructure/db/roles.sql`. Tes integrasi di PostgreSQL 18.3, 23 Des 2026 |
| Izin per cabang tidak tercampur | ADA | Tes unit izin. Tes integrasi di PostgreSQL 18.3, 23 Des 2026 |
| Jejak audit hanya bisa ditambah | ADA | Tes integrasi di PostgreSQL 18.3, 23 Des 2026 |
| Kode kategori terkurung di akun database sendiri | ADA | 18 percobaan keluar kamar di tiap kategori ditolak PostgreSQL 18.3, 24 Des 2026 |
| Satu kategori rusak, macet, atau gagal migrasi tidak menular | ADA | Tes integrasi 24 Des 2026. Delapan pengaman sengaja dirusak di salinan, semuanya ketahuan |
| Semua tabel ruang usaha wajib ber-RLS paksa, termasuk yang baru | ADA | `TestEveryTableIsGuarded` memeriksa seluruh database |
| Tidak ada SQL yang disusun dari isian orang | ADA | `TestNoHandWrittenQueries` menolak query di luar `queries/*.sql` |
| Batas masuk per IP tidak bisa diakali dengan ganti alamat IPv6 | ADA | Tes unit, 24 Des 2026. Satu blok /64 dihitung satu alamat |
| Rahasia tidak ada di repo | ADA | `.gitignore`, `.env.example` hanya contoh |
| MFA pemilik, admin, dan penyetuju uang | BELUM | Fase 2, T01-C. Admin di Fase 7 |
| Pemulihan akun, token sekali pakai, sesi lama dicabut | BELUM | Fase 2, T01-D |
| Cabut akses dan sesi staf, pemilik terakhir tidak bisa dihapus, tidak bisa memberi akses melebihi miliknya | BELUM | Fase 2, T04 |
| Batas permintaan per akun, per usaha, dan keseluruhan, termasuk serangan otomatis | BELUM | Fase 2. Baru halaman masuk yang dibatasi |
| Peringatan login aneh, percobaan ke usaha lain, retur melonjak | BELUM | Dicatat di log. Peringatannya Fase 10, D12 |
| Harga dan diskon dihitung ulang server | BELUM | Fase 3, T03. Mesin hitungnya sudah ada dan sama dengan tampilan di 700 contoh |
| Batas diskon staf, persetujuan terikat ke nilai dan objek, retur tidak melebihi pembelian | BELUM | Fase 3 |
| Impor dan gambar: ukuran, jenis asli, SVG aktif ditolak, bucket privat | BELUM | Impor Fase 3, gambar Fase 9 |
| Unduh CSV aman dari rumus, nota publik bisa dicabut | BELUM | Fase 3 dan 4 |
| Idempotensi | ADA di dasarnya | `internal/platform/idempotency`. 30 kiriman bersamaan jadi satu catatan, nomor tidak bisa dipakai orang atau cabang lain. Dipakai mulai T02 |
| Webhook terverifikasi, dua jalur terpisah | BELUM | Fase 6 dan 9, T06, T08 |
| Admin terpisah, akses bantuan butuh izin pemilik dan kedaluwarsa | BELUM | Fase 7, ADM-01 |
| Token aplikasi berotasi, pemakaian ulang ketahuan, PIN tiap orang | BELUM | Fase 8, T05 |
| Layanan luar: tujuan terdaftar, jaringan dalam diblokir, batas waktu | BELUM | Fase 9 |
| Retensi dan penghapusan data pribadi, salinan audit tahan ubah, cadangan terenkripsi | BELUM | Fase 9 dan 10 |
| Enkripsi kontak pelanggan | BELUM | T04 |
| CSP dengan nonce, HSTS | HSTS dan CSP server ADA, situs BELUM | T11 |
| Pemeriksaan celah dependensi | ADA untuk server | govulncheck 24 Des 2026 dengan Go 1.27.5: tidak ada temuan. Paket tampilan belum diperiksa |
| Pengujian balapan data (`-race`) | BELUM | Perlu gcc 64-bit atau CI. OPS-01 |
| Tinjauan keamanan independen | BELUM | T11, wajib sebelum pilot berbayar |

Tidak ada sistem yang bisa dijamin tidak bisa ditembus. Tujuannya pengaman berlapis: satu lapis jebol, kerusakannya terbatas, ketahuan, dan bisa dipulihkan.

## Larangan tetap
Jangan percaya harga, peran, atau tenant_id dari layar. Jangan menentukan lunas dari UI. Jangan memakai float untuk uang. Jangan menghapus riwayat keuangan. Jangan menyimpan sandi atau rahasia apa adanya. Jangan membuat jalan pintas login. Jangan mengirim data produksi ke AI. Jangan mematikan pengaman supaya tes lolos.
