# Rencana online: domain, server, sampai situs tayang
> 28 Des 2026. **Langkah 1 dan 3 sampai 7 selesai: BantuUMKM sudah jalan di server, tinggal domainnya diarahkan.** Bagian B dari [rencana Fase 9](rencana-fase-9.md). Alamat IP dan nama proyek lain di server sengaja tidak ditulis, karena repo ini publik.

Keputusan pemilik 28 Des 2026: BantuUMKM memakai VPS yang sudah ada, bersama dua proyek lain, dan harus terisolasi. Domainnya `bantuumkm.id`.

## Keadaan server
Dicek 28 Des 2026, cuma melihat.

| | Isi |
|---|---|
| Ukuran | Ubuntu 24.04, 2 CPU, RAM 4 GB, swap 2 GB, sisa disk 48 GB |
| RAM yang masih bisa dipakai | Sekitar 2,7 GB |
| Proyek lain | Dua. Masing-masing punya akun dan batas memori sendiri |
| Port 80 dan 443 | Dipegang Caddy milik server, dipakai bersama |
| Dinding api | Port situs cuma menerima Cloudflare. SSH cuma menerima kunci |
| Docker | Belum ada waktu dicek. Sekarang ada, tanpa root, khusus BantuUMKM |

## Susunannya
```
Pengunjung -> Cloudflare -> Caddy server -> pintu khusus -> Caddy BantuUMKM -> situs, dashboard, API, admin
                               |                                                  -> database
                               +-> dua proyek lain, tidak berubah
```

## Isolasinya
| Risiko | Pengaman |
|---|---|
| Proyek lain dibobol, lalu masuk ke BantuUMKM | BantuUMKM memakai akun Linux sendiri. Foldernya tidak bisa dibaca akun lain |
| BantuUMKM dibobol, lalu merembet ke proyek lain | [Docker tanpa root](https://docs.docker.com/engine/security/rootless/). Yang lolos dari kontainer cuma jadi akun biasa, bukan penguasa server |
| Proyek lain menyamar jadi pengunjung lewat pintu dalam | Pintunya berupa [berkas soket](https://caddyserver.com/docs/conventions#network-addresses) yang cuma boleh dibuka Caddy, bukan nomor port |
| BantuUMKM menghabiskan memori atau CPU | [Batas](https://docs.docker.com/engine/security/rootless/tips/) buat semuanya sekaligus: RAM 1,6 GB, swap 512 MB, CPU satu inti. Kalau server kehabisan memori, BantuUMKM yang dihentikan duluan |
| Proyek lain menghabiskan memori | Keduanya sudah punya batas sendiri. Batas itu tidak kuubah |
| Membangun aplikasi bikin server berat | Dibangun di GitHub, server tinggal mengambil hasilnya. Yang diambil dicocokkan sidik jarinya |
| Kabar bayar atau alamat pengunjung dipalsukan | Alamat asli cuma dipercaya dari Cloudflare lewat Caddy server |

**Yang tetap dipakai bersama:** mesin, disk, inti Linux, internet, dan Caddy di depan. Kalau servernya mati, ketiganya mati. Kalau inti Linux dibobol, isolasinya ikut tembus. Pemisahan penuh cuma bisa dengan VPS sendiri, jadi ini ditinjau lagi sebelum menerima uang pelanggan.

**Memorinya pas-pasan.** Jumlah batas dua proyek lain 2,7 GB, tapi puncak yang pernah tercatat sekitar 0,7 GB. BantuUMKM memakai 301 MB di server sesudah dipasang, dan 343 MB sesudah 400 kunjungan di mesin uji. Belum diukur dengan banyak pengguna sungguhan.

## Domain
| Alamat | Buat |
|---|---|
| `bantuumkm.id`, `www` | Situs |
| `app` | Dashboard usaha |
| `api` | Server |
| `admin`, `api-admin` | Tim saja |

Domain dipindah ke Cloudflare, karena dinding api server cuma menerima Cloudflare. Sertifikat gratisnya [mencakup satu tingkat](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/), jadi semua alamat di atas tercakup. Alamat seperti `app.percobaan.bantuumkm.id` tidak.

## Perubahan dari rencana lama
- **Tidak ada server percobaan dulu.** Memorinya tidak cukup buat dua, dan alamatnya tidak tercakup sertifikat. Langsung produksi dengan **pendaftaran tertutup** dan pembayaran mati.
- **Dicoba sebelum domain diarahkan.** Pemasangan diperiksa dari dalam server dulu, jadi pengunjung tidak melihat yang setengah jadi.
- **Kabar bayar mode uji** dicoba di server lain nanti, sebelum pembayaran dibuka.

## Langkah
| # | Yang dikerjakan | Siapa | Selesai bila |
|---|---|---|---|
| 1 | Ubah pemasang: Docker tanpa root, pintu soket, ambil hasil dari GitHub, batas memori | Agent | Lolos dipasang dari nol di GitHub, memorinya terukur, dan akun lain gagal membuka pintunya |
| 2 | Tambah `bantuumkm.id` ke Cloudflare, lalu ganti nameserver di CloudKilat | Pemilik, dipandu | Cloudflare menulis domainnya aktif, [paling lama 24 jam](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) |
| 3 | Cadangkan setelan Caddy server, catat keadaan dua proyek lain | Agent | Ada pembanding sebelum dan sesudah |
| 4 | Pasang Docker tanpa root dan akun `bantuumkm` | Agent, sesudah diizinkan | Docker versi root mati, dua proyek lain tetap menjawab |
| 5 | Buat kunci rahasia di server, simpan salinannya di dua tempat | Agent membuat, pemilik menyimpan | Kuncinya tidak pernah lewat chat |
| 6 | Pasang BantuUMKM, periksa dari dalam | Agent | Situs, dashboard, API, dan database sehat |
| 7 | Tambah satu berkas ke Caddy server, periksa, lalu muat ulang tanpa mematikan | Agent, sesudah diizinkan | Dua proyek lain tetap menjawab |
| 8 | Arahkan DNS, mode [Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/) | Pemilik, dipandu | Terbuka dari HP lewat HTTPS |
| 9 | Buat admin pertama, isi kontak dan alamat usaha | Pemilik, dipandu | Tampil di halaman Kontak |
| 10 | Periksa dari luar: admin ditolak, pendaftaran tertutup, nyala lagi sesudah layanannya dihidupkan ulang | Agent | Semua lolos |
| 11 | Cadangan ke Cloudflare R2 | Keduanya | Pernah dipulihkan |
| 12 | Kirim [pesan ke Midtrans dan DOKU](draf-pesan-partner.md) | Pemilik | Terkirim |

**Hasil 28 Des 2026:** versi `ed2f801324ec` terpasang, [uji saling membobolnya lolos](https://github.com/mhdfrhan/bantuumkm-v2/actions/runs/52271096810), dan layanan dua proyek lain tidak pernah mati. Sertifikat aslinya baru bisa didapat sesudah langkah 2 dan 8. Cadangan setelan Caddy ada di `/root/cadangan-sebelum-bantuumkm`.

Kalau langkah 4 atau 7 membuat proyek lain bermasalah, langsung dibalikkan: berkas Caddy dicabut dan dimuat ulang, layanan BantuUMKM dimatikan.

## Yang dibutuhkan dari pemilik
- Akun Cloudflare yang memegang domain dua proyek lain, atau akun baru.
- Nomor WA, email, jam balas, dan alamat usaha buat situs.
- Alamat internet yang dipakai membuka admin. Internet rumah sering ganti alamat, jadi kalau berubah harus diperbarui lewat satu perintah.
