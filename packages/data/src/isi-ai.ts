/** Isi otomatis: pencocokan hasil AI ke form, dan tiruannya buat data contoh. */
import { dariRibu, jumlahBenar, keRibu, kirimModal } from './hitung';
import { drafArea, MAKS_MEJA, type DrafArea } from './meja';
import type { AreaMeja, Barang, BarisAI, FormAI, IsiAI, KirimBarang } from './tipe';

export const MAKS_TULISAN = 1000;
export const CONTOH_AI: Record<FormAI, string> = {
  barang: 'Indomie goreng 3.500, beli 3 satuannya 3.200, stok 40. Gula pasir 17.000 per kg, modal 15.500, stok 25.',
  belanja: 'Dari Grosir Makmur, gula pasir 10 kg 145 ribu, telur ayam 5 kg 140 ribu.',
  meja: 'Lantai 1 ada 10 meja, teras 6, ruang VIP 4.',
};
export const KOSONG_AI: Record<FormAI, string> = {
  barang: 'Belum nemu barang di tulisanmu. Coba tulis kayak gini: Indomie goreng 3.500, stok 40.',
  belanja: 'Belum nemu barang yang dibeli di tulisanmu. Coba tulis kayak gini: Dari Grosir Makmur, gula 10 kg 145 ribu.',
  meja: 'Belum nemu meja di tulisanmu. Coba tulis kayak gini: Lantai 1 ada 10 meja, teras 6.',
};

const kunci = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Cuma cocok kalau yakin satu-satunya. Kalau ada dua yang mirip, orangnya yang milih. */
export function cocokkanBarang(nama: string, barang: Barang[]): Barang | null {
  const cari = kunci(nama);
  const sama = barang.filter((b) => kunci(b.nama) === cari);
  if (sama.length) return sama.length === 1 ? sama[0]! : null;
  const kata = cari.split(' ');
  const mirip = barang.filter((b) => { const k = kunci(b.nama).split(' '); return kata.every((x) => k.includes(x)) || k.every((x) => kata.includes(x)); });
  return cari && mirip.length === 1 ? mirip[0]! : null;
}
/** Belanja dicatat pakai satuan dasar, jadi 2 dus isi 40 jadi 80 pcs. Kosong kalau satuannya tidak dikenal. */
export function jumlahDasar(b: Barang, jumlah: string, satuan: string): string | null {
  const s = satuan ? b.satuan.find((x) => kunci(x.nama) === kunci(satuan)) : b.satuan[0];
  return s ? dariRibu(Math.round((keRibu(jumlah) * keRibu(s.faktor)) / 1000)) : null;
}
/** Isi formulir belanja dari tulisannya, dan apa saja yang masih harus dicek orangnya. */
export function belanjaAI(h: IsiAI, barang: Barang[]) {
  const masuk: { barang_id: string; satuan_id: string; jumlah: string; total: string }[] = [], lewat: string[] = [];
  for (const x of h.baris) {
    const b = cocokkanBarang(x.nama, barang);
    const jumlah = b && x.jumlah ? jumlahDasar(b, x.jumlah, x.satuan) : null;
    if (!b || masuk.some((y) => y.barang_id === b.id)) lewat.push(b ? `${x.nama} (ditulis dua kali)` : `${x.nama} (pilih sendiri, belum ketemu yang cocok)`);
    else {
      masuk.push({ barang_id: b.id, satuan_id: '', jumlah: jumlah?.replace('.', ',') ?? '', total: x.total ?? '' });
      const kurang = [!x.jumlah ? 'jumlahnya belum disebut' : !jumlah && `satuan ${x.satuan} nggak dikenal`, !x.total && 'harganya belum disebut', x.cek.length > 0 && 'angkanya nggak ada di tulisanmu'].filter(Boolean);
      if (kurang.length) lewat.push(`${x.nama} (${kurang.join(', ')})`);
    }
  }
  return { masuk, lewat };
}
/** Barang hasil bacaan yang lagi dicek di layar. */
export type BarisBarangAI = { nama: string; satuan: string; harga: string; modal: string; stok: string; asal: BarisAI };
export const barisBarangAI = (h: IsiAI, satuan: string): BarisBarangAI[] => h.baris.map((x) => ({ nama: x.nama, satuan: x.satuan || satuan, harga: x.harga ?? '', modal: x.modal ?? '', stok: x.jumlah?.replace('.', ',') ?? '', asal: x }));
const kunciNama = (x: { nama: string }) => x.nama.trim().toLowerCase();
/** Yang belum lengkap, lalu yang angkanya nggak ada di tulisannya dan belum disentuh orangnya. */
export function periksaBarangAI(isi: BarisBarangAI[], semua: Barang[]) {
  const ada = new Set(semua.map(kunciNama));
  return isi.map((x, i) => {
    const salah = {
      nama: !x.nama.trim() ? 'Isi namanya dulu.' : ada.has(kunciNama(x)) ? 'Udah ada di daftar barang. Ganti namanya atau hapus dari sini.' : isi.findIndex((y) => kunciNama(y) === kunciNama(x)) !== i ? 'Namanya dobel.' : undefined,
      harga: Number(x.harga) > 0 ? undefined : 'Isi harganya.',
      satuan: x.satuan.trim() ? undefined : 'Isi satuannya.',
      stok: x.stok && !jumlahBenar(x.stok.replace(',', '.').replace(/\s/g, '')) ? 'Angkanya belum benar.' : undefined,
    };
    const cek = (k: BarisAI['cek'][number], kini: string, dulu: string | null) => (x.asal.cek.includes(k) && kini === (dulu ?? '') ? 'Cek lagi, angkanya nggak ada di tulisanmu.' : undefined);
    return { kurang: Object.values(salah).some(Boolean), nama: salah.nama, satuan: salah.satuan, harga: salah.harga ?? cek('harga', x.harga, x.asal.harga), stok: salah.stok ?? cek('jumlah', x.stok, x.asal.jumlah?.replace('.', ',') ?? null), modal: cek('modal', x.modal, x.asal.modal) };
  });
}
export const kirimBarangAI = (isi: BarisBarangAI[], jenis: Barang['jenis'], { modal, grosir }: { modal: boolean; grosir: boolean }): KirimBarang[] => isi.map((x) => ({
  jenis: jenis === 'jasa' && x.stok ? 'barang' : jenis, nama: x.nama.trim(), satuan_dasar: x.satuan.trim(), harga: x.harga, stok: x.stok ? x.stok.replace(',', '.').replace(/\s/g, '') : null, kelompok: x.asal.kelompok || null,
  ...(modal && { modal: kirimModal(x.modal) }), ...(grosir && { grosir: x.asal.tingkat }),
}));
/** Keterangan sesudah dibaca. */
export const kabarAI = (h: IsiAI) => [
  h.tiruan && 'Ini cuma peragaan di data contoh, belum AI asli.',
  h.cadangan && 'AI utamanya lagi sibuk, jadi ini dibaca AI cadangan. Ceknya lebih teliti, ya.',
  h.dilewati > 0 && `${h.dilewati} dilewatin karena nggak jelas di tulisanmu.`,
].filter(Boolean).join(' ');
export const JENIS_AWAL_AI: Record<string, [jenis: Barang['jenis'], satuan: string]> = { fnb: ['barang', 'porsi'], work: ['jasa', 'kg'], booking: ['jasa', 'kali'], repair: ['jasa', 'kali'], rental: ['jasa', 'hari'], project: ['jasa', 'proyek'], digital: ['jasa', 'kali'] };
/** Nomor mejanya dari yang disebut orangnya. Kalau tidak disebut, dari nomor kosong terkecil. */
export function areaAI(isi: IsiAI['area']): DrafArea[] {
  const hasil: AreaMeja[] = isi.map((x) => ({ nama: x.nama, meja: x.mulai ? Array.from({ length: Math.min(x.banyak, MAKS_MEJA) }, (_, i) => x.mulai! + i) : [] }));
  const terpakai = new Set(hasil.flatMap((x) => x.meja));
  hasil.forEach((x, i) => { for (let n = 1; !isi[i]!.mulai && x.meja.length < Math.min(isi[i]!.banyak, MAKS_MEJA); n += 1) if (!terpakai.has(n)) { x.meja.push(n); terpakai.add(n); } });
  return drafArea(hasil);
}

/* Tiruan buat data contoh. Cuma mengerti kalimat yang bentuknya kayak contohnya, bukan AI. */
const KALI: Record<string, number> = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6 };
const ANGKA = String.raw`(?:rp\s*)?(\d[\d.,]*)(?:\s*(rb|ribu|k|jt|juta)\b)?`;
const uang = (m: RegExpExecArray | null): string | null => { if (!m) return null; const n = KALI[m[2] ?? ''] ? Math.round(Number(m[1]!.replace(',', '.')) * KALI[m[2]!]!) : Number(m[1]!.replace(/[.,]/g, '')); return n > 0 && n < 1e12 ? String(n) : null; };
const jumlah = (s: string | undefined) => (s ? s.replace(/[.,]+$/, '').replace(',', '.') : null);
const cari = (pola: string, s: string) => new RegExp(pola, 'i').exec(s);
const rapi = (s: string) => { const t = s.replace(/^[\s,.\-]+|[\s,.\-:=]+$/g, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const kosong = (): BarisAI => ({ nama: '', satuan: '', kelompok: '', harga: null, modal: null, jumlah: null, total: null, tingkat: [], cek: [] });
export function bacaTiruan(form: FormAI, teks: string): IsiAI {
  const h: IsiAI = { cadangan: false, dilewati: 0, pemasok: '', baris: [], area: [], tiruan: true };
  if (form === 'meja') {
    for (const x of teks.split(/,(?!\d)|\n|;|\bdan\b|\.\s/i)) {
      const m = /^\s*(.*?)[\s:]*(?:ada|isi|punya)?\s*(\d{1,3})\s*(?:meja)?\s*\.?\s*$/i.exec(x);
      if (m && Number(m[2])) h.area.push({ nama: rapi(m[1]!.replace(/\bmeja\b/i, '')), banyak: Number(m[2]), mulai: null });
    }
    return h;
  }
  if (form === 'belanja') {
    h.pemasok = rapi(cari(String.raw`\bdari\s+([^,\n.]+)`, teks)?.[1] ?? '');
    for (const x of teks.replace(/\bdari\s+[^,\n.]+/i, '').split(/,(?!\d)|\n|;/)) {
      const m = cari(String.raw`^\s*(\D+?)\s+(\d[\d.,]*)\s*([a-z]+)?\s+${ANGKA}`, x);
      if (m) h.baris.push({ ...kosong(), nama: rapi(m[1]!), jumlah: jumlah(m[2]), satuan: m[3] ?? '', total: uang([m[0], m[4], m[5]] as unknown as RegExpExecArray) });
    }
    return h;
  }
  for (const x of teks.split(/\.\s+|\n|;/)) {
    const m = cari(String.raw`^\s*(\D+?)\s+${ANGKA}`, x);
    if (!m) continue;
    const tingkat = [...x.matchAll(new RegExp(String.raw`beli\s+(\d+)\s+(satuannya|jadi)\s+${ANGKA}`, 'gi'))].flatMap((t) => { const n = Number(uang([t[0], t[3], t[4]] as unknown as RegExpExecArray)); return n ? [{ min: t[1]!, harga: String(t[2]!.toLowerCase() === 'jadi' ? Math.round(n / Number(t[1])) : n) }] : []; });
    h.baris.push({ ...kosong(), nama: rapi(m[1]!.replace(/\b(harga|harganya|rp)\b/gi, '')), harga: uang(cari(ANGKA, x)), satuan: cari(String.raw`(?:per\s+|/\s*)([a-z]+)`, x)?.[1] ?? '', modal: uang(cari(String.raw`modal(?:nya)?\s+${ANGKA}`, x)), jumlah: jumlah(cari(String.raw`stok(?:nya)?\s+(\d[\d.,]*)`, x)?.[1]), tingkat });
  }
  return h;
}
