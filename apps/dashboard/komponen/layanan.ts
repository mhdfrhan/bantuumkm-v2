import * as percobaan from '@bantu/data/layanan-contoh';
import { buatLayananServer, type Kait } from '@bantu/data/layanan-server';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { Layanan } from '@bantu/data/tipe';

/** Ditentukan waktu build di next.config.ts. */
export const DARI_SERVER = process.env.NEXT_PUBLIC_SUMBER === 'server';
/** Diisi PenyediaRuang, supaya server bisa minta kode keamanan atau minta masuk lagi. */
export const kait: Kait = {};
export const layanan: Layanan = DARI_SERVER ? buatLayananServer(ALAMAT.api, kait) : percobaan.layananContoh;
/** Alat uji coba. Kosong kalau datanya dari server, jadi semua yang memakainya ikut hilang. */
export const contoh = DARI_SERVER ? null : percobaan.contoh;
export const KODE_CONTOH = DARI_SERVER ? null : percobaan.KODE_CONTOH;
/* Data contohnya ada di browser, jadi nggak perlu pura-pura nunggu server. */
contoh?.aturJeda(0);
