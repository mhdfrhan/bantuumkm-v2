/** Tulisan situs publik. Satu sumber untuk situs dan admin. `{hari}` diganti lama masa coba, `|` berarti pindah baris. */
import { PENGATURAN } from './pengaturan';

type Isi = { id: string; halaman: string; nama: string; nilai: string; maks: number };
const t = (id: string, halaman: string, nama: string, nilai: string, maks = 90): Isi => ({ id, halaman, nama, nilai, maks });
export const TULISAN: Isi[] = [
  t('depan.judul', 'Halaman depan', 'Judul utama', 'Urus usaha jadi | lebih gampang', 60),
  t('depan.ringkas', 'Halaman depan', 'Penjelasan di bawah judul', 'Catat jualan, stok, duit, sampai karyawan di satu aplikasi. Cocok buat warung, kafe, laundry, salon, bengkel, dan usaha kamu yang lain.', 220),
  t('depan.tombol', 'Halaman depan', 'Tombol utama', 'Coba gratis', 24),
  t('depan.tombol2', 'Halaman depan', 'Tombol kedua', 'Cek usahaku', 24),
  t('depan.status', 'Halaman depan', 'Kabar di bawah tombol', 'Gratis {hari} hari. Sekarang masih masa percobaan ya.', 120),
  t('depan.usaha', 'Halaman depan', 'Judul jenis usaha', 'Usaha kamu yang mana?', 60),
  t('depan.usaha_ket', 'Halaman depan', 'Penjelasan jenis usaha', 'Tiap usaha kerjanya beda, jadi menunya juga kami bedain.', 160),
  t('depan.kelola', 'Halaman depan', 'Judul yang bisa diurus', 'Bukan cuma buat jualan', 60),
  t('depan.kelola_ket', 'Halaman depan', 'Penjelasan yang bisa diurus', 'Duit, stok, karyawan, sampai cabang juga bisa kamu urus di sini.', 160),
  t('depan.harga', 'Halaman depan', 'Judul harga', 'Bayar sesuai ukuran usaha', 60),
  t('depan.harga_ket', 'Halaman depan', 'Penjelasan harga', 'Ada tiga paket. Coba gratis {hari} hari dulu, terus bayar tiap bulan, 6 bulan, atau langsung setahun.', 180),
];
export const isikan = (teks: string) => teks.replaceAll('{hari}', String(PENGATURAN.trialHari));
const PETA = new Map(TULISAN.map((x) => [x.id, x.nilai]));
export const tulisan = (id: string): string => isikan(PETA.get(id) ?? '');
/** Tulisan yang diganti tim dari admin. Yang nggak disebut balik ke bawaannya. */
export function pasangTulisan(ubah: Record<string, unknown>[]) {
  TULISAN.forEach((x) => PETA.set(x.id, x.nilai));
  ubah.forEach((x) => { if (typeof x.id === 'string' && typeof x.nilai === 'string') PETA.set(x.id, x.nilai); });
}

export type IsiTanya = { tanya: string; jawab: string };
/** Ganti kalimat terakhirnya kalau aplikasinya udah ada di Play Store. */
const LURING = 'Di aplikasi HP bisa, khusus bayar tunai dan paling lama 8 jam. Tapi aplikasinya belum ada di Play Store, jadi buat sekarang masih perlu internet.';
export const TANYA_DEPAN: IsiTanya[] = [
  { tanya: 'Ini cuma aplikasi kasir?', jawab: 'Bukan dong. Kasir cuma salah satunya. Kamu juga bisa urus stok, uang masuk dan keluar, karyawan, cabang, sampai laporan.' },
  { tanya: 'Usaha apa aja yang bisa?', jawab: 'Ada 57 jenis dalam 10 kelompok, dari toko, makanan, laundry, sampai jasa per proyek. Semuanya udah bisa kamu coba sekarang.' },
  { tanya: 'Aku jualan barang, tapi terima jasa juga. Bisa?', jawab: 'Bisa, tergantung jenis usahanya. Misalnya pet shop bisa nyalain jadwal grooming, dan laundry bisa nyalain kasir buat jual barang.' },
  { tanya: 'Cabangku lebih dari satu. Harus bikin akun lagi?', jawab: 'Nggak perlu. Cukup satu akun buat semua usaha dan cabang kamu.' },
  { tanya: 'Kalau internet mati, masih bisa dipakai?', jawab: LURING },
  { tanya: 'Kapan bisa daftar?', jawab: 'Kalau ada tombol daftar di situs ini, kamu udah bisa daftar sekarang. Kalau nggak ada, pendaftarannya lagi ditutup dulu. Tanya aja lewat halaman Kontak.' },
];

export const TANYA_BAYAR: IsiTanya[] = [
  { tanya: 'Bisa coba dulu sebelum bayar?', jawab: 'Bisa. Ada masa coba gratis {hari} hari.' },
  { tanya: 'Kalau usahaku makin gede?', jawab: 'Tinggal naik paket. Catatan lama kamu tetap aman di tempatnya.' },
  { tanya: 'Kalau telat bayar, dataku hilang?', jawab: 'Nggak langsung hilang kok. Kami ingetin dulu, dan catatan lama masih bisa kamu lihat.' },
];

export const BANTUAN: { judul: string; isi: IsiTanya[] }[] = [
  { judul: 'Mulai', isi: [
    { tanya: 'Bisa coba gratis dulu?', jawab: 'Bisa. Kamu dapat masa coba {hari} hari sejak daftar.' },
    { tanya: 'Jenis usahaku nggak ada di daftar. Gimana?', jawab: 'Ajukan aja waktu daftar. Sambil kami siapin, kamu pakai menu yang paling mirip dulu.' },
    { tanya: 'Harus punya laptop?', jawab: 'Nggak kok. Buka aja lewat browser di HP atau tablet. Kalau ada laptop, bisa juga.' },
    { tanya: 'Aku gaptek, bisa pakai nggak?', jawab: 'Tenang, menunya kami bikin sesimpel mungkin. Ada panduannya juga di halaman Cara pakai.' },
  ] },
  { judul: 'Jualan dan stok', isi: [
    { tanya: 'Kalau internet mati, masih bisa jualan?', jawab: LURING },
    { tanya: 'Bisa jual per gram atau per meter?', jawab: 'Bisa. Satuannya kamu atur sendiri buat tiap barang.' },
    { tanya: 'Pembeli balikin barang, gimana?', jawab: 'Buka struk aslinya, pilih barang yang dibalikin, terus tulis alasannya.' },
  ] },
  { judul: 'Karyawan dan cabang', isi: [
    { tanya: 'Karyawan bisa lihat untungku?', jawab: 'Nggak bisa, kecuali kamu izinin.' },
    { tanya: 'Karyawanku berhenti, aku harus apa?', jawab: 'Cabut aja aksesnya dari menu Karyawan. Catatan kerjanya tetap ada.' },
    { tanya: 'Cabangku dua, harus daftar dua kali?', jawab: 'Nggak. Tinggal tambah cabang di akun yang sama.' },
  ] },
  { judul: 'Akun', isi: [
    { tanya: 'Ganti nomor HP, gimana?', jawab: 'Chat kami dari menu Bantuan. Nanti tim kami yang gantiin, setelah dicek itu beneran kamu.' },
    { tanya: 'Lupa kata sandi?', jawab: 'Ketuk Lupa kata sandi di halaman masuk, terus ikutin langkahnya. Kalau caranya nggak bisa dipakai, tekan Cara lain, terus Hubungi tim.' },
    { tanya: 'Ada yang minta kode masukku. Boleh dikasih?', jawab: 'Jangan, ya. Kami nggak pernah minta kode masuk atau kata sandi kamu.' },
  ] },
];

export type BarisTanya = { id: string; halaman: string; kelompok: string; tanya: string; jawab: string };
/** Tetap sama walau urutannya berubah, jadi suntingan admin nggak nyasar ke pertanyaan lain. */
export const idTanya = (halaman: string, tanya: string) => { let h = 2166136261; for (const c of `${halaman}|${tanya}`) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return `t${(h >>> 0).toString(36)}`; };
export const TANYA_AWAL: BarisTanya[] = [...TANYA_DEPAN.map((t) => ['Halaman depan', 'Sering ditanyakan', t] as const), ...TANYA_BAYAR.map((t) => ['Harga', 'Soal bayar', t] as const), ...BANTUAN.flatMap((b) => b.isi.map((t) => ['Bantuan', b.judul, t] as const))]
  .map(([halaman, kelompok, t]) => ({ id: idTanya(halaman, t.tanya), halaman, kelompok, ...t }));
let tanya = TANYA_AWAL;
export function pasangTanya(ubah: Record<string, unknown>[]) {
  const jadi = new Map(TANYA_AWAL.map((x) => [x.id, x]));
  for (const { hapus, ...x } of ubah) { const id = String(x.id); if (hapus) jadi.delete(id); else jadi.set(id, { ...jadi.get(id), ...x } as BarisTanya); }
  tanya = [...jadi.values()];
}
/** Tanya jawab satu halaman, sudah termasuk yang diubah tim. */
export const tanyaDi = (halaman: string): BarisTanya[] => tanya.filter((x) => x.halaman === halaman).map((x) => ({ ...x, tanya: isikan(x.tanya), jawab: isikan(x.jawab) }));
