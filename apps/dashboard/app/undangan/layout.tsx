import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Undangan', robots: { index: false }, referrer: 'no-referrer' };
export default function Kerangka({ children }: LayoutProps<'/undangan'>) { return children; }
