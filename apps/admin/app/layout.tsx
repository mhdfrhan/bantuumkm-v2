import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { TempatKabar } from '@bantu/ui/components/kabar';
import { huruf } from '@bantu/ui/huruf';
import './globals.css';

export const metadata: Metadata = { title: { default: 'Admin BantuUMKM', template: '%s | Admin BantuUMKM' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#00452e' };

export default async function Kerangka({ children }: { children: ReactNode }) {
  /* Kunci skripnya beda tiap buka (proxy.ts), jadi halamannya nggak boleh disimpan jadi. */
  await connection();
  return <html lang="id" className={huruf}><body>{children}<TempatKabar /></body></html>;
}
