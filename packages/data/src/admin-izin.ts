import type { HakAdmin, IzinAdmin, Koleksi, MenuAdmin, PeranTim } from './tipe-admin';

export const UTAMA = 'utama';
export const MENU_ADMIN: { kunci: MenuAdmin; nama: string; guna: string }[] = [
  { kunci: 'usaha', nama: 'Usaha', guna: 'Daftar usaha, paket, dan masa cobanya' },
  { kunci: 'tiket', nama: 'Tiket', guna: 'Keluhan dan pertanyaan pelanggan' },
  { kunci: 'jenis', nama: 'Jenis usaha', guna: 'Kategori, cara kerja, menu, dan pengajuan' },
  { kunci: 'paket', nama: 'Fitur dan paket', guna: 'Harga, isi paket, modul khusus, dan kode promo' },
  { kunci: 'perangkat', nama: 'Perangkat', guna: 'Pesanan, set komplit, stok, dan garansi' },
  { kunci: 'tagihan', nama: 'Tagihan', guna: 'Uang langganan BantuUMKM' },
  { kunci: 'tulisan', nama: 'Tulisan', guna: 'Isi situs, pengumuman, dan pesan otomatis' },
  { kunci: 'artikel', nama: 'Artikel', guna: 'Tulisan panjang di situs' },
  { kunci: 'sistem', nama: 'Pengaturan sistem', guna: 'Aturan umum, AI, dan sambungan layanan luar' },
  { kunci: 'tim', nama: 'Tim', guna: 'Anggota tim dan perannya' },
  { kunci: 'catatan', nama: 'Catatan', guna: 'Semua perubahan dan yang masih menunggu' },
  { kunci: 'kesehatan', nama: 'Server', guna: 'Pantauan, cadangan data, perawatan, dan gangguan' },
];
export const NAMA_HAK_ADMIN: Record<HakAdmin, string> = { lihat: 'Lihat aja', ubah: 'Tambah dan ubah', atur: 'Atur semuanya' };
export const pilihanHakAdmin = (m: MenuAdmin): HakAdmin[] => (m === 'catatan' ? ['lihat'] : ['lihat', 'ubah', 'atur']);
export const IZIN_ADMIN: { kunci: IzinAdmin; nama: string; ket: string }[] = [
  { kunci: 'data_usaha', nama: 'Buka dan perbaiki data pelanggan', ket: 'Barang, nota, pelanggan, karyawan, dan modalnya. Semuanya tercatat.' },
  { kunci: 'unduh', nama: 'Unduh daftar', ket: 'Usaha, tagihan, dan catatan.' },
];
export const MENU_KOLEKSI: Record<Koleksi, MenuAdmin> = {
  usaha: 'usaha', profil: 'usaha', tiket: 'tiket', pengajuan: 'jenis', kategori: 'jenis', jenis: 'jenis', pola: 'jenis', modul: 'jenis', paket: 'paket', fitur_paket: 'paket', khusus: 'paket', tambahan: 'paket', perangkat: 'perangkat', set: 'perangkat', pesanan: 'perangkat', promo: 'paket', punya: 'usaha', kuota: 'usaha',
  tagihan: 'tagihan', tulisan: 'tulisan', tanya: 'tulisan', bahan: 'tulisan', poster: 'tulisan', pengumuman: 'tulisan', pesan: 'tulisan', sistem: 'sistem', sambungan: 'sistem', peran: 'tim', anggota: 'tim', insiden: 'kesehatan',
};
const T: Record<HakAdmin, number> = { lihat: 1, ubah: 2, atur: 3 };
export const cukup = (punya: HakAdmin | undefined, perlu: HakAdmin) => !!punya && T[punya] >= T[perlu];
/** Tidak ada yang bisa memberi akses melebihi miliknya. */
export const bolehMemberiTim = (pemberi: PeranTim, target: Pick<PeranTim, 'id' | 'hak' | 'khusus'>) => pemberi.id === UTAMA
  || (target.id !== UTAMA && Object.entries(target.hak).every(([m, h]) => cukup(pemberi.hak[m as MenuAdmin], h)) && target.khusus.every((k) => pemberi.khusus.includes(k)));

const semuaAtur = Object.fromEntries(MENU_ADMIN.map((m) => [m.kunci, m.kunci === 'catatan' ? 'lihat' : 'atur'])) as PeranTim['hak'];
export const PERAN_TIM: PeranTim[] = [
  { id: UTAMA, nama: 'Admin Utama', keterangan: 'Bisa semuanya, termasuk mengatur tim.', bawaan: true, hak: semuaAtur, khusus: ['data_usaha', 'unduh'] },
  { id: 'operasional', nama: 'Operasional', keterangan: 'Ngurus usaha, jenis usaha, dan paket.', bawaan: true, hak: { usaha: 'ubah', tiket: 'ubah', jenis: 'ubah', paket: 'ubah', perangkat: 'ubah', tulisan: 'ubah', sistem: 'lihat', kesehatan: 'lihat' }, khusus: ['data_usaha'] },
  { id: 'dukungan', nama: 'Dukungan', keterangan: 'Jawab tiket dan bantu pelanggan.', bawaan: true, hak: { usaha: 'lihat', tiket: 'ubah', paket: 'lihat', perangkat: 'lihat' }, khusus: ['data_usaha'] },
  { id: 'keuangan', nama: 'Keuangan', keterangan: 'Tagihan langganan dan uang balik.', bawaan: true, hak: { usaha: 'lihat', paket: 'lihat', tagihan: 'atur', perangkat: 'lihat' }, khusus: ['unduh'] },
  { id: 'konten', nama: 'Konten', keterangan: 'Tulisan, artikel, dan jenis usaha.', bawaan: true, hak: { jenis: 'ubah', tulisan: 'atur', artikel: 'atur' }, khusus: [] },
  { id: 'penulis', nama: 'Penulis', keterangan: 'Nulis artikel. Yang menerbitkan Konten atau Admin Utama.', bawaan: true, hak: { artikel: 'ubah' }, khusus: [] },
];
