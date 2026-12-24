import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { TempatKabar } from '@bantu/ui/components/kabar';
import { jakarta } from '@bantu/ui/huruf';
import './globals.css';

export const metadata: Metadata = { title: { default: 'Admin BantuUMKM', template: '%s | Admin BantuUMKM' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#00452e' };

export default function Kerangka({ children }: { children: ReactNode }) {
  return <html lang="id" className={jakarta.variable}><body>{children}<TempatKabar /></body></html>;
}
