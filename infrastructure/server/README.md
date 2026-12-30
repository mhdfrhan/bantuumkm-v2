# Memasang BantuUMKM di server
Satu server memegang satu lingkungan: percobaan atau produksi. Semua perintah lewat `./bantu.sh`. Alasannya di [keputusan 0025](../../docs/decisions/0025-pemasangan-server.md).

Pemasangan utuhnya diuji di GitHub tiap ada perubahan (`.github/workflows/pasang.yml`), [pertama lolos 28 Des 2026](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52236446676). Di server sewaan dengan domain dan sertifikat asli belum pernah.

## Sebelum mulai
1. Server Ubuntu 24.04, paling kecil 2 CPU dan 4 GB. Tambahkan swap 4 GB, karena membuat dashboard butuh memori besar.
2. Pasang Docker dari [panduan resminya](https://docs.docker.com/engine/install/ubuntu/), lalu `git`, `curl`, dan `openssl`.
3. Masuk server pakai kunci SSH. Matikan masuk dengan kata sandi.
4. Di dinding api penyedia server, buka cuma port 22, 80, dan 443. Port 22 sebaiknya cuma buat alamat tim.
5. Arahkan DNS ke server, jenis **A** saja: domain utama, `www`, `app`, `api`, `admin`, dan `api-admin`. **Jangan isi AAAA (IPv6)**, karena pagar admin membaca alamat IPv4.

## Pasang pertama kali
```bash
sudo git clone https://github.com/mhdfrhan/bantuumkm-v2.git /opt/bantuumkm
cd /opt/bantuumkm/infrastructure/server
sudo ./bantu.sh siapkan percobaan percobaan.domainmu.id
sudo nano /etc/bantuumkm/rahasia.env
sudo ./bantu.sh pasang
sudo ./bantu.sh admin-pertama <email> <nama>
```
Di `rahasia.env`, isi `ALAMAT_TIM` dengan alamat internet tim. Kunci bayar dan AI diisi di situ juga, bukan lewat chat. Salin `SECRET_KEY` dan `BACKUP_KEY` ke dua tempat berbeda di luar server.

**Pendaftaran tertutup** di server baru. Situs, harga, dan kontak tetap terbuka. Isi kontak dan alamat usaha di admin, Pengaturan. "Pendaftaran dibuka" dinyalakan di situ juga kalau semuanya sudah siap.

Kalau alamat internet kantor berubah, admin tidak bisa dibuka. Jalankan `sudo ./bantu.sh alamat-tim <alamat baru>`. Kalau timnya sering berpindah tempat, `alamat-tim semua` melepas pagarnya. Alasan dan akibatnya di [keputusan 0033](../../docs/decisions/0033-admin-dari-mana-saja.md).

## Kalau servernya dipakai bersama proyek lain
Alasannya di [keputusan 0026](../../docs/decisions/0026-berbagi-server.md). Server harus sudah punya Caddy, dan dinding apinya cuma menerima Cloudflare.

1. Jalankan uji Pemasangan di GitHub. Hasil bagian `berbagi` berupa berkas `kemasan`.
2. Di server, sekali saja: `sudo bash siapkan-berbagi.sh`. Sesudah itu semua perintah lewat `sudo bantuumkm`.
3. Taruh kodenya di `/home/bantuumkm/kode`, versinya sama dengan kemasan.
4. `sudo bantuumkm siapkan produksi <domain> berbagi`, lalu `sudo bantuumkm alamat-tim <alamat>`.
5. `zstd -dc kemasan.tar.zst | sudo bantuumkm jalankan docker load`, lalu `sudo bantuumkm pasang`.
6. Salin `depan.caddy` ke `/etc/caddy/bantuumkm.caddy`, impor dari `Caddyfile`, periksa dengan `caddy validate`, baru muat ulang.

`sudo bantuumkm periksa` mengecek lewat pintu dalam, jadi bisa dipakai sebelum domainnya diarahkan. Perintah di tabel bawah sama saja, tinggal ganti `./bantu.sh` jadi `bantuumkm`.

## Sehari-hari
| Mau apa | Perintah |
|---|---|
| Perbarui | `sudo git pull` lalu `sudo ./bantu.sh pasang` |
| Nyalakan masa uji | `sudo ./bantu.sh masa-uji`: simulasi bayar, pendaftaran dibuka, dan poster |
| Cek dari luar | `sudo ./bantu.sh periksa` |
| Balik ke versi sebelumnya | `sudo ./bantu.sh kembali` |
| Cadangkan sekarang | `sudo ./bantu.sh cadangkan` |
| Pulihkan | `sudo ./bantu.sh daftar-cadangan` lalu `sudo ./bantu.sh pulihkan <berkas>` |
| Ambil dari luar server | `sudo ./bantu.sh cadangan-luar` lalu `sudo ./bantu.sh cadangan-ambil <berkas>`, sesudah itu pulihkan |
| Tutup masa uji | `sudo ./bantu.sh masa-uji-tutup` buat menghitung, `masa-uji-tutup HAPUS` buat mengosongkan |
| Pasang atau copot penghubung WA | `sudo ./bantu.sh wa-pasang` atau `wa-copot` |
| Pasang atau copot pengirim email | `sudo ./bantu.sh email-pasang` atau `email-copot`. Kuncinya ditempel waktu diminta, tidak tampil |
| Lihat masalah | `sudo ./bantu.sh log api` |

## Alamat sendiri buat toko online
Selama `TOKO_DOMAIN` kosong, toko dibuka di `domain/toko/nama`. Langkahnya nanti:
1. Di Cloudflare: DNS jenis A dengan nama `*`, dan sertifikat asal buat `*.domain`.
2. Tambah blok `*.domain` di Caddy depan dan `Caddyfile`, tujuannya `web` saja. Alamat lain tetap ditulis satu-satu.
3. Isi `TOKO_DOMAIN`, lalu buat ulang kemasan `web`, karena alamatnya ikut tertanam.

Langkah 2 belum dibuat. Jangan mengisi `TOKO_DOMAIN` sebelum itu, karena tautan tokonya jadi mati.

## Penghubung WA buat kode lupa kata sandi
Alasannya di [0029](../../docs/decisions/0029-kode-lewat-wa.md). Mati sampai dipasang, dan tidak membuka port apa pun.
1. `sudo ./bantu.sh wa-pasang`. Sandinya dibuat sendiri dan disimpan di `rahasia.env`.
2. Di admin, Pengaturan sistem, Nomor WA: sambungkan nomornya lewat QR, coba, baru nyalakan.

Mencabutnya: `sudo ./bantu.sh wa-copot`. Sambungan nomornya tetap tersimpan, jadi bisa dipasang lagi tanpa memindai ulang. Kalau mau nomornya benar-benar lepas, tekan Lepas nomor di admin dulu.

GOWA menyimpan isi chat di volumenya sendiri dan tidak bisa disuruh berhenti, jadi `gowa.sh` membuang yang lebih dari 5 menit tiap menit.

## Foto di R2
Mati sampai dipasang, dan selama itu semua foto tetap di database. Rancangannya di [rencana sisa MVP](../../docs/rancangan/rencana-sisa-mvp.md#task-9-foto-disimpan-di-r2).
1. Di Cloudflare R2: ember khusus foto yang tertutup, terpisah dari ember cadangan, tanpa aturan kunci. Tambahkan aturan buang 31 hari untuk awalan `absen/`, dan kunci "Object Read & Write" khusus ember itu.
2. `sudo ./bantu.sh foto-pasang`, lalu ketik kuncinya sendiri. Fotonya pindah sedikit-sedikit, keadaannya di admin, Server.

Mencabutnya: `sudo ./bantu.sh foto-copot`. Semua foto ditarik balik dulu. Kalau ada yang gagal, R2 tetap terpasang.

- Fotonya terkunci dengan `SECRET_KEY`. Tanpa kunci itu foto di R2 tidak bisa dibuka lagi.
- Sebelum `kembali` ke versi sebelum migrasi 00062, jalankan `foto-copot` dulu. Versi lama tidak mengenal foto yang sudah pindah.

## Kabar ke layar HP
Mati sampai dipasang, dan selama itu kabarnya cuma ada di dalam aplikasi. Keputusannya di [0036](../../docs/decisions/0036-notifikasi-hp.md).
1. Di proyek Firebase: akun layanan khusus dengan peran Firebase Cloud Messaging API Admin saja, lalu buat berkas kuncinya.
2. `sudo ./bantu.sh notif-pasang < kunci.json`. Kuncinya diperiksa ke Google dulu tanpa mengirim apa pun, dan dibalikkan kalau ditolak.
3. Hapus berkas kuncinya dari komputer. Mencabutnya: `sudo ./bantu.sh notif-copot`, lalu hapus juga kuncinya di Google.

## Yang perlu diingat
- `kembali` tidak memundurkan database. Migrasi harus tetap cocok dengan versi sebelumnya.
- Cadangan harus dipulihkan dengan versi aplikasi yang sama dengan waktu dibuat. Kalau beda, perintahnya menolak.
- `pulihkan` selalu memakai database baru. Yang lama tetap ada, dan dihapus manual kalau sudah yakin.
- **Cadangan masih di server yang sama** sampai Cloudflare R2 disambungkan lewat `sudo ./bantu.sh cadangan-pasang`. Kalau servernya hilang, cadangannya ikut hilang.
- Jangan jalankan `docker compose down -v`. Itu menghapus semua data.
