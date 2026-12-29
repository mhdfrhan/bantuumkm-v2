import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ALAMAT } from '@bantu/data/pengaturan';
import { huruf } from '@bantu/ui/huruf';
import { SkripAwal } from '@/komponen/skrip-awal';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(ALAMAT.web),
  title: { default: 'BantuUMKM: urus usaha jadi lebih gampang', template: '%s | BantuUMKM' },
  description: 'Catat jualan, stok, duit, sampai karyawan di satu aplikasi. Cocok buat warung, kafe, laundry, salon, bengkel, dan usaha kamu yang lain.',
};

export default function Kerangka({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={huruf} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><SkripAwal /></head>
      <body>{children}</body>
    </html>
  );
}
