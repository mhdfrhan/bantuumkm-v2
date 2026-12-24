import Link from 'next/link';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { TombolTautan } from '@bantu/ui/components/tombol';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import type { Sesi } from '@bantu/data/tipe';
import { temaPola } from '@/komponen/tema';
import type { Pengajuan } from './pendaftaran';

const HIASAN: [NamaGambar, string][] = [['koin', 'top-[8%] left-[6%] -rotate-12'], ['label', 'top-[14%] right-[7%] rotate-12'], ['dus', 'bottom-[9%] left-[9%] rotate-6'], ['truk', 'right-[6%] bottom-[10%] -rotate-6']];
export function Siap({ sesi, pengajuan }: { sesi: Sesi; pengajuan: Pengajuan | null }) {
  const b = sesi.bisnis[0]!;
  const tema = temaPola(b.pola);
  return (
    <div className={cn('relative grid flex-1 place-content-center justify-items-center overflow-hidden rounded-[2rem] px-6 py-20 text-center', tema.alas)}>
      {HIASAN.map(([g, letak], n) => <span key={g} className={cn('absolute w-[17%] max-w-36', letak)} aria-hidden><Gambar nama={g} kecil segera className="w-full animate-lompat" style={urut(n + 4)} /></span>)}
      <Gambar nama={tema.gambar} segera className="h-52 w-auto animate-lompat sm:h-64" />
      <h1 className="max-w-[14ch] animate-naik pt-6 text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.04] font-extrabold tracking-[-0.05em]" style={urut(3)}>{b.nama} udah siap!</h1>
      <p className="max-w-[44ch] animate-naik pt-4 text-lg" style={urut(5)}>{pengajuan ? `Usulan “${pengajuan.nama_usulan}” udah kecatat. Sambil nunggu dicek, pakai dulu menu yang paling mirip.` : `Halo ${sesi.pengguna.nama}, menunya udah kami susun sesuai usahamu.`}</p>
      <div className="animate-naik pt-8" style={urut(7)}><TombolTautan href="/ringkasan" size="lg" teks="Buka usahaku" /></div>
      <Link href="/katalog" className="mt-3 inline-flex min-h-12 animate-naik items-center font-bold underline underline-offset-4" style={urut(8)}>Isi yang kamu jual dulu</Link>
    </div>
  );
}
