import type { CaraPulih, Hasil } from './tipe';

/** Tulisan Lupa kata sandi, sama di web dan aplikasi HP. */
export const TAHAP_PULIH = {
  nomor: { judul: 'Lupa kata sandi?', ket: 'Santai. Tulis nomor WA yang kamu pakai buat masuk.' },
  email: { judul: 'Lupa kata sandi?', ket: 'Santai. Tulis email yang udah kamu cek di Akunku, nanti kami kirim kodenya.' },
  wa: { judul: 'Minta kodenya di WA', ket: 'Kirim pesannya dulu, terus ketik kode balasannya di sini.' },
  kode: { judul: 'Cek email kamu', ket: 'Kalau emailnya terdaftar, kodenya udah kami kirim. Berlakunya sebentar, jadi langsung dipakai, ya.' },
  beres: { judul: 'Udah diganti!', ket: 'Sekarang masuk pakai kata sandi yang baru, ya.' },
  mati: { judul: 'Kodenya belum bisa dikirim', ket: 'Lagi ada gangguan di kami, bukan di akunmu. Data usahamu aman.' },
  putus: { judul: 'Belum kesambung', ket: 'Cek internetmu, terus coba lagi.' },
} as const;
/** Dipakai waktu WA kami berhenti pas orangnya lagi nunggu balasan. */
export const WA_BERHENTI = { judul: 'Kodenya udah masuk?', ket: 'Kalau udah ada di WA-mu, ketik di sini. Kalau belum, pakai jalan lain di bawah.' } as const;
export type TahapPulih = keyof typeof TAHAP_PULIH;

/** WA dulu, lalu email. Yang nggak bisa ngirim nggak pernah ditawarkan. */
export const jalanPulih = (h: Hasil<CaraPulih>): TahapPulih => (!h.ok ? 'putus' : h.data.wa ? 'nomor' : h.data.email ? 'email' : 'mati');
export const TULISAN_PULIH = {
  pindah_email: 'Kode lewat WA lagi berhenti sebentar, jadi sekarang lewat email dulu.',
  berhenti: 'WA kami barusan berhenti',
  berhenti_ket: 'Kode yang udah masuk tetap bisa dipakai. Yang belum masuk nggak usah ditunggu.',
  masih_masuk: 'Masih kebuka di HP atau laptop lain? Pakai dari situ dulu, dan jangan keluar.',
  tim: 'Tulis pesan ke tim lewat halaman Kontak, terus coba lagi nanti.',
} as const;
/** Berapa lama sekali dicek selama orangnya nunggu balasan. */
export const JEDA_CEK_WA = 15_000;
