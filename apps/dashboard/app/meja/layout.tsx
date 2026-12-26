import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Pesan dari meja', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Kerangka({ children }: LayoutProps<'/meja'>) { return children; }
