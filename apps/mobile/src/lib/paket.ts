import { kataLangganan } from '@bantu/data/langganan';

/**
 * Aturan Play Store: paket dan fitur tambahan nggak boleh dijual di aplikasi, dan aplikasinya nggak boleh nunjukin tempat beli yang lain.
 * Jadi di sini cuma dilihat. Dijaga `uji/uji-tanpa-beli.mjs`. Alat kasir boleh, karena barangnya dikirim.
 */
export const BUKAN_DI_SINI = 'Paket dan fitur tambahan nggak bisa dibeli dari aplikasi ini.';
/** Kalimat dari server yang nyuruh beli dibuang, sisanya tetap. */
export const tanpaBeli = <X extends string | null | undefined>(teks: X): X => (teks && ((teks as string).replace(/\s*(?:Naik paket|Ganti paketnya|Perpanjang|Isi lagi di menu|Kalau butuh lebih, naik paket)[^.]*\./g, '').replace(/, atau naik paket\./, '.').replace(/^Perpanjang [^.]*$/, 'Buka buat lihat rinciannya').trim() || teks)) as X;
export const kabarPaket = (l: Parameters<typeof kataLangganan>[0]) => { const k = kataLangganan(l); return { ...k, ket: tanpaBeli(k.ket) }; };
