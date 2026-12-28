import { denganAiLokal } from '@bantu/data/ai-lokal';
import * as percobaan from '@bantu/data/layanan-contoh';
import { buatLayananServer, type Kait } from '@bantu/data/layanan-server';
import { buatPusat } from '@bantu/data/pendengar';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { Layanan } from '@bantu/data/tipe';

/** Ditentukan waktu build di next.config.ts. */
export const DARI_SERVER = process.env.NEXT_PUBLIC_SUMBER === 'server';
/** Usaha contoh buat pengunjung, ditayangkan di alamat yang sama. Caddy yang memilih versi mana yang dibuka. */
export const MODE_CONTOH = !DARI_SERVER && process.env.NODE_ENV === 'production';
/** Data contoh dengan AI asli, cuma waktu dijalankan di laptop bareng apps/api/cmd/ai-lokal. */
const AI_LOKAL = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_AI_LOKAL === '1';
export const AI_ASLI = DARI_SERVER || AI_LOKAL;
/** Diisi PenyediaRuang, supaya server bisa minta masuk lagi. */
export const kait: Kait = {};
export const layanan: Layanan = DARI_SERVER ? buatLayananServer(ALAMAT.api, kait) : AI_LOKAL ? denganAiLokal(percobaan.layananContoh, ALAMAT.api) : percobaan.layananContoh;
/** Alat uji coba. Kosong kalau datanya dari server, jadi semua yang memakainya ikut hilang. */
export const contoh = DARI_SERVER ? null : percobaan.contoh;
export const KODE_CONTOH = DARI_SERVER ? null : percobaan.KODE_CONTOH;
/* Data contohnya ada di browser, jadi nggak perlu pura-pura nunggu server. */
contoh?.aturJeda(0);
/** Satu sambungan pendengar buat semua menu yang terbuka. */
export const pusat = buatPusat((cabang, kabar) => layanan.dengar(cabang, kabar));
