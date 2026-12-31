"""Urutan yang dilakukan alat gambar. Satu adegan satu panduan, gambarnya diambil berurutan di layar yang sama.

ADEGAN["<kelompok>/<kunci panduan>"] = {"usaha": nama usaha contoh, "gambar": [(nama gambar, [langkah sebelum dipotret], yang dilingkari)]}
Nama usaha contoh: Toko Bu Sari, Kopi Pojok, Laundry Bersih, Bengkel Maju Jaya, Pangkas Rapi, Lensa Sewa, Grosir Sumber Jaya, Dapur Roti Hana, Studio Garis, Konter Jempol.
Jenis lain ditulis "jenis:katering". Usahanya kosong, jadi barang dan kasirnya diisi dulu lewat langkah di gambar pertama.
Langkah yang bisa dipakai:
  ("menu", "Jual")            buka menu, di HP otomatis lewat Lainnya kalau perlu
  ("lainnya",)                buka menu Lainnya. Di laptop tidak melakukan apa-apa
  ("tekan", "Bayar")          tekan tombol, tautan, atau pilihan dengan nama itu
  ("isi", "Namanya", "Teh")   isi kolom dengan label itu
  ("pilih", "Per apa?", "kg") pilih dari daftar turun
  ("gulir", "Terbitkan")      geser sampai tulisannya kelihatan
  ("tunggu", 4)               diam empat detik, misalnya sampai kabar di atas hilang
  ("buka", "/fitur")          buka alamat. Cuma buat persiapan yang tidak ada di panduan
  ("nyala", "Toko online")    nyalakan sakelar dengan nama itu
  ("hp", langkah), ("laptop", langkah)   cuma dijalankan di perangkat itu
Yang dilingkari satu nama. Beda di HP dan laptop: ("yang di HP", "yang di laptop"). Tidak ada: None.
"""
BELI_TOKO = [("menu", "Fitur tambahan"), ("tekan", "Katalog dan pesanan online"), ("tekan", "Lanjut beli"), ("tekan", "Lanjut bayar"), ("tekan", "Anggap udah dibayar"), ("tekan", "Selesai"), ("buka", "/fitur"), ("nyala", "Toko online")]

ADEGAN = {
    "umum/barang": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Barang dan layanan"),
        ("tambah", [("menu", "Barang dan layanan")], "Tambah"),
        ("isi", [("tekan", "Tambah"), ("isi", "Namanya", "Teh botol"), ("isi", "Harga", "5000")], None),
    ]},
    "retail/jual": {"usaha": "Toko Bu Sari", "gambar": [
        ("pilih", [("menu", "Jual"), ("tekan", "Minyak goreng"), ("tekan", "Mi goreng")], "Mi goreng"),
        ("keranjang", [("hp", ("tekan", "2 jenis barang"))], "Bayar"),
        ("tunai", [("tekan", "Bayar"), ("tekan", "Rp50.000")], "Rp50.000"),
        ("terima", [], "Terima uangnya"),
    ]},
    "tambahan/toko-online-beli": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Fitur tambahan"),
        ("pilih", [("menu", "Fitur tambahan"), ("gulir", "Katalog dan pesanan online")], "Katalog dan pesanan online"),
        ("contoh", [("tekan", "Katalog dan pesanan online")], "Lanjut beli"),
        ("bayar", [("tekan", "Lanjut beli")], "Lanjut bayar"),
    ]},
    "tambahan/toko-online-sesudah": {"usaha": "Toko Bu Sari", "gambar": [
        ("rupa", [*BELI_TOKO, ("menu", "Toko online")], None),
        ("terbit", [("tekan", "Segar"), ("nyala", "Tampilkan Beras"), ("nyala", "Tampilkan Air galon"), ("tunggu", 4)], "Terbitkan"),
    ]},
}
