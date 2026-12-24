import type { LayananAdmin } from '@bantu/data/tipe-admin';
import { aturJedaAdmin, layananAdminContoh } from '@bantu/data/admin-contoh';

/** Satu-satunya pintu data halaman admin. Diganti layanan server kalau API-nya sudah siap. */
export const layanan: LayananAdmin = layananAdminContoh;
/* Data contohnya ada di browser, jadi nggak perlu pura-pura nunggu server. */
aturJedaAdmin(0);
