import type { Barang, BarisNota, Desimal, Rupiah } from './tipe';

/* Jumlah dihitung sebagai bilangan bulat per seribu supaya 0,1 + 0,2 tidak meleset. */
export const keRibu = (n: Desimal): number => {
  const [bulat = '0', pecah = ''] = n.replace('-', '').split('.');
  return (n.startsWith('-') ? -1 : 1) * (Number(bulat) * 1000 + Number(pecah.padEnd(3, '0').slice(0, 3)));
};
export const dariRibu = (n: number): Desimal => {
  const pecah = String(Math.abs(n) % 1000).padStart(3, '0').replace(/0+$/, '');
  return `${n < 0 ? '-' : ''}${Math.trunc(Math.abs(n) / 1000)}${pecah ? `.${pecah}` : ''}`;
};
/** Hasil kali yang melewati batas angka utuh JavaScript dihitung lewat BigInt, supaya sama dengan server. */
export const kaliRupiah = (harga: Rupiah, jumlah: Desimal): number => {
  const [h, j] = [Number(harga), keRibu(jumlah)];
  return Number.isSafeInteger(h * j) || !Number.isSafeInteger(h) ? Math.round((h * j) / 1000) : Number((BigInt(h) * BigInt(j) + 500n) / 1000n);
};
/* Modal satu satuan boleh pecahan sampai seperseribu rupiah, misalnya gula Rp12,5 per gram. Yang dibulatkan cuma hasil akhirnya. */
const kaliBesar = (a: number, b: number, c: number) => { const [x, y] = [BigInt(a) * BigInt(b), BigInt(c)]; return Number((x * 2n + y) / (2n * y)); };
export const ribuModal = (modal: number | string): number => keRibu(String(modal));
/** Modal sekian barang, sudah dibulatkan ke rupiah. */
export const kaliModal = (modal: number | string, jumlah: Desimal): number => kaliBesar(ribuModal(modal), keRibu(jumlah), 1_000_000);
/** Modal satuan yang isinya sekian satuan dasar. Belum dibulatkan ke rupiah. */
export const modalIsi = (modal: number | string, isi: Desimal): number => kaliBesar(ribuModal(modal), keRibu(isi), 1000) / 1000;
/** Modal rata-rata sesudah stok bertambah `n` senilai `nilai`. `n` dan `nilai` minus kalau barangnya dibalikin. */
export function ratakanModal(modal: number | string, lama: number, nilai: number, n: number): number {
  const [x, y] = [BigInt(ribuModal(modal)) * BigInt(lama) + BigInt(nilai) * 1_000_000n, BigInt(lama + n)];
  return y <= 0n ? Number(modal) : x <= 0n ? 0 : Number((x * 2n + y) / (2n * y)) / 1000;
}
/** Yang ditulis di layar. Pecahannya cuma berguna di angka kecil. */
export const rapiModal = (n: number): number => (Math.abs(n) < 1000 ? Math.round(n * 1000) / 1000 : Math.round(n));
export const modalBenar = (n: string) => /^\d{1,12}(\.\d{1,3})?$/.test(n);
/** Isian modal: "Rp12,5" jadi "12.5". Koma yang baru diketik ikut disimpan supaya angkanya bisa dilanjutkan. */
export function bacaModal(teks: string): string {
  const [bulat = '', ...pecah] = teks.replace(/\.$/, ',').replace(/[^\d,]/g, '').split(',');
  const b = bulat.replace(/^0+(?=\d)/, '').slice(0, 11);
  return pecah.length ? `${b || '0'}.${pecah.join('').slice(0, 3)}` : b;
}
export const tulisModal = (n: string): string => { if (!n) return ''; const [b = '0', p] = n.split('.'); return `Rp${b.replace(/\B(?=(\d{3})+$)/g, '.')}${p === undefined ? '' : `,${p}`}`; };
export const uangModal = (n: number): string => `${n < 0 ? '-' : ''}${tulisModal(String(Math.abs(rapiModal(n)))) || 'Rp0'}`;
export const kirimModal = (n: string): string => n.replace(/\.$/, '') || '0';
/** "1250.5" jadi "1.250,5". Ditulis sendiri karena Intl berat di mesin Android dan ini dipakai di tiap baris daftar. */
export function angkaBiasa(n: Desimal): string {
  const r = keRibu(n);
  const bulat = String(Math.trunc(Math.abs(r) / 1000)).replace(/\B(?=(\d{3})+$)/g, '.');
  const pecah = String(Math.abs(r) % 1000).padStart(3, '0').replace(/0+$/, '');
  return `${r < 0 ? '-' : ''}${bulat}${pecah && `,${pecah}`}`;
}

/** 0812..., 62812..., dan +62 812-... jadi +62812.... Hasil null berarti nomornya belum benar. */
export function rapikanWa(teks: string): string | null {
  const n = teks.replace(/[\s().-]/g, '').replace(/^(\+?62|0)/, '');
  return /^8\d{8,11}$/.test(n) ? `+62${n}` : null;
}
const UMUM = ['12345678', '123456789', '1234567890', 'password', 'katasandi', 'qwertyui', 'qwerty123', '11111111', '00000000', 'indonesia', 'bismillah', 'sayang123', 'rahasia123', 'password123', 'bantuumkm'];
export function periksaSandi(sandi: string, nomorWa = ''): string | null {
  if (sandi.length < 8) return 'Minimal 8 karakter ya.';
  if (sandi.length > 128) return 'Kepanjangan. Maksimal 128 karakter.';
  const kecil = sandi.toLowerCase();
  if (UMUM.includes(kecil) || /^(.)\1+$/.test(kecil)) return 'Ini gampang ditebak. Coba yang lain.';
  const nomor = nomorWa.replace(/\D/g, '').slice(-8);
  if (nomor.length === 8 && kecil.replace(/\D/g, '').includes(nomor)) return 'Jangan pakai nomor WA kamu, gampang ditebak.';
  return null;
}
export const emailBenar = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
/** randomUUID cuma ada di alamat aman. Saat dicoba dari HP lewat jaringan lokal, UUID disusun sendiri. */
export function idBaru(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64; b[8] = (b[8]! & 63) | 128;
  return [...b].map((x, i) => `${[4, 6, 8, 10].includes(i) ? '-' : ''}${x.toString(16).padStart(2, '0')}`).join('');
}
/** Tingkat harga grosir diurutkan dari jumlah paling sedikit, sama seperti di server. */
export const urutTingkat = (isi: Barang['grosir']): Barang['grosir'] => isi.map(({ min, harga }) => ({ min, harga })).sort((a, b) => Number(a.min) - Number(b.min));
/** Tingkat harga yang lagi diisi. `min` disimpan seperti yang diketik, jadi koma tetap koma. */
export type IsianTingkat = { min: string; harga: string };
export const PALING_TINGKAT = 5;
export const dariTingkat = (isi: Barang['grosir']): IsianTingkat[] => isi.map((g) => ({ min: g.min.replace('.', ','), harga: g.harga }));
/** Baris yang kosong dua-duanya dianggap nggak jadi diisi. */
export const kirimTingkat = (isi: IsianTingkat[]): Barang['grosir'] => isi.filter((g) => g.min.trim() || g.harga).map((g) => ({ min: g.min.replace(',', '.').replace(/\s/g, ''), harga: g.harga }));
/** Contoh hitungannya di bawah isian, misalnya beli 3 jadi 9600. Yang belum lengkap dilewati. */
export const contohTingkat = (isi: IsianTingkat[]) => urutTingkat(kirimTingkat(isi).filter((g) => lebihNol(g.min) && angkaBenar(g.harga) && Number(g.harga) > 0)).map((g) => ({ beli: angkaBiasa(g.min), jadi: kaliRupiah(g.harga, g.min) }));
export const ringkasBaris = (b: Pick<BarisNota, 'nama' | 'jumlah' | 'satuan'>[]) => b.map((x) => `${x.nama} ${x.jumlah.replace('.', ',')} ${x.satuan}`).join(', ');
export const angkaBenar = (n: string) => /^\d{1,12}$/.test(n);
export const jumlahBenar = (n: string) => /^\d{1,9}(\.\d{1,3})?$/.test(n);
export const lebihNol = (n: string) => jumlahBenar(n) && keRibu(n) > 0;
export const statusBayar = (dibayar: number, total: number): 'belum' | 'sebagian' | 'lunas' => (dibayar === 0 ? 'belum' : dibayar < total ? 'sebagian' : 'lunas');
