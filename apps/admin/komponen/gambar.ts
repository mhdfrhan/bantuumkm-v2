import { kecilkan } from '@bantu/ui/lib/kecilkan';
import { DARI_SERVER } from './layanan';

/* Percobaan nyimpen di browser yang tempatnya sempit, jadi gambarnya dikecilin lagi. */
const UKURAN = DARI_SERVER ? { sisi: 1800, paling: 1_350_000 } : { sisi: 900, paling: 160_000 };

/** Mengecilkan foto di perangkat ini. Hasilnya JPEG base64, atau null kalau berkasnya bukan gambar yang bisa dibuka. */
export const siapkanGambar = async (berkas: File): Promise<string | null> => (await kecilkan(berkas, [UKURAN]))?.[0] ?? null;
