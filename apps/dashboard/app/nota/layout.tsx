import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Nota kamu', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Kerangka({ children }: LayoutProps<'/nota'>) { return children; }
