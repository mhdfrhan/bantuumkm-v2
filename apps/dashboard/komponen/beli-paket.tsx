'use client';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { kabari } from '@bantu/ui/components/kabar';
import { Memuat } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { fiturBaru, naikPaket, type FiturPaket } from '@bantu/data/langganan';
import { PENGATURAN } from '@bantu/data/pengaturan';
import type { MintaPaket, Pembayaran } from '@bantu/data/tipe';
import { formatPanjang } from './alat';
import { ContohFitur } from '@bantu/ui/components/contoh-fitur';
import { BayarTagihan, MulaiBayar, RincianBayar } from './bayar-tagihan';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

type Lama = '1' | '6' | '12';
const LAMA = [{ nilai: '1', teks: '1 bulan' }, { nilai: '6', teks: '6 bulan' }, { nilai: '12', teks: 'Setahun' }] as const;
/** Dari pilih lamanya, lihat totalnya, sampai bayar. */
export function BeliPaket({ paket, onBeres }: { paket: string; onBeres: () => void }) {
  const { bisnis, sesi: { langganan } } = useRuang();
  const [lama, aturLama] = useState<Lama>('1');
  const bisaNaik = langganan.status === 'aktif' && naikPaket(langganan.paket, paket);
  const [kapan, aturKapan] = useState<'kini' | 'nanti'>('kini');
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const p = PENGATURAN.paket.find((x) => x.nama === paket)!;
  const minta: MintaPaket = { paket, lama: Number(lama) as MintaPaket['lama'], sekarang: bisaNaik && kapan === 'kini' };
  const dari = useAmbil(`tawar-paket|${JSON.stringify(minta)}`, () => layanan.tawarPaket(bisnis.id, minta));
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); dari.ulang(); }} />;
  const h = dari.data;
  const hemat = p.harga[1] * Number(lama) - p.harga[Number(lama) as 1 | 6 | 12];
  return <>
    <Pilihan nama="lama_paket" label="Mau berapa lama?" opsi={LAMA} nilai={lama} onUbah={aturLama} className="grid-cols-3 [&>legend]:col-span-3" />
    {hemat > 0 && <p className="-mt-2 text-base font-bold text-hijau">Lebih hemat {rupiah(hemat)} dibanding bayar tiap bulan.</p>}
    {bisaNaik && <Pilihan nama="kapan_paket" label="Mulainya kapan?" opsi={[{ nilai: 'kini', teks: 'Hari ini' }, { nilai: 'nanti', teks: 'Setelah masa ini' }] as const} nilai={kapan} onUbah={aturKapan} className="grid-cols-2 [&>legend]:col-span-2" />}
    {h ? <><RincianBayar isi={h} label="Bayar hari ini" /><p className="text-sekunder">{h.langsung ? 'Aktif' : `Jalan mulai ${formatPanjang(h.mulai)},`} sampai {formatPanjang(h.sampai)}. Nggak diperpanjang otomatis.</p></> : dari.galat ? null : <Memuat />}
    <GalatUmum pesan={dari.galat ? Object.values(dari.galat.isian)[0] ?? dari.galat.pesan : null} />
    <MulaiBayar key={JSON.stringify(minta)} untuk={{ jenis: 'paket', ...minta }} tawaran={h} onTagihan={aturTagihan} onBasi={dari.ulang} />
  </>;
}

/** Muncul waktu fitur yang terkunci ditekan. Isinya cuma paket yang dibutuhin, bukan semua paket. */
export function PanelNaikPaket({ fitur, onTutup, onBeres }: { fitur: FiturPaket | null; onTutup: () => void; /** Paketnya udah berubah, fiturnya boleh dilanjutin. */ onBeres?: (f: FiturPaket) => Promise<void> | void }) {
  const { bisnis, sesi: { langganan }, muatUlang } = useRuang();
  const [beli, aturBeli] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const tutup = () => { aturBeli(false); aturGalat(null); onTutup(); };
  if (!fitur) return null;
  const p = PENGATURAN.paket.find((x) => x.nama === fitur.paket)!;
  const lain = fiturBaru(fitur.paket, bisnis.subkategori).filter((x) => x.kunci !== fitur.kunci);
  const beres = async () => { await muatUlang(); await onBeres?.(fitur); tutup(); };
  async function coba() {
    aturSibuk(true); aturGalat(null);
    const h = await layanan.cobaPaket(bisnis.id, fitur!.paket);
    if (h.ok) { await beres(); kabari(`Paket ${fitur!.paket} udah kebuka`); } else aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
    aturSibuk(false);
  }
  return (
    <Panel tengah buka onBuka={tutup} judul={beli ? `Naik ke ${p.nama}` : fitur.nama} ket={beli ? undefined : fitur.guna}>
      {beli ? <BeliPaket paket={p.nama} onBeres={() => { void beres(); kabari(`Sekarang kamu di paket ${p.nama}`); }} /> : <>
        <div className="grid justify-items-center gap-2 rounded-[2rem] bg-krem px-6 py-7 text-center"><Gambar nama="label" segera className="h-24 w-auto animate-lompat" /><p>Fitur ini ada di</p><p className="text-3xl font-extrabold tracking-[-0.045em]">Paket {p.nama}</p><p>{rupiah(p.harga[1])} per bulan</p></div>
        <ContohFitur kunci={fitur.kunci} />
        <div><p className="font-bold">Yang ikut kebuka</p><ul className="mt-3 grid gap-3">{[p.isi, ...lain.map((x) => x.nama)].map((t) => <li key={t} className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-terang"><CheckIcon className="size-4" strokeWidth={3.5} aria-hidden /></span>{t}</li>)}</ul></div>
        <GalatUmum pesan={galat} />
        {langganan.status === 'coba'
          ? <div className="grid gap-2"><Button size="lg" disabled={sibuk} onClick={() => void coba()}>{sibuk ? 'Sebentar' : `Coba ${p.nama} gratis`}</Button><p className="text-center text-base text-sekunder">Selama masa coba kamu nggak bayar apa-apa.</p></div>
          : <Button size="lg" onClick={() => aturBeli(true)}>Naik ke {p.nama}</Button>}
        <Button variant="ghost" onClick={tutup}>Nanti aja</Button>
      </>}
    </Panel>
  );
}
