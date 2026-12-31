'use client';
import { useState } from 'react';
import { CheckIcon, LockIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { rp } from '@bantu/data/tambahan';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import Link from 'next/link';
import { kabarHargaPaket } from '@bantu/data/harga-naik';
import { fiturBaru, kataLangganan, KHUSUS, naikPaket, rincianPaket } from '@bantu/data/langganan';
import { kataStatus, totalBayar } from '@bantu/data/pembayaran';
import { paketDijual, PENGATURAN } from '@bantu/data/pengaturan';
import type { PaketKu, Pembayaran } from '@bantu/data/tipe';
import { formatPanjang } from '@/komponen/alat';
import { BayarDitutup, BayarTagihan, NADA_BAYAR } from '@/komponen/bayar-tagihan';
import { BeliPaket } from '@/komponen/beli-paket';
import { BeliKhusus } from '@/komponen/khusus';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { UangBalikKuBagian } from '@/komponen/uang-balik';

/** Paket, tagihan, dan uang balik. Yang bayar cuma pemilik. */
export default function PaketDanTagihan() {
  const [tab, aturTab] = useState<'paket' | 'balik'>('paket');
  return (
    <div className="grid gap-5">
      <Pilihan nama="bagian_paket" label="Bagian" labelTersembunyi alas="putih" opsi={[{ nilai: 'paket', teks: 'Paketmu' }, { nilai: 'balik', teks: 'Uang balik' }]} nilai={tab} onUbah={aturTab} className="grid-cols-2 sm:grid-cols-[repeat(2,auto)] sm:justify-start" kelasOpsi="sm:px-8" />
      {tab === 'paket' ? <Paket /> : <UangBalikKuBagian onLihatBayar={() => aturTab('paket')} />}
    </div>
  );
}
function Paket() {
  const { bisnis, muatUlang } = useRuang();
  const dari = useAmbil('paket', async () => {
    const [p, b] = await Promise.all([layanan.paketKu(bisnis.id), layanan.pembayaran(bisnis.id)]);
    return !p.ok ? p : b.ok ? { ok: true as const, data: { ...p.data, bayar: b.data } } : b;
  });
  const [beli, aturBeli] = useState<string | null>(null);
  const [lihat, aturLihat] = useState<Pembayaran | null>(null);
  const beres = async (pesan: string) => { aturBeli(null); aturLihat(null); await muatUlang(); dari.ulang(); kabari(pesan); };
  const coba = async (nama: string) => { const h = await layanan.cobaPaket(bisnis.id, nama); if (h.ok) await beres(`Sekarang nyobain paket ${nama}`); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); };
  return (
    <Ambil dari={dari}>{(d) => {
      const nunggu = d.bayar.find((x) => x.status === 'menunggu');
      return (
        <div className="grid gap-4">
          <Kini d={d} />
          {d.dibuka === false && <BayarDitutup />}
          {nunggu && <section className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-peach p-7"><div><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Ada yang nunggu dibayar</h2><p className="pt-1">{nunggu.judul}, {rupiah(totalBayar(nunggu))}{Number(nunggu.biaya) > 0 && ` udah sama biaya bayar`}</p></div><Button onClick={() => aturLihat(nunggu)}>Lanjut bayar</Button></section>}
          <h2 className="px-2 pt-5 text-2xl font-extrabold tracking-[-0.035em]">Pilih paketnya</h2>
          <ul className="grid gap-4 lg:grid-cols-3">{PENGATURAN.paket.filter((p) => p.nama === d.langganan.paket || paketDijual().includes(p)).map((p, n) => <KartuPaket key={p.kunci} p={p} n={n} d={d} onBeli={() => aturBeli(p.nama)} onCoba={() => void coba(p.nama)} />)}</ul>
          <Khusus d={d} onBayar={() => aturBeli(KHUSUS)} />
          <Banding kini={d.langganan.paket} />
          <h2 className="px-2 pt-5 text-2xl font-extrabold tracking-[-0.035em]">Riwayat bayar</h2>
          {d.bayar.length ? <Daftar>{d.bayar.map((b, n) => <Baris key={b.id} n={Math.min(n, 12)} judul={b.judul} ket={`${b.nomor}, ${formatPanjang(b.dibuat)}`} kanan={<><b>{rupiah(Number(b.total))}</b><Lencana nada={NADA_BAYAR[b.status]}>{kataStatus(b)}</Lencana></>} onTekan={() => aturLihat(b)} />)}</Daftar> : <p className="rounded-[2rem] bg-white p-7 text-sekunder">Belum ada. Tiap pembayaranmu nanti kecatat di sini.</p>}
          <Panel buka={!!beli} onBuka={() => { aturBeli(null); dari.ulang(); }} judul={beli === d.langganan.paket && d.langganan.status === 'aktif' ? `Perpanjang ${beli}` : `Paket ${beli ?? ''}`}>{beli === KHUSUS && d.langganan.khusus ? <BeliKhusus tiket={d.langganan.khusus.tiket} onBeres={() => void beres('Paket Khusus udah diperpanjang')} /> : beli && <BeliPaket key={beli} paket={beli} onBeres={() => void beres(`Paket ${beli} udah dibayar`)} />}</Panel>
          <Panel buka={!!lihat} onBuka={() => { aturLihat(null); dari.ulang(); }} judul={lihat?.judul ?? ''}>{lihat && <BayarTagihan key={lihat.id} awal={lihat} onUbah={dari.ulang} onLunas={() => void beres('Beres')} />}</Panel>
        </div>
      );
    }}</Ambil>
  );
}
const Isi = ({ teks }: { teks: string }) => <li className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-terang"><CheckIcon className="size-4" strokeWidth={3.5} aria-hidden /></span><span className="leading-snug">{teks}</span></li>;

function Kini({ d }: { d: PaketKu }) {
  const k = kataLangganan(d.langganan);
  return (
    <section className={cn('grid animate-naik gap-7 rounded-[2rem] p-7 sm:p-9 lg:grid-cols-[1.2fr_1fr]', k.nada === 'penting' ? 'bg-peach' : 'bg-krem')}>
      <div><p className="font-bold">Paket {d.langganan.paket}</p><p className="text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.08] font-extrabold tracking-[-0.05em]">{k.judul}</p><p className="pt-3">{k.ket}</p>
        {d.langganan.berikut && <p className="mt-5 rounded-2xl bg-white px-5 py-4">Setelah itu ganti ke <b>{d.langganan.berikut.paket}</b> sampai {formatPanjang(d.langganan.berikut.berakhir)}. Udah dibayar.</p>}</div>
      <dl className="grid content-center gap-6">{(['cabang', 'karyawan'] as const).map((x) => <div key={x}><div className="flex items-baseline justify-between gap-4"><dt className="capitalize">{x}</dt><dd className="font-bold">{d.dipakai[x]} dari {d.jatah[x]}</dd></div><span className="mt-2 block h-3 overflow-hidden rounded-full bg-white"><span className="block h-full origin-left animate-panjang rounded-full bg-hijau" style={{ width: `${Math.min(100, (d.dipakai[x] / d.jatah[x]) * 100)}%` }} /></span></div>)}</dl>
    </section>
  );
}
/** Berdiri sendiri, jadi letaknya terpisah dari tiga paket di atas. */
function Khusus({ d, onBayar }: { d: PaketKu; onBayar: () => void }) {
  const k = d.langganan.paket === KHUSUS ? d.langganan.khusus : null;
  return (
    <section className="grid items-center gap-6 rounded-[2rem] bg-biru p-7 sm:p-9 lg:grid-cols-[1.4fr_auto]">
      <div><h2 className="flex flex-wrap items-center gap-3 text-2xl font-extrabold tracking-[-0.035em]">Khusus{k && <Lencana nada="tunggu">Paketmu</Lencana>}</h2><p className="pt-2">{k ? k.nama : 'Alur usahamu beda sendiri? Kami buatin modulnya, kamu sewa per bulan.'}</p></div>
      <div className="lg:max-w-[17rem] lg:text-right">{!k && <p>Mulai dari</p>}<p className="text-3xl font-extrabold tracking-[-0.045em]">{k ? rupiah(Number(k.sewa)) : rp(PENGATURAN.khusus.dari)}</p><p className="pt-1.5 pb-5">{k ? 'per bulan' : PENGATURAN.khusus.ket}</p>{k ? <Button onClick={onBayar}>Perpanjang</Button> : <Button asChild variant="putih"><Link href="/bantuan">Ceritain alurnya</Link></Button>}</div>
    </section>
  );
}
/** Apa yang kebuka dan yang masih terkunci di tiap paket, dalam satu tabel. */
function Banding({ kini }: { kini: string }) {
  const paket = PENGATURAN.paket;
  const kolom = 'sticky top-0 z-1 w-14 bg-white pb-3 text-center text-base max-[359px]:w-11 max-[359px]:px-0.5 max-[359px]:text-[0.9375rem] sm:w-28 sm:text-lg';
  return (
    <section className="rounded-[2rem] bg-white p-5 max-[359px]:px-3.5 sm:p-9">
      <h2 className="px-2 text-2xl font-extrabold tracking-[-0.035em]">Bandingin isinya</h2>
      <p className="px-2 pt-1 pb-5 text-sekunder">Yang ada gemboknya kebuka begitu kamu naik paket.</p>
      <table className="w-full border-separate border-spacing-0 text-left">
        <thead><tr><th scope="col" className="sticky top-0 z-1 bg-white pb-3"><span className="sr-only">Fitur</span></th>{paket.map((p) => <th key={p.kunci} scope="col" className={cn(kolom, 'font-extrabold')}>{p.nama}{p.nama === kini && <span className="block text-[0.9375rem] font-medium text-sekunder max-[359px]:text-xs">Paketmu</span>}</th>)}</tr></thead>
        <tbody>{rincianPaket(useRuang().bisnis.subkategori).map((x) => (
          <tr key={x.nama} className="[&>*]:border-t [&>*]:border-garis [&>*]:py-4">
            <th scope="row" className="pr-3 pl-2 leading-snug font-bold max-[359px]:pr-1.5 max-[359px]:pl-0 max-[359px]:text-[0.9375rem]">{x.nama}<span className="block text-base max-[359px]:text-[0.9375rem] font-normal text-sekunder">{x.guna}</span></th>
            {x.isi.map((n, i) => <td key={paket[i]!.kunci} className={cn('text-center', paket[i]!.nama === kini && 'bg-mint')}>{typeof n === 'string' ? <b className="text-lg tabular-nums">{n}</b> : n ? <span className="mx-auto grid size-7 place-items-center rounded-full bg-hijau text-white"><CheckIcon className="size-4" strokeWidth={3.5} aria-hidden /><span className="sr-only">Kebuka</span></span> : <span className="mx-auto grid size-7 place-items-center rounded-full bg-abu text-sekunder"><LockIcon className="size-3.5" strokeWidth={2.5} aria-hidden /><span className="sr-only">Terkunci</span></span>}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}
function KartuPaket({ p, n, d, onBeli, onCoba }: { p: (typeof PENGATURAN.paket)[number]; n: number; d: PaketKu; onBeli: () => void; onCoba: () => void }) {
  const { paket, status } = d.langganan;
  const kini = p.nama === paket;
  const beda = fiturBaru(p.nama, useRuang().bisnis.subkategori);
  const bawah = PENGATURAN.paket[PENGATURAN.paket.indexOf(p) - 1]?.nama;
  const kabar = kabarHargaPaket(p.kunci);
  return (
    <li style={urut(n + 1)} className={cn('flex animate-naik flex-col rounded-[2rem] p-7', kini ? 'bg-mint' : 'bg-white')}>
      <p className="flex min-h-8 items-center justify-between gap-3"><b className="text-2xl font-extrabold tracking-[-0.035em]">{p.nama}</b>{kini && <Lencana nada="tunggu">{status === 'coba' ? 'Lagi dicoba' : 'Paketmu'}</Lencana>}</p>
      <p className="pt-4"><b className="block text-[1.75rem] font-extrabold tracking-[-0.05em] whitespace-nowrap xl:text-4xl">{rupiah(p.harga[1])}</b>per bulan</p>
      {kabar && <p className="mt-4 rounded-2xl bg-krem px-5 py-4 text-base">{kabar}</p>}
      <ul className="grid gap-3 py-7">{[p.isi, ...(bawah ? [`Semua yang ada di ${bawah}`] : ['Semua menu dasar usahamu']), ...beda.map((x) => x.nama)].map((t) => <Isi key={t} teks={t} />)}</ul>
      <div className="mt-auto grid gap-2">
        <Button size="lg" variant={kini || naikPaket(paket, p.nama) ? 'default' : 'secondary'} onClick={onBeli}>{kini ? (status === 'coba' ? 'Bayar paket ini' : 'Perpanjang') : naikPaket(paket, p.nama) ? `Naik ke ${p.nama}` : `Pindah ke ${p.nama}`}</Button>
        {status === 'coba' && !kini && <Button variant="ghost" onClick={onCoba}>Coba gratis dulu</Button>}
      </div>
    </li>
  );
}
