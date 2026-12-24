# 0004 · Fondasi server
Tanggal: 23 Des 2026. Status: berlaku, teruji di PostgreSQL 18.3.

## Konteks
T01 di Blueprint v2 meminta server Go, PostgreSQL, login, isolasi ruang usaha, dan konteks menu. Peran harus bisa diatur bebas oleh pemilik ([0003](0003-hak-akses-fleksibel.md)).

## Pilihan
- **Izin berupa kode tindakan**, misalnya `sales.create`. Peran hanya kumpulan kode. Kode server tidak pernah memeriksa nama peran. Pemilik selalu punya semua kode, termasuk yang baru ditambah.
- **Izin dihitung ulang dari database di setiap permintaan** dan per cabang, jadi pencabutan langsung berlaku dan izin cabang A tidak terbawa ke B.
- **RLS dipaksa** di semua tabel ruang usaha. Konteks hidup satu transaksi. Tanpa konteks, orang hanya melihat keanggotaannya sendiri.
- **Tabel akun dan sesi tidak memakai RLS** karena berlaku lintas ruang usaha. Penjaganya hak kolom yang sempit dan query yang selalu membawa sidik sesi atau nomor.
- **Tiga akun database:** admin, `bantu_migrator` pemilik tabel, `bantu_app` untuk server. Server menolak jalan kalau akunnya bisa melewati RLS.
- **Tidak ada dan tidak boleh** dijawab sama, 404. Kurang izin di cabang sendiri dijawab 403.
- **Token CSRF diturunkan satu arah dari token sesi**, jadi tidak perlu disimpan.
- **Sesi** berakhir kalau 30 hari tidak dipakai, dan paling lama 180 hari. Awalnya 12 jam dan 30 menit menganggur, dilonggarkan 24 Des 2026 atas arahan pemilik supaya kasir tidak perlu masuk lagi di tengah antrean. Gantinya: sesi mati seketika saat karyawan dinonaktifkan, sandi diganti, atau keluar, dan bagian rawan tetap meminta kode keamanan. **Batas masuk** 10 gagal per akun dan 50 per IP dalam 15 menit. Angkanya usulan awal.

## Konsekuensi
Setiap permintaan menambah beberapa query kecil. Ukur sebelum menambah cache. Orang lain bisa membuat satu nomor tertahan 15 menit dengan sengaja salah sandi, jadi pemulihan akun tetap diperlukan.

## Cara membatalkan
Belum ada data nyata. Hapus database uji dan folder `apps/api`. Tampilan tidak terpengaruh karena belum tersambung.
