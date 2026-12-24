import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Memuat } from '@bantu/ui/components/keadaan';
import { RincianUsaha } from '@/halaman/usaha/rincian';

export const metadata: Metadata = { title: 'Usaha' };
export default async function Halaman({ params }: { params: Promise<{ id: string }> }) { return <Suspense fallback={<Memuat />}><RincianUsaha id={(await params).id} /></Suspense>; }
