import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Dokumen', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Kerangka({ children }: LayoutProps<'/dokumen'>) { return children; }
