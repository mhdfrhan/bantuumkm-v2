import { cariModul, peta } from './peta';
import type { Hak, Modul, IzinKhusus, PeranUsaha } from './tipe';

export const PEMILIK = 'pemilik';
export const IZIN_KHUSUS: { kunci: IzinKhusus; nama: string; ket: string }[] = [
  { kunci: 'uang', nama: 'Lihat total uang masuk', ket: 'Termasuk grafik penjualan di beranda.' },
  { kunci: 'modal', nama: 'Lihat modal dan untung', ket: 'Di kasir, daftar barang, dan laporan.' },
  { kunci: 'harga', nama: 'Ganti harga jadi', ket: 'Isi harga hasil tawar di kasir. Selalu wajib alasan.' },
  { kunci: 'unduh', nama: 'Unduh laporan', ket: 'Simpan laporan jadi berkas di HP atau laptop.' },
];
export const NAMA_HAK: Record<Hak, string> = { lihat: 'Lihat aja', sendiri: 'Punya sendiri', buat: 'Catat dan ubah', kelola: 'Atur semuanya' };

const KHUSUS_AWAL: Record<string, IzinKhusus[]> = { pemilik: ['uang', 'modal', 'harga', 'unduh'], manajer: ['uang', 'harga'], keuangan: ['uang', 'modal'] };
/** Angka awal, bebas diganti pemilik. Yang lain mulai dari nol, jadi harus minta persetujuan. */
const DISKON_AWAL: Record<string, number> = { pemilik: 100, manajer: 20, kasir: 5 };
export const batasDiskon = (p: Pick<PeranUsaha, 'id' | 'batas_diskon'>): number => (p.id === PEMILIK ? 100 : p.batas_diskon ?? 0);
/** Peran yang tersimpan sebelum ada batas diskon diisi angka awalnya sekali saja. */
export function lengkapiPeran(p: PeranUsaha) {
  /* Pemilik selalu bisa semuanya, apa pun yang tersimpan sebelumnya. */
  if (p.id === PEMILIK) p.hak.absensi = 'kelola';
  p.hak.absensi ??= (p.bawaan && cariModul('absensi')?.hak[p.id as keyof Modul['hak']]) || 'sendiri';
  if (p.id === PEMILIK) p.hak.komisi = 'kelola';
  p.hak.komisi ??= (p.bawaan && cariModul('komisi')?.hak[p.id as keyof Modul['hak']]) || 'sendiri';
  if (p.batas_diskon !== undefined) return;
  p.batas_diskon = (p.bawaan && DISKON_AWAL[p.id]) || 0;
  if (p.bawaan && KHUSUS_AWAL[p.id]?.includes('harga') && !p.khusus.includes('harga')) p.khusus.push('harga');
}
/** Tujuh peran awal. Setelah itu, pemilik bebas mengubah, menyalin, atau menambah. */
export const peranAwal = (): PeranUsaha[] => peta.peran.map((p) => ({
  id: p.kunci, nama: p.nama, keterangan: p.keterangan, bawaan: true, batas_diskon: DISKON_AWAL[p.kunci] ?? 0, khusus: [...(KHUSUS_AWAL[p.kunci] ?? [])],
  hak: Object.fromEntries(peta.modul.flatMap((m) => (m.hak[p.kunci] ? [[m.kunci, m.hak[p.kunci]!]] : []))),
}));

const URUT: Hak[] = ['lihat', 'sendiri', 'buat', 'kelola'];
const BISA_SENDIRI = new Set(peta.modul.filter((m) => Object.values(m.hak).includes('sendiri')).map((m) => m.kunci));
/** Laporan cuma bisa dibaca. "Punya sendiri" hanya ada di menu yang mencatat siapa petugasnya. */
export const pilihanHak = (modul: string): Hak[] => (modul === 'laporan' ? ['lihat'] : URUT.filter((h) => h !== 'sendiri' || BISA_SENDIRI.has(modul)));

/** Kasir dan stok menampilkan daftar barang, jadi daftarnya minimal harus bisa dilihat. */
const BUTUH_BARANG = ['kasir', 'stok'];
export function rapikanHak(hak: Record<string, Hak>): Record<string, Hak> {
  const hasil: Record<string, Hak> = { ...hak, ringkasan: hak.ringkasan ?? 'sendiri', absensi: hak.absensi ?? 'sendiri', komisi: hak.komisi ?? 'sendiri' };
  if (BUTUH_BARANG.some((m) => hasil[m]) && !hasil.katalog) hasil.katalog = 'lihat';
  return hasil;
}

const mencakup = (a: Hak | undefined, b: Hak) => a === b || a === 'kelola' || (a === 'buat' && b !== 'kelola');
/** Orang tidak boleh memberi akses yang melebihi aksesnya sendiri. */
export const bolehMemberi = (pemberi: PeranUsaha, target: PeranUsaha) => target.id !== PEMILIK && (pemberi.id === PEMILIK
  || (Object.entries(target.hak).every(([m, h]) => mencakup(pemberi.hak[m], h)) && batasDiskon(target) <= batasDiskon(pemberi) && target.khusus.every((k) => pemberi.khusus.includes(k))));
