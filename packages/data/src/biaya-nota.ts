/**
 * Tambahan di nota: biaya layanan, ongkir, pajak, dan pembulatan tunai. Aturannya di docs/rancangan/rencana-sebelum-fase-9.md bagian F.
 * Server menghitung hal yang sama di internal/money/charge.go, dan contracts/hitungan.json menguji keduanya.
 * `seratus` dalam per seratus persen, jadi 1100 berarti 11%.
 */
import { kaliBagi, nilaiRetur } from './harga';
import { keRibu } from './hitung';
import type { AturanNota, JenisTambahan, Desimal, Kerjaan, Rupiah, Tambahan, Transaksi } from './tipe';

export const TANPA_ATURAN: AturanNota = { layanan: 0, pajak_nama: 'Pajak', pajak: 0, ongkir: false, bulat: 0, terdekat: false };
export const NAMA_TAMBAHAN: Record<JenisTambahan, string> = { layanan: 'Biaya layanan', ongkir: 'Ongkir', pajak: 'Pajak', bulat: 'Pembulatan' };
export const jumlahTambahan = (t: Tambahan[] | undefined, jenis?: JenisTambahan): number => (t ?? []).reduce((a, x) => a + (!jenis || x.jenis === jenis ? Number(x.jumlah) : 0), 0);
/** Persen yang diketik orang, "2,5" atau "11", jadi per seratus persen. null berarti salah atau lewat batas. */
export const bacaPersen = (t: string, maks: number): number | null => { const x = t.trim().replace(',', '.'); if (!x) return 0; if (!/^\d{1,2}(\.\d{1,2})?$/.test(x)) return null; const [a, b = ''] = x.split('.'); const n = Number(a) * 100 + Number(b.padEnd(2, '0')); return n <= maks * 100 ? n : null; };
export const tulisPersen = (seratus: number): string => `${String(seratus / 100).replace('.', ',')}%`;

/** Pajak dihitung dari barang dan layanannya, bukan dari ongkir. */
export function hitungTambahan(barang: number, aturan: Pick<AturanNota, 'layanan' | 'pajak' | 'pajak_nama'>, ongkir = 0): Tambahan[] { return semuaTambahan(barang, aturan, ongkir).filter((x) => x.jumlah !== '0'); }
/** Yang berpersen tetap ada walau nilainya nol, supaya persennya nggak hilang di kerjaan yang harganya belum diisi. */
function semuaTambahan(barang: number, aturan: Pick<AturanNota, 'layanan' | 'pajak' | 'pajak_nama'>, ongkir: number): Tambahan[] {
  const layanan = kaliBagi(barang, aturan.layanan, 10000);
  const pajak = kaliBagi(barang + layanan, aturan.pajak, 10000);
  return ([['layanan', NAMA_TAMBAHAN.layanan, aturan.layanan, layanan], ['ongkir', NAMA_TAMBAHAN.ongkir, 0, ongkir], ['pajak', aturan.pajak_nama || NAMA_TAMBAHAN.pajak, aturan.pajak, pajak]] as const)
    .filter(([, , seratus, n]) => seratus > 0 || n > 0).map(([jenis, nama, seratus, n]) => ({ jenis, nama, seratus, jumlah: String(n) }));
}
/** Menghitung ulang kerjaan yang harganya berubah, memakai persen, ongkir, dan pembulatan yang udah tercatat. */
export function hitungLagi(t: Tambahan[], barang: number): Tambahan[] {
  const cari = (jenis: JenisTambahan) => t.find((x) => x.jenis === jenis);
  const jadi = semuaTambahan(barang, { layanan: cari('layanan')?.seratus ?? 0, pajak: cari('pajak')?.seratus ?? 0, pajak_nama: cari('pajak')?.nama ?? '' }, jumlahTambahan(t, 'ongkir'));
  const bulat = jumlahTambahan(t, 'bulat');
  return barang + jumlahTambahan(jadi) + bulat > 0 ? [...jadi, ...barisBulat(bulat)] : jadi;
}
/** Mengganti ongkirnya. Nol berarti dibuang. */
export const gantiOngkir = (t: Tambahan[], ongkir: number): Tambahan[] => [...t.filter((x) => x.jenis !== 'ongkir'), ...(ongkir > 0 ? [{ jenis: 'ongkir' as const, nama: NAMA_TAMBAHAN.ongkir, seratus: 0, jumlah: String(ongkir) }] : [])];
/** Pesannya kalau ongkirnya nggak bisa dipakai. `dulu` yang udah tercatat, jadi tetap boleh walau ongkirnya dimatiin. */
export function salahOngkir(n: Rupiah | undefined, nyala: boolean | undefined, dulu = 0): string | null {
  if (!n) return null;
  if (!/^\d{1,12}$/.test(n)) return 'Isi ongkirnya pakai angka.';
  return Number(n) > 100_000_000 ? 'Ongkirnya kegedean.' : Number(n) > dulu && !nyala ? 'Ongkir belum dinyalain di Pengaturan.' : null;
}
/** Tambahan buat kerjaan baru. Biaya layanan cuma buat pesanan makan, dan produksi nggak pernah ditagih. */
export const tambahanKerja = (aturan: AturanNota | undefined, modul: string, harga = 0, ongkir = 0): Tambahan[] => (aturan && modul !== 'produksi' ? semuaTambahan(harga, { ...aturan, layanan: modul === 'dapur' ? aturan.layanan : 0 }, ongkir) : []);
/** Tambahan yang bakal kecatat dari formulir kerjaan. Yang diubah memakai persen lamanya, yang baru memakai aturan sekarang. */
export const tambahanForm = (aturan: AturanNota | undefined, modul: string, awal: Pick<Kerjaan, 'tambahan'> | undefined, harga: number, ongkir: number): Tambahan[] => (awal ? hitungLagi(gantiOngkir(awal.tambahan ?? [], ongkir), harga) : tambahanKerja(aturan, modul, harga, ongkir));
export const PILIHAN_BULAT = [{ nilai: '0', teks: 'Nggak' }, { nilai: '100', teks: 'Rp100' }, { nilai: '500', teks: 'Rp500' }, { nilai: '1000', teks: 'Rp1.000' }] as const;
export const ARAH_BULAT = [{ nilai: 'turun', teks: 'Selalu turun' }, { nilai: 'dekat', teks: 'Yang terdekat' }] as const;
/** Harga yang disepakati, sebelum layanan, ongkir, dan pajak. Ini yang diisi waktu kerjaannya diubah. */
export const hargaKerja = (k: Pick<Kerjaan, 'total' | 'tambahan'>): number => Number(k.total) - jumlahTambahan(k.tambahan);
/** Yang ditampilkan di nota, tanpa yang nol. */
export const barisTambahan = (t: Tambahan[] | undefined): [nama: string, nilai: number][] => (t ?? []).filter((x) => x.jumlah !== '0').map((x) => [x.seratus ? `${x.nama} ${tulisPersen(x.seratus)}` : x.nama, Number(x.jumlah)]);
/** Aturan yang disimpan pemilik. Batasnya sama dengan server. */
export function periksaBiaya(a: AturanNota): Record<string, string> {
  const antara = (n: number, maks: number) => Number.isInteger(n) && n >= 0 && n <= maks;
  return { ...(!antara(a.layanan, 2000) && { layanan: 'Isi 0 sampai 20 persen.' }), ...(!antara(a.pajak, 1500) && { pajak: 'Isi 0 sampai 15 persen.' }), ...((!a.pajak_nama.trim() || a.pajak_nama.trim().length > 30) && { pajak_nama: 'Isi nama pajaknya, misalnya PB1.' }), ...(![0, 100, 500, 1000].includes(a.bulat) && { bulat: 'Pilih Rp100, Rp500, atau Rp1.000.' }) };
}
/** Selisih pembulatannya, minus kalau turun. Yang bakal jadi gratis nggak dibulatkan. */
export function selisihBulat(total: number, aturan: Pick<AturanNota, 'bulat' | 'terdekat'>): number {
  if (!aturan.bulat || total <= 0) return 0;
  const jadi = Math.floor((total + (aturan.terdekat ? aturan.bulat / 2 : 0)) / aturan.bulat) * aturan.bulat;
  return jadi > 0 ? jadi - total : 0;
}
export const barisBulat = (selisih: number): Tambahan[] => (selisih ? [{ jenis: 'bulat', nama: NAMA_TAMBAHAN.bulat, seratus: 0, jumlah: String(selisih) }] : []);

/**
 * Tambahan yang ikut balik kalau barangnya sudah balik senilai `balik` dari `barang`. Dihitung menumpuk, jadi retur sedikit-sedikit habis pas.
 * Ongkir baru balik kalau semuanya balik. Pembulatan ikut sebanding, supaya uang baliknya nggak pernah minus.
 */
export function tambahanBalik(t: Tambahan[] | undefined, barang: number, balik: number, semua: boolean): Tambahan[] {
  const isi = t ?? [];
  if (semua) return isi;
  const bagian = isi.map((x) => (x.jenis === 'layanan' || x.jenis === 'pajak' ? (barang > 0 ? kaliBagi(Number(x.jumlah), balik, barang) : 0) : 0));
  const penuh = barang + isi.reduce((a, x) => a + (x.jenis === 'bulat' ? 0 : Number(x.jumlah)), 0);
  const kembali = balik + bagian.reduce((a, n) => a + n, 0);
  return isi.map((x, n) => ({ ...x, jumlah: String(x.jenis === 'bulat' ? kaliBagi(Number(x.jumlah), kembali, penuh) : bagian[n]!) }));
}
/** Selisih dua keadaan retur: yang balik kali ini saja. */
export const tambahanKaliIni = (sesudah: Tambahan[], sebelum: Tambahan[]): Tambahan[] => sesudah.map((x, n) => ({ ...x, jumlah: String(Number(x.jumlah) - Number(sebelum[n]!.jumlah)) })).filter((x) => x.jumlah !== '0');
/** Tambahan yang ikut balik waktu barangnya dikembaliin, sesudah yang udah balik sebelumnya. `jumlah` urut sesuai baris notanya. */
export function tambahanRetur(t: Pick<Transaksi, 'baris' | 'tambahan'>, jumlah: Desimal[]): Tambahan[] {
  if (!t.tambahan?.length || !t.baris.length) return [];
  const rata = (f: (b: Transaksi['baris'][number], n: number) => number) => t.baris.reduce((a, b, n) => a + f(b, n), 0);
  const barang = rata((b) => Number(b.total)), sudah = rata((b) => kaliBagi(Number(b.total), keRibu(b.kembali), keRibu(b.jumlah))), kini = rata((b, n) => nilaiRetur(b, jumlah[n] || '0'));
  const habis = t.baris.every((b, n) => keRibu(b.kembali) + keRibu(jumlah[n] || '0') >= keRibu(b.jumlah));
  return tambahanKaliIni(tambahanBalik(t.tambahan, barang, sudah + kini, habis), tambahanBalik(t.tambahan, barang, sudah, false));
}
/** Hasil jualan tanpa titipan pajak. */
export const tanpaPajak = (x: { total: Rupiah; tambahan?: Tambahan[] }): number => Number(x.total) - jumlahTambahan(x.tambahan, 'pajak');
