# Email, dan daftar lewat email atau WA
Diminta pemilik 29 Des 2026. Lanjutan dari [lupa sandi lewat WA](rencana-lupa-sandi-wa.md).

> Status: **rencana, menunggu persetujuan.** Yang sudah dibuat cuma cadangan yang jujur waktu WA berhenti, di bagian 1.

## 1. Kalau WA berhenti
| Keadaan | Yang dilihat pelanggan | Sekarang |
|---|---|---|
| WA berhenti sebelum minta kode | Langsung dibukakan jalan email, dengan penjelasannya | Jadi |
| WA berhenti waktu nunggu balasan | Paling lama 15 detik muncul "WA kami barusan berhenti", dengan tombol pakai email. Kode yang sudah masuk tetap berlaku | Jadi |
| WA dan email sama-sama mati | "Kodenya belum bisa dikirim", saran memakai perangkat yang masih masuk, dan tautan ke tim | Jadi |
| Masuk biasa | Tidak terpengaruh. WA cuma dipakai buat kode | Jadi |

**Dua lubang yang ketemu waktu mengerjakannya:**
- Server belum punya pengirim email. Dulu halamannya bilang kodenya terkirim, padahal suratnya cuma mengantre. Sekarang email tidak ditawarkan selama pengirimnya belum ada.
- Tim belum punya cara membantu orang yang lupa kata sandi. Jadi "Hubungi tim" belum menyelesaikan masalahnya. Usulannya di bagian 4.

## 2. Pengirim email
**Email Routing dari Cloudflare cuma buat menerima.** Surat ke `halo@bantuumkm.id` diteruskan ke Gmail pemilik, gratis. Mengirim kode butuh layanan lain.

| Pilihan | Biaya | Catatan |
|---|---|---|
| **Cloudflare Email Sending (saran)** | [Mulai US$5 sebulan](https://developers.cloudflare.com/workers/platform/pricing/), sudah termasuk [3.000 surat](https://developers.cloudflare.com/email-service/platform/pricing/). Sesudahnya US$0,35 tiap 1.000 | Domainnya sudah di sana, dan bisa berdampingan dengan Email Routing. Masih beta, dan [batas harian akun baru](https://developers.cloudflare.com/email-service/platform/limits/) tidak ditulis angkanya |
| Penyedia lain lewat SMTP | Belum dibandingkan | Pindahnya cukup mengganti isian server |

Servernya memakai SMTP biasa, jadi tidak terkunci ke satu penyedia.

### Supaya tidak masuk spam
Tidak ada yang bisa menjamin 100%. Yang dikerjakan mengikuti [aturan Gmail](https://support.google.com/a/answer/81126):
- SPF, DKIM, dan DMARC dipasang. Ini tanda bahwa suratnya memang dari kita.
- **Alamat dipisah.** Kode dari `akun.bantuumkm.id`, pengumuman dari `kabar.bantuumkm.id`. Kalau pengumumannya dilaporkan spam, kodenya tidak ikut kena.
- Isi surat kode pendek, tanpa gambar besar, tanpa promo, dan tanpa tautan. **Kode, bukan tautan,** supaya orang tidak terbiasa menekan tautan di email.
- Pengumuman cuma ke yang mau, dengan tombol berhenti langganan sekali tekan. Pengingat tagihan dan keamanan tetap dikirim.
- Alamat yang mental tidak dikirimi lagi. Laporan spam dijaga di bawah 0,1%.
- Pengumuman dikirim bertahap, tidak sekaligus.

## 3. Daftar dan masuk
**Masuk:** satu kolom, "Nomor WA atau email". Email cuma bisa dipakai kalau sudah dicek, supaya orang tidak bisa memakai email orang lain.

**Daftar:** pilih salah satu di awal.

| | Pakai WA | Pakai email |
|---|---|---|
| Langkah | Nomor WA, kata sandi, langsung masuk | Email, ketik kode dari email, lalu nomor WA dan kata sandi |
| Yang satunya | Email **tidak wajib**. Diajak lewat kartu di Beranda yang bisa ditutup | Nomor WA **wajib** |
| Kode waktu daftar | Tidak ada, seperti sekarang | Sekali, buat email |

- **Nomor WA diminta sebelum masuk dashboard, bukan sesudahnya.** Hasilnya sama-sama wajib, tapi tidak ada akun setengah jadi. Nomor juga dipakai buat karyawan, undangan, dan kontak usaha.
- **Nomor dirapikan otomatis.** `0812`, `62812`, `+62 812`, dan `812` jadi satu bentuk. Server sudah begitu. Yang ditambah: kolomnya ikut merapikan waktu diketik.
- Nomor yang diisi belum dianggap terbukti sampai dicek di Akunku. Tidak diwajibkan, karena WA bisa saja lagi berhenti.
- Kalau pengirim email lagi mati, pilihan "Pakai email" tidak ditampilkan.
- Karyawan yang diundang tetap memakai nomor WA.

## 4. Bantuan tim, jalan terakhir
Dipakai kalau WA dan email dua-duanya tidak bisa. Ini paling rawan, karena penipu bisa mengaku jadi pemilik.
- Tim membuat **kode bantuan sekali pakai** yang berlaku 30 menit. Tim tidak pernah melihat atau membuat kata sandinya.
- Butuh izin khusus, kode keamanan, alasan, dan **persetujuan orang kedua**. Selama timnya cuma satu orang, diganti jeda 24 jam.
- Pemilik dikabari di semua perangkat yang masih masuk, dan bisa menolak.
- Semua sesi lama mati, dan tercatat di Aktivitas usahanya.

## 5. Keamanan yang diuji
Menebak email terdaftar, mendaftar pakai email orang lain, kode email dipakai di akun lain, menyisipkan penerima, membanjiri satu kotak surat, masuk pakai email yang belum dicek, satu email buat dua akun, dan tim yang menyetujui permintaannya sendiri.

## 6. Urutan kerja
1. Pengirim email: antrean, coba ulang, alamat mental, dan pengaturannya di admin (keadaan, coba kirim, jatah harian).
2. Masuk dan daftar lewat email atau WA, di web dan aplikasi HP.
3. Bantuan tim.
4. Pengumuman lewat email, dengan berhenti langganan.

Tahap 1 dan 2 bisa dibuat dan diuji dulu dengan pengirim tiruan. Akun aslinya baru dibutuhkan waktu dipasang.

## Yang dibutuhkan dari pemilik
- Setuju biaya US$5 sebulan, atau minta penyedia lain dibandingkan dulu.
- Setuju nomor WA diminta waktu daftar, bukan sesudah masuk.
- Setuju cara bantuan tim di bagian 4.
