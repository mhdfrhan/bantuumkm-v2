# Kontrak katalog untuk agent
File JSON UTF-8 merupakan data desain, bukan konfigurasi produksi atau migrasi otomatis. Setiap ID stabil dan unik pada domainnya. Jangan seed harga nyata, release flag, rahasia, atau transaksi dari sini tanpa keputusan pemilik.

- templates.json → daftar kategori. steps adalah langkah antarmuka, bukan nama enum database. menu adalah label kandidat yang disaring izin. included dan optional menjelaskan modul kelompok. templates berisi id, name, specific, pricing, suggested, acceptance, phase dan capabilities. suggested adalah rekomendasi, tidak memberi hak atau membatasi seluruh katalog. capabilities adalah kemampuan yang bisa dikonfigurasi, tidak semuanya menyala saat daftar.
- addons.json → id, name, billing, price_idr, unit, requires, action, output, exit. Jika requires adalah SKU lain, verifikasi induk secara rekursif. Periksa juga kemampuan yang benar-benar telah aktif. Jangan parse label unit untuk menghitung kredit.
- rules.json → scope, jumlah manfaat, izin, lokasi UI, fase target, daftar aktor kandidat. default_released=false untuk semua SKU. Aktor harus memiliki izin tindakan dan cakupan objek yang sah. Akses pembelian hanya pemilik terverifikasi.
- examples.json → contoh tagihan numerik pengujian tanpa pajak, biaya provider atau diskon tambahan. Harga adalah usulan.
- Semua data produksi terikat versi terpublikasi. Ubah Markdown dan JSON dalam PR sama. Jika berbeda, hentikan publikasi katalog dan laporkan field konflik. Peta keputusan keamanan mengalahkan contoh.

Dari akar paket jalankan python3 tools/validate.py. Hanya memerlukan standard library Python 3.9+. Hasil sukses menjamin konsistensi referensi dan hitungan contoh yang diuji saja.
