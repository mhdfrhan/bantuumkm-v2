'use client';
import { useState, type ChangeEvent } from 'react';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { cn } from '@bantu/ui/lib/utils';
import { kataPoin, periksaPoin, persenHadiah, POIN_AWAL, poinDapat, sisaPoin, tulisPoin } from '@bantu/data/poin';
import type { AturanPoin, Pelanggan } from '@bantu/data/tipe';
import { angkaSaja, formatPanjang, Formulir, kapan } from './alat';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

const LIHAT = 30;
export function PoinPelanggan({ p }: { p: Pelanggan }) {
  const { bisnis } = useRuang();
  const n = sisaPoin(p);
  const dari = useAmbil(`poin|${p.id}|${n}`, () => layanan.riwayatPoin(bisnis.id, p.id));
  return (
    <section className="grid gap-1 rounded-3xl bg-krem p-5"><h3 className="text-lg font-extrabold">Poinnya</h3>
      <p><b className="text-3xl font-extrabold tracking-[-0.04em] tabular-nums">{tulisPoin(n)}</b></p>
      <p>{n < 0 ? 'Poinnya telanjur dipakai, terus belanjaannya dibalikin. Kepotong sendiri dari poin berikutnya.' : n ? `Buat potong ${rupiah(n * (bisnis.poin ?? POIN_AWAL).nilai)}.${p.poin_sampai ? ` Berlaku sampai ${formatPanjang(p.poin_sampai)}.` : ''}` : 'Dapat sendiri tiap belanja di kasir pakai namanya.'}</p>
      <Ambil dari={dari}>{({ isi }) => isi.length > 0 && <details><summary className="flex min-h-11 cursor-pointer items-center font-bold">Catatannya ({isi.length})</summary><ul>{isi.slice(0, LIHAT).map((x) => <li key={x.id} className="flex justify-between gap-4 border-t-2 border-white py-2.5"><span>{kataPoin(x)}<span className="block text-base">{kapan(x.waktu)}</span></span><b className="shrink-0 tabular-nums">{x.poin > 0 ? '+' : ''}{tulisPoin(x.poin)}</b></li>)}</ul></details>}</Ambil>
    </section>
  );
}
/** Ditulis ulang pakai angka biasa, biar pemilik langsung lihat modalnya. */
const Contoh = ({ a }: { a: AturanPoin }) => {
  const persen = persenHadiah(a);
  return Object.keys(periksaPoin(a)).length ? null : <p role="status" className={cn('rounded-3xl p-5', persen > 10 ? 'bg-krem' : 'bg-mint')}>Belanja Rp100.000 dapat <b>{tulisPoin(poinDapat(100_000, a))}</b>, nilainya <b>{rupiah(poinDapat(100_000, a) * a.nilai)}</b>. {persen > 10 ? `Itu ${String(persen).replace('.', ',')}% dari belanja. Pastiin untungmu masih cukup.` : 'Itu modal yang kamu keluarin.'}</p>;
};
export function AturPoin() {
  const { bisnis, muatUlang } = useRuang();
  const [a, atur] = useState(bisnis.poin ?? POIN_AWAL);
  const dipegang = useAmbil(`poin-dipegang|${JSON.stringify(bisnis.poin)}`, () => layanan.poinDipegang(bisnis.id));
  const ketik = (k: keyof AturanPoin) => ({ inputMode: 'numeric' as const, name: k, value: Number.isNaN(a[k]) ? '' : k === 'belanja' || k === 'nilai' ? rupiah(a[k]) : a[k].toLocaleString('id-ID'), onChange: (e: ChangeEvent<HTMLInputElement>) => { const n = angkaSaja(e.target.value).slice(0, 8); atur({ ...a, [k]: n ? Number(n) : NaN }); } });
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Poin pelanggan</h2><p className="pt-1 pb-5 text-sekunder">Dihitung dari nota kasir yang udah lunas dan ada nama pelanggannya. Aturan baru cuma berlaku buat nota berikutnya.</p>
      <Ambil dari={dipegang}>{(x) => x.poin > 0 && <p className="mb-5 rounded-3xl bg-abu p-5">Pelanggan masih megang <b>{tulisPoin(x.poin)}</b>, nilainya <b>{rupiah(Number(x.nilai))}</b>.</p>}</Ambil>
      <Formulir tombol="Simpan aturan poin" kirim={() => layanan.aturPoin(bisnis.id, a)} onBeres={async () => { await muatUlang(); kabari('Aturan poinnya disimpan'); }}>{(salah) => <>
        <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2"><Isian label="Tiap belanja" {...ketik('belanja')} salah={salah.belanja} /><Isian label="Dapat berapa poin?" {...ketik('poin')} salah={salah.poin} /></div>
        <Isian label="1 poin nilainya berapa?" {...ketik('nilai')} bantu="Buat potongan di kasir. Nggak bisa diturunin selama masih ada yang punya poin." salah={salah.nilai} />
        <Contoh a={a} />
        <Isian label="Paling sedikit dipakai berapa poin?" {...ketik('minimal')} salah={salah.minimal} />
        <Isian label="Hangus kalau nggak belanja berapa bulan?" {...ketik('bulan')} bantu="Isi 0 kalau nggak pernah hangus. Tiap belanja, waktunya mundur lagi." salah={salah.bulan} />
      </>}</Formulir>
    </section>
  );
}
