import type { Metadata } from 'next';
import { cariModul, peta } from '@bantu/data/peta';
import { HalamanModul } from '@/halaman';
import { HALAMAN_PEMILIK } from '@/komponen/pemilik';

export const dynamicParams = false;
export const generateStaticParams = () => [...peta.modul.filter((m) => m.halaman).map((m) => m.kunci), ...Object.keys(HALAMAN_PEMILIK), 'notifikasi'].map((modul) => ({ modul }));
export async function generateMetadata({ params }: { params: Promise<{ modul: string }> }): Promise<Metadata> { const { modul } = await params; return { title: modul === 'notifikasi' ? 'Notifikasi' : cariModul(modul)?.nama ?? HALAMAN_PEMILIK[modul as keyof typeof HALAMAN_PEMILIK] }; }
export default async function Halaman({ params }: { params: Promise<{ modul: string }> }) { return <HalamanModul modul={(await params).modul} />; }
