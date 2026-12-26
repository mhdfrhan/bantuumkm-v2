/** Aturan sesi Bantuan atur usaha. Sama dengan internal/support/setup.go dan internal/backoffice/setup.go di server. */
import type { AturSesi } from './tipe-admin';
import type { LangkahSesi, SesiAtur } from './tipe';
import { formatHari, formatHariPanjang, formatJam, formatTanggal } from './waktu';

export const LANGKAH_ATUR = [
  { kunci: 'usaha', nama: 'Data usaha dan jam buka' }, { kunci: 'barang', nama: 'Barang atau jasa, lengkap sama harganya' }, { kunci: 'stok', nama: 'Stok awal' }, { kunci: 'bayar', nama: 'Cara bayar' },
  { kunci: 'karyawan', nama: 'Karyawan dan tugasnya' }, { kunci: 'nota', nama: 'Nota' }, { kunci: 'jualan', nama: 'Coba satu penjualan' }, { kunci: 'laporan', nama: 'Cara baca laporan' },
] as const;
const JAM = 3600000, WIB = 7 * JAM;
export const PILIHAN_WAKTU = 3, HARI_JAUH = 14, JEDA_PELANGGAN = 12 * JAM, JEDA_TIM = JAM, TELAT_TIM = 15 * 60000, DIAM = 7 * 24 * JAM;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const wib = (w: string | number) => new Date(+new Date(w) + WIB);
const dua = (n: number) => String(n).padStart(2, '0');
/** Tulisan di obrolan. Selalu WIB, biar pelanggan dan tim baca jam yang sama. */
export const kapanSesi = (w: string | number) => { const d = wib(w); return `${HARI[d.getUTCDay()]} ${dua(d.getUTCDate())}/${dua(d.getUTCMonth() + 1)} jam ${dua(d.getUTCHours())}.${dua(d.getUTCMinutes())} WIB`; };

/** Semua waktu yang masih bisa dipilih: Senin sampai Sabtu, 09.00 sampai 17.00 WIB. Dikelompokkan per hari di WIB. */
export function jadwalTim(kini: number, jeda: number): { hari: string; jam: string[] }[] {
  const awal = Math.floor((kini + WIB) / (24 * JAM)) * 24 * JAM - WIB;
  return Array.from({ length: HARI_JAUH + 1 }, (_, n) => awal + n * 24 * JAM)
    .map((h) => ({ hari: wib(h).toISOString().slice(0, 10), jam: Array.from({ length: 9 }, (_, j) => new Date(h + (9 + j) * JAM).toISOString()).filter((j) => !salahWaktu([j], kini, jeda)) }))
    .filter((x) => x.jam.length);
}
export function salahWaktu(waktu: string[], kini: number, jeda: number): string {
  const semua = waktu.map((w) => +new Date(w));
  for (const t of semua) {
    const d = wib(t);
    if (!Number.isFinite(t) || !d.getUTCDay() || d.getUTCHours() < 9 || d.getUTCHours() > 17 || t % JAM) return 'Pilih Senin sampai Sabtu, jam 09.00 sampai 17.00 WIB.';
    if (t < kini + jeda) return 'Waktunya terlalu mepet. Pilih yang lebih lama lagi.';
    if (t > kini + HARI_JAUH * 24 * JAM) return 'Paling jauh 14 hari lagi.';
  }
  return new Set(semua).size === semua.length ? '' : 'Waktunya harus beda-beda.';
}
/** Jadwal yang siap ditampilkan, jamnya di zona cabang yang lagi dibuka. */
export const jadwalBaca = (kini: number, jeda: number) => jadwalTim(kini, jeda).map((x) => ({ nilai: x.hari, teks: `${formatHari(x.jam[0]!)}, ${formatTanggal(x.jam[0]!)}`, jam: x.jam.map((j) => ({ nilai: j, teks: formatJam(j) })) }));
export const kapanLokal = (w: string) => `${formatHariPanjang(w)}, jam ${formatJam(w)}`;
export const sesiKini = (s: SesiAtur[] = []) => s.find((x) => x.status !== 'selesai' && x.status !== 'batal') ?? null;
export const sesiTelat = (s: SesiAtur, kini: number) => s.status === 'terjadwal' && +new Date(s.mulai!) + TELAT_TIM < kini;
export const sesiBaru = (id: () => string, banyak: number, dibayar: boolean, tagihan_id?: string): SesiAtur[] => Array.from({ length: banyak }, (_, n) => ({
  id: id(), urut: n + 1, status: 'pilih', pilihan: [], mulai: null, tim: '', beres: [], catatan: '', ganti: 1, dibayar, minta_balik: false, beres_pada: null, versi: 1, ...(tagihan_id && { tagihan_id }) }));

type Langkah = { salah: Record<string, string> } | { tolak: string } | { sesi: SesiAtur; tiket: 'proses' | 'tunggu' | 'selesai' | null; penting: boolean; teks: string };
const LEWAT = { tolak: 'Langkah ini udah nggak bisa dipakai. Muat ulang dulu, ya.' };
const urut = (w: string[]) => [...w].sort((a, b) => +new Date(a) - +new Date(b));
const baris = (w: string[]) => w.map((x) => `\n${kapanSesi(x)}`).join('');
const adaDi = (w: string[], x?: string) => w.some((y) => +new Date(y) === +new Date(x ?? ''));

export function langkahPelanggan(s: SesiAtur, isi: LangkahSesi, kini: number): Langkah {
  const x = { ...s, versi: s.versi + 1 }, waktu = isi.waktu ?? [];
  const jadi = (ubah: Partial<SesiAtur>, tiket: 'proses' | 'tunggu' | 'selesai', teks: string, penting = false): Langkah => ({ sesi: { ...x, ...ubah }, tiket, penting, teks });
  switch (isi.apa) {
    case 'usul': {
      if (s.status !== 'pilih' && s.status !== 'tawaran') return LEWAT;
      const salah = waktu.length !== PILIHAN_WAKTU ? 'Pilih tiga waktu.' : salahWaktu(waktu, kini, JEDA_PELANGGAN);
      return salah ? { salah: { waktu: salah } } : jadi({ status: 'nunggu', pilihan: urut(waktu), mulai: null }, 'proses', `Aku bisanya:${baris(urut(waktu))}`);
    }
    case 'pilih':
      if (s.status !== 'tawaran') return LEWAT;
      if (waktu.length !== 1 || !adaDi(s.pilihan, waktu[0])) return { salah: { waktu: 'Pilih salah satu waktu yang ditawarin.' } };
      if (+new Date(waktu[0]!) < kini) return { salah: { waktu: 'Waktunya udah lewat. Pilih yang lain, ya.' } };
      return jadi({ status: 'terjadwal', pilihan: [], mulai: waktu[0]! }, 'proses', `Oke, ${kapanSesi(waktu[0]!)}.`);
    case 'ganti':
      if (s.status !== 'terjadwal' || +new Date(s.mulai!) <= kini) return LEWAT;
      if (s.ganti < 1) return { tolak: 'Ganti jadwal gratisnya udah kepakai. Tulis di obrolan, nanti tim kami yang bukain.' };
      return jadi({ status: 'pilih', mulai: null, ganti: 0 }, 'tunggu', 'Aku mau ganti jadwal.');
    case 'jadwal_lagi': return sesiTelat(s, kini) ? jadi({ status: 'pilih', mulai: null, minta_balik: false }, 'tunggu', 'Timnya nggak datang. Aku pilih jadwal lagi.', true) : LEWAT;
    case 'minta_balik':
      if (!sesiTelat(s, kini) || s.minta_balik) return LEWAT;
      return s.dibayar ? jadi({ minta_balik: true }, 'proses', 'Timnya nggak datang. Aku minta uangnya dibalikin.', true) : { tolak: 'Sesi ini gratis, jadi nggak ada uang yang dibalikin.' };
    case 'beres': return s.status === 'periksa' ? jadi({ status: 'selesai' }, 'selesai', 'Udah beres, makasih.') : LEWAT;
    case 'belum': {
      if (s.status !== 'periksa') return LEWAT;
      const catatan = (isi.catatan ?? '').trim();
      if (!catatan || catatan.length > 500) return { salah: { catatan: catatan ? 'Paling panjang 500 huruf.' : 'Tulis apa yang belum beres.' } };
      return s.lanjut ? jadi({ lanjut: s.lanjut + 1 }, 'proses', `Masih belum beres: ${catatan}`, true) : jadi({ status: 'pilih', mulai: null, lanjut: 1 }, 'tunggu', `Belum beres: ${catatan}`);
    }
  }
}

export function langkahTim(s: SesiAtur, isi: AturSesi, oleh: string, kini: number): Langkah {
  const x = { ...s, versi: s.versi + 1 }, waktu = isi.waktu ?? [], catatan = (isi.catatan ?? '').trim();
  const jadi = (ubah: Partial<SesiAtur>, tiket: 'proses' | 'tunggu' | 'selesai' | null, teks: string): Langkah => ({ sesi: { ...x, ...ubah }, tiket, penting: false, teks });
  const beres = LANGKAH_ATUR.map((l) => l.kunci as string).filter((k) => isi.beres?.includes(k)), ngawur = beres.length !== (isi.beres ?? []).length;
  if (catatan.length > 500) return { salah: { catatan: 'Paling panjang 500 huruf.' } };
  switch (isi.apa) {
    case 'ambil':
      if (s.status !== 'nunggu') return LEWAT;
      if (waktu.length !== 1 || !adaDi(s.pilihan, waktu[0])) return { salah: { waktu: 'Pilih salah satu waktu dari pelanggannya.' } };
      if (+new Date(waktu[0]!) < kini) return { salah: { waktu: 'Waktunya udah lewat. Tawarin yang lain.' } };
      return jadi({ status: 'terjadwal', pilihan: [], mulai: waktu[0]!, tim: oleh }, 'proses', `Oke, ${kapanSesi(waktu[0]!)}. Kami hubungi lewat WA, ya.`);
    case 'tawar': {
      if (s.status !== 'nunggu' && s.status !== 'pilih') return LEWAT;
      const salah = !waktu.length || waktu.length > PILIHAN_WAKTU ? 'Tawarin satu sampai tiga waktu.' : salahWaktu(waktu, kini, JEDA_TIM);
      return salah ? { salah: { waktu: salah } } : jadi({ status: 'tawaran', pilihan: urut(waktu), mulai: null, tim: oleh }, 'tunggu', `Waktu itu kami belum bisa. Kalau ini gimana?${baris(urut(waktu))}`);
    }
    case 'mulai':
      if (s.status !== 'terjadwal') return LEWAT;
      if (s.minta_balik) return { tolak: 'Pelanggannya minta uang balik. Beresin itu dulu.' };
      return +new Date(s.mulai!) > kini + TELAT_TIM ? { tolak: 'Belum waktunya. Bisa dimulai 15 menit sebelum jamnya.' } : jadi({ status: 'jalan', tim: oleh }, 'proses', 'Sesinya kami mulai, ya.');
    case 'centang': return s.status !== 'jalan' ? LEWAT : ngawur ? { salah: { beres: 'Ada centangan yang nggak dikenal.' } } : jadi({ beres }, null, '');
    case 'beres':
      if (s.status !== 'jalan') return LEWAT;
      if (ngawur || !beres.length) return { salah: { beres: ngawur ? 'Ada centangan yang nggak dikenal.' : 'Centang dulu yang udah beres.' } };
      if (beres.length < LANGKAH_ATUR.length && !catatan) return { salah: { catatan: 'Tulis kenapa ada yang belum.' } };
      return jadi({ status: 'periksa', beres, catatan, beres_pada: new Date(kini).toISOString() }, 'tunggu', 'Sesinya selesai. Cek hasilnya, terus tekan Udah beres atau Belum, ya.');
    case 'ulang':
      if (!['terjadwal', 'jalan', 'periksa'].includes(s.status)) return LEWAT;
      if (!isi.karena) return { salah: { karena: 'Pilih karena apa.' } };
      if (!catatan) return { salah: { catatan: 'Tulis alasannya. Pelanggannya ikut baca.' } };
      return jadi({ status: 'pilih', mulai: null, minta_balik: false, ...(isi.karena === 'pelanggan' && { ganti: 0 }) }, 'tunggu', `Jadwalnya kami buka lagi. ${catatan}\nPilih tiga waktu yang cocok, ya.`);
    case 'tutup':
      return s.status !== 'periksa' || !s.beres_pada || kini < +new Date(s.beres_pada) + DIAM ? { tolak: 'Tunggu jawaban pelanggannya dulu, paling lama 7 hari.' }
        : jadi({ status: 'selesai' }, 'selesai', 'Udah seminggu nggak ada kabar, jadi sesinya kami tutup. Kalau masih ada yang bingung, balas aja di sini.');
  }
}
/** Sesudah satu sesi selesai, obrolannya tetap buka kalau masih ada sesi lain. */
export const tiketSesudah = (sesi: SesiAtur[], tiket: 'proses' | 'tunggu' | 'selesai') => (tiket === 'selesai' && sesiKini(sesi) ? 'tunggu' : tiket);
