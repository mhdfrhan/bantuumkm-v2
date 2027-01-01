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
from datetime import date, timedelta

BELI_TOKO = [("menu", "Fitur tambahan"), ("tekan", "Katalog dan pesanan online"), ("tekan", "Lanjut beli"), ("tekan", "Lanjut bayar"), ("tekan", "Anggap udah dibayar"), ("tekan", "Selesai"), ("buka", "/fitur"), ("nyala", "Toko online")]

def beli_tambahan(nama):
    """Beli fitur tambahan di usaha contoh supaya layar sesudah bayarnya kebuka."""
    return [("menu", "Fitur tambahan"), ("gulir", nama), ("tekan", nama), ("tekan", "Lanjut beli"), ("tekan", "Lanjut bayar"), ("tekan", "Anggap udah dibayar"), ("tekan", "Selesai"), ("tunggu", 4)]

def tiga_hari():
    """Tiga hari kerja mulai lusa, ditulis sama persis seperti di pilihan jadwal."""
    h = [date.today() + timedelta(n) for n in range(2, 8)]
    return [f"{'Sen Sel Rab Kam Jum Sab Min'.split()[d.weekday()]}, {d.day} {'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split()[d.month - 1]}" for d in h if d.weekday() != 6][:3]

def siapkan(barang, alur=None, kasir=True):
    """Isi beberapa barang di usaha jenis: yang masih kosong, atur cara kerjanya kalau perlu, lalu buka kasir."""
    l = []
    if alur:
        l += [("buka", "/pengaturan"), ("tekan", "Pilih caranya"), ("tekan", alur[0]), ("tekan", alur[1]), ("tekan", "Pakai cara ini")]
    l.append(("buka", "/katalog"))
    for item in barang:
        nama, harga = item[0], item[1]
        l += [("tekan", "Tambah")]
        if len(item) > 3 and item[3]:
            l += [("tekan", item[3])]
        l += [("isi", "Namanya", nama), ("isi", "Harga", harga)]
        if len(item) > 2 and item[2]:
            l += [("isi", "Per apa?", item[2])]
        l += [("tekan", "Simpan")]
    if kasir:
        l += [("buka", "/kas"), ("isi", "Uang awal di laci", "200000"), ("tekan", "Buka kasir")]
    return l

def siapkan_tunggal(tujuan, barang, kasir=True, via=("Kafe & kedai kopi", "Makan dulu, bayar di akhir")):
    """Aktifkan cara bawaan buat usaha jenis: yang cuma punya satu cara, lalu isi barang dan buka kasir."""
    return [
        ("buka", "/pengaturan"),
        ("tekan", "Ganti jenis usaha"), ("tekan", via[0]), ("tekan", "Ganti sekarang"),
        ("tekan", "Pilih caranya"), ("tekan", via[1]), ("tekan", "Pakai cara ini"),
        ("tekan", "Ganti jenis usaha"), ("tekan", tujuan), ("tekan", "Ganti sekarang"),
        *siapkan(barang, kasir=kasir),
    ]

ADEGAN = {
    "umum/barang": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Barang dan layanan"),
        ("tambah", [("menu", "Barang dan layanan")], "Tambah"),
        ("isi", [("tekan", "Tambah"), ("isi", "Namanya", "Teh botol"), ("isi", "Harga", "5000")], None),
    ]},
    "umum/tutup-kasir": {"usaha": "Toko Bu Sari", "gambar": [
        ("buka", [], "Kas"),
        ("cek", [("tekan", "Kas")], None),
        ("tutup", [("isi", "Uang yang kamu hitung", "363000"), ("gulir", "Tutup hari ini")], "Tutup hari ini"),
    ]},
    "umum/pengeluaran": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Pengeluaran"),
        ("catat", [("menu", "Pengeluaran")], "Catat uang keluar"),
        ("isi", [("tekan", "Catat uang keluar"), ("isi", "Buat apa?", "Beli plastik dan lakban"), ("isi", "Berapa?", "35000"), ("gulir", "Simpan")], "Simpan"),
    ]},
    "umum/karyawan": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Karyawan dan akses"),
        ("tambah", [("menu", "Karyawan dan akses")], "Tambah"),
        ("isi", [("tekan", "Tambah"), ("isi", "Namanya", "Siti"), ("isi", "Nomor WA", "0812 0000 0144")], None),
        ("simpan", [("pilih", "Kerja sebagai", "Kasir"), ("gulir", "Tambah")], "Tambah"),
    ]},
    "umum/laporan": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Laporan"),
        ("rentang", [("menu", "Laporan"), ("tekan", "7 hari")], "7 hari"),
        ("unduh", [("tekan", "30 hari")], "Unduh"),
    ]},
    "umum/bantuan": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",), ("gulir", "Bantuan")], "Bantuan"),
        ("tanya", [("menu", "Bantuan")], "Tanya tim kami"),
        ("isi", [("tekan", "Tanya tim kami"), ("isi", "Singkatnya", "Printer struk belum tersambung"), ("isi", "Ceritanya", "Udah nyala bluetooth tapi belum muncul di daftar perangkat.")], None),
        ("kirim", [("gulir", "Kirim")], "Kirim"),
    ]},
    "retail/jual": {"usaha": "Toko Bu Sari", "gambar": [
        ("pilih", [("menu", "Jual"), ("tekan", "Minyak goreng"), ("tekan", "Mi goreng")], "Mi goreng"),
        ("keranjang", [("hp", ("tekan", "2 jenis barang"))], "Bayar"),
        ("tunai", [("tekan", "Bayar"), ("tekan", "Rp50.000")], "Rp50.000"),
        ("terima", [], "Terima uangnya"),
    ]},
    "retail/pesanan": {"usaha": "jenis:online", "gambar": [
        ("tambah", [*siapkan([("Kemeja linen M", "145000", "pcs"), ("Totebag kanvas", "75000", "pcs")], ("Pesan dulu, diambil atau diantar", "Pesanan marketplace")), ("tekan", "Pesanan"), ("tunggu", 4)], "Tambah"),
        ("nomor", [("tekan", "Tambah"), ("isi", "Punya siapa?", "Dina Putri"), ("tekan", "Pilih"), ("pilih", "Yang dipesan, baris 1", "Kemeja linen M"), ("isi", "Nomor pesanan di aplikasi", "SHP-9021"), ("hp", ("gulir", "Nomor pesanan di aplikasi")), ("laptop", ("gulir", "Simpan"))], (None, "Simpan")),
        ("kemas", [("tekan", "Simpan"), ("tunggu", 4)], "Lanjut: Dikemas"),
        ("kirim", [("tekan", "Lanjut: Dikemas"), ("hp", ("tekan", "Dikemas")), ("tunggu", 4)], "Lanjut: Dikirim"),
        ("cair", [("tekan", "Lanjut: Dikirim"), ("hp", ("tekan", "Dikirim")), ("tekan", "Lanjut: Diterima"), ("hp", ("tekan", "Diterima")), ("tekan", "Kemeja linen M 1 pcs"), ("tekan", "Terima bayaran"), ("tekan", "Transfer"), ("tunggu", 4)], "Uangnya udah diterima"),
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
    "tambahan/tambahan-staf-beli": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Fitur tambahan"),
        ("pilih", [("menu", "Fitur tambahan"), ("gulir", "Tambahan 5 staf")], "Tambahan 5 staf"),
        ("contoh", [("tekan", "Tambahan 5 staf")], "Lanjut beli"),
        ("bayar", [("tekan", "Lanjut beli")], "Lanjut bayar"),
    ]},
    "tambahan/tambahan-staf-sesudah": {"usaha": "Toko Bu Sari", "gambar": [
        ("tambah", [*beli_tambahan("Tambahan 5 staf"), ("menu", "Karyawan dan akses")], "Tambah"),
        ("isi", [("tekan", "Tambah"), ("isi", "Namanya", "Hendra"), ("isi", "Nomor WA", "0812 0000 0155")], None),
        ("simpan", [("pilih", "Kerja sebagai", "Kasir"), ("gulir", "Tambah")], "Tambah"),
    ]},
    "tambahan/tambahan-cabang-beli": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Fitur tambahan"),
        ("pilih", [("menu", "Fitur tambahan"), ("gulir", "Tambahan 1 cabang")], "Tambahan 1 cabang"),
        ("contoh", [("tekan", "Tambahan 1 cabang")], "Lanjut beli"),
        ("bayar", [("tekan", "Lanjut beli")], "Lanjut bayar"),
    ]},
    "tambahan/tambahan-cabang-sesudah": {"usaha": "Toko Bu Sari", "gambar": [
        ("tambah", [*beli_tambahan("Tambahan 1 cabang"), ("menu", "Cabang dan perangkat")], "Tambah cabang"),
        ("isi", [("tekan", "Tambah cabang"), ("isi", "Nama cabangnya", "Pasar Baru")], "Tambah cabang"),
    ]},
    "tambahan/desain-nota-beli": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Fitur tambahan"),
        ("pilih", [("menu", "Fitur tambahan"), ("gulir", "Desain nota premium")], "Desain nota premium"),
        ("contoh", [("tekan", "Desain nota premium")], "Lanjut beli"),
        ("bayar", [("tekan", "Lanjut beli")], "Lanjut bayar"),
    ]},
    "tambahan/desain-nota-sesudah": {"usaha": "Toko Bu Sari", "gambar": [
        ("atur", [*beli_tambahan("Desain nota premium"), ("menu", "Pengaturan"), ("gulir", "Atur nota")], "Atur nota"),
        ("hias", [("tekan", "Atur nota"), ("isi", "Tagline", "Sembako lengkap, harga bersahabat"), ("isi", "Instagram", "tokobusari"), ("gulir", "Logo usaha")], None),
        ("gaya", [("tekan", "Rapi"), ("gulir", "Rapi")], "Rapi"),
        ("simpan", [("gulir", "Simpan")], "Simpan"),
    ]},
    "tambahan/bantuan-atur-usaha-beli": {"usaha": "Toko Bu Sari", "gambar": [
        ("menu", [("lainnya",)], "Fitur tambahan"),
        ("pilih", [("menu", "Fitur tambahan"), ("gulir", "Bantuan atur usaha")], "Bantuan atur usaha"),
        ("contoh", [("tekan", "Bantuan atur usaha")], "Lanjut beli"),
        ("bayar", [("tekan", "Lanjut beli")], "Lanjut bayar"),
    ]},
    "tambahan/bantuan-atur-usaha-sesudah": {"usaha": "Toko Bu Sari", "gambar": [
        ("tiket", [*beli_tambahan("Bantuan atur usaha"), ("buka", "/bantuan"), ("gulir", "Bantuan atur usaha")], "Bantuan atur usaha"),
        ("jadwal", [("tekan", "Bantuan atur usaha"), *[("pilih", f"Pilihan {n}", h) for n, h in enumerate(tiga_hari(), 1)], ("gulir", "Kirim jadwal")], "Kirim jadwal"),
    ]},
    "fnb/bayar-dulu": {"usaha": "jenis:kafe", "gambar": [
        ("pilih", [*siapkan([("Es kopi susu", "22000"), ("Matcha latte", "25000"), ("Roti bakar", "18000")], ("Makan dulu, bayar di akhir", "Bayar dulu, diantar ke meja")), ("menu", "Pesanan"), ("tunggu", 4), ("tekan", "Es kopi susu"), ("tekan", "Roti bakar")], "Roti bakar"),
        ("keranjang", [("hp", ("tekan", "2 jenis barang"))], "Bayar"),
        ("meja", [("tekan", "Bayar"), ("isi", "Nomor meja", "4"), ("tekan", "Rp50.000"), ("hp", ("gulir", "Nomor meja"))], "Tunai"),
        ("terima", [], "Terima uangnya"),
        ("dapur", [("tekan", "Terima uangnya"), ("tekan", "Pembeli berikutnya"), ("tekan", "Dapur"), ("tunggu", 4)], "Mulai bikin"),
    ]},
    "fnb/makan-dulu": {"usaha": "Kopi Pojok", "gambar": [
        ("meja", [("menu", "Pesanan"), ("gulir", "Meja 3")], "Meja 3"),
        ("kirim", [("tekan", "Meja 3"), ("tekan", "Nasi goreng"), ("tekan", "Es teh lemon"), ("hp", ("tekan", "2 jenis barang"))], "Kirim ke dapur"),
        ("dapur", [("tekan", "Kirim ke dapur"), ("tekan", "Dapur"), ("tunggu", 4), ("gulir", "Mulai bikin")], "Mulai bikin"),
        ("tagihan", [("tekan", "Pesanan"), ("tekan", "Meja 1")], "Bayar"),
        ("bayar", [("tekan", "Bayar")], "Uangnya udah diterima"),
    ]},
    "fnb/langsung": {"usaha": "jenis:gerobak", "gambar": [
        ("pilih", [*siapkan([("Martabak manis", "25000"), ("Martabak telur", "30000"), ("Es teh manis", "5000")], ("Bayar dulu, ambil sendiri", "Pilih, bayar, langsung dibawa")), ("menu", "Jual"), ("tunggu", 4), ("tekan", "Martabak manis"), ("tekan", "Es teh manis")], "Es teh manis"),
        ("keranjang", [("hp", ("tekan", "2 jenis barang"))], "Bayar"),
        ("tunai", [("tekan", "Bayar"), ("tekan", "Rp50.000")], "Rp50.000"),
        ("terima", [], "Terima uangnya"),
    ]},
    "fnb/tanggal": {"usaha": "jenis:katering", "gambar": [
        ("tambah", [*siapkan_tunggal("Katering", [("Nasi kotak ayam bakar", "30000"), ("Nasi kotak rendang", "35000"), ("Snack box", "15000")]), ("menu", "Pesanan"), ("tunggu", 4)], "Tambah"),
        ("isi", [("tekan", "Tambah"), ("isi", "Punya siapa?", "Bu Ratna"), ("tekan", "Pilih"), ("pilih", "Yang dipesan, baris 1", "Nasi kotak ayam bakar"), ("isi", "Jumlah Nasi kotak ayam bakar", "30"), ("isi", "Buat kapan?", "2027-01-10T10:00")], None),
        ("muka", [("isi", "Alamat antar", "Jl. Melati No. 12"), ("isi", "Dibayar sekarang", "500000"), ("gulir", "Simpan")], "Simpan"),
        ("jalan", [("tekan", "Simpan"), ("tunggu", 4)], "Lanjut: Dikemas"),
        ("lunasi", [("tekan", "Nasi kotak ayam bakar 30 porsi"), ("tekan", "Terima bayaran")], "Uangnya udah diterima"),
    ]},
    "fnb/aplikasi": {"usaha": "jenis:cloud_kitchen", "gambar": [
        ("pilih", [*siapkan_tunggal("Dapur pesanan online", [("Ayam geprek", "22000"), ("Rice bowl teriyaki", "28000"), ("Es jeruk", "10000")]), ("menu", "Pesanan"), ("tunggu", 4), ("tekan", "Ayam geprek"), ("tekan", "Es jeruk")], "Es jeruk"),
        ("nomor", [("hp", ("tekan", "2 jenis barang")), ("isi", "Nomor pesanan di aplikasi", "GF-412"), ("gulir", "Nomor pesanan di aplikasi (boleh kosong)")], "Bikin dulu, bayar belakangan"),
        ("dapur", [("tekan", "Bikin dulu, bayar belakangan"), ("tekan", "Dapur"), ("tunggu", 4)], "Mulai bikin"),
        ("ambil", [("tekan", "Mulai bikin"), ("tekan", "Siap semua"), ("tunggu", 4)], "Udah diambil"),
    ]},
    "work/titip": {"usaha": "Laundry Bersih", "gambar": [
        ("terima", [("tekan", "Pesanan"), ("hp", ("tekan", "Terima cucian")), ("isi", "Punya siapa?", "Bu Ratna"), ("tekan", "Cuci kering setrika")], "Cuci kering setrika"),
        ("hitung", [("isi", "Berat Cuci kering setrika", "4"), ("gulir", "Terima")], "Terima"),
        ("proses", [("tekan", "Terima"), ("tekan", "Proses"), ("tunggu", 4)], "Mulai cuci"),
        ("ambil", [("tekan", "Siap diambil"), ("gulir", "Bayar dan serahin")], "Bayar dan serahin"),
        ("bayar", [("tekan", "Bayar dan serahin")], "Uangnya udah diterima"),
    ]},
    "work/tunggu": {"usaha": "jenis:print", "gambar": [
        ("pilih", [*siapkan([("Cetak warna A4", "2000", "lembar"), ("Fotokopi A4", "500", "lembar"), ("Jilid lakban", "5000", "buah")], ("Disetujui dulu baru dikerjain", "Ditunggu sampai jadi")), ("tekan", "Pesanan"), ("tunggu", 4), ("hp", ("tekan", "Terima cetakan")), ("isi", "Punya siapa?", "Pak Andi"), ("tekan", "Cetak warna A4")], "Cetak warna A4"),
        ("masuk", [("isi", "Jumlah Cetak warna A4", "20"), ("isi", "Ukurannya", "A4"), ("isi", "Finishing", "Jilid lakban"), ("gulir", "Terima")], "Terima"),
        ("proses", [("tekan", "Terima"), ("tekan", "Proses"), ("tunggu", 4)], "Mulai cek desain"),
        ("ambil", [("tekan", "Mulai cek desain"), ("tekan", "Cek desain beres"), ("tekan", "Cetak beres"), ("tekan", "Finishing beres"), ("tekan", "Hitung beres"), ("tekan", "Lolos, siap diambil"), ("tekan", "Siap diambil"), ("tunggu", 4)], "Bayar dan serahin"),
        ("bayar", [("tekan", "Bayar dan serahin")], "Uangnya udah diterima"),
    ]},
    "booking/antre": {"usaha": "Pangkas Rapi", "gambar": [
        ("nomor", [("tekan", "Antrean"), ("tekan", "Ambil nomor"), ("isi", "Namanya siapa?", "Bima"), ("pilih", "Mau apa?", "Potong rambut, Rp35.000")], "Masukin antrean"),
        ("panggil", [("tekan", "Masukin antrean"), ("tunggu", 4), ("tekan", "Panggil")], "Ucok"),
        ("selesai", [("tekan", "Ucok"), ("tunggu", 4)], "Selesai, Rp35.000"),
        ("bayar", [("tekan", "Selesai, Rp35.000")], "Uangnya udah diterima"),
    ]},
    "booking/janji": {"usaha": "Pangkas Rapi", "gambar": [
        ("tambah", [("tekan", "Jadwal")], "Catat jadwal"),
        ("isi", [("tekan", "Catat jadwal"), ("isi", "Punya siapa?", "Rudi"), ("tekan", "Pilih"), ("pilih", "Layanan yang dipilih, baris 1", "Potong rambut"), ("pilih", "Siapa yang kerjain?", "Ucok")], None),
        ("datang", [("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Aldi")], "Udah datang"),
        ("selesai", [("tekan", "Udah datang"), ("tunggu", 4)], "Selesai dilayani, Rp35.000"),
        ("bayar", [("tekan", "Selesai dilayani, Rp35.000")], "Uangnya udah diterima"),
    ]},
    "booking/bayar-awal": {"usaha": "jenis:sport", "gambar": [
        ("tambah", [*siapkan([("Lapangan badminton", "60000", "jam"), ("Sewa raket", "15000", "pasang")], ("Janji pakai uang muka", "Bayar lunas dulu, baru pakai")), ("tekan", "Jadwal"), ("tunggu", 4)], "Catat jadwal"),
        ("isi", [("tekan", "Catat jadwal"), ("isi", "Punya siapa?", "Pak Rudi"), ("tekan", "Pilih"), ("pilih", "Layanan yang dipilih, baris 1", "Lapangan badminton")], None),
        ("bayar", [("isi", "Dibayar sekarang", "60000"), ("gulir", "Simpan")], "Simpan"),
        ("datang", [("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Pak Rudi")], "Udah datang"),
        ("selesai", [("tekan", "Udah datang"), ("tunggu", 4)], "Selesai dilayani"),
    ]},
    "booking/dititip": {"usaha": "jenis:groom", "gambar": [
        ("tambah", [*siapkan_tunggal("Grooming hewan", [("Mandi sehat", "75000", "ekor"), ("Potong kuku", "25000", "ekor")], via=("Lapangan olahraga", "Janji pakai uang muka")), ("tekan", "Jadwal"), ("tunggu", 4)], "Catat jadwal"),
        ("isi", [("tekan", "Catat jadwal"), ("isi", "Punya siapa?", "Mbak Tia"), ("tekan", "Pilih"), ("pilih", "Layanan yang dipilih, baris 1", "Mandi sehat")], None),
        ("titip", [("gulir", "Simpan"), ("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Mbak Tia")], "Udah dititip"),
        ("siap", [("tekan", "Udah dititip"), ("tunggu", 4)], "Siap dijemput"),
        ("jemput", [("tekan", "Siap dijemput"), ("tunggu", 4)], "Dijemput, Rp75.000"),
    ]},
    "booking/kelas": {"usaha": "jenis:course", "gambar": [
        ("bikin", [*siapkan([("Bahasa Inggris 8x", "450000", "paket"), ("Desain grafis 8x", "500000", "paket")], ("Iuran tiap bulan", "Kelas dengan jadwal tetap")), ("tekan", "Jadwal"), ("tunggu", 4), ("tekan", "Bikin kelas"), ("isi", "Nama kelasnya", "Bahasa Inggris Dasar"), ("isi", "Berapa kursi?", "10"), ("tekan", "Sen"), ("tekan", "Rab")], None),
        ("daftar", [("tekan", "Simpan kelas"), ("tunggu", 4)], "Daftarin murid"),
        ("murid", [("tekan", "Daftarin murid"), ("isi", "Nama muridnya", "Nadia"), ("pilih", "Ambil paket apa?", "Bahasa Inggris 8x, Rp450.000"), ("gulir", "Daftarin")], "Daftarin"),
        ("absen", [("tekan", "Daftarin"), ("tunggu", 4), ("tekan", "Murid dan absen")], "Hadir"),
    ]},
    "repair/cepat": {"usaha": "Bengkel Maju Jaya", "gambar": [
        ("terima", [("tekan", "Pekerjaan"), ("tekan", "Terima servis"), ("tekan", "Servis cepat"), ("isi", "Punya siapa?", "Pak Hendra"), ("isi", "Barang dan keluhannya", "Ganti oli mesin")], None),
        ("biaya", [("isi", "Nomor polisi", "BM 4521 KK"), ("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Pilih"), ("pilih", "Suku cadang, baris 1", "Oli mesin 0,8 liter"), ("gulir", "Setuju Rp52.000, mulai kerjain")], "Setuju Rp52.000, mulai kerjain"),
        ("serah", [("tekan", "Setuju Rp52.000, mulai kerjain"), ("tunggu", 4), ("tekan", "7 hari"), ("gulir", "Terima Rp52.000 dan serahin")], "Terima Rp52.000 dan serahin"),
        ("bayar", [("tekan", "Terima Rp52.000 dan serahin")], "Uangnya udah diterima"),
    ]},
    "repair/cek": {"usaha": "Bengkel Maju Jaya", "gambar": [
        ("periksa", [("tekan", "Pekerjaan"), ("tekan", "BM 2041 RN"), ("tekan", "Rem Ganti"), ("tekan", "Oli Bagus"), ("tekan", "Ban Bagus")], "Rem Ganti"),
        ("ajukan", [("tekan", "Pilih"), ("pilih", "Suku cadang, baris 1", "Kampas rem depan"), ("gulir", "Ajukan Rp65.000")], "Ajukan Rp65.000"),
        ("setuju", [("tekan", "Ajukan Rp65.000"), ("tunggu", 4), ("gulir", "Chat WA")], "Chat WA"),
        ("kerja", [("tekan", "Chat WA"), ("tunggu", 4), ("gulir", "Mulai kerjain")], "Mulai kerjain"),
        ("bayar", [("tekan", "Mulai kerjain"), ("tekan", "Selesai, tinggal tes"), ("tekan", "Terima Rp65.000 dan serahin"), ("tunggu", 4)], "Uangnya udah diterima"),
    ]},
    "repair/datang": {"usaha": "jenis:appliance", "gambar": [
        ("jadwal", [*siapkan([("Kapasitor AC", "120000", "buah", "Barang"), ("Isi freon R32", "175000", "kali", "Jasa"), ("Cuci AC 1 PK", "85000", "unit", "Jasa")], ("Dicek, disetujui, baru dikerjain", "Teknisi datang ke rumah")), ("tekan", "Pekerjaan"), ("tunggu", 4), ("tekan", "Terima servis"), ("isi", "Punya siapa?", "Bu Maya"), ("isi", "Barang dan keluhannya", "AC kamar nggak dingin"), ("isi", "Teknisi datang kapan?", "2027-01-02T10:00")], None),
        ("periksa", [("isi", "Alamat kunjungan", "Jl. Sudirman No. 18"), ("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Mesin Ganti"), ("tekan", "Listrik Bagus")], "Mesin Ganti"),
        ("ajukan", [("tekan", "Pilih"), ("pilih", "Suku cadang, baris 1", "Kapasitor AC"), ("gulir", "Ajukan Rp120.000")], "Ajukan Rp120.000"),
        ("setuju", [("tekan", "Ajukan Rp120.000"), ("tunggu", 4), ("gulir", "Datang langsung")], "Datang langsung"),
        ("bayar", [("tekan", "Datang langsung"), ("tekan", "Mulai kerjain"), ("tekan", "Selesai, tinggal tes"), ("tekan", "Terima Rp120.000 dan serahin"), ("tunggu", 4)], "Uangnya udah diterima"),
    ]},
    "rental/sewa": {"usaha": "Lensa Sewa", "gambar": [
        ("kalender", [("tekan", "Kalender")], "Sewa baru"),
        ("pesan", [("tekan", "Sewa baru"), ("pilih", "Jumlah Kamera mirrorless", "1 unit"), ("isi", "Siapa yang sewa?", "Budi")], None),
        ("serah", [("tekan", "Pesan"), ("tunggu", 4), ("tekan", "Keluar"), ("tekan", "Serahin"), ("isi", "Kondisinya waktu keluar", "Mulus, lengkap"), ("gulir", "Barangnya udah dibawa")], "Barangnya udah dibawa"),
        ("kembali", [("tekan", "Barangnya udah dibawa"), ("tunggu", 4), ("tekan", "Kembali")], "Terima barangnya"),
        ("balikin", [("tekan", "Terima barangnya"), ("gulir", "Balikin Rp100.000")], "Balikin Rp100.000"),
    ]},
    "rental/acara": {"usaha": "jenis:event", "gambar": [
        ("pesan", [*siapkan([("Tenda 4x6", "350000", "hari"), ("Kursi lipat 50 buah", "250000", "hari"), ("Sound system", "400000", "hari")], ("Pesan tanggal, terus ambil", "Diantar, dipasang, dibongkar")), ("tekan", "Kalender"), ("tunggu", 4), ("tekan", "Sewa baru"), ("pilih", "Jumlah Tenda 4x6", "1 unit"), ("pilih", "Jumlah Sound system", "1 unit"), ("isi", "Siapa yang sewa?", "Pak Gunawan"), ("isi", "Diantar kapan?", "2027-01-04T08:00")], None),
        ("muka", [("isi", "Alamat acaranya", "Gedung Melati"), ("isi", "Dibayar sekarang", "300000"), ("gulir", "Pesan")], "Pesan"),
        ("pasang", [("tekan", "Pesan"), ("tunggu", 4), ("tekan", "Keluar")], "Udah dipasang"),
        ("bongkar", [("tekan", "Udah dipasang"), ("tekan", "Barangnya udah dibawa"), ("tunggu", 4), ("tekan", "Kembali"), ("tekan", "Terima barangnya")], "Terima bayarannya"),
        ("lunas", [("tekan", "Terima bayarannya")], "Uangnya udah diterima"),
    ]},
    "wholesale/kirim": {"usaha": "Grosir Sumber Jaya", "gambar": [
        ("siapin", [("tekan", "Pesanan")], "Siapin barang"),
        ("kirim", [("tekan", "Siapin barang"), ("tunggu", 4), ("tekan", "Kirim")], "Berangkat"),
        ("terima", [("tekan", "Berangkat"), ("tekan", "Tutup"), ("tunggu", 4), ("gulir", "Udah diterima")], "Udah diterima"),
        ("tagihan", [("tekan", "Udah diterima"), ("tunggu", 4), ("tekan", "Tagihan"), ("hp", ("gulir", "Terima bayaran"))], "Terima bayaran"),
        ("lunas", [("tekan", "Terima bayaran")], "Uangnya udah diterima"),
    ]},
    "production/stok": {"usaha": "Dapur Roti Hana", "gambar": [
        ("rencana", [("tekan", "Produksi"), ("tekan", "Sisa jadi"), ("isi", "Nomor produksi", "TAWAR-03"), ("gulir", "Masukin rencana")], "Masukin rencana"),
        ("bahan", [("tekan", "Masukin rencana"), ("tunggu", 4), ("gulir", "Ambil bahan, mulai bikin")], "Ambil bahan, mulai bikin"),
        ("proses", [("tekan", "Ambil bahan, mulai bikin"), ("tunggu", 4), ("gulir", "Panggang beres")], "Panggang beres"),
        ("hitung", [("tekan", "Panggang beres"), ("tekan", "Dinginin beres"), ("tekan", "Kemas beres"), ("gulir", "Hitung hasilnya")], "Hitung hasilnya"),
        ("stok", [("tekan", "Hitung hasilnya")], "Masukin ke stok"),
    ]},
    "production/pesanan": {"usaha": "jenis:garment", "gambar": [
        ("tambah", [*siapkan([("Kaos seragam", "65000", "potong"), ("Kemeja kerja", "125000", "potong"), ("Jaket tim", "185000", "potong")], ("Bikin buat stok", "Bikin sesuai pesanan")), ("tekan", "Pesanan"), ("tunggu", 4)], "Tambah"),
        ("isi", [("tekan", "Tambah"), ("isi", "Punya siapa?", "Koperasi Maju"), ("tekan", "Pilih"), ("pilih", "Yang dipesan, baris 1", "Kaos seragam"), ("isi", "Jumlah Kaos seragam", "40"), ("isi", "Harus jadi kapan?", "2027-01-12T10:00")], None),
        ("muka", [("isi", "Rincian ukuran", "S 10, M 20, L 10"), ("isi", "Dibayar sekarang", "1000000"), ("gulir", "Simpan")], "Simpan"),
        ("jalan", [("tekan", "Simpan"), ("tunggu", 4)], "Lanjut: Dikemas"),
        ("lunasi", [("tekan", "Kaos seragam 40 potong"), ("tekan", "Terima bayaran")], "Uangnya udah diterima"),
    ]},
    "project/penawaran": {"usaha": "Studio Garis", "gambar": [
        ("tawar", [("tekan", "Proyek"), ("hp", ("gulir", "Isi penawaran"))], "Isi penawaran"),
        ("sepakat", [("gulir", "Klien setuju")], "Klien setuju"),
        ("tugas", [("tekan", "Klien setuju"), ("tunggu", 4), ("tekan", "Tugas"), ("tekan", "Konsep"), ("tekan", "Revisi"), ("tekan", "Berkas akhir"), ("gulir", "Kasih ke klien")], "Kasih ke klien"),
        ("tagih", [("tekan", "Tagihan"), ("hp", ("gulir", "Terima"))], "Terima"),
        ("masuk", [("tekan", "Terima"), ("gulir", "Uangnya udah masuk")], "Uangnya udah masuk"),
    ]},
    "project/acara": {"usaha": "jenis:photo", "gambar": [
        ("paket", [*siapkan_tunggal("Fotografi acara", [("Paket liputan akad", "4000000", "paket"), ("Foto wisuda", "850000", "paket")], via=("Desain grafis", "Harga tetap, langsung dikerjain")), ("tekan", "Proyek"), ("tunggu", 4), ("tekan", "Proyek baru"), ("isi", "Punya siapa?", "Rina dan Fajar"), ("isi", "Nama proyeknya", "Liputan akad nikah"), ("tekan", "Pilih"), ("pilih", "Layanan yang dipakai, baris 1", "Paket liputan akad")], None),
        ("muka", [("isi", "Tanggal acara", "2027-01-18"), ("isi", "Tempatnya", "Gedung Graha Indah"), ("isi", "Dibayar sekarang", "1500000"), ("gulir", "Simpan")], "Simpan"),
        ("tugas", [("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Tugas"), ("tekan", "Persiapan"), ("tekan", "Motret"), ("tekan", "Pilih foto"), ("tekan", "Edit"), ("tekan", "Kirim hasil"), ("gulir", "Kasih ke klien")], "Kasih ke klien"),
        ("lunasi", [("tekan", "Kasih ke klien"), ("tunggu", 4), ("tekan", "Tagihan"), ("tekan", "Terima"), ("gulir", "Uangnya udah masuk")], "Uangnya udah masuk"),
        ("cocok", [("tekan", "Uangnya udah masuk"), ("tunggu", 4), ("tekan", "Tugas"), ("gulir", "Klien cocok")], "Klien cocok"),
    ]},
    "project/datang": {"usaha": "jenis:clean", "gambar": [
        ("jadwal", [*siapkan([("Bersih rumah rutin", "250000", "kali"), ("Cuci sofa 3 dudukan", "180000", "unit")], ("Penawaran, terus bayar bertahap", "Datang ke lokasi, sekali selesai")), ("tekan", "Proyek"), ("tunggu", 4), ("tekan", "Proyek baru"), ("isi", "Punya siapa?", "Bu Sari"), ("isi", "Nama proyeknya", "Bersih rumah 2 lantai"), ("tekan", "Pilih"), ("pilih", "Layanan yang dipakai, baris 1", "Bersih rumah rutin"), ("isi", "Datang kapan?", "2027-01-05T09:00")], None),
        ("alamat", [("isi", "Alamatnya", "Jl. Kenanga No. 7"), ("isi", "Luasnya (m²)", "80"), ("gulir", "Simpan")], "Simpan"),
        ("kerja", [("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Tugas"), ("tekan", "Datang"), ("tekan", "Bersihin"), ("tekan", "Cek bareng"), ("tekan", "Foto bukti"), ("gulir", "Udah beres")], "Udah beres"),
        ("bayar", [("tekan", "Udah beres"), ("tunggu", 4), ("tekan", "Tagihan"), ("tekan", "Terima"), ("gulir", "Uangnya udah masuk")], "Uangnya udah masuk"),
    ]},
    "project/sesi": {"usaha": "jenis:consult", "gambar": [
        ("janji", [*siapkan([("Konsultasi bisnis 1 jam", "350000", "sesi"), ("Review laporan keuangan", "500000", "sesi")], ("Penawaran, terus bayar bertahap", "Per sesi")), ("tekan", "Proyek"), ("tunggu", 4), ("tekan", "Proyek baru"), ("isi", "Punya siapa?", "Pak Darma"), ("isi", "Nama proyeknya", "Konsultasi arus kas"), ("tekan", "Pilih"), ("pilih", "Layanan yang dipakai, baris 1", "Konsultasi bisnis 1 jam"), ("isi", "Sesinya kapan?", "2027-01-06T14:00")], None),
        ("simpan", [("isi", "Jenis sesinya", "Online"), ("gulir", "Simpan")], "Simpan"),
        ("sesi", [("tekan", "Simpan"), ("tunggu", 4), ("tekan", "Tugas"), ("tekan", "Siapin bahan"), ("tekan", "Sesi"), ("tekan", "Ringkasan"), ("gulir", "Udah beres")], "Udah beres"),
        ("bayar", [("tekan", "Udah beres"), ("tunggu", 4), ("tekan", "Tagihan"), ("tekan", "Terima"), ("gulir", "Uangnya udah masuk")], "Uangnya udah masuk"),
    ]},
    "digital/isi": {"usaha": "Konter Jempol", "gambar": [
        ("nomor", [("tekan", "Pesanan"), ("isi", "Nomor yang diisi", "081200000123"), ("tekan", "50 ribu")], "50 ribu"),
        ("bayar", [("isi", "Nama pembeli", "Mas Bayu"), ("gulir", "Terima Rp52.000")], "Terima Rp52.000"),
        ("proses", [("tekan", "Terima Rp52.000"), ("tunggu", 4), ("menu", "Diproses")], "Udah masuk"),
        ("bukti", [("tekan", "Udah masuk"), ("isi", "Nomor referensi pemasok", "TRX-0124"), ("gulir", "Selesai")], "Selesai"),
    ]},
    "digital/voucher": {"usaha": "jenis:voucher", "gambar": [
        ("pilih", [*siapkan([("Voucher game 50 ribu", "52000", "kode", "Jasa"), ("Voucher game 100 ribu", "102000", "kode", "Jasa"), ("Voucher streaming 1 bulan", "65000", "kode", "Jasa")]), ("tekan", "Pesanan"), ("tunggu", 4), ("tekan", "Voucher game 50 ribu")], "Voucher game 50 ribu"),
        ("bayar", [("isi", "Nama pembeli", "Raka"), ("gulir", "Terima Rp52.000")], "Terima Rp52.000"),
        ("proses", [("tekan", "Terima Rp52.000"), ("tunggu", 4), ("menu", "Diproses")], "Udah masuk"),
        ("kode", [("tekan", "Udah masuk"), ("gulir", "Selesai")], "Selesai"),
    ]},
}
