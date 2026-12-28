/** Membaca daftar barang dari berkas CSV. Dipakai web dan aplikasi HP, jadi aturannya sama. */
import { bacaCsv, bacaUang } from './csv';
import { angkaBenar, jumlahBenar, modalBenar } from './hitung';
import type { KirimBarang } from './tipe';

export const JUDUL_IMPOR = ['nama', 'harga', 'satuan', 'stok', 'modal', 'kelompok'] as const;
export const MAKS_IMPOR = 500;
export const MAKS_BERKAS = 1_000_000;
export const CONTOH_IMPOR = [[...JUDUL_IMPOR], ['Beras', '16000', 'kg', '12,5', '14200', 'Sembako'], ['Sabun cuci', '5500', 'bungkus', '24', '4700', 'Kebersihan']];
export type SatuImpor = { isi: KirimBarang; salah: string | null };
const desimal = (t: string) => t.replace(',', '.').replace(/\s/g, '');

/** Hasilnya tulisan kalau berkasnya belum bisa dipakai sama sekali. */
export function bacaImpor(teks: string, bolehModal: boolean): SatuImpor[] | string {
  const baris = bacaCsv(teks);
  const kepala = baris[0]?.map((x) => x.toLowerCase()) ?? [];
  if (!kepala.includes('nama') || !kepala.includes('harga')) return 'Baris pertamanya harus ada tulisan nama dan harga. Coba pakai contoh berkasnya.';
  if (baris.length < 2) return 'Belum ada barang di berkasnya.';
  if (baris.length - 1 > MAKS_IMPOR) return `Isinya ${baris.length - 1} barang. Bagi jadi beberapa berkas, paling banyak ${MAKS_IMPOR} sekali masuk.`;
  const ambil = (b: string[], k: (typeof JUDUL_IMPOR)[number]) => (kepala.includes(k) ? b[kepala.indexOf(k)] ?? '' : '');
  const lewat = new Set<string>();
  return baris.slice(1).map((b) => {
    const isi: KirimBarang = { jenis: 'barang', nama: ambil(b, 'nama'), harga: bacaUang(ambil(b, 'harga')), satuan_dasar: ambil(b, 'satuan') || 'pcs', stok: ambil(b, 'stok') ? desimal(ambil(b, 'stok')) : null, kelompok: ambil(b, 'kelompok') || null, ...(bolehModal && { modal: desimal(bacaUang(ambil(b, 'modal'))) || '0' }) };
    const nama = isi.nama.toLowerCase();
    const salah = !nama ? 'Namanya kosong' : lewat.has(nama) ? 'Namanya dobel di berkas ini' : !angkaBenar(isi.harga) || !Number(isi.harga) ? 'Harganya belum benar' : isi.stok !== null && !jumlahBenar(isi.stok) ? 'Stoknya belum benar' : isi.modal && !modalBenar(isi.modal) ? 'Modalnya belum benar' : null;
    lewat.add(nama);
    return { isi, salah };
  });
}
