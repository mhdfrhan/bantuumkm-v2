'use client';
import { useEffect, useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Logo } from '@bantu/ui/components/gambar';
import { Lencana } from '@bantu/ui/components/daftar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import type { NotaPublik } from '@bantu/data/tipe';
import { pakaiZona } from '@bantu/data/waktu';
import { formatJam, formatPanjang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';

/** Halaman buat pembeli. Kodenya setelah tanda pagar, jadi nggak ikut kekirim ke mana-mana. */
export default function Nota() {
  const [isi, aturIsi] = useState<NotaPublik | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  useEffect(() => { void layanan.notaPublik(decodeURIComponent(location.hash.slice(1))).then((h) => { if (!h.ok) { aturGalat(h.galat.pesan); return; } pakaiZona(h.data.zona_waktu); aturIsi(h.data); }); }, []);
  if (galat) return <main className="grid min-h-dvh place-items-center p-4"><Keadaan gambar="label" judul="Notanya nggak ketemu">{galat}</Keadaan></main>;
  if (!isi) return <main className="grid min-h-dvh place-items-center"><Memuat /></main>;
  const sisa = Number(isi.total) - Number(isi.dibayar);
  const kini = isi.tahap.findLastIndex((t) => t.lewat);
  return (
    <main className="mx-auto grid w-full max-w-[560px] gap-4 px-4 py-8 sm:py-12">
      <header className="px-2 pb-2"><h1 className="text-[clamp(2.25rem,8vw,3.25rem)] leading-[1.06] font-extrabold tracking-[-0.05em]">{isi.usaha}</h1><p className="pt-2 text-sekunder">{[isi.tempat, isi.telepon].filter(Boolean).join(', ')}</p></header>
      {isi.batal && <p className="rounded-[2rem] bg-peach px-7 py-5 font-bold">Pesanan ini dibatalin atau udah dikembaliin.</p>}
      {isi.tahap.length > 0 && <section className="animate-naik rounded-[2rem] bg-mint p-7">
        <p>Sekarang</p><p className="text-3xl font-extrabold tracking-[-0.045em]">{isi.tahap[kini]?.nama}</p>{isi.tenggat && kini < isi.tahap.length - 1 && <p className="pt-1">Perkiraan selesai {formatPanjang(isi.tenggat)}, jam {formatJam(isi.tenggat)}</p>}
        <ol className="grid gap-3 pt-6">{isi.tahap.map((t) => <li key={t.nama} className={cn('flex items-center gap-3', t.lewat && 'font-bold')}><span className={cn('grid size-7 shrink-0 place-items-center rounded-full', t.lewat ? 'bg-hijau text-white' : 'bg-white')}>{t.lewat && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span>{t.nama}</li>)}</ol>
      </section>}
      <section className="animate-naik rounded-[2rem] bg-white p-7">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sekunder">{isi.nomor}, {formatPanjang(isi.waktu)}</p>{!isi.batal && Number(isi.total) > 0 && <Lencana nada={sisa > 0 ? 'tunggu' : 'aman'}>{sisa > 0 ? 'Belum lunas' : 'Lunas'}</Lencana>}</div>
        <ul className="grid gap-3 py-6">{isi.baris.length ? isi.baris.map((b, n) => <li key={n} className="flex justify-between gap-5"><span><b className="block leading-snug">{b.nama}</b><span className="text-base text-sekunder">{b.ket}</span></span><span className="shrink-0 tabular-nums">{rupiah(Number(b.nilai))}</span></li>) : <li><b>{isi.judul}</b></li>}</ul>
        <dl className="border-t-2 border-abu pt-4">{([['Total', isi.total], ...(sisa > 0 ? [['Udah dibayar', isi.dibayar], ['Sisanya', String(sisa)]] : [])] as [string, string][]).map(([l, n]) => <div key={l} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1"><dt>{l}</dt><dd className="text-2xl font-extrabold tracking-[-0.035em] tabular-nums">{rupiah(Number(n))}</dd></div>)}</dl>
        {isi.penutup && <p className="pt-6 text-center text-sekunder">{isi.penutup}</p>}
      </section>
      <p className="flex items-center justify-center gap-2 pt-4 text-base text-sekunder">Dicatat pakai <Logo className="h-5 w-auto" /></p>
    </main>
  );
}
