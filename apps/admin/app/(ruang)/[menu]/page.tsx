import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { MENU_ADMIN } from '@bantu/data/admin-izin';
import { Memuat } from '@bantu/ui/components/keadaan';
import { HalamanAdmin } from '@/halaman';

type P = { params: Promise<{ menu: string }> };
/* Halamannya dibuat tiap dibuka, jadi alamat ngawur harus ditolak di sini. */
const ADA = new Set<string>(['beranda', 'sampah', ...MENU_ADMIN.map((m) => m.kunci)]);
export async function generateMetadata({ params }: P): Promise<Metadata> { const { menu } = await params; return { title: MENU_ADMIN.find((m) => m.kunci === menu)?.nama ?? (menu === 'sampah' ? 'Sampah' : 'Beranda') }; }
export default async function Halaman({ params }: P) {
  const { menu } = await params;
  if (!ADA.has(menu)) notFound();
  return <Suspense fallback={<Memuat />}><HalamanAdmin menu={menu} /></Suspense>;
}
