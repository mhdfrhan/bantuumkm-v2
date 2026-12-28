import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { TempatKabar } from '@bantu/ui/components/kabar';
import { jakarta } from '@bantu/ui/huruf';
import { posterDi, siapkanSetelan } from '@bantu/data/setelan';
import { PasangSetelan } from '@/komponen/pasang-setelan';
import { PosterDashboard } from '@/komponen/poster';
import './globals.css';

export const metadata: Metadata = { title: { default: 'BantuUMKM', template: '%s | BantuUMKM' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#eff4f0' };

/** Halaman yang sudah jadi dibuat ulang tiap 30 detik, supaya yang diubah tim dari admin ikut tampil. */
export const revalidate = 30;
export default async function Kerangka({ children }: { children: ReactNode }) {
  /* Harga, tulisan, dan jenis usaha yang diatur tim dari admin. */
  const setelan = process.env.NEXT_PUBLIC_SUMBER === 'server' ? await siapkanSetelan() : null;
  return <html lang="id" className={jakarta.variable}><body><PasangSetelan isi={setelan}>{children}</PasangSetelan><PosterDashboard semua={posterDi(setelan, 'dashboard')} /><TempatKabar /></body></html>;
}
