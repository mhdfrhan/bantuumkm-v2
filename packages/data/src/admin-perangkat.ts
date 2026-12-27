/** Mesin pesanan perangkat: kecocokan, stok BantuUMKM, nomor seri, dan garansi. Terpisah dari stok pedagang. */
import type { Isi } from './admin-awal';
import type { KirimPesanan, PesananPerangkat, PerangkatAdmin, SetPerangkat, StatusPesanan } from './tipe-admin';

export const LANJUT: Partial<Record<StatusPesanan, StatusPesanan>> = { dibayar: 'disiapkan', dibeli: 'disiapkan', disiapkan: 'dikirim', dikirim: 'diterima', diterima: 'selesai' };
export const tanggalDepan = (t: string | null | undefined) => !!t && /^\d{4}-\d\d-\d\d$/.test(t) && t >= new Date().toLocaleDateString('sv');
/** Cuma link https ke alamat yang wajar. */
export const linkAman = (t: string) => { try { const u = new URL(t); return u.protocol === 'https:' && u.hostname.includes('.') && !u.username && t.length <= 300; } catch { return false; } };
const cari = (isi: Isi, id: string) => isi.perangkat.find((p) => p.id === id);
/** null kalau ada isinya yang belum punya harga. */
export function hargaSet(perangkat: PerangkatAdmin[], s: Pick<SetPerangkat, 'harga' | 'isi'>): number | null {
  if (s.harga !== null) return Number(s.harga);
  let n = 0;
  for (const [id, jumlah] of Object.entries(s.isi)) { const h = perangkat.find((p) => p.id === id)?.harga; if (!h) return null; n += Number(h) * jumlah; }
  return n;
}
/** Semua barang di pesanan, set sudah dipecah jadi isinya. */
export function isiPesanan(baris: Pick<PesananPerangkat['baris'][number], 'isi' | 'jumlah'>[]): Record<string, number> {
  const n: Record<string, number> = {};
  for (const b of baris) for (const [id, j] of Object.entries(b.isi)) n[id] = (n[id] ?? 0) + j * b.jumlah;
  return n;
}
/** Barang yang pasangannya nggak ikut dibeli, misalnya kertas 80 mm sama printer 58 mm. */
export const nggakCocok = (perangkat: PerangkatAdmin[], isi: Record<string, number>) => perangkat.filter((p) => isi[p.id] && p.cocok.length && !p.cocok.some((c) => isi[c]));
export function susunPesanan(isi: Isi, k: KirimPesanan): { baris: PesananPerangkat['baris']; total: number } | { salah: Record<string, string> } {
  const salah = (n: string, teks: string) => ({ salah: { [n]: teks } });
  const baris: PesananPerangkat['baris'] = [];
  const bulat = (n: number) => Number.isInteger(n) && n > 0 && n <= 1000;
  for (const [id, jumlah] of Object.entries(k.set)) {
    const s = isi.set.find((x) => x.id === id);
    if (!s?.dijual || !bulat(jumlah)) return salah('barang', 'Ada set yang nggak dijual atau jumlahnya salah.');
    const h = hargaSet(isi.perangkat, s);
    if (h === null) return salah('barang', `Harga ${s.nama} belum lengkap.`);
    baris.push({ nama: s.nama, jumlah, harga: String(h), isi: { ...s.isi } });
  }
  for (const [id, jumlah] of Object.entries(k.barang)) {
    const p = cari(isi, id);
    if (!p?.dijual || !Number(p.harga) || !bulat(jumlah)) return salah('barang', 'Ada barang yang nggak dijual atau jumlahnya salah.');
    baris.push({ nama: p.nama, jumlah, harga: p.harga!, isi: { [id]: 1 } });
  }
  if (!baris.length) return salah('barang', 'Pilih barangnya dulu.');
  const semua = isiPesanan(baris);
  const kurang = kurangStok(isi, semua);
  if (kurang) return salah('barang', kurang);
  const beda = nggakCocok(isi.perangkat, semua)[0];
  if (beda && !k.yakin) return salah('yakin', `${beda.nama} cuma jalan sama ${beda.cocok.map((c) => cari(isi, c)?.nama ?? c).join(' atau ')}, yang nggak ada di pesanan ini.`);
  if (k.alamat.trim().length < 10) return salah('alamat', 'Tulis alamat lengkapnya.');
  if (!tanggalDepan(k.perkiraan)) return salah('perkiraan', 'Pilih tanggal hari ini atau setelahnya.');
  if (!/^\d{1,9}$/.test(k.ongkir)) return salah('ongkir', 'Isi pakai angka. Kalau gratis, isi 0.');
  return { baris, total: baris.reduce((n, b) => n + Number(b.harga) * b.jumlah, 0) + Number(k.ongkir) };
}
/** Stok kosong berarti tidak dihitung. */
export function kurangStok(isi: Isi, perlu: Record<string, number>): string | null {
  for (const [id, n] of Object.entries(perlu)) { const p = cari(isi, id); if (!p) return 'Ada barang yang udah dihapus.'; if (p.stok !== null && p.stok < n) return `${p.nama} sisa ${p.stok}, butuh ${n}.`; }
  return null;
}
export function ubahStok(isi: Isi, perlu: Record<string, number>, arah: 1 | -1) { for (const [id, n] of Object.entries(perlu)) { const p = cari(isi, id); if (p && p.stok !== null) p.stok += arah * n; } }
/** Satu nomor seri cuma boleh ada di satu pesanan. */
export function salahSeri(isi: Isi, x: PesananPerangkat, seri: PesananPerangkat['seri']): string | null {
  const perlu = isiPesanan(x.baris);
  const nomor = seri.map((s) => s.nomor.trim().toUpperCase());
  for (const [id, n] of Object.entries(perlu)) { const p = cari(isi, id); if (p?.berseri && seri.filter((s) => s.perangkat === id && s.nomor.trim()).length !== n) return `Isi ${n} nomor seri ${p.nama}.`; }
  if (new Set(nomor).size !== nomor.length) return 'Ada nomor seri yang sama.';
  const dobel = isi.pesanan.find((y) => y.id !== x.id && y.status !== 'batal' && y.seri.some((s) => nomor.includes(s.nomor)));
  return dobel ? `Nomor serinya udah dipakai di pesanan ${dobel.nomor}.` : null;
}
