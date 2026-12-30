import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cariModul, peta } from '@bantu/data/peta';
import { HalamanModul } from '@/halaman';
import { HALAMAN_PEMILIK } from '@/komponen/pemilik';

/* Halamannya dibuat tiap dibuka, jadi alamat ngawur harus ditolak di sini. */
const ADA = new Set<string>([...peta.modul.filter((m) => m.halaman).map((m) => m.kunci), ...Object.keys(HALAMAN_PEMILIK), 'notifikasi']);
export async function generateMetadata({ params }: { params: Promise<{ modul: string }> }): Promise<Metadata> { const { modul } = await params; return { title: modul === 'notifikasi' ? 'Notifikasi' : cariModul(modul)?.nama ?? HALAMAN_PEMILIK[modul as keyof typeof HALAMAN_PEMILIK] }; }
export default async function Halaman({ params }: { params: Promise<{ modul: string }> }) {
  const { modul } = await params;
  if (!ADA.has(modul)) notFound();
  return <HalamanModul modul={modul} />;
}
