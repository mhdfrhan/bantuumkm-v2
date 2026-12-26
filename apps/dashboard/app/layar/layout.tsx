import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Layar dapur', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Kerangka({ children }: LayoutProps<'/layar'>) { return children; }
