'use client';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { cariAlur } from '@bantu/data/alur';
import { angkaBiasa } from '@bantu/data/hitung';
import { PESANAN_APP } from '@bantu/data/khas';
import { AREA_MEJA, tanpaMeja } from '@bantu/data/meja';
import type { Kerjaan } from '@bantu/data/tipe';
import { AturLayar } from '@/komponen/layar-dapur';
import { Ambil, Terputus } from '@/komponen/ruang';
import { isiKerjaan, JudulBagian, lama, useKerja, useKini, type Kerja } from './dasar';

/** Pembeli atau kurir yang ambil sendiri, jadi dipanggil nomornya, bukan diantar. */
export const diambil = (k: Kerjaan) => !!cariAlur(k.alur)?.diambil || tanpaMeja(k);
const GERIGI = 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 16px 100%';
export const namaMeja = (k: Kerjaan) => { const n = k.rincian.meja ?? k.pelanggan ?? ''; return k.rincian[PESANAN_APP] ? k.rincian[PESANAN_APP] : !k.rincian.meja && diambil(k) ? k.nomor : /^\d+$/.test(n) ? `Meja ${n}` : n || 'Bungkus'; };
const umur = (k: Kerjaan, kini: number) => kini - +new Date(k.jejak?.Konfirmasi ?? k.dibuat ?? kini);

/** Layar koki: tiket urut dari yang paling lama menunggu. Harganya sengaja tidak ada. */
export function Dapur() {
  const kerja = useKerja('dapur');
  return <><AturLayar />{kerja.terputus && <Terputus />}<Ambil dari={kerja.dari}>{({ isi }) => <PapanDapur isi={kerja.aktif(isi)} kerja={kerja} />}</Ambil></>;
}

/** Yang dipakai tiketnya. Tablet dapur nggak punya akun, jadi `antar` kosong dan mengantarnya tetap lewat pelayan. */
export type GerakDapur = Pick<Kerja, 'bisaGerak' | 'sibuk'> & { majukan: (k: Kerjaan, ke: string, pesan?: string) => void; catat: (k: Kerjaan, isi: { centang: string[] }) => void; antar?: false; /** Baris mana yang jadi urusan layar ini. */ punyaku?: (k: Kerjaan, baris: number) => boolean };
export function PapanDapur({ isi: aktif, kerja }: { isi: Kerjaan[]; kerja: GerakDapur }) {
  const kini = useKini();
  const masak = aktif.filter((k) => ['Catat pesanan', 'Konfirmasi', 'Siapkan'].includes(k.tahap)).sort((a, b) => umur(b, kini) - umur(a, kini));
  const siap = aktif.filter((k) => k.tahap === 'Siap disajikan');
  if (!masak.length && !siap.length) return <Keadaan gambar="kopi" judul="Dapurnya lagi santai">Pesanan dari kasir langsung muncul di sini, lengkap sama catatannya.</Keadaan>;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_300px]">
      <section>
        <JudulBagian jumlah={masak.length}>Yang harus dibikin</JudulBagian>
        <ul className="grid items-start gap-4 sm:grid-cols-2 sm:*:only:col-span-full 2xl:grid-cols-3">{masak.map((k, n) => <Tiket key={k.id} k={k} n={n} kini={kini} kerja={kerja} />)}</ul>
        {!masak.length && <p className="rounded-[2rem] bg-white px-6 py-9 text-center">Semua udah dibikin.</p>}
      </section>
      <section className="xl:sticky xl:top-6">
        <JudulBagian jumlah={siap.length}>{siap.some(diambil) ? 'Udah siap' : 'Siap diantar'}</JudulBagian>
        <ul className="grid gap-3 sm:max-xl:grid-cols-2">{siap.map((k) => (
          <li key={k.id} className="animate-lompat rounded-[2rem] bg-terang p-5">
            {(diambil(k) || k.rincian[AREA_MEJA]) && <span className="text-base">{diambil(k) ? 'Panggil' : k.rincian[AREA_MEJA]}</span>}<b className="block text-3xl leading-none font-extrabold tracking-[-0.045em]">{namaMeja(k)}</b>
            <p className="pt-2 leading-snug">{isiKerjaan(k).map((b) => `${b.jumlah ? `${angkaBiasa(b.jumlah)} ` : ''}${b.nama}`).join(', ')}</p>
            {kerja.bisaGerak && kerja.antar !== false && <Button variant="putih" className="mt-4 w-full" disabled={kerja.sibuk === k.id} onClick={() => kerja.majukan(k, k.status_bayar === 'lunas' ? 'Tutup pesanan' : 'Serahkan', `${namaMeja(k)} udah ${diambil(k) ? 'diambil' : 'diantar'}`)}>Udah {diambil(k) ? 'diambil' : 'diantar'}</Button>}
          </li>
        ))}</ul>
        {!siap.length && <p className="rounded-[2rem] border-2 border-dashed border-garis px-5 py-8 text-center text-sekunder">Belum ada yang siap</p>}
      </section>
    </div>
  );
}

function Tiket({ k, n, kini, kerja }: { k: Kerjaan; n: number; kini: number; kerja: GerakDapur }) {
  const menit = umur(k, kini) / 60000;
  const mulai = k.tahap === 'Siapkan';
  const isi = isiKerjaan(k);
  const beres = new Set(k.centang);
  const punyaku = (i: number) => kerja.punyaku?.(k, i) ?? true;
  const belum = isi.flatMap((_, i) => (beres.has(String(i)) ? [] : [i]));
  const sisa = belum.filter(punyaku).length;
  const orang = belum.length - sisa;
  /* Bagian lain belum beres, jadi yang ditandai cuma punya layar ini. Pesanannya baru siap kalau semuanya udah. */
  const siap = () => (orang ? kerja.catat(k, { centang: [...beres, ...belum.filter(punyaku).map(String)] }) : kerja.majukan(k, 'Siap disajikan', `${namaMeja(k)} udah siap`));
  const tandai = (i: number) => kerja.catat(k, { centang: beres.has(String(i)) ? [...beres].filter((x) => x !== String(i)) : [...beres, String(i)] });
  return (
    <li className="animate-naik overflow-hidden rounded-t-[1.75rem]" style={{ ...urut(n), mask: GERIGI, WebkitMask: GERIGI }}>
      <div className={cn('flex items-end justify-between gap-3 px-5 pt-5 pb-4', menit >= 20 ? 'bg-peach' : menit >= 10 ? 'bg-krem' : 'bg-mint')}>
        <span><span className="text-base">{[namaMeja(k) === k.nomor ? 'Nomor' : k.nomor, k.rincian[AREA_MEJA]].filter(Boolean).join(', ')}</span><b className="block text-3xl leading-none font-extrabold tracking-[-0.045em]">{namaMeja(k)}</b></span>
        <b className="text-lg whitespace-nowrap tabular-nums">{lama(menit * 60000)}</b>
      </div>
      <div className="bg-white px-3 pt-2 pb-8">
        <ul>{isi.map((b, i) => {
          if (!punyaku(i)) return null;
          const sudah = beres.has(String(i));
          return (
            <li key={i}><button type="button" aria-pressed={sudah} disabled={!mulai || !kerja.bisaGerak} onClick={() => tandai(i)} className="flex min-h-14 w-full items-start gap-3 rounded-2xl px-2 py-2.5 text-left transition-[background-color,opacity] enabled:hover:bg-abu aria-pressed:opacity-50">
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl text-lg font-extrabold tabular-nums', sudah ? 'bg-hijau text-white' : 'bg-abu')}>{sudah ? <CheckIcon className="size-5" aria-label="Udah jadi" /> : b.jumlah ? angkaBiasa(b.jumlah) : 1}</span>
              <span className="min-w-0 flex-1 pt-1"><b className={cn('text-lg leading-tight', sudah && 'line-through')}>{b.nama}</b>{b.catatan && <span className="mt-1.5 block w-fit rounded-lg bg-krem px-2.5 py-0.5 font-bold">{b.catatan}</span>}</span>
            </button></li>
          );
        })}</ul>
        {mulai && !sisa && orang > 0 ? <p className="px-2 pt-3 pb-1 font-bold">Bagianmu beres, nunggu {orang} lagi</p> : kerja.bisaGerak && <Button size="lg" className="mt-3 w-full" variant={mulai && sisa ? 'secondary' : 'default'} disabled={kerja.sibuk === k.id} onClick={() => (mulai ? siap() : kerja.majukan(k, 'Siapkan'))}>{!mulai ? 'Mulai bikin' : sisa ? `Siap semua, sisa ${sisa}` : diambil(k) ? 'Udah siap' : 'Siap diantar'}</Button>}
      </div>
    </li>
  );
}
