import type { ReactNode } from 'react';
import { Gambar, Logo, type NamaGambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { ALAMAT } from '@bantu/data/pengaturan';

/** Kerangka masuk dan lupa kata sandi: isian di satu sisi, benda 3D di sisi lain. */
export function RuangAkun({ judul, ket, gambar, alas, children }: { judul: string; ket: string; gambar: [NamaGambar, NamaGambar, NamaGambar]; alas: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-white p-3 lg:grid-cols-2">
      <div className={cn('relative order-first grid h-44 place-items-center overflow-hidden rounded-[2rem] lg:order-last lg:h-auto', alas)} aria-hidden>
        <Gambar nama={gambar[0]} segera className="h-36 w-auto animate-lompat lg:h-auto lg:w-[56%]" />
        <Gambar nama={gambar[1]} kecil segera className="absolute top-[10%] right-[8%] w-[20%] max-w-40 rotate-12 animate-lompat" style={urut(4)} />
        <Gambar nama={gambar[2]} kecil segera className="absolute bottom-[8%] left-[7%] w-[20%] max-w-40 -rotate-8 animate-lompat" style={urut(6)} />
      </div>
      <div className="mx-auto flex w-full max-w-[500px] flex-col px-3 py-6 sm:px-5 lg:py-10">
        <a href={ALAMAT.web} aria-label="Ke halaman depan BantuUMKM" className="inline-flex min-h-11 items-center self-start"><Logo className="h-8 w-auto" /></a>
        <div className="my-auto py-8">
          <h1 className="animate-naik text-[clamp(2.25rem,5vw,3.25rem)] leading-[1.08] font-extrabold tracking-[-0.045em]">{judul}</h1>
          <p className="animate-naik pt-3 pb-8 text-lg text-sekunder" style={urut(1)}>{ket}</p>
          <div className="animate-naik" style={urut(2)}>{children}</div>
        </div>
      </div>
    </main>
  );
}
