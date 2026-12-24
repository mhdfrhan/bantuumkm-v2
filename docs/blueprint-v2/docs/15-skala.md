# 15 · Rencana kapasitas 10.000 UMKM
Ini skenario sintetis untuk load test. Ganti asumsi setelah pilot. Jumlah tenant tidak otomatis menunjukkan pengguna serentak atau ukuran server.

## Model beban
| Asumsi | Perhitungan |
|---|---|
| 10.000 tenant × 1,5 outlet rata-rata | 15.000 outlet |
| 100 nota per outlet per hari | 1.500.000 nota/hari, 45 juta per 30 hari |
| 4 baris per nota | 6 juta detail/hari, 180 juta per 30 hari di luar mutasi dan indeks |
| 20% transaksi pada jam tersibuk | 300.000 / 3.600 ≈ 83,3 penjualan/detik |
| Lonjakan 3 kali rata-rata jam sibuk | 250 penjualan/detik |
| 5 permintaan baca per penjualan | 1.250 baca + 250 tulis ≈ 1.500 request/detik, di luar trafik lain |
| 3.000 terminal menyusul 20 nota dalam 5 menit | 60.000 / 300 = 200 nota/detik tambahan. Bersamaan puncak menjadi 450 nota/detik |

Satu nota dapat menghasilkan banyak operasi DB. Permintaan batch dapat berisi banyak nota. Ukur keduanya. Estimasi penyimpanan dengan mengisi sampel realistis dan mengukur tabel, indeks, WAL, backup, lampiran dan pertumbuhan. Jangan menebak kapasitas VPS dari RPS saja.

## Urutan tindakan berdasarkan metrik
1. Simpan query lambat tersamarkan. Benahi N+1, pagination dan indeks. Gunakan ringkasan penjualan per outlet per hari. Tampilkan waktu hitung terakhir. Jangan menjalankan laporan historis berat di jalur kasir.
2. API stateless di belakang load balancer. Tentukan anggaran pool dari batas DB dikurangi cadangan admin, worker, migrasi dan failover. Contoh 200 koneksi − 80 cadangan = 120, paling banyak 20 per replika bila maksimum 6 replika aktif termasuk saat rolling deploy.
3. Pisahkan antrean sinkronisasi, notifikasi dan ekspor. Beri kuota per tenant/perangkat dan batas batch. Sisakan kapasitas untuk kasir online. Jitter saat reconnect. Tunda ekspor dan dashboard mahal lebih dahulu saat padat.
4. Cache katalog berversi menurut tenant, bisnis, outlet, izin dan versi. Jangan memakai cache untuk memutuskan pembayaran atau stok terakhir. Baca data sensitif terhadap jeda dari primary. Gunakan replika untuk laporan toleran keterlambatan setelah memantau lag.
5. Pertimbangkan partisi waktu untuk tabel besar setelah bukti dari query plan dan pemeliharaan. Jaga keunikan operasi lintas partisi dengan registri terpisah. Pisahkan layanan bila hambatan yang terukur membenarkan biaya.

## Skenario uji staging
Seed sintetis 10.000 tenant dengan beberapa outlet sangat ramai. Jalankan k6 atau alat sejenis. Pemanasan 10 menit → puncak 30 menit → reconnect bersamaan 5 menit → pulih 15 menit → uji stabil 4 jam. Ulangi saat satu API dimatikan, worker tertunda dan provider lambat. Uji satu SKU populer saat stok tinggal satu. Jalankan laporan sambil kasir aktif.

Lulus bila target 14 tercapai di puncak normal, 5xx <0,5%, backlog kembali normal ≤15 menit, tidak ada data bocor, penjualan terkonfirmasi hilang atau efek ganda. Cocokkan agregat stok, penjualan, pembayaran dan kas per tenant setelah tes. Simpan konfigurasi mesin, dataset, p50/p95/p99, lock, CPU, RAM, I/O dan biaya. Angka kapasitas baru boleh dipublikasikan setelah tes terulang.
