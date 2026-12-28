'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon } from 'lucide-react';
import { Logo } from '@bantu/ui/components/gambar';
import { ALAMAT } from '@bantu/data/pengaturan';
import { CobaCepat, GAGAL_SIMPAN } from './coba-cepat';
import { PilihUsaha } from './daftar/pilih-usaha';
import { GalatUmum } from './galat-umum';
import type { contoh as alatContoh } from './layanan';

/** Pintu masuk usaha contoh. Tidak ada isian akun, supaya orang nggak mengira sudah terdaftar atau mengetik kata sandi aslinya. */
export function PilihContoh({ alat }: { alat: NonNullable<typeof alatContoh> }) {
  const router = useRouter();
  const [semua, aturSemua] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  /* Dari halaman masuk dashboard asli, pilihannya sudah dibawa di alamat. */
  useEffect(() => {
    const q = new URLSearchParams(location.search), buka = q.get('buka');
    if (q.has('jenis')) aturSemua(true);
    if (buka && alat.usaha.some((u) => u.kunci === buka)) { if (alat.buka(buka)) router.replace('/ringkasan'); else aturGalat(GAGAL_SIMPAN); }
  }, [alat, router]);
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex w-full max-w-[1200px] items-center gap-4 px-5 py-4 sm:px-8">
        {semua
          ? <button type="button" onClick={() => aturSemua(false)} className="grid size-12 shrink-0 place-items-center rounded-full bg-abu transition-[scale] ease-pegas active:scale-90" aria-label="Kembali"><ArrowLeftIcon className="size-6" aria-hidden /></button>
          : <a href={ALAMAT.web} aria-label="Ke halaman depan BantuUMKM" className="inline-flex min-h-12 items-center"><Logo className="h-8 w-auto" /></a>}
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-5 pt-6 pb-16 sm:px-8 lg:pt-12">
        <GalatUmum pesan={galat} />
        {semua
          ? <PilihUsaha dibuka={null} judul="Mau coba usaha apa?" onPilih={(sub) => { if (alat.bukaJenis(sub)) router.push('/ringkasan'); else aturGalat(GAGAL_SIMPAN); }} />
          : (
            <div className="grid gap-8 lg:gap-12">
              <div className="mx-auto max-w-2xl text-center">
                <h1 className="animate-naik text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-extrabold tracking-[-0.05em]">Coba usaha contoh</h1>
                <p className="animate-naik pt-4 text-lg text-sekunder">Isinya karangan semua, dan nggak ada yang dikirim ke server kami.</p>
              </div>
              <CobaCepat alat={alat} lebar onJenis={() => aturSemua(true)} className="animate-naik" />
            </div>
          )}
      </main>
    </div>
  );
}
