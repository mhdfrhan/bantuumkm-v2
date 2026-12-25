import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MENU_ADMIN } from '@bantu/data/admin-izin';
import { Memuat } from '@bantu/ui/components/keadaan';
import { HalamanAdmin } from '@/halaman';

type P = { params: Promise<{ menu: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => [{ menu: 'beranda' }, { menu: 'sampah' }, ...MENU_ADMIN.map((m) => ({ menu: m.kunci }))];
export async function generateMetadata({ params }: P): Promise<Metadata> { const { menu } = await params; return { title: MENU_ADMIN.find((m) => m.kunci === menu)?.nama ?? (menu === 'sampah' ? 'Sampah' : 'Beranda') }; }
export default async function Halaman({ params }: P) { return <Suspense fallback={<Memuat />}><HalamanAdmin menu={(await params).menu} /></Suspense>; }
