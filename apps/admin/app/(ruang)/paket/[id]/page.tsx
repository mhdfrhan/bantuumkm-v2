import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Memuat } from '@bantu/ui/components/keadaan';
import { RincianTambahan } from '@/halaman/tambahan/rincian';

export const metadata: Metadata = { title: 'Fitur tambahan' };
export default async function Halaman({ params }: { params: Promise<{ id: string }> }) { return <Suspense fallback={<Memuat />}><RincianTambahan id={(await params).id} /></Suspense>; }
