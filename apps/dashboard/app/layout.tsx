import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { TempatKabar } from '@bantu/ui/components/kabar';
import { huruf } from '@bantu/ui/huruf';
import { ALAMAT } from '@bantu/data/pengaturan';
import { posterDi, siapkanSetelan } from '@bantu/data/setelan';
import { PasangSetelan } from '@/komponen/pasang-setelan';
import { PosterDashboard } from '@/komponen/poster';
import './globals.css';

export const metadata: Metadata = { metadataBase: new URL(ALAMAT.dashboard), title: { default: 'BantuUMKM', template: '%s | BantuUMKM' }, description: 'Catat jualan, stok, uang, dan karyawan di satu aplikasi.', openGraph: { siteName: 'BantuUMKM', locale: 'id_ID', type: 'website' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#eff4f0' };

export default async function Kerangka({ children }: { children: ReactNode }) {
  /* Kunci skripnya beda tiap buka (proxy.ts), jadi halamannya nggak boleh disimpan jadi. */
  await connection();
  /* Harga, tulisan, dan jenis usaha yang diatur tim dari admin. */
  const setelan = process.env.NEXT_PUBLIC_SUMBER === 'server' ? await siapkanSetelan() : null;
  return <html lang="id" className={huruf}><body><PasangSetelan isi={setelan}>{children}</PasangSetelan><PosterDashboard semua={posterDi(setelan, 'dashboard')} /><TempatKabar /></body></html>;
}
