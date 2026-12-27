/** Aturan paket: masa aktif, jatah cabang dan karyawan, dan harga perpanjangannya. Sumber: docs/blueprint-v2/bisnis/02-harga.md dan 03-hak.md. */
import { geserBulan } from './admin-tambahan';
import { PENGATURAN } from './pengaturan';
import { cariTambahan, masihJalan } from './tambahan';
import { cariPola, cariSub, peta } from './peta';
import type { Langganan, MintaPaket, PaketKhususKu, TambahanKu, TawaranPaket } from './tipe';

const HARI = 86400000;
export const LAMA_PAKET = [1, 6, 12] as const;
export const KHUSUS = PENGATURAN.khusus.nama;
export const cariPaket = (nama: string) => PENGATURAN.paket.find((p) => p.nama === nama) ?? PENGATURAN.paket[0];
/** Paket paling kecil yang muat. */
export const paketPas = (cabang: number, karyawan: number) => PENGATURAN.paket.find((p) => p.cabang >= cabang && p.karyawan >= karyawan) ?? PENGATURAN.paket[2];
/** Jatah dari paket, ditambah jatah yang dibeli dan masih jalan. */
export function jatahPaket(l: string | Pick<Langganan, 'paket' | 'khusus'>, punya: TambahanKu[] = []) {
  const p = typeof l === 'string' ? cariPaket(l) : l.paket === KHUSUS && l.khusus ? l.khusus : cariPaket(l.paket);
  const tambah = (apa: 'cabang' | 'karyawan') => punya.reduce((n, x) => { const t = cariTambahan(x.kunci); return n + (t.jatah === apa && masihJalan(x) ? x.isi ?? t.isi : 0); }, 0);
  return { cabang: p.cabang + tambah('cabang'), karyawan: p.karyawan + tambah('karyawan') };
}
/** Paket Khusus ngebuka semua fitur, karena isinya disepakati sendiri. */
const tingkat = (paket: string) => (paket === KHUSUS ? PENGATURAN.paket.length : PENGATURAN.paket.findIndex((p) => p.nama === paket));
export type FiturPaket = (typeof PENGATURAN.fiturPaket)[number];
/** Fitur yang belum kebuka di paket ini. null berarti boleh dipakai. Bawaan jenis usahanya nggak pernah dikunci. */
export function terkunci(paket: string, kunci: string, subkategori: string | null): FiturPaket | null {
  const f = PENGATURAN.fiturPaket.find((x) => x.kunci === kunci);
  if (!f || tingkat(paket) >= tingkat(f.paket)) return null;
  const sub = cariSub(subkategori);
  return sub && (sub.modul_tambahan.includes(kunci) || cariPola(sub.pola).modul.includes(kunci)) ? null : f;
}
/** Paket paling kecil yang muat orangnya, cabangnya, dan fitur yang dipakai. */
export function paketCukup(cabang: number, karyawan: number, fitur: string[], subkategori: string | null) {
  const pas = PENGATURAN.paket.indexOf(paketPas(cabang, karyawan));
  return PENGATURAN.paket[Math.max(pas, ...fitur.map((k) => { const f = terkunci('Mulai', k, subkategori); return f ? tingkat(f.paket) : 0; }))]!;
}
export const naikPaket = (dari: string, ke: string) => tingkat(ke) > tingkat(dari);
/** Status hari ini. Lewat masanya ada tenggang 3 hari, habis itu cuma bisa dilihat dan diunduh. */
export function segarkan(l: Langganan, kini = Date.now()): Langganan {
  if (kini < +new Date(l.berakhir)) return l;
  if (l.berikut) return segarkan({ paket: l.berikut.paket, status: 'aktif', berakhir: l.berikut.berakhir, nilai: l.berikut.nilai, khusus: l.khusus }, kini);
  return { ...l, status: l.status !== 'coba' && kini < +new Date(l.berakhir) + PENGATURAN.tenggangHari * HARI ? 'tenggang' : 'baca_saja' };
}
export function tawarkanPaket(minta: MintaPaket, l: Langganan, dipakai: { cabang: number; karyawan: number }, punya: TambahanKu[], kini = new Date()): { ok: true; tawaran: TawaranPaket; langganan: Langganan } | { ok: false; isian: Record<string, string> } {
  const salah = (n: string, teks: string) => ({ ok: false as const, isian: { [n]: teks } });
  const p = PENGATURAN.paket.find((x) => x.nama === minta.paket);
  if (!p) return salah('paket', 'Paketnya nggak ada.');
  if (!LAMA_PAKET.includes(minta.lama)) return salah('lama', 'Pilih 1, 6, atau 12 bulan.');
  const lebih = kelebihan(p.nama, dipakai, punya);
  if (lebih) return salah('paket', lebih);
  const s = segarkan(l, +kini);
  const geser = (dari: Date) => geserBulan(dari, minta.lama, dari.getDate()).toISOString();
  const harga = String(p.harga[minta.lama]);
  const baris = [{ judul: `Paket ${p.nama}, ${minta.lama} bulan`, ket: p.isi as string, jumlah: harga }];
  const hasil = (mulai: Date, langganan: Langganan, sampai: string, potong = 0) => ({
    ok: true as const, langganan,
    tawaran: { baris: potong ? [...baris, { judul: `Sisa paket ${s.paket}`, ket: `Berlaku sampai ${s.berakhir.slice(0, 10)}, jadi potongan`, jumlah: String(-potong) }] : baris, total: String(Number(harga) - potong), mulai: mulai.toISOString(), sampai, langsung: !langganan.berikut, berlaku: new Date(+kini + 15 * 60000).toISOString() },
  });
  const nilai = (mulai: Date) => ({ harga, mulai: mulai.toISOString() });
  /* Masa coba nggak hangus, tapi yang masanya udah lewat mulai dari hari ini. */
  if (s.status !== 'aktif') { const mulai = s.status === 'coba' ? new Date(s.berakhir) : kini; const sampai = geser(mulai); return hasil(mulai, { khusus: s.khusus, paket: p.nama, status: 'aktif', berakhir: sampai, nilai: nilai(mulai) }, sampai); }
  /* Naik hari ini: masa barunya mulai sekarang, dan yang belum kepakai dari paket lama jadi potongan. */
  if (minta.sekarang && naikPaket(s.paket, p.nama)) {
    if (s.berikut) return salah('paket', `Paket ${s.berikut.paket} udah dibayar buat masa berikutnya. Hubungi kami lewat menu Bantuan, ya.`);
    const potong = sisaNilai(s, +kini);
    if (potong >= Number(harga)) return salah('lama', 'Sisa paketmu lebih besar dari harganya. Pilih yang lebih lama biar nggak rugi.');
    const sampai = geser(kini);
    return hasil(kini, { khusus: s.khusus, paket: p.nama, status: 'aktif', berakhir: sampai, nilai: nilai(kini) }, sampai, potong);
  }
  if (s.berikut) {
    if (s.berikut.paket !== p.nama) return salah('paket', `Paket ${s.berikut.paket} udah dibayar buat masa berikutnya. Gantinya nanti setelah itu jalan, ya.`);
    const mulai = new Date(s.berikut.berakhir); const sampai = geser(mulai);
    return hasil(mulai, { ...s, berikut: { ...s.berikut, berakhir: sampai, nilai: s.berikut.nilai && { ...s.berikut.nilai, harga: String(Number(s.berikut.nilai.harga) + Number(harga)) } } }, sampai);
  }
  const mulai = new Date(s.berakhir); const sampai = geser(mulai);
  return hasil(mulai, s.paket === p.nama ? { ...s, berakhir: sampai, ...(s.nilai && { nilai: { ...s.nilai, harga: String(Number(s.nilai.harga) + Number(harga)) } }) } : { ...s, berikut: { paket: p.nama, mulai: s.berakhir, berakhir: sampai, nilai: nilai(mulai) } }, sampai);
}
/** Sewa Paket Khusus, selalu per bulan. Aturan mulainya sama dengan paket lain. */
export function tawarkanKhusus(k: PaketKhususKu, l: Langganan, dipakai: { cabang: number; karyawan: number }, punya: TambahanKu[], kini = new Date()): ReturnType<typeof tawarkanPaket> {
  const s = segarkan(l, +kini);
  const j = jatahPaket({ paket: KHUSUS, khusus: k }, punya);
  if (dipakai.cabang > j.cabang || dipakai.karyawan > j.karyawan) return { ok: false, isian: { paket: `Sepakatnya buat ${j.cabang} cabang dan ${j.karyawan} karyawan, sekarang kamu punya ${dipakai.cabang} cabang dan ${dipakai.karyawan} karyawan. Kabarin kami di obrolan ini, ya.` } };
  if (s.berikut) return { ok: false, isian: { paket: `Paket ${s.berikut.paket} udah dibayar buat masa berikutnya. Kabarin kami di obrolan ini, ya.` } };
  const sama = s.paket === KHUSUS;
  const potong = s.status === 'aktif' && !sama ? sisaNilai(s, +kini) : 0;
  /* Kalau sisa paket lamanya lebih besar dari sewanya, khususnya nunggu paket lama habis. */
  const nanti = potong >= Number(k.sewa);
  const mulai = s.status === 'coba' || (s.status === 'aktif' && (sama || nanti)) ? new Date(s.berakhir) : kini;
  const sampai = geserBulan(mulai, 1, mulai.getDate()).toISOString();
  const nilai = { harga: k.sewa, mulai: mulai.toISOString() };
  const kurang = nanti ? 0 : potong;
  const langganan: Langganan = nanti ? { ...s, khusus: k, berikut: { paket: KHUSUS, mulai: s.berakhir, berakhir: sampai, nilai } }
    : { paket: KHUSUS, khusus: k, status: 'aktif', berakhir: sampai, nilai: sama && s.status === 'aktif' && s.nilai ? { ...s.nilai, harga: String(Number(s.nilai.harga) + Number(k.sewa)) } : nilai };
  return { ok: true, langganan, tawaran: {
    baris: [{ judul: `Paket ${KHUSUS}, 1 bulan`, ket: k.nama, jumlah: k.sewa }, ...(kurang ? [{ judul: `Sisa paket ${s.paket}`, ket: `Berlaku sampai ${s.berakhir.slice(0, 10)}, jadi potongan`, jumlah: String(-kurang) }] : [])],
    total: String(Number(k.sewa) - kurang), mulai: mulai.toISOString(), sampai, langsung: !nanti, berlaku: new Date(+kini + 15 * 60000).toISOString(),
  } };
}
/** Nilai hari yang belum kepakai, dibulatkan ke bawah. */
export function sisaNilai(l: Langganan, kini = Date.now()): number {
  if (!l.nilai) return 0;
  const [awal, akhir] = [+new Date(l.nilai.mulai), +new Date(l.berakhir)];
  return akhir <= kini ? 0 : Math.floor(Number(l.nilai.harga) * Math.min(1, (akhir - kini) / Math.max(1, akhir - awal)));
}
/** Kalimat kalau cabang atau karyawannya nggak muat di paket itu. */
export function kelebihan(paket: string, dipakai: { cabang: number; karyawan: number }, punya: TambahanKu[]): string | null {
  const j = jatahPaket(paket, punya);
  if (dipakai.cabang > j.cabang) return `Paket ${paket} buat ${j.cabang} cabang, kamu punya ${dipakai.cabang}. Istirahatin dulu yang nggak dipakai di menu Cabang.`;
  if (dipakai.karyawan > j.karyawan) return `Paket ${paket} buat ${j.karyawan} karyawan, kamu punya ${dipakai.karyawan}. Nonaktifin dulu yang udah nggak kerja.`;
  return null;
}
/** Kalimat status langganan, sama di dashboard dan aplikasi. */
export function kataLangganan(l: Langganan, kini = Date.now()): { judul: string; ket: string; nada: 'biasa' | 'tunggu' | 'penting' } {
  const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(l.berakhir));
  const sisa = Math.max(0, Math.ceil((+new Date(l.berakhir) - kini) / HARI));
  if (l.status === 'coba') return { judul: `${sisa} hari gratis lagi`, ket: `Masa coba sampai ${tgl}. Selama itu kamu nggak ditagih.`, nada: sisa <= 3 ? 'tunggu' : 'biasa' };
  if (l.status === 'aktif') return { judul: `${sisa} hari lagi`, ket: `Aktif sampai ${tgl}.`, nada: sisa <= 3 && !l.berikut ? 'tunggu' : 'biasa' };
  if (l.status === 'tenggang') { const n = Math.max(1, PENGATURAN.tenggangHari - Math.floor((kini - +new Date(l.berakhir)) / HARI)); return { judul: 'Masanya habis', ket: `Masih bisa dipakai ${n} hari lagi. Setelah itu catatannya cuma bisa dilihat dan diunduh.`, nada: 'penting' }; }
  return { judul: 'Lagi berhenti', ket: 'Catatanmu aman dan masih bisa dilihat atau diunduh. Perpanjang buat nyatet lagi.', nada: 'penting' };
}
/** Isi tiap paket dalam satu tabel. `isi` urut dari paket paling kecil: angka jatahnya, atau kebuka nggaknya. */
export function rincianPaket(subkategori: string | null): { nama: string; guna: string; isi: (boolean | string)[] }[] {
  const nama = PENGATURAN.paket.map((p) => p.nama), fitur = nama.flatMap((n) => fiturBaru(n, subkategori));
  return [
    { nama: 'Cabang', guna: 'Tempat jualan yang bisa dicatat.', isi: PENGATURAN.paket.map((p) => String(p.cabang)) },
    { nama: 'Karyawan', guna: 'Di luar kamu sebagai pemilik.', isi: PENGATURAN.paket.map((p) => String(p.karyawan)) },
    ...PENGATURAN.dasarPaket.map((x) => ({ ...x, isi: nama.map(() => true) })),
    ...fitur.map((f) => ({ nama: f.nama, guna: f.guna, isi: nama.map((n) => !terkunci(n, f.kunci, subkategori)) })),
  ];
}
export const PAPAN_DOKUMEN = ['pesanan', 'pekerjaan', 'jadwal', 'servis', 'sewa', 'proyek', 'penawaran'];
/** Usaha yang punya pesanan pelanggan di papan, jadi ada yang bisa dibikinin dokumen. */
const adaPapan = (sub: NonNullable<ReturnType<typeof cariSub>>) => [...cariPola(sub.pola).modul, ...sub.modul_tambahan, ...sub.modul_opsional].some((m) => PAPAN_DOKUMEN.includes(m));
/** Fitur khas satu paket yang memang kepakai di jenis usaha ini. */
export function fiturBaru(paket: string, subkategori: string | null): FiturPaket[] {
  const sub = cariSub(subkategori);
  return PENGATURAN.fiturPaket.filter((x) => x.paket === paket && (!sub || !('pola' in x) || (x.pola as readonly string[]).includes(sub.pola)) && (!sub || !('papan' in x) || adaPapan(sub)) && (!sub || !('stok' in x) || [...cariPola(sub.pola).modul, ...sub.modul_tambahan, ...sub.modul_opsional].includes('stok')) && (!x.modul || !sub || sub.modul_opsional.includes(x.kunci) || (peta.modul_pilihan as string[]).includes(x.kunci)));
}
