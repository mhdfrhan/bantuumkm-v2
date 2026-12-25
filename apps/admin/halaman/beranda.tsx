'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircleIcon, CircleIcon } from 'lucide-react';
import { kapan } from '@bantu/data/waktu';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Angka } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import type { StatusUsaha } from '@bantu/data/tipe-admin';
import { DARI_SERVER, layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';
import { Judul } from '@/komponen/alat';
import { STATUS } from './usaha/status';

const biasa = (n: number) => String(n);
export function Beranda() {
  const { sesi, boleh } = useAdmin();
  const router = useRouter();
  const dari = useAmbil('beranda', () => layanan.beranda());
  return (
    <>
      <Judul ket="Ini yang perlu kamu tangani dulu.">{`Halo, ${sesi.anggota.nama}`}</Judul>
      <Ambil dari={dari}>{(b) => (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section aria-labelledby="perlu">
            <h2 id="perlu" className="px-3 pb-2 text-xl font-extrabold tracking-[-0.03em]">Perlu ditangani{b.perlu.length > 0 && ` (${b.perlu.length})`}</h2>
            {b.perlu.length ? <Daftar>{b.perlu.map((p, n) => <Baris key={p.id} n={Math.min(n, 12)} onTekan={() => router.push(p.tautan)} depan={<span className={cn('grid size-11 shrink-0 place-items-center rounded-2xl', p.penting ? 'bg-peach' : 'bg-abu')}>{p.penting ? <AlertCircleIcon className="size-5" aria-hidden /> : <CircleIcon className="size-4 text-sekunder" aria-hidden />}</span>} judul={p.teks} ket={p.ket} kanan={p.penting ? <Lencana nada="penting">Penting</Lencana> : undefined} />)}</Daftar> : <Keadaan gambar="kopi" judul="Semuanya beres">Belum ada yang perlu ditangani.</Keadaan>}
          </section>
          <div className="grid content-start gap-5">
            {boleh('tagihan') && <section aria-label="Uang masuk" className="rounded-[2rem] bg-hijau p-6 text-white"><p>Uang masuk bulan ini</p><p className="pt-1 text-[clamp(1.75rem,3.2vw,2.75rem)] leading-tight font-extrabold tracking-[-0.045em] wrap-anywhere tabular-nums"><Angka nilai={Number(b.langganan_bulan_ini)} /></p><p className="pt-2">Belum dibayar <b className="tabular-nums"><Angka nilai={Number(b.belum_dibayar)} /></b></p><Link href="/tagihan?bagian=pendapatan" className="mt-3 inline-flex min-h-11 items-center font-bold text-terang underline underline-offset-4">Lihat pendapatan</Link></section>}
            {boleh('usaha') && <section aria-labelledby="usaha" className="rounded-[2rem] bg-white p-6"><h2 id="usaha" className="text-xl font-extrabold tracking-[-0.03em]">Usaha sekarang</h2><dl className="grid gap-1 pt-3">{(Object.keys(STATUS) as StatusUsaha[]).filter((s) => b.hitung[s]).map((s) => <button key={s} type="button" onClick={() => router.push(`/usaha?status=${s}`)} className="-mx-3 flex min-h-12 items-center justify-between gap-3 rounded-2xl px-3 text-left hover:bg-abu"><dt><Lencana nada={STATUS[s].nada}>{STATUS[s].nama}</Lencana></dt><dd className="text-xl font-extrabold tabular-nums"><Angka nilai={b.hitung[s]} format={biasa} /></dd></button>)}</dl></section>}
            {b.terbaru.length > 0 && <section aria-labelledby="terbaru" className="rounded-[2rem] bg-white p-6"><h2 id="terbaru" className="text-xl font-extrabold tracking-[-0.03em]">Baru aja diubah</h2><ul className="grid gap-3 pt-3">{b.terbaru.map((c) => <li key={c.id} className="leading-snug">{c.teks}<span className="block text-base text-sekunder">{c.oleh}, {kapan(c.waktu)}</span></li>)}</ul></section>}
          </div>
          {!DARI_SERVER && <p className="text-base text-sekunder xl:col-span-2">Semua nama dan angka di sini masih data contoh.</p>}
        </div>
      )}</Ambil>
    </>
  );
}
