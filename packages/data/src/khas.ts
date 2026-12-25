/**
 * Yang khas dari tiap jenis usaha: kolom yang ditanya, urutan kerja, dan yang dicek.
 * Sumbernya "Penyesuaian alur" di docs/blueprint-v2/usaha/. Kuncinya memakai awalan `khas.` di dalam rincian.
 */
import type { Bisnis } from './tipe';
export type KolomKhas = { kunci: string; label: string; contoh?: string; jenis?: 'angka' | 'tanggal'; pilihan?: string[] };
export type Khas = {
  isian?: KolomKhas[];
  /** Urutan kerja di dalam tahap mengerjakan, misalnya cuci, kering, setrika. */
  langkah?: string[];
  /** Yang diperiksa: kondisi barang servis, atau kelengkapan barang sewa. */
  cek?: string[];
  /** Tempat yang bisa dipesan di kalender. */
  tempat?: string[];
  /** Permintaan yang sering diminta pembeli, tinggal ditekan di keranjang. Yang harganya beda, misalnya ukuran, jadi pilihan barang sendiri. */
  catatan?: string[];
  /** Wadah yang dibawa pelanggan dan harus balik. */
  wadah?: string[];
  /** Belajarnya per kelas dengan jumlah kursi tetap. */
  kelas?: boolean;
};
const k = (kunci: string, label: string, contoh?: string, lebih: Partial<KolomKhas> = {}): KolomKhas => ({ kunci: `khas.${kunci}`, label, contoh, ...lebih });
const pilih = (kunci: string, label: string, ...pilihan: string[]) => k(kunci, label, undefined, { pilihan });
const POLISI = k('polisi', 'Nomor polisi', 'Misalnya: BM 1234 AB');
const TITIP = k('titip', 'Yang ikut dititip', 'Misalnya: charger, tas');
/** Nomor dari aplikasi pesan antar atau marketplace. Yang sama tidak boleh tercatat dua kali. */
export const PESANAN_APP = 'khas.pesanan_app';
const APP = k('pesanan_app', 'Nomor pesanan di aplikasi', 'Misalnya: GF-123');
const TEMPO = pilih('tempo', 'Bayarnya kapan?', 'Langsung', '7 hari', '14 hari', '30 hari');

const KHAS: Record<string, Khas> = {
  kafe: { catatan: ['Gula dikit', 'Tanpa gula', 'Es dikit', 'Panas'] },
  restoran: { catatan: ['Pedas', 'Nggak pedas', 'Tanpa bawang', 'Nasi dipisah'] },
  gerobak: { catatan: ['Pedas', 'Nggak pedas', 'Tanpa sayur', 'Bungkus dipisah'] },
  bakery: { catatan: ['Dipotong', 'Pakai kotak', 'Tulis ucapan'] },
  katering: { catatan: ['Nggak pedas', 'Sambal dipisah'] },
  online: { isian: [APP] },
  cloud_kitchen: { isian: [APP], catatan: ['Pedas', 'Nggak pedas', 'Tanpa alat makan'] },
  depot: { catatan: ['Diantar', 'Tukar galon'], wadah: ['Galon'] },
  laundry: { isian: [k('potong', 'Jumlah potong', 'Misalnya: 24', { jenis: 'angka' }), k('pesan', 'Pesan khusus', 'Misalnya: yang putih dipisah')], langkah: ['Cuci', 'Kering', 'Setrika', 'Kemas'] },
  laundry_item: { isian: [k('bahan', 'Jenis kain', 'Misalnya: wol'), k('cacat', 'Noda atau rusak dari awal', 'Misalnya: noda di kerah')], langkah: ['Kasih label', 'Cuci', 'Setrika', 'Kemas'] },
  shoes: { isian: [pilih('bahan', 'Bahannya', 'Kanvas', 'Kulit', 'Suede', 'Jaring'), k('cacat', 'Rusak dari awal', 'Misalnya: sol kiri lepas')], langkah: ['Bersihin', 'Keringin', 'Cek warna', 'Kemas'] },
  print: { isian: [k('ukuran', 'Ukurannya', 'Misalnya: A4 atau 2 x 3 m'), pilih('sisi', 'Berapa sisi?', '1 sisi', '2 sisi'), k('finishing', 'Finishing', 'Misalnya: jilid, laminasi')], langkah: ['Cek desain', 'Cetak', 'Finishing', 'Hitung'] },
  tailor: { isian: [k('ukuran', 'Ukuran badan', 'Misalnya: LD 96, LP 78'), k('ubah', 'Yang diubah', 'Misalnya: potong 3 cm')], langkah: ['Potong', 'Jahit', 'Cobain', 'Rapikan'] },
  wash: { isian: [POLISI, pilih('kelas', 'Kendaraannya', 'Motor', 'Mobil kecil', 'Mobil besar')], langkah: ['Cuci', 'Bilas', 'Keringin', 'Bagian dalam'] },
  studio: { isian: [k('alat', 'Alat tambahan', 'Misalnya: lampu, latar')], tempat: ['Studio A', 'Studio B'] },
  sport: { tempat: ['Lapangan 1', 'Lapangan 2'] },
  groom: { isian: [k('hewan', 'Nama hewannya', 'Misalnya: Milo'), pilih('ukuran', 'Ukurannya', 'Kecil', 'Sedang', 'Besar')] },
  course: { kelas: true, isian: [k('jatah', 'Paket berapa pertemuan?', '8', { jenis: 'angka' })] },
  moto: { isian: [POLISI, k('km', 'Kilometer', 'Misalnya: 32000', { jenis: 'angka' })], cek: ['Rem', 'Oli', 'Ban', 'Lampu', 'Penggerak', 'Aki'] },
  car: { isian: [POLISI, k('km', 'Kilometer', 'Misalnya: 32000', { jenis: 'angka' })], cek: ['Mesin', 'Rem', 'Kaki-kaki', 'Ban', 'AC', 'Kelistrikan'] },
  phone: { isian: [k('tipe', 'Tipe HP', 'Misalnya: Galaxy A15'), TITIP], cek: ['Layar', 'Baterai', 'Kamera', 'Suara', 'Sinyal', 'Pengisian'] },
  computer: { isian: [k('tipe', 'Tipe perangkat', 'Misalnya: laptop 14 inci'), TITIP, pilih('data', 'Datanya boleh dihapus?', 'Jangan dihapus', 'Boleh dihapus')], cek: ['Layar', 'Keyboard', 'Penyimpanan', 'Baterai', 'Suhu', 'Jaringan'] },
  appliance: { isian: [k('alamat', 'Alamat kunjungan', 'Nama jalan dan nomor rumah')], cek: ['Listrik', 'Kabel', 'Mesin', 'Kebocoran', 'Suara'] },
  vehicle: { cek: ['STNK', 'Kunci', 'Helm atau ban serep', 'Bensin dicatat', 'Kilometer dicatat'] },
  camera: { cek: ['Baterai', 'Charger', 'Kartu memori', 'Tutup lensa', 'Tas'] },
  camp: { cek: ['Rangka tenda', 'Pasak', 'Tali', 'Flysheet', 'Tas'] },
  event: { isian: [k('acara', 'Alamat acaranya', 'Nama jalan atau gedung')], cek: ['Jumlahnya pas', 'Nggak ada yang rusak', 'Udah bersih'] },
  costume: { isian: [k('ukuran', 'Ukurannya', 'Misalnya: M')], cek: ['Atasan', 'Bawahan', 'Aksesori', 'Gantungan'] },
  grocery_wh: { isian: [TEMPO] },
  drink: { isian: [TEMPO], wadah: ['Krat', 'Botol kaca'] },
  b2b: { isian: [TEMPO, k('ganti', 'Kalau barangnya kosong', 'Misalnya: ganti merek lain')] },
  distributor: { isian: [TEMPO, k('sales', 'Sales', 'Nama salesnya'), k('area', 'Area', 'Misalnya: Panam')] },
  bread: { langkah: ['Adon', 'Cetak', 'Panggang', 'Dinginin', 'Kemas'] },
  garment: { isian: [k('ukuran', 'Rincian ukuran', 'Misalnya: S 10, M 20, L 10')], langkah: ['Potong', 'Jahit', 'Obras', 'Kemas'] },
  craft: { langkah: ['Siapin bahan', 'Rakit', 'Finishing'] },
  bottle: { langkah: ['Racik', 'Isi botol', 'Tutup', 'Kasih label'] },
  design: { isian: [k('konsep', 'Jumlah konsep', '3', { jenis: 'angka' })], langkah: ['Brief', 'Konsep', 'Revisi', 'Berkas akhir'] },
  webdev: { langkah: ['Desain', 'Bikin halaman', 'Uji coba', 'Serah terima'] },
  photo: { isian: [k('acara', 'Tanggal acara', undefined, { jenis: 'tanggal' }), k('tempat', 'Tempatnya', 'Nama gedung atau kota')], langkah: ['Persiapan', 'Motret', 'Pilih foto', 'Edit', 'Kirim hasil'] },
  clean: { isian: [k('alamat', 'Alamatnya', 'Nama jalan dan nomor rumah'), k('luas', 'Luasnya (m²)', '60', { jenis: 'angka' })], langkah: ['Datang', 'Bersihin', 'Cek bareng', 'Foto bukti'] },
  consult: { isian: [k('sesi', 'Jenis sesinya', 'Misalnya: online')], langkah: ['Siapin bahan', 'Sesi', 'Ringkasan'] },
};
/** Usaha yang belum punya kekhasan memakai urutan umum, supaya layarnya tetap jalan. */
const UMUM: Khas = { langkah: ['Kerjain', 'Rapikan'], cek: ['Lengkap', 'Nggak ada yang rusak'] };
export const khas = (sub: string): Khas & Required<Pick<Khas, 'isian' | 'langkah' | 'cek' | 'tempat' | 'catatan' | 'wadah'>> & Khas => ({ isian: [], catatan: [], tempat: [], wadah: [], langkah: UMUM.langkah!, cek: UMUM.cek!, ...KHAS[sub] });
/** Wadah titipan yang dipakai usaha ini. Pemilik bisa menggantinya di Pengaturan. */
export const daftarWadah = (b: Pick<Bisnis, 'subkategori' | 'wadah'>) => b.wadah ?? khas(b.subkategori).wadah.map((nama) => ({ nama, jaminan: '0' }));
export const rapikanApp = (n: string) => (/[\p{L}\p{N}]/u.test(n) ? n.replace(/\s+/g, '').replace(/^#+/, '').toUpperCase() : '');
/** Kolom yang cuma ditanya kalau alurnya butuh, misalnya tujuan waktu sewa pakai sopir. */
export const ISIAN_ALUR = { tujuan: k('tujuan', 'Mau ke mana?', 'Misalnya: Bukittinggi'), rutin: k('rutin', 'Rutinnya hari apa?', 'Misalnya: Senin dan Kamis'), jatah: k('jatah', 'Berapa kali datang?', 'Misalnya: 10', { jenis: 'angka' }), sampai: k('sampai', 'Berlaku sampai', undefined, { jenis: 'tanggal' }) };
export const cariKhas = (sub: string, kunci: string) => KHAS[sub]?.isian?.find((x) => x.kunci === kunci) ?? Object.values(ISIAN_ALUR).find((x) => x.kunci === kunci);

/** Yang tetap sama waktu barangnya masuk servis lagi. Kilometer dan titipannya ditanya ulang. */
export const dataTetap = (rincian: Record<string, string>) => Object.fromEntries(['khas.polisi', 'khas.tipe', 'khas.alamat'].flatMap((m) => (rincian[m] ? [[m, rincian[m]]] : [])));
