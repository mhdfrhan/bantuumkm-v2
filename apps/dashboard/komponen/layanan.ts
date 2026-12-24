import { contoh, layananContoh } from '@bantu/data/layanan-contoh';
import type { Layanan } from '@bantu/data/tipe';

/** Satu-satunya tempat yang diganti saat server siap: layananContoh jadi layananServer. */
export const layanan: Layanan = layananContoh;
/* Data contohnya ada di browser, jadi nggak perlu pura-pura nunggu server. */
contoh.aturJeda(0);
