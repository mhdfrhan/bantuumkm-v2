'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Logo } from '@bantu/ui/components/gambar';
import { layanan } from '@/komponen/layanan';

export default function Awal() {
  const router = useRouter();
  useEffect(() => { layanan.sesi().then((h) => router.replace(h.ok ? '/beranda' : '/masuk')); }, [router]);
  return <main className="grid min-h-dvh place-items-center"><h1 className="sr-only">Admin BantuUMKM</h1><Logo className="h-10 w-auto animate-denyut" /></main>;
}
