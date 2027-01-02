/** Area dan nomor meja. Dipakai layanan dan layar web maupun HP, supaya aturannya sama. */
import { cariAlur } from './alur';
import type { AreaMeja, Bisnis, Hak, Kerjaan } from './tipe';

export const MAKS_MEJA = 100;
export const MAKS_AREA = 12;
export const AREA_MEJA = 'area_meja';
/** Bawaan selama pemilik belum mengatur mejanya, sama dengan server. */
export const AREA_AWAL: AreaMeja[] = [{ nama: '', meja: [1, 2, 3, 4, 5, 6, 7, 8] }];

export const areaCabang = (b: Pick<Bisnis, 'area_meja'>, cabang: string): AreaMeja[] => b.area_meja?.[cabang] ?? AREA_AWAL;
export const semuaMeja = (a: AreaMeja[]) => a.flatMap((x) => x.meja).sort((x, y) => x - y);
export const areaDari = (a: AreaMeja[], n: number | null) => (n ? a.find((x) => x.nama && x.meja.includes(n))?.nama : undefined);
export const nomorDari = (teks: string) => { const m = /\d+/.exec(teks); return m ? Number(m[0]) : null; };
export const nomorMeja = (k: Pick<Kerjaan, 'rincian' | 'pelanggan'>) => nomorDari(k.rincian.meja ?? (/^meja/i.test(k.pelanggan ?? '') ? k.pelanggan! : ''));

/** Nomor meja boleh kosong. Yang dibawa pulang ditandai sendiri, supaya dapur tahu harus dibungkus. */
export const BUNGKUS = 'Bungkus';
/** Dicatat tanpa meja di cara yang sebenarnya pakai meja, jadi dipanggil pakai nomor notanya. */
export const tanpaMeja = (k: Pick<Kerjaan, 'rincian' | 'alur'>) => !k.rincian.meja && !!cariAlur(k.alur)?.modul?.includes('meja');
export const sebutMeja = (meja: string) => (/^\d+$/.test(meja) ? `Meja ${meja}` : meja);
/** Pesanan yang masih boleh ditambah, per nomor meja. Pesanan susulan masuk ke tagihan yang sama, sama seperti pesanan dari QR meja. Nomor A berarti notanya sudah jadi di kasir, jadi nggak bisa ditambah lagi. */
export function tagihanMeja<K extends Pick<Kerjaan, 'rincian' | 'pelanggan' | 'nomor' | 'status_bayar'>>(jalan: K[]): Map<number, K> {
  const per = new Map<number, K>();
  for (const k of jalan) { const n = nomorMeja(k); if (n && !per.has(n) && !k.nomor.startsWith('A') && k.status_bayar !== 'lunas') per.set(n, k); }
  return per;
}

/** "1-8, 12". Yang berurutan diringkas. */
export function tulisNomor(meja: number[]): string {
  const urut = [...new Set(meja)].sort((a, b) => a - b);
  const hasil: string[] = [];
  for (let i = 0; i < urut.length; i += 1) {
    const awal = urut[i]!;
    while (urut[i + 1] === urut[i]! + 1) i += 1;
    hasil.push(awal === urut[i] ? `${awal}` : `${awal}-${urut[i]}`);
  }
  return hasil.join(', ');
}
/** Kebalikannya. Kosong kalau tulisannya tidak kebaca. */
export function bacaNomor(teks: string): number[] | null {
  const hasil = new Set<number>();
  for (const bagian of teks.split(',').map((x) => x.trim()).filter(Boolean)) {
    const m = /^(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/.exec(bagian);
    if (!m) return null;
    const [dari, ke] = [Number(m[1]), Number(m[2] ?? m[1])];
    if (ke < dari) return null;
    for (let n = dari; n <= ke; n += 1) hasil.add(n);
  }
  return [...hasil].sort((a, b) => a - b);
}
/** Ganti banyaknya meja di satu area. Tambahannya memakai nomor kosong terkecil, jadi nomor meja lain tidak bergeser. */
export function aturBanyak(a: AreaMeja[], i: number, banyak: number): AreaMeja[] {
  const lama = [...a[i]!.meja].sort((x, y) => x - y);
  const n = Math.min(Math.max(Math.trunc(banyak) || 0, 0), MAKS_MEJA);
  const meja = lama.slice(0, n);
  const terpakai = new Set(a.flatMap((x, j) => (j === i ? meja : x.meja)));
  for (let k = 1; meja.length < n; k += 1) if (!terpakai.has(k)) { meja.push(k); terpakai.add(k); }
  return a.map((x, j) => (j === i ? { ...x, meja } : x));
}
/** Salahnya per kolom: `areas.0.name`, `areas.0.tables`, atau `areas`. Aturannya sama dengan server. */
export function periksaArea(a: AreaMeja[], dipakai: number[] = []): Record<string, string> {
  const salah: Record<string, string> = {};
  const nama = new Set<string>();
  const nomor = new Set<number>();
  a.forEach((x, i) => {
    const kunci = x.nama.trim().toLowerCase();
    if (!kunci && a.length > 1) salah[`areas.${i}.name`] = 'Kasih nama areanya dulu.';
    else if (nama.has(kunci)) salah[`areas.${i}.name`] = 'Nama areanya udah dipakai.';
    nama.add(kunci);
    if (!x.meja.length) salah[`areas.${i}.tables`] = 'Isi minimal satu meja.';
    for (const n of x.meja) {
      if (!Number.isInteger(n) || n < 1 || n > 999) salah[`areas.${i}.tables`] = 'Nomor mejanya dari 1 sampai 999.';
      else if (nomor.has(n)) salah[`areas.${i}.tables`] = `Meja ${n} udah ada. Satu nomor cuma buat satu meja.`;
      nomor.add(n);
    }
  });
  const hilang = dipakai.find((n) => !nomor.has(n));
  if (!a.length || a.length > MAKS_AREA || nomor.size > MAKS_MEJA) salah.areas = `Paling banyak ${MAKS_AREA} area dan ${MAKS_MEJA} meja.`;
  else if (hilang) salah.areas = `Meja ${hilang} masih ada pesanannya. Selesaiin dulu, baru dibuang.`;
  return salah;
}
/** Kelompok meja untuk denah. Meja yang ada pesanannya tapi sudah tidak terdaftar tetap kelihatan. */
export function denahMeja(a: AreaMeja[], terpakai: Iterable<number>): AreaMeja[] {
  const ada = new Set(semuaMeja(a));
  const lain = [...new Set(terpakai)].filter((n) => !ada.has(n)).sort((x, y) => x - y);
  if (!lain.length) return a;
  return a.length === 1 && !a[0]!.nama ? [{ nama: '', meja: [...a[0]!.meja, ...lain] }] : [...a, { nama: 'Meja lain', meja: lain }];
}

/* Isian layar Atur meja. Cukup nama dan banyaknya, nomornya keisi sendiri dan tetap bisa diganti. */
export type DrafArea = { nama: string; banyak: string; nomor: string; meja: number[] };
export const SARAN_AREA = ['Lantai 1', 'Lantai 2', 'Teras', 'Ruang VIP', 'Taman'];
const keDraf = (x: AreaMeja): DrafArea => ({ nama: x.nama, meja: x.meja, banyak: x.meja.length ? String(x.meja.length) : '', nomor: tulisNomor(x.meja) });
export const drafArea = (a: AreaMeja[]) => a.map(keDraf);
export const drafBanyak = (d: DrafArea[], i: number, teks: string) => { const banyak = teks.replace(/\D/g, '').slice(0, 3); const x = aturBanyak(d, i, Number(banyak))[i]!; return d.map((y, j) => (j === i ? { ...keDraf({ nama: y.nama, meja: x.meja }), banyak } : y)); };
export const drafNomor = (d: DrafArea[], i: number, nomor: string) => { const meja = bacaNomor(nomor); return d.map((y, j) => (j === i ? { ...y, nomor, meja: meja ?? [], banyak: meja?.length ? String(meja.length) : '' } : y)); };
/** Area pertama yang belum bernama ikut dinamai, karena sekarang areanya lebih dari satu. */
export const tambahDraf = (d: DrafArea[], nama: string): DrafArea[] => [...d.map((x) => (x.nama.trim() ? x : { ...x, nama: 'Ruang utama' })), { nama, banyak: '', nomor: '', meja: [] }];
export const periksaDraf = (d: DrafArea[], dipakai: number[]) => ({ ...periksaArea(d, dipakai), ...Object.fromEntries(d.flatMap((x, i) => (x.nomor.trim() && !bacaNomor(x.nomor) ? [[`areas.${i}.tables`, 'Tulis kayak gini: 1-8, 12']] : []))) });

/** Pelayan mencatat pesanan tanpa memegang kasir. Uangnya tetap diterima yang pegang kas. */
export function bolehCatatMakan(pola: string, hak: (modul: string) => Hak | null): boolean {
  const [kasir, dapur] = [hak('kasir'), hak('dapur')];
  return pola === 'fnb' && ((kasir !== null && kasir !== 'lihat') || dapur === 'buat' || dapur === 'kelola');
}
/** Denah meja nempel di menu kasir, jadi pelayan yang tanpa kasir tetap bisa membukanya. */
export const bisaBuka = (pola: string, modul: string, hak: (modul: string) => Hak | null): boolean => !!hak(modul) || (modul === 'kasir' && bolehCatatMakan(pola, hak));
