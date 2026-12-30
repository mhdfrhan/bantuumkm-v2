import type { MetadataRoute } from 'next';
import { ALAMAT } from '@bantu/data/pengaturan';
import { daftarArtikel } from '@/isi/artikel';

const HALAMAN = ['', '/kegunaan', '/jenis-usaha', '/harga', '/tambahan', '/modul-khusus', '/alat-kasir', '/cara-daftar', '/cara-pakai', '/bantuan', '/artikel', '/kontak', '/privasi', '/syarat', '/tutup-akun', '/lisensi'];
/** Dibuat waktu diminta, karena artikelnya belum bisa dibaca waktu kemasan dibuat. */
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const artikel = [];
  for (let n = 1; n <= 50; n++) {
    const h = await daftarArtikel('', n);
    artikel.push(...h.isi);
    if (!h.lagi) break;
  }
  return [...HALAMAN.map((h) => ({ url: `${ALAMAT.web}${h}` })), ...artikel.map((a) => ({ url: `${ALAMAT.web}/artikel/${a.alamat}`, lastModified: a.terbit }))];
}
