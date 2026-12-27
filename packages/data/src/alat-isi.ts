/** Isi bawaan tiap alat: yang dites sebelum dikirim, langkah pasang, dan yang dicoba kalau nggak jalan. Bisa diganti dari admin. */
type IsiAlat = { uji: string[]; panduan: string[]; macet: string[] };

const LAYAR: IsiAlat = {
  uji: ['Sistemnya diperbarui', 'Aplikasi BantuUMKM terpasang', 'Layar dan baterai dicek', 'Tersambung ke printernya', 'Dites pakai akun contoh, lalu akunnya dikeluarin dan datanya dihapus'],
  panduan: ['Cas dulu sampai penuh.', 'Nyalain, terus sambungin ke WiFi atau paket data.', 'Buka aplikasi BantuUMKM, masuk pakai nomor WhatsApp dan kata sandimu sendiri.', 'Coba bikin satu penjualan, terus cetak notanya.'],
  macet: ['Nggak nyala: cas minimal 15 menit pakai kabel bawaannya, terus tahan tombol daya 10 detik.', 'Nggak bisa masuk: cek internetnya dulu. Lupa kata sandi? Tekan Lupa kata sandi di halaman masuk.', 'Printernya hilang: buka Pengaturan, Printer, terus sambungin lagi.'],
};
const KERTAS: IsiAlat = {
  uji: ['Ukurannya cocok sama printernya', 'Hasil cetaknya jelas'],
  panduan: ['Buka tutup printer, taruh gulungannya dengan ujung kertas keluar dari bawah.', 'Tarik sedikit ujungnya, terus tutup sampai bunyi klik.'],
  macet: ['Keluar kosong: kertasnya kebalik. Balik gulungannya, terus coba lagi.'],
};
const STRUK: IsiAlat = {
  uji: ['Tersambung ke HP atau tablet', 'Cetak nota contoh 3 kali', 'Tulisannya jelas dan kertasnya kepotong rapi', 'Tetap nyambung sesudah dimatiin dan dinyalain lagi'],
  panduan: ['Colok ke listrik, terus nyalain.', 'Pasang kertasnya, ujungnya keluar dari depan.', 'Nyalain Bluetooth di HP atau tablet, terus buka Pengaturan, Printer di aplikasi.', 'Pilih printernya, terus tekan Tes cetak.'],
  macet: ['Nggak ketemu: matiin printernya 10 detik, nyalain lagi, terus cari ulang dari aplikasi.', 'Cetak kosong: kertasnya kebalik.', 'Cetak putus-putus: cas dulu atau colok langsung ke listrik.'],
};
const DISPLAY: IsiAlat = {
  uji: ['Nyala dan tersambung', 'Tampilannya pas dan kebaca dari jauh'],
  panduan: ['Colok ke listrik, terus sambungin ke WiFi yang sama dengan kasirnya.', 'Buka tampilannya dari aplikasi, terus arahin ke tempat yang gampang dilihat.'],
  macet: ['Layarnya hitam: cek kabel dayanya, terus matiin dan nyalain lagi.', 'Isinya nggak ganti: cek WiFi-nya sama dengan yang dipakai kasir.'],
};

export const ISI_ALAT: Record<string, IsiAlat> = {
  tablet: LAYAR,
  hp: LAYAR,
  dudukan: { uji: ['Bautnya lengkap', 'Tabletnya pas dan nggak goyang'], panduan: ['Taruh di meja yang rata.', 'Masukin tabletnya, terus kencengin penjepitnya.'], macet: ['Goyang: kencengin baut di bagian bawah.'] },
  printer58: STRUK,
  printer80: STRUK,
  printer_label: { ...STRUK, uji: ['Tersambung ke HP atau tablet', 'Ukuran kertasnya cocok', 'Barcode hasil cetaknya bisa dipindai'], macet: ['Labelnya geser: tekan tombol kertas sekali sampai pas di garis sobek.', 'Nggak ketemu: matiin 10 detik, nyalain lagi, terus cari ulang dari aplikasi.'] },
  kertas58: KERTAS,
  kertas80: KERTAS,
  kertas_label: { ...KERTAS, uji: ['Ukurannya cocok sama printernya', 'Labelnya nempel dan nggak gampang lepas'] },
  scanner: { uji: ['5 barcode yang beda kebaca', 'Sambungannya dites sesudah dimatiin'], panduan: ['Colok atau nyalain, terus sambungin lewat Bluetooth.', 'Buka Kasir, arahin ke barcode, terus tekan tombolnya.'], macet: ['Nggak kebaca: lap barcodenya, terus jaraknya sekitar sejengkal.', 'Bunyi tapi nggak masuk: tekan dulu kolom cari di Kasir.'] },
  laci: { uji: ['Kebuka dari printer', 'Kuncinya dites'], panduan: ['Colok kabelnya ke belakang printer, lubang yang gambarnya laci.', 'Cetak satu nota. Lacinya kebuka sendiri.'], macet: ['Nggak kebuka: cek kabelnya ke printer, dan pastiin kuncinya nggak lagi terkunci.'] },
  timbangan: { uji: ['Dibandingin sama beban yang udah diketahui', 'Balik ke nol sesudah barangnya diangkat'], panduan: ['Taruh di tempat rata, jauh dari kipas.', 'Nyalain waktu masih kosong, tunggu sampai nol.'], macet: ['Angkanya goyang: pindahin ke meja yang lebih rata.', 'Nggak nol waktu kosong: tekan tombol nol.'] },
  layar_pembeli: DISPLAY,
  layar_besar: DISPLAY,
  papan_qr: { uji: ['QR-nya dipindai dan kebuka ke halaman yang benar'], panduan: ['Taruh di tempat yang gampang dijangkau pembeli.', 'Coba pindai sekali pakai HP-mu sendiri.'], macet: ['Nggak kebaca: lap permukaannya, terus hindarin pantulan lampu.'] },
  daya: { uji: ['Kabel dicabut, alatnya tetap nyala', 'Lama nyalanya dicatat'], panduan: ['Colok ke listrik dan cas sampai penuh dulu.', 'Sambungin printer dan tabletnya ke daya cadangan ini.'], macet: ['Bunyi terus: bebannya kebanyakan. Cabut satu alat.'] },
};
/** Yang boleh ditanyakan harganya dari awal: Set Ringkas, Set Toko, dan isinya. */
export const SET_BISA_DIPESAN = ['ringkas', 'toko'];
