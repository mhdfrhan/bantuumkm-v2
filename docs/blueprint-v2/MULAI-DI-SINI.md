# Ringkasan serah terima v2 untuk agent
Tujuan produk: usaha kecil memakai sedikit menu sehari-hari meski platform melayani berbagai kategori. Jangan menampilkan seluruh katalog saat login. Operasi utama setiap jenis usaha harus tetap berguna tanpa membeli otomatisasi.

## Urutan membaca berdasarkan tugas
1. [Aturan agent](AGENTS.md) dan [indeks](README.md) untuk keputusan lintas modul. Baca dokumen hak akses dan keamanan versi ini.
2. Pilih satu baris dari [backlog T01–T11](implementasi/04-aturan-agent.md). Jika sudah ada repo, inventarisasi implementasi dan tes sebelum menambah kode. Pertahankan progres pengguna.
3. Temukan [kategori](KATEGORI.md) lalu baca file usaha sasaran. Ambil hanya satu template. Baca [contoh perjalanan](implementasi/06-contoh.md) dan [aturan layar](implementasi/01-tampilan.md).
4. Untuk fitur berbayar ikuti [hak dan pembelian](bisnis/03-hak.md), [lokasi](bisnis/06-lokasi.md), [kontrak](implementasi/03-data-api.md), [uji](implementasi/05-uji.md) serta [katalog mesin](data/README.md).
5. Buat tes alur sukses, gagal, duplikat, lintas outlet, hak berakhir dan alternatif manual sebelum menandai tugas selesai.

## Keputusan yang tidak perlu ditanyakan berulang
- Go, satu backend modular multi-tenant, web pemilik, aplikasi kasir, tipe usaha adaptif. Satu identitas bisa mengelola beberapa usaha. Setiap staf memiliki identitas sendiri.
- Kategori menjelaskan jenis kegiatan. Subkategori memilih preset. Opsi gratis menyesuaikan proses. Add-on menambahkan manfaat berbayar. Izin staf tetap diperiksa terpisah. Contoh: timbang manual tersedia di kelontong, integrasi alat adalah produk opsional.
- Rancangan memisahkan tagihan BantuUMKM dari dana hasil penjualan merchant. AI memberi saran dan draf. Manusia mengonfirmasi pengeluaran dan aksi eksternal.
- Semua template dan SKU adalah rencana. Angka harga, tahapan serta limit merupakan asumsi uji. Untuk coding gunakan data sintetis dan adapter palsu. Jangan mengaktifkan vendor, tarif atau tagihan nyata berdasarkan contoh.
- Modul yang belum dibuat tidak muncul di layar produksi. Jangan membuat halaman kosong untuk semua kategori atau menganggap rekomendasi sebagai pembelian.

## Prompt awal
> Baca MULAI-DI-SINI.md, AGENTS.md dan indeks README.md. Cocokkan tugas yang diminta dengan backlog serta kondisi kode. Jika belum ada implementasi, mulai T01 saja. Sebutkan asumsi, aktor, urutan layar, perubahan data, hak dan kasus gagal. Laksanakan satu alur sampai diuji. Jika prasyarat vendor belum ada, gunakan adapter sandbox lokal. Tulis hasil uji yang sebenarnya dan catatan untuk agent berikutnya.
