import type { NamaGambar } from '@bantu/ui/components/gambar';

export const KEGUNAAN: { kunci: string; gambar: NamaGambar; nama: string; ringkas: string; isi: string[] }[] = [
  {
    "kunci": "kasir",
    "gambar": "label",
    "nama": "Kasir",
    "ringkas": "Dadah, kalkulator.",
    "isi": [
      "Total sama kembalian langsung kehitung",
      "Struknya langsung jadi",
      "Salah barang? Retur aja dari struknya"
    ]
  },
  {
    "kunci": "stok",
    "gambar": "dus",
    "nama": "Stok barang",
    "ringkas": "Tahu isi rak tanpa bongkar gudang.",
    "isi": [
      "Beli per dus, jual per bungkus",
      "Kelihatan barang yang mau habis",
      "Hitung ulang stok kapan saja"
    ]
  },
  {
    "kunci": "uang",
    "gambar": "koin",
    "nama": "Uang masuk dan keluar",
    "ringkas": "Biar duit usaha nggak kecampur lagi.",
    "isi": [
      "Hitung uang laci saat tutup toko",
      "Catat belanja, listrik, dan biaya lain",
      "Cek siapa yang belum bayar"
    ]
  },
  {
    "kunci": "karyawan",
    "gambar": "baju",
    "nama": "Karyawan",
    "ringkas": "Tiap orang punya akun sendiri.",
    "isi": [
      "Atur siapa boleh lihat apa",
      "Ketahuan siapa yang nyatat",
      "Absen masuk dan pulang dari HP masing-masing",
      "Udah keluar? Cabut aja aksesnya"
    ]
  },
  {
    "kunci": "cabang",
    "gambar": "toko",
    "nama": "Cabang",
    "ringkas": "Satu akun buat semua tempat.",
    "isi": [
      "Lihat semua cabang sekaligus",
      "Stok tiap cabang terpisah",
      "Nggak perlu gonta-ganti nomor HP"
    ]
  },
  {
    "kunci": "laporan",
    "gambar": "laptop",
    "nama": "Laporan",
    "ringkas": "Untung atau nggak? Cek tanpa rumus.",
    "isi": [
      "Hasil jualan hari ini sampai bulanan",
      "Barang yang paling laku",
      "Untung setelah dipotong modal"
    ]
  }
];
