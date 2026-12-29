'use client';
import { lazy, Suspense } from 'react';
import { contohFitur, type BagianContoh } from '../../../data/src/contoh-fitur';
import { urut } from '../lib/urut';
import { Gelembung } from './obrolan';

/* Isinya besar, jadi baru diambil waktu dibuka. */
const PeragaToko = lazy(() => import('../toko/peraga').then((x) => ({ default: x.PeragaToko })));

/** Gambaran fitur yang belum dipunyai, pakai angka karangan. Dipakai di dashboard dan di situs publik. Nggak muncul kalau fiturnya nggak punya contoh. */
export function ContohFitur({ kunci }: { kunci: string }) {
  const isi = contohFitur(kunci);
  if (!isi) return null;
  return (
    <section aria-label="Contoh tampilan" className="grid min-w-0 gap-4 rounded-[2rem] bg-abu p-5 sm:p-6">
      <div><h3 className="text-xl font-extrabold tracking-[-0.03em]">Nanti tampilannya begini</h3><p className="text-base text-sekunder">Cuma contoh, bukan catatan usahamu.</p></div>
      {isi.map((b, n) => <Bagian key={n} b={b} />)}
    </section>
  );
}
function Bagian({ b }: { b: BagianContoh }) {
  if (b.jenis === 'toko') return <Suspense fallback={<p role="status" className="animate-denyut py-10 text-center font-bold">Lagi nyiapin contohnya</p>}><PeragaToko /></Suspense>;
  if (b.jenis === 'obrolan') return <div className="grid gap-3">{b.isi.map((x) => <Gelembung key={x.teks} dari={x.dari} alas="bg-white">{x.teks}</Gelembung>)}</div>;
  if (b.jenis === 'angka') return <dl className="grid gap-3 min-[26rem]:grid-cols-2">{b.isi.map((x) => <div key={x.nama} className="rounded-3xl bg-white px-5 py-4"><dt className="text-base text-sekunder">{x.nama}</dt><dd className="text-2xl font-extrabold tracking-[-0.04em]">{x.nilai}</dd></div>)}</dl>;
  return (
    <div className="rounded-3xl bg-white p-5">
      {b.judul && <p className="pb-3 font-bold">{b.judul}</p>}
      <ul className="grid gap-4">{b.jenis === 'batang'
        ? b.isi.map((x, n) => <li key={x.nama} className="grid gap-2"><p className="flex flex-wrap justify-between gap-x-4"><span>{x.nama}</span><b>{x.nilai}</b></p><div className="h-3 overflow-hidden rounded-full bg-abu" aria-hidden><div className="h-full origin-left animate-panjang rounded-full bg-hijau" style={{ ...urut(n), width: `${x.isi}%` }} /></div></li>)
        : b.isi.map((x) => <li key={x.nama} className="flex items-start justify-between gap-4"><span className="min-w-0"><b className="block">{x.nama}</b><span className="text-base text-sekunder">{x.ket}</span></span>{x.kanan && <b className="max-w-[45%] text-right">{x.kanan}</b>}</li>)}</ul>
    </div>
  );
}
