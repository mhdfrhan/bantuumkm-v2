import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Booking', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Kerangka({ children }: LayoutProps<'/booking'>) { return children; }
