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
| MFA pemilik untuk karyawan, peran, dan hapus permanen | ADA | `TestSecurityCode`, `TestOutlets`, dan dicoba di browser 24 Des 2026. Kode yang sama ditolak kedua kalinya, tebakan keenam ditahan. Berlaku 12 jam per sesi. Paket, bayar, dan ekspor menyusul di fasenya, admin di Fase 7. Persetujuan diskon dan retur tanpa kode, atas arahan pemilik |
| Pemulihan akun, kode sekali pakai, sesi lama dicabut | ADA | `TestRecovery`. Hanya ke email yang sudah dicek, jawabannya sama untuk email yang ada dan tidak, email lama dikabari. Terkirim sungguhan lewat WA dan email sejak 30 Des 2026 |
| Cabut akses dan sesi staf, pemilik terakhir tidak bisa dihapus, tidak bisa memberi akses melebihi miliknya | ADA | `TestNobodyClimbs`, `TestAccessStopsAtOnce`, `TestChangesTakeTurns`, 24 Des 2026. Semua jalur di kontrak dicoba dari luar, dari usaha lain, dan dari kasir di `TestEveryRouteIsClosed` |
| Isian lama tidak menimpa perubahan orang lain | ADA | Nomor versi di server, formulirnya terkunci. Dicoba di browser 24 Des 2026 |
| Hapus permanen hanya pemilik, isinya benar-benar dibuang | ADA | `TestOutlets`, `TestNobodyClimbs` |
| Batas permintaan per alamat, per akun, per usaha, dan keseluruhan | ADA untuk satu server | `TestFloodStaysWithItsSender`, `TestFloodIsStopped`. Orang luar tidak bisa menghabiskan jatah usaha orang. Kalau server lebih dari satu, hitungannya perlu tempat bersama. Serangan besar dari banyak alamat perlu penahan di depan server, D13 |
| Peringatan login aneh, percobaan ke usaha lain, retur melonjak | BELUM | Dicatat di log. Peringatannya Fase 10, D12 |
| Harga dan diskon dihitung ulang server | ADA | `TestServerDecidesThePrice`, 24 Des 2026. Hitungan server dan tampilan sama di 1.200 contoh |
| Batas diskon staf, persetujuan terikat ke nilai dan objek, retur tidak melebihi pembelian | ADA | `TestApprovals`, `TestReturns`, `TestNothingPartial`. 21 pengaman Fase 3 sengaja dirusak di salinan, semuanya ketahuan |
| Stok dan laci tidak bisa minus, kiriman ulang tidak dobel | ADA | `TestLastItem`, `TestCashDrawer`, `TestSellByWeightOnce`, 24 Des 2026 |
| Modal tidak bocor ke kasir | ADA | `TestServerDecidesThePrice` memeriksa jawaban barang, hitungan, jual, dan riwayat |
| Impor dan gambar: ukuran, jenis asli, SVG aktif ditolak, bucket privat | Impor ADA, gambar BELUM | Impor dibatasi 1 MB dan 500 baris, tiap baris diperiksa seperti isian biasa. Gambar Fase 9 |
| Unduh CSV aman dari rumus, nota publik bisa dicabut | Nota ADA. CSV BELUM DIUJI | `TestReceiptLink` dan dicoba di browser 24 Des 2026. CSV dibuat di browser dan tanda rumusnya dimatikan di `unduh.ts`, belum punya uji sendiri |
| Laporan cuma memuat cabang yang boleh dilihat, untungnya cuma ke yang berhak | ADA | `TestReportShowsOnlyWhatTheRoleMay`, 24 Des 2026 |
| PIN absen: disimpan sebagai hash, salah lima kali ditahan 15 menit | ADA | `TestClockWithPinOnly`, 24 Des 2026 |
| Foto wajah: perlu persetujuan, terkunci di database, dibatasi ukurannya, dan cuma dilihat yang berhak | ADA | `TestClockWithPhoto`, 24 Des 2026. Bukan bukti identitas: orang masih bisa mengakali layar dengan foto orang lain, jadi pemilik perlu sesekali melihat fotonya |
| Foto di R2: terkunci sebelum dikirim, tanpa tautan langsung, izin diperiksa sebelum R2 disentuh, dan terhapus di sana juga | ADA, dengan R2 tiruan | `TestShopPhotosMoveOutside`, `TestFacesMoveOutside`, `TestPhotosComeBack`, `TestPhotosStayApartFromBackups`, 30 Des 2026. R2 asli belum dicoba |
| Kabar ke layar HP: tanpa uang, nama, atau nomor orang, izin diperiksa lagi sebelum dikirim, kunci tidak tampil di log atau pesan, dan tim cuma melihat jumlahnya | ADA | `TestPushThroughGoogle`, `TestPushOfferedOnlyWhereItWorks`, `TestTeamSeesStuckPushes`, `TestPushStopsWithAccess`, uji `fcm`, `TestBrokenPushAccount`, 30 Des 2026. Sudah sampai di HP asli |
| Tidak ada yang menyetujui izin atau membetulkan jamnya sendiri | ADA | `TestLeaveAndFixes`, 24 Des 2026 |
| Nota tanpa internet: masuk sekali, perlu izin yang terbatas, yang janggal menunggu pemilik | ADA | `TestOfflineNoteIsPostedOnce`, `TestOddOfflineNotesWaitForTheOwner`, `TestOfflineAfterTheDrawerIsClosed`. 29 pengaman Fase 4 sengaja dirusak di salinan, semuanya ketahuan |
| Akun aplikasi HP: token pendek, penyegar yang dipakai dua pihak mematikan sesinya, pintu aplikasi dan browser terpisah | ADA | `TestAppSessionRotates`, `TestAppRefreshInParallel`, `TestAppDoorIsSeparate`, `TestAppSessionEnds`, 27 Des 2026 |
| Tombol bayar langganan yang ketekan bersamaan cuma membuka satu kode bayar | ADA | `TestPayTappedTwice`, 27 Des 2026 |
| PIN tiap orang di HP bersama: diperiksa server, salah lima kali ditahan, yang ditinggal dikunci | ADA | `TestAppPin`, `uji-sesi-hp.mjs`, 27 Des 2026 |
| Sidik jari: tantangan sekali pakai, kunci pribadinya tidak keluar dari HP | ADA di server | `TestFingerprintLogin`, 27 Des 2026. Sensor asli belum dicoba |
| HP hilang bisa dikeluarkan, sidik jari dan notifikasinya ikut mati | ADA | `TestRemovingALostPhone`, 27 Des 2026 |
| Nota yang sama lewat internet dan antrean tetap satu | ADA | `TestSameNoteThroughBothDoors`, `uji-putus.mjs`, `uji-server-hp.mjs`, 27 Des 2026 |
| Notifikasi cuma ke yang berhak, izinnya dicek lagi sebelum dikirim, isi pesannya tanpa nominal dan nama | ADA, pengirim tiruan | `TestNotifyFollowsPermissions`, `TestNotifyStaysMine`, `TestPushStopsWithAccess`, 27 Des 2026 |
| Kerjaan sembilan kategori: harga, tahap, batas utang, jaminan, dan garansi diputuskan server | ADA | Uji contoh tiap `usaha/*.md`, 39 pengaman sengaja dirusak di salinan 25 Des 2026. Tiga sempat belum punya uji, sekarang ketahuan semua |
| Pesanan aplikasi yang sama tidak bisa masuk dua kali, juga kalau dicatat bersamaan | ADA | `TestSameAppOrder`, `TestSameMarketplaceOrder`, 25 Des 2026 |
| Area meja diisi server, bukan dari layar. Meja yang masih ada pesanannya tidak bisa dibuang | ADA | `TestTableAreas`, 25 Des 2026 |
| Migrasi tidak bisa mundur selama ada catatan, di inti dan tiap kategori | ADA | `TestRollbackKeepsRecords`, 25 Des 2026. Pagar lama ternyata buta karena RLS, sudah dibetulkan |
| Idempotensi | ADA di dasarnya | `internal/platform/idempotency`. 30 kiriman bersamaan jadi satu catatan, nomor tidak bisa dipakai orang atau cabang lain. Dipakai mulai T02 |
| Kabar bayar langganan: tanda tangan, nominal, dan nomor tagihan cocok, dan dipasang sekali | ADA, dengan penyedia tiruan | `TestOnePaymentOneBenefit`, `TestStrayMoney`, 25 Des 2026. Midtrans asli di Fase 9. Jalur pembayaran pembeli ke pedagang BELUM, T08 |
| Hak berbayar cuma dari tagihan lunas, dijaga juga oleh database | ADA | `TestBillingRoleIsCaged`, `TestReceiptLicence`, `TestOutletLicence`, `TestCredits`. Empat belas pengaman sengaja dirusak di salinan 25 Des 2026, semuanya ketahuan. Satu sempat lolos dari uji karena masih ditahan dua lapis lain, ujinya sudah dipertajam |
| Membayar cuma oleh pemilik dan perlu kode keamanan | ADA | `TestWhoMayPay`, 25 Des 2026 |
| Penyedia bayar tiruan tidak bisa menyala di server asli | ADA | `TestFakePaymentStaysLocal`, 25 Des 2026 |
| Admin terpisah: program, akun database, alamat, dan cookie sendiri. Semua anggota wajib autentikator | ADA | `TestTeamDoor`, `TestTeamTablesAreHidden`, 25 Des 2026. Sepuluh pengaman Fase 7 sengaja dirusak di salinan. Tiga sempat belum punya uji, sekarang ketahuan semua. Pembatasan jaringan sudah ditulis di `infrastructure/server/Caddyfile`, belum dicoba di server |
| Tim membuka data usaha: izin khusus, kode baru, jalur terdaftar, dan tercatat di dua tempat | ADA | Atas keputusan pemilik tanpa izin pelanggan. Pembayaran, langganan, akun, dan absensi tidak bisa disentuh lewat jalur ini. Kebijakan privasi wajib menyebutkannya |
| Artikel tidak bisa membawa kode, tautan jahat, atau gambar dari luar. Draf tidak terbaca umum | ADA | `TestArticles`, 25 Des 2026 |
| Halaman tanpa akun (meja, booking, dokumen, layar dapur): kode acak yang bisa dicabut, batas kiriman, dan tanpa data orang lain | ADA | `TestOnlineBookings`, `TestTableOrders`, `TestKitchenScreenAttacks`, `TestDocumentAttacks`, 26 Des 2026. Lihat [0020](../decisions/0020-halaman-tanpa-akun.md) |
| Kabar langsung: cuma nama bagian, ikut izin dan cabangnya, dibatasi per orang | ADA | `live_test.go`, 28 Des 2026. Lihat [0024](../decisions/0024-pembenahan-sebelum-fase-9.md) |
| Biaya nota, langganan, barang dibawa, dan bahan titipan: dihitung server, total dari layar cuma dicocokkan | ADA | `TestChargesAttacks`, `TestMonthlyBillAttacks`, `TestCarryAttacks`, `TestCustomerMaterials`, 28 Des 2026 |
| Tutup akun menghapus data usaha dan menutup semua pintunya | ADA | `TestCloseBusiness`, `TestCloseOwnAccount`, 28 Des 2026. Cadangan masih memuatnya sampai masa simpannya habis |
| Uang balik besar tetap dua orang walau Keuangan punya hak atur | ADA | `TestRefundTwoPeople`, 28 Des 2026 |
| Komisi dan gaji: dihitung server, tidak bisa dibayar dua jalan, karyawan cuma lihat miliknya | ADA | `TestCommissionPay`, `TestCommissionAttacks`, `TestPayroll`, 26 Des 2026 |
| Biaya penyedia bayar tercatat sekali per nomor dan tidak ditagih ke pelanggan | ADA, dengan kabar tiruan | `TestQrisCostIsOurs`, 26 Des 2026. Kabar SumoPod asli belum dicocokkan |
| Sesi bantuan: pelanggan tidak bisa mengaku tim, jam tidak bisa bentrok | ADA | `TestSetupSession`, `TestSetupGuard`, 26 Des 2026 |
| Token aplikasi berotasi, pemakaian ulang ketahuan, PIN tiap orang | ADA | `TestAppSessionRotates`, `TestAppRefreshInParallel`, `TestAppPin` |
| AI tidak bisa dipakai di luar form, tidak menyimpan, dan dibatasi pemakaiannya | ADA, model asli BELUM diuji | `TestAssist` dan uji `internal/ai`: perintah tersembunyi, nama karangan, izin, jatah harian, nomor HP dibuang, semua model mati. Lima pengaman dirusak, semuanya ketahuan |
| Tanya AI laporan: cuma paket Maju, izin laporan, datanya dari server, angka karangan dibuang, jatah harian terpisah | ADA, dicoba dengan NVIDIA asli | `TestAskReport`, `TestReadAnswer`, `TestEveryRouteIsClosed`, `TestLiveAsk`, 26 Des 2026 |
| Cerita daftar yang terbuka: dibatasi per alamat dan total sehari, asal lain ditolak, nomor HP dibuang, hasilnya cuma yang ada di peta | ADA, dicoba dengan NVIDIA asli. Hitungan harian masih di memori satu server | `TestReadStory`, `TestStoryGuards`, `TestLiveStories`, 26 Des 2026 |
| Layanan luar: tujuan terdaftar, jaringan dalam diblokir, batas waktu | BELUM | Fase 9 |
| Cadangan terenkripsi dan bisa dipulihkan ke database kosong | ADA, di server dan di R2 | Dipulihkan 25 Des 2026. Salinan di R2 terkunci 30 hari, sudah dicoba dihapus dan ditimpa dari server, ditolak, 30 Des 2026 |
| Retensi dan penghapusan data pribadi, salinan audit tahan ubah | SEBAGIAN | Pembuangan terjadwal ADA. Sisanya Fase 9 dan 10 |
| Enkripsi kontak pelanggan | ADA | `TestDebts` membaca langsung isi database |
| CSP dengan nonce, HSTS | ADA. Dashboard dan admin dengan nonce, situs publik tanpa nonce supaya tetap cepat ([0034](../decisions/0034-cadangan-luar-dan-kabar-tim.md)), 30 Des 2026 | Dashboard hanya boleh menghubungi alamat sendiri dan server kita, percobaan kirim ke alamat lain ditolak browser 24 Des 2026. Skrip yang disisipkan tidak jalan di dashboard dan admin, diuji 30 Des 2026 |
| Pemeriksaan celah dependensi | ADA untuk server | govulncheck 25 Des 2026 dengan Go 1.27.5: tidak ada temuan. Paket tampilan belum diperiksa |
| Pengujian balapan data (`-race`) | BELUM | Perlu gcc 64-bit atau CI. OPS-01 |
| Tinjauan keamanan independen | BELUM | T11, wajib sebelum pilot berbayar |

Tidak ada sistem yang bisa dijamin tidak bisa ditembus. Tujuannya pengaman berlapis: satu lapis jebol, kerusakannya terbatas, ketahuan, dan bisa dipulihkan.

## Larangan tetap
Jangan percaya harga, peran, atau tenant_id dari layar. Jangan menentukan lunas dari UI. Jangan memakai float untuk uang. Jangan menghapus riwayat keuangan. Jangan menyimpan sandi atau rahasia apa adanya. Jangan membuat jalan pintas login. Jangan mengirim data produksi ke AI. Jangan mematikan pengaman supaya tes lolos.

Sejak 25 Des 2026 semua butir MFA di sini cuma berlaku untuk tim admin, lihat [0016](../decisions/0016-umkm-tanpa-autentikator.md).
