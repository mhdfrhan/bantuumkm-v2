/** Katalog fitur tambahan buat pemilik usaha dan situs publik, plus hitungan belinya. Harga dan aturannya dari peta usaha dan mesin admin, jadi angkanya nggak bisa beda. */
import { geserBulan, KEMAMPUAN, lengkapi } from './admin-tambahan';
import { PENGATURAN } from './pengaturan';
import { peta } from './peta';
import type { Cabang, FiturTambahan, Langganan, MintaTambahan, Subkategori, TambahanKu, TawaranTambahan } from './tipe';

/** Biaya di luar harga fiturnya. Harus kelihatan sebelum bayar. */
const BIAYA_LAIN: Record<string, string> = {
  pay_auto: 'Biaya dari penyedia pembayaran dihitung terpisah.',
  delivery: 'Ongkirnya dibayar terpisah.',
  wa_auto: 'Kuota pesannya dibeli terpisah.',
  scale_link: 'Timbangannya nggak termasuk.',
  labels: 'Printer dan kertas labelnya nggak termasuk.',
  kds: 'Layar atau tabletnya nggak termasuk.',
};
export type TambahanJual = Omit<FiturTambahan, 'harga' | 'butuh'> & { harga: number; butuh: string[]; lingkup: 'usaha' | 'cabang' | 'ruang'; isi: number; hasil: string; berhenti: string; letak: string; /** Menambah jatah paket. */ jatah: 'karyawan' | 'cabang' | null; /** Paling banyak dipunyai, atau dibeli sekaligus buat kuota dan jasa. */ maks: number; /** Batas berubah pikiran. Kosong berarti ikut aturan umum. */ balik_hari: number | null; biaya_lain: string | null; /** Udah dijual buat umum. */ dibuka: boolean };
/** Yang diubah tim dari admin ikut nempel di fiturnya, dan selalu menang dari aturan bawaan. */
type Tersunting = FiturTambahan & Partial<Pick<TambahanJual, 'lingkup' | 'isi' | 'hasil' | 'berhenti' | 'letak' | 'dibuka' | 'jatah' | 'maks' | 'balik_hari'>> & { syarat?: string[] };
export const katalogTambahan = (): TambahanJual[] => (peta.tambahan as Tersunting[]).map((t) => {
  const a = lengkapi({ id: t.kunci, nama: t.nama, guna: t.guna, tagihan: t.tagihan, harga: t.harga, per: t.per, butuh: t.syarat ?? t.butuh, dijual: false });
  return { ...t, harga: Number(t.harga), butuh: a.butuh, lingkup: t.lingkup ?? a.lingkup, isi: t.isi ?? a.isi, hasil: t.hasil ?? a.hasil, berhenti: t.berhenti ?? a.berhenti, letak: t.letak ?? a.letak, jatah: t.jatah === undefined ? a.jatah : t.jatah, maks: t.maks ?? a.maks, balik_hari: t.balik_hari ?? null, dibuka: !!t.dibuka, biaya_lain: BIAYA_LAIN[t.kunci] ?? null };
});
/** Yang udah dihapus tim tetap punya nama, supaya catatan lama pemiliknya nggak rusak. */
export const cariTambahan = (kunci: string): TambahanJual => katalogTambahan().find((t) => t.kunci === kunci) ?? { kunci, nama: 'Fitur lama', guna: '', tagihan: 'sekali', harga: 0, per: '', butuh: [], lingkup: 'usaha', isi: 1, hasil: '', berhenti: '', letak: '', jatah: null, maks: 1, balik_hari: null, biaya_lain: null, dibuka: false };
/** Dikelompokkan dari kebutuhannya, bukan dari cara bayarnya. */
export const KELOMPOK_TAMBAHAN = [
  { kunci: 'jualan', nama: 'Jualan dan pembayaran', singkat: 'Jualan', gambar: 'koin', alas: 'krem', isi: ['pay_auto', 'storefront', 'multichannel', 'delivery', 'ai_dispatch'] },
  { kunci: 'pelanggan', nama: 'Bikin pelanggan balik lagi', singkat: 'Pelanggan', gambar: 'label', alas: 'peach', isi: ['wa_auto', 'wa_credits', 'ai_message', 'loyalty', 'service_plan', 'booking_online'] },
  { kunci: 'tempat', nama: 'Timbangan', singkat: 'Timbangan', gambar: 'timbangan', alas: 'mint', isi: ['qr_order', 'kds', 'scale_link'] },
  { kunci: 'stok', nama: 'Stok dan label', singkat: 'Stok', gambar: 'dus', alas: 'biru', isi: ['advanced_stock', 'labels'] },
  { kunci: 'tim', nama: 'Karyawan dan cabang', singkat: 'Tim', gambar: 'baju', alas: 'krem', isi: ['commission', 'staff5', 'outlet1', 'reports_plus', 'ai_summary'] },
  { kunci: 'nota', nama: 'Nota', singkat: 'Nota', gambar: 'laptop', alas: 'biru', isi: ['brand_receipt', 'documents'] },
  { kunci: 'bantu', nama: 'Dibantu tim kami', singkat: 'Bantuan', gambar: 'servis', alas: 'mint', isi: ['setup', 'migration'] },
] as const;
/** Buatan tim dari admin belum punya kelompok: tambahan jatah ikut Karyawan dan cabang, sisanya "Dibantu tim kami". */
export const kelompokTambahan = (kunci: string) => KELOMPOK_TAMBAHAN.find((k) => (k.isi as readonly string[]).includes(kunci) || (k.kunci === 'tim' && kunci.startsWith('jatah_'))) ?? KELOMPOK_TAMBAHAN.at(-1)!;
const BAWAAN = new Set<string>(KELOMPOK_TAMBAHAN.flatMap((k) => k.isi));
/** Keputusan pemilik 26 Des 2026: kebutuhan harian yang modalnya kecil masuk paket, jadi nggak ditawarin terpisah lagi. Yang belum jadi nggak dijanjiin di mana pun. */
export const MASUK_PAKET: ReadonlySet<string> = new Set(['loyalty', 'commission', 'kds', 'documents', 'labels', 'advanced_stock', 'reports_plus', 'ai_summary', 'service_plan', 'qr_order', 'booking_online']);
/** Dimatikan dulu sama pemilik, 31 Des 2026, jadi nggak dipajang sebagai "Segera". Muncul lagi begitu tim membuka jualannya dari admin. */
export const DISIMPAN: ReadonlySet<string> = new Set(['wa_auto', 'wa_credits']);
/** Buatan tim cuma muncul kalau udah bisa dibeli. Yang bawaan tetap kelihatan sebagai "Segera". */
/** Server mengirim daftar yang udah dibuka. Yang belum ada di situ tampil sebagai Segera dan nggak disarankan. */
export const bisaDibeli = (dijual: string[] | undefined, kunci: string) => !dijual || dijual.includes(kunci);
export const layakTampil = (t: Pick<TambahanJual, 'kunci' | 'dibuka'>, dijual?: string[]) => !MASUK_PAKET.has(t.kunci) && ((BAWAAN.has(t.kunci) && !DISIMPAN.has(t.kunci)) || (dijual ? dijual.includes(t.kunci) : t.dibuka));
export const perKelompok = <T extends { kunci: string }>(fitur: T[]) => KELOMPOK_TAMBAHAN.map((k) => ({ ...k, isi: fitur.filter((t) => kelompokTambahan(t.kunci).kunci === k.kunci) })).filter((k) => k.isi.length);

export const cocokBuat = (t: TambahanJual, sub: Pick<Subkategori, 'kemampuan'>) => t.butuh.every((b) => !KEMAMPUAN[b] || sub.kemampuan.includes(b));
/** Paling banyak tiga yang cocok buat jenis usahanya, cuma yang bisa dibeli sekarang dan belum dipunya. */
export const saranTambahan = (sub: Pick<Subkategori, 'disarankan'>, dijual: string[] | undefined, punya: string[]) => sub.disarankan.map(cariTambahan).filter((t) => layakTampil(t, dijual) && bisaDibeli(dijual, t.kunci) && !punya.includes(t.kunci)).slice(0, 3);
/** Fitur tambahan lain yang harus aktif dulu. */
export const induknya = (t: TambahanJual) => t.butuh.filter((b) => !KEMAMPUAN[b]);
/** "per bulan", "sekali bayar, tiap cabang", atau "buat 100 pesan". */
export function satuanHarga(t: Pick<TambahanJual, 'tagihan' | 'per' | 'lingkup'>): string {
  if (t.tagihan === 'kredit') return `buat ${t.per}`;
  if (t.tagihan === 'jasa') return t.per === 'sesi' ? 'sekali sesi' : `buat ${t.per.replace('1000', '1.000')}`;
  return `${t.tagihan === 'bulan' ? 'per bulan' : 'sekali bayar'}${t.lingkup === 'cabang' ? ', tiap cabang' : ''}`;
}
/** Satu baris yang dibaca sebelum bayar. Yang rusak karena kami tetap bisa balik, berapa pun harinya. */
export function aturanBalik(t: Pick<TambahanJual, 'balik_hari' | 'tagihan'>): string {
  const n = t.balik_hari ?? PENGATURAN.balik.hari;
  return n ? `Berubah pikiran? Uangnya bisa balik sampai ${n} hari sesudah bayar, asal ${t.tagihan === 'jasa' ? 'sesinya belum dijadwalin' : 'belum dipakai'}.` : 'Nggak bisa balik uang karena berubah pikiran. Kalau rusaknya dari kami, tetap bisa.';
}
/** Yang bisa dibeli lebih dari satu sekaligus. */
export const bisaDitambah = (t: Pick<TambahanJual, 'tagihan' | 'jatah'>) => t.tagihan === 'kredit' || t.tagihan === 'jasa' || !!t.jatah;
/** Berapa lagi yang boleh dibeli. Batas jatah dihitung sama yang masih jalan. */
export const sisaBeli = (t: Pick<TambahanJual, 'kunci' | 'jatah' | 'maks'>, punya: Pick<TambahanKu, 'kunci' | 'sampai'>[], kini = Date.now()) => Math.max(0, t.maks - (t.jatah ? punya.filter((p) => p.kunci === t.kunci && masihJalan(p, kini)).length : 0));
export const masihJalan = (p: Pick<TambahanKu, 'sampai'>, kini = Date.now()) => p.sampai === null || +new Date(p.sampai) > kini;

export type Sasaran = { cabang_id: string | null; lama: TambahanKu | null; sampai: string | null };
export type HasilTawar = { ok: true; tawaran: TawaranTambahan; sasaran: Sasaran[]; langganan: Langganan } | { ok: false; isian: Record<string, string> };
/** Satu-satunya hitungan harga beli. Layar cuma menampilkan hasilnya, lalu server menghitungnya sekali lagi waktu dibayar. */
export function tawarkan(minta: MintaTambahan, { sub, cabang, punya, langganan, kini = new Date() }: { sub: Subkategori; cabang: Cabang[]; punya: TambahanKu[]; langganan: Langganan; kini?: Date }): HasilTawar {
  const salah = (n: string, teks: string): HasilTawar => ({ ok: false, isian: { [n]: teks } });
  const katalog = katalogTambahan();
  const t = katalog.find((x) => x.kunci === minta.kunci);
  if (!t || !cocokBuat(t, sub)) return salah('kunci', 'Fitur ini nggak ada buat jenis usahamu.');
  const jalan = (k: string) => punya.some((p) => p.kunci === k && masihJalan(p, +kini));
  const kurang = induknya(t).find((k) => !jalan(k));
  if (kurang) return salah('kunci', `Perlu ${katalog.find((x) => x.kunci === kurang)?.nama ?? kurang} dulu, dan masih aktif.`);
  const perpanjangan = minta.punya ? punya.find((p) => p.id === minta.punya && p.kunci === t.kunci) : undefined;
  if (minta.punya && (!perpanjangan || t.tagihan !== 'bulan')) return salah('kunci', 'Yang mau diperpanjang nggak ketemu.');
  if (!Number.isInteger(minta.jumlah) || minta.jumlah < 1 || minta.jumlah > t.maks) return salah('jumlah', `Isi 1 sampai ${t.maks}.`);
  if (t.jatah && !(perpanjangan && masihJalan(perpanjangan, +kini)) && minta.jumlah > sisaBeli(t, punya, +kini)) return salah('jumlah', `Paling banyak ${t.maks}, dan kamu udah punya ${t.maks - sisaBeli(t, punya, +kini)}. Kalau butuh lebih, naik paket atau kabarin kami.`);
  if (t.lingkup === 'cabang' && !perpanjangan && (!minta.cabang.length || new Set(minta.cabang).size !== minta.cabang.length || minta.cabang.some((c) => !cabang.some((x) => x.id === c)))) return salah('cabang', 'Pilih dulu cabangnya.');

  const tuju: { cabang_id: string | null; lama: TambahanKu | null }[] = perpanjangan ? [{ cabang_id: perpanjangan.cabang_id, lama: perpanjangan }]
    : t.lingkup === 'cabang' ? minta.cabang.map((c) => ({ cabang_id: c, lama: punya.find((p) => p.kunci === t.kunci && p.cabang_id === c) ?? null }))
      : t.jatah ? Array.from({ length: minta.jumlah }, () => ({ cabang_id: null, lama: null }))
        : [{ cabang_id: null, lama: t.tagihan === 'jasa' ? null : punya.find((p) => p.kunci === t.kunci) ?? null }];
  if (t.tagihan === 'sekali' && tuju.some((x) => x.lama)) return salah(t.lingkup === 'cabang' ? 'cabang' : 'kunci', 'Udah punya, nggak perlu beli lagi.');
  /* Yang masih jalan disambung dari tanggal habisnya, jadi sisa harinya nggak hangus. */
  const sasaran = tuju.map((x): Sasaran => {
    if (t.tagihan !== 'bulan') return { ...x, sampai: null };
    const mulai = x.lama && masihJalan(x.lama, +kini) ? new Date(x.lama.sampai!) : kini;
    return { ...x, sampai: geserBulan(mulai, 1, x.lama && mulai !== kini ? new Date(x.lama.dibeli).getDate() : kini.getDate()).toISOString() };
  });
  const banyak = t.lingkup === 'cabang' || t.jatah || perpanjangan ? tuju.length : bisaDitambah(t) ? minta.jumlah : 1;
  const harga = t.harga * banyak;
  const baris: TawaranTambahan['baris'] = [{ judul: t.nama, ket: `${banyak > 1 ? `${banyak} x ` : ''}${rp(t.harga)} ${satuanHarga(t)}`, jumlah: String(harga) }];

  /* Paket dasarnya harus aktif selama fitur ini jalan. Masa coba nggak dihitung aktif, tapi sisa harinya tetap dipakai. */
  const nanti = langganan.berikut ?? null;
  const namaPaket = nanti?.paket ?? langganan.paket;
  const paket = PENGATURAN.paket.find((p) => p.nama === namaPaket) ?? { nama: namaPaket, harga: { 1: Number(langganan.khusus?.sewa ?? PENGATURAN.khusus.dari) } };
  const perlu = Math.max(+kini, ...sasaran.map((x) => (x.sampai ? +new Date(x.sampai) : 0)));
  const dasar = new Date(Math.max(+new Date(nanti?.berakhir ?? langganan.berakhir), +kini));
  let bulan = langganan.status === 'aktif' ? 0 : 1;
  let akhir = bulan ? geserBulan(dasar, bulan, dasar.getDate()) : dasar;
  while (+akhir < perlu) akhir = geserBulan(dasar, ++bulan, dasar.getDate());
  if (bulan) baris.push({ judul: `Paket ${paket.nama}, ${bulan} bulan`, ket: langganan.status === 'aktif' ? 'Paketmu habis duluan, jadi ikut diperpanjang.' : 'Fitur tambahan butuh paket yang aktif. Sisa masa cobamu nggak hangus.', jumlah: String(paket.harga[1] * bulan) });

  const tambahNilai = (n: Langganan['nilai'], b: number) => n && { ...n, harga: String(Number(n.harga) + b * paket.harga[1]) };
  const sampai = sasaran.map((x) => x.sampai).filter((x) => x !== null).sort()[0] ?? null;
  return {
    ok: true, sasaran,
    langganan: !bulan ? langganan : nanti ? { ...langganan, berikut: { ...nanti, berakhir: akhir.toISOString(), nilai: tambahNilai(nanti.nilai, bulan) } } : { ...langganan, status: 'aktif', berakhir: akhir.toISOString(), nilai: langganan.status === 'aktif' ? tambahNilai(langganan.nilai, bulan) : { harga: String(bulan * paket.harga[1]), mulai: new Date(Math.max(+new Date(langganan.berakhir), +kini)).toISOString() } },
    tawaran: { baris, total: String(baris.reduce((a, b) => a + Number(b.jumlah), 0)), sampai, berikutnya: sampai && minta.perpanjang ? { tanggal: sampai, jumlah: String(harga) } : null, biaya_lain: t.biaya_lain, berlaku: new Date(+kini + 15 * 60000).toISOString() },
  };
}
export const rp = (n: number) => `Rp${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`;
