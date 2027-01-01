import { isiSetelan } from './setelan';
import type { BantuanMasuk, CaraPulih, Hasil } from './tipe';
import { kapan } from './waktu';

/** Tulisan Lupa kata sandi, sama di web dan aplikasi HP. */
export const TAHAP_PULIH = {
  nomor: { judul: 'Lupa kata sandi?', ket: 'Santai. Tulis nomor WA yang kamu pakai buat masuk.' },
  email: { judul: 'Lupa kata sandi?', ket: 'Santai. Tulis email yang udah kamu cek di Akunku, nanti kami kirim kodenya.' },
  wa: { judul: 'Minta kodenya di WA', ket: 'Kirim pesannya dulu, terus ketik kode balasannya di sini.' },
  kode: { judul: 'Cek email kamu', ket: 'Kalau emailnya terdaftar, kodenya udah kami kirim. Berlakunya sebentar, jadi langsung dipakai, ya.' },
  tim: { judul: 'Pakai kode dari tim', ket: 'Isi nomor WA akunmu dan kode yang dibacain tim BantuUMKM.' },
  sandi: { judul: 'Bikin kata sandi baru', ket: 'Habis ini kamu langsung masuk.' },
  mati: { judul: 'Kodenya belum bisa dikirim', ket: 'Lagi ada gangguan di kami, bukan di akunmu. Data usahamu aman.' },
  putus: { judul: 'Belum kesambung', ket: 'Cek internetmu, terus coba lagi.' },
} as const;
/** Selama testing, tim mematikan kode WA dan email dari admin. Beda dengan gangguan. */
export const kodeDimatikan = () => isiSetelan('kode_kirim') === 'tidak';
export const KODE_TESTING = 'Masih tahap testing, jadi kode lewat WA dan email dimatikan dulu. Simpan baik-baik kata sandimu, ya.';
const MATI_TESTING = { judul: 'Belum bisa ganti sendiri', ket: 'Masih tahap testing, jadi lupa kata sandi lewat kode WA dan email dimatikan dulu. Tim kami bantu, ya.' } as const;
export const isiTahap = (t: TahapPulih): { judul: string; ket: string } => (t === 'mati' && kodeDimatikan() ? MATI_TESTING : TAHAP_PULIH[t]);
/** Dipakai waktu WA kami berhenti pas orangnya lagi nunggu balasan. */
export const WA_BERHENTI = { judul: 'Kodenya udah masuk?', ket: 'Kalau udah ada di WA-mu, ketik di sini. Kalau belum, pakai jalan lain di bawah.' } as const;
export type TahapPulih = keyof typeof TAHAP_PULIH;
/** Tiga langkah: siapa kamu, kodenya, baru kata sandinya. Yang nggak ada di sini bukan langkah. */
export const LANGKAH_PULIH: Partial<Record<TahapPulih, number>> = { nomor: 1, email: 1, wa: 2, kode: 2, tim: 2, sandi: 3 };

/** WA dulu, lalu email. Yang nggak bisa ngirim nggak pernah ditawarkan. */
export const jalanPulih = (h: Hasil<CaraPulih>): TahapPulih => (!h.ok ? 'putus' : h.data.wa ? 'nomor' : h.data.email ? 'email' : 'mati');
export const TULISAN_PULIH = {
  beres: 'Kata sandinya udah diganti',
  cocok: 'Kodenya cocok',
  pindah_email: 'Kode lewat WA lagi berhenti sebentar, jadi sekarang lewat email dulu.',
  berhenti: 'WA kami barusan berhenti',
  berhenti_ket: 'Kode yang udah masuk tetap bisa dipakai. Yang belum masuk nggak usah ditunggu.',
  masih_masuk: 'Masih kebuka di HP atau laptop lain? Pakai dari situ dulu, dan jangan keluar.',
  tim: 'Tulis pesan ke tim lewat halaman Kontak. Habis dipastiin itu kamu, nanti dikasih kode buat bikin kata sandi baru.',
} as const;
/** Pilihan cadangan. Di layarnya cukup satu tautan, isinya baru kebuka kalau ditekan. */
export type KeLain = 'nomor' | 'email' | 'tim' | 'kontak' | 'masuk';
export type JalanLain = { teks: string; ket?: string; isi: { ke: KeLain; judul: string; ket: string }[] };
export function jalanLain(tahap: TahapPulih, cara: CaraPulih | null): JalanLain | null {
  const nomor = { ke: 'nomor' as const, judul: 'Pakai WA', ket: 'Kodenya dibalas ke nomor akunmu.' }, email = { ke: 'email' as const, judul: 'Pakai email', ket: 'Kodenya dikirim ke email akunmu.' };
  const lewat = [...(cara?.wa && tahap !== 'nomor' && tahap !== 'wa' ? [nomor] : []), ...(cara?.email && tahap !== 'email' && tahap !== 'kode' ? [email] : [])];
  const tim = { ke: 'tim' as const, judul: 'Punya kode dari tim', ket: 'Udah dibacain kodenya sama tim BantuUMKM.' }, kontak = { ke: 'kontak' as const, judul: 'Hubungi tim', ket: 'Kami bantu sampai kamu bisa masuk lagi.' }, masuk = { ke: 'masuk' as const, judul: 'Masuk aja', ket: 'Udah ingat kata sandinya.' };
  switch (tahap) {
    case 'nomor': return { teks: 'Cara lain', isi: [...lewat, tim, masuk] };
    case 'email': return { teks: 'Cara lain', isi: [...lewat, tim, kontak, masuk] };
    case 'wa': return { teks: 'Kodenya nggak masuk?', ket: 'Biasanya nomornya beda, atau belum pernah dicek di Akunku.', isi: [{ ...nomor, judul: 'Ganti nomor', ket: 'Salah ketik, atau akunmu pakai nomor lain.' }, ...lewat, tim, kontak] };
    case 'kode': return { teks: 'Kodenya nggak masuk?', ket: 'Cek folder spam dulu, ya. Bisa juga emailnya beda.', isi: [{ ...email, judul: 'Ganti email', ket: 'Salah ketik, atau akunmu pakai email lain.' }, ...lewat, tim, kontak] };
    case 'tim': return { teks: 'Belum punya kodenya?', isi: [kontak, ...lewat, masuk] };
    case 'mati': return { teks: 'Cara lain', isi: [tim, masuk] };
    case 'putus': return { teks: 'Balik ke halaman masuk', isi: [masuk] };
    case 'sandi': return null;
  }
}
/** Dibaca pemilik yang lagi masuk, waktu ada yang minta tim bukain akunnya. */
export const ketBantuan = (x: BantuanMasuk) => `Diminta ke tim ${kapan(x.diminta).toLowerCase()}. ${x.kode ? 'Kodenya udah dibuat, jadi tolak sekarang kalau itu bukan kamu.' : x.siap && +new Date(x.siap) > Date.now() ? `Kalau didiemin, dia bisa masuk mulai ${kapan(x.siap).toLowerCase()}.` : 'Kalau itu bukan kamu, tolak sekarang.'}`;
/** Berapa lama sekali dicek selama orangnya nunggu balasan. */
export const JEDA_CEK_WA = 15_000;
