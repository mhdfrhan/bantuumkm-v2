'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon } from 'lucide-react';
import { Logo } from '@bantu/ui/components/gambar';
import { GAGAL_SIMPAN } from './coba-cepat';
import { PilihUsaha } from './daftar/pilih-usaha';
import { GalatUmum } from './galat-umum';
import type { contoh as alatContoh } from './layanan';

/** Alamat yang diurus Caddy: menutup usaha contoh, lalu balik ke halaman masuk asli. */
const KELUAR = '/contoh/keluar';
/**
 * Halaman masuk di versi usaha contoh. Pilihannya dibawa di alamat (`?buka=` atau `?jenis=`). Tanpa pilihan, berarti orangnya keluar atau mau ganti, jadi diantar ke halaman masuk asli.
 */
export function PilihContoh({ alat }: { alat: NonNullable<typeof alatContoh> }) {
  const router = useRouter();
  const [semua, aturSemua] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search), buka = q.get('buka');
    if (q.has('jenis')) aturSemua(true);
    else if (!buka || !alat.usaha.some((u) => u.kunci === buka)) location.replace(KELUAR);
    else if (alat.buka(buka)) router.replace('/ringkasan');
    else aturGalat(GAGAL_SIMPAN);
  }, [alat, router]);
  if (!semua && !galat) return <main className="grid min-h-dvh place-items-center"><h1 className="sr-only">Membuka usaha contoh</h1><Logo className="h-10 w-auto animate-denyut" /></main>;
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex w-full max-w-[1200px] px-5 py-4 sm:px-8">
        <a href={KELUAR} className="grid size-12 shrink-0 place-items-center rounded-full bg-abu transition-[scale] ease-pegas active:scale-90" aria-label="Kembali ke halaman masuk"><ArrowLeftIcon className="size-6" aria-hidden /></a>
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-5 pt-6 pb-16 sm:px-8 lg:pt-12">
        <GalatUmum pesan={galat} />
        {semua && <PilihUsaha dibuka={null} judul="Mau coba usaha apa?" onPilih={(sub) => { if (alat.bukaJenis(sub)) router.push('/ringkasan'); else aturGalat(GAGAL_SIMPAN); }} />}
      </main>
    </div>
  );
}
