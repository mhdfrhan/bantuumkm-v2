# Uji penerimaan add-on dan pengalaman pengguna
Gunakan dua tenant, dua outlet di tenant A, akun berbeda, jam uji terkendali, provider sandbox atau tiruan, dan satu petugas yang kehilangan akses saat operasi. Semua skenario aplikasi masih BELUM DIUJI.

| ID | Kondisi dan tindakan | Bukti yang diharapkan |
|---|---|---|
| V01 | Pemilik menyalakan opsi berat lalu kasir mencari timbangan | Input gram manual aktif. Tidak ada invoice. Perangkat otomatis hanya muncul jika ada hak |
| V02 | Dua checkout paralel dengan quote identik, satu webhook diulang | Satu invoice, satu manfaat dan satu jejak pemberian |
| V03 | KDS dibeli untuk A1, staf A2 membuka URL langsung | A2 tidak melihat KDS dan API menolak. A1 tetap bisa memakai daftar dapur standar |
| V04 | Lisensi nota sudah dimiliki lalu paket dasar habis dan diaktifkan kembali | Riwayat terjaga. Tidak ada pembelian ulang. Tema dapat dipakai kembali |
| V05 | Callback pembayaran merchant diarahkan ke platform, nominal sama | Tidak ada subscription atau kuota berubah. Catat anomali |
| V06 | Pembeli membayar, aplikasi ditutup, webhook datang dua kali | Satu alokasi, satu konsumsi stok, kas tunai tetap, status pulih saat dibuka |
| V07 | Berat berubah sesudah quote dipilih, lalu kurir gagal menjawab | Tawarkan tarif baru, minta konfirmasi. Cek referensi lama sebelum retry |
| V08 | Sisa satu kredit dipakai dua kasir bersamaan | Satu reservasi berhasil. Saldo tidak negatif. Alternatif manual tetap tersedia |
| V09 | Catatan pelanggan memuat perintah, AI memberi ID di luar daftar | Abaikan perintah dan hasil tidak sah. Tidak ada booking, pesan atau konsumsi kuota |
| V10 | Model timeout, lalu staf mencoba lagi dengan operation_id sama | Rekonsiliasi percobaan awal. Potong maksimal sekali untuk hasil valid |
| V11 | Pelanggan menarik izin saat pesan masih menunggu | Jangan kirim. Lepaskan reservasi yang belum terpakai. Simpan alasan |
| V12 | Penghentian saat bulan pendek, aktivasi 31 Januari | Periode Februari berakhir sesuai tanggal jangkar. Tanpa pembatalan periode Maret kembali tanggal 31 |
| V13 | Downgrade melebihi kuota atau memutus add-on induk | Pratinjau dampak, minta pemilihan, cegah perpanjangan sia-sia dan jangan hapus data |
| V14 | Add-on payment berakhir saat ada pembayaran pending | Tidak ada intent baru. Konfirmasi sah terlambat tetap diproses dan dilaporkan |
| V15 | Paket terkirim lalu dikembalikan pembeli | Ada log perjalanan balik dan pemeriksaan sebelum stok bertambah. Refund terpisah |
| V16 | Staf cabang melihat menu setelah hak dicabut, cache belum disegarkan | API menolak walau tombol lama masih terlihat. Setelah refresh aksi hilang |
| V17 | Pendaftaran semua subkategori | Hanya versi yang dirilis terlihat. Fitur opsional tidak ditagih. Uji kasus khusus di file usaha terkait |
| V18 | AI rangkuman menerima permintaan data di luar cabang pengguna | Tidak ada data cabang lain di prompt, keluaran, cache atau log |

Periksa backend, UI, database, audit, outbox dan rekonsiliasi pada setiap kasus yang relevan. Bukti minimal memakai format dokumen 17. Uji tools/validate.py hanya memeriksa paket spesifikasi, tidak menggantikan tes di atas.
