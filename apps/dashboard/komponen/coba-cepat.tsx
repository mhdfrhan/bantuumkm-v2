'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { cariPola, cariSub } from '@bantu/data/peta';
import { GalatUmum } from './galat-umum';
import type { contoh as alatContoh } from './layanan';
import { temaPola } from './tema';

/** Pemilih usaha contoh. Di dashboard asli tidak pernah ada, karena data contohnya tidak ikut dibuat. */
export function CobaCepat({ alat: contoh, lebar = false, className }: { alat: NonNullable<typeof alatContoh>; lebar?: boolean; className?: string }) {
  const router = useRouter();
  const [semua, aturSemua] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const buka = (kunci: string) => { if (contoh.buka(kunci)) router.push('/ringkasan'); else aturGalat('Browsermu nggak ngizinin nyimpen data, jadi usaha contohnya belum bisa dibuka. Coba matiin mode penyamaran.'); };
  const tampil = semua || lebar ? contoh.usaha : contoh.usaha.slice(0, 4);
  return (
    <section id="contoh" className={cn('scroll-mt-6', className)} aria-labelledby="judul-contoh">
      <h2 id="judul-contoh" className={lebar ? 'text-2xl font-extrabold tracking-[-0.035em]' : 'font-extrabold'}>Mau lihat-lihat dulu?</h2>
      <p className="pt-1 text-base text-sekunder">Pilih satu, langsung kebuka tanpa daftar. Bebas nambah, ubah, atau hapus isinya. Semuanya cuma tersimpan di browser kamu.</p>
      <ul className={cn('mt-4 grid grid-cols-2 gap-2.5', lebar && 'sm:grid-cols-3 lg:grid-cols-5')}>
        {tampil.map((u) => {
          const pola = cariSub(u.subkategori)!.pola;
          return (
            <li key={u.kunci}>
              <button type="button" onClick={() => buka(u.kunci)} className="group flex h-full min-h-[72px] w-full items-center gap-2.5 rounded-3xl bg-abu p-3 text-left transition-[scale,background-color] duration-200 ease-pegas hover:bg-mint active:scale-95 max-[400px]:flex-col max-[400px]:items-start">
                <Gambar nama={temaPola(pola).gambar} kecil className="size-11 shrink-0 object-contain transition-transform duration-300 ease-pegas group-hover:-rotate-8 group-hover:scale-115" />
                <span className="grid min-w-0 leading-snug"><b className="text-base">{u.nama}</b><span className="text-[0.9375rem] text-sekunder">{cariPola(pola).nama}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
      {!semua && !lebar && <Button type="button" variant="secondary" className="mt-3 w-full" onClick={() => aturSemua(true)}>Lihat semua contoh</Button>}
      <GalatUmum pesan={galat} />
    </section>
  );
}
