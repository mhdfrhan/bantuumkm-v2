'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckIcon, ChevronRightIcon, MessageCircleIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Gagal, Memuat } from '@bantu/ui/components/keadaan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { tanyaMelar } from '@bantu/data/pendengar';
import { buatQr, jalurQr } from '@bantu/data/qr';
import type { Galat, HalamanToko, KeadaanPesananToko, LayananPembeli, TautanToko } from '@bantu/data/tipe';
import { bukaTautan, CARA_TERIMA } from '@bantu/data/toko';
import { formatPanjang, formatJam } from '@bantu/data/waktu';
import type { Buku, Gudang } from './gudang';
import { Bingkai, Kartu, Uang } from './keranjang';

const KATA = {
  pending: { teks: 'Nunggu dijawab', nada: 'tunggu', isi: 'Pesananmu udah masuk. Tokonya lagi ngecek, paling lama 24 jam dijawab.' },
  accepted: { teks: 'Diterima', nada: 'aman', isi: 'Pesananmu udah diterima tokonya.' },
  rejected: { teks: 'Nggak bisa diterima', nada: 'penting', isi: '' },
  cancelled: { teks: 'Dibatalin', nada: 'biasa', isi: 'Pesanan ini udah kamu batalin.', toko: 'Pesanan ini dibatalin tokonya. Kalau kamu udah bayar, minta uangnya balik ke tokonya, ya.' },
  expired: { teks: 'Nggak dijawab', nada: 'penting', isi: 'Udah lewat 24 jam. Coba pesan lagi, atau hubungi tokonya.' },
} as const;

export function Pesanan({ h, toko, gudang, wa, pilih, onPilih, onKembali, onChat }: { h: HalamanToko; toko: LayananPembeli; gudang: Gudang; wa: TautanToko | null; pilih: string | null; onPilih: (id: string) => void; onKembali: () => void; onChat?: () => void }) {
  const semua = gudang.baca().pesanan, satu = pilih ? semua.find((x) => x.id === pilih) : semua.length === 1 ? semua[0] : undefined;
  if (satu) return <Satu key={satu.id} {...{ h, toko, wa, onKembali, onChat }} kunci={{ id: satu.id, key: satu.key }} />;
  return <Semua {...{ toko, semua, onPilih, onKembali }} />;
}

/** Keadaannya ditanya buat yang terbaru aja. Yang lama tetap bisa dibuka satu-satu. */
const DITANYA = 8;
function Semua({ toko, semua, onPilih, onKembali }: { toko: LayananPembeli; semua: Buku['pesanan']; onPilih: (id: string) => void; onKembali: () => void }) {
  const [kini, aturKini] = useState<Record<string, KeadaanPesananToko>>({});
  useEffect(() => {
    let hidup = true;
    for (const { id, key } of semua.slice(0, DITANYA)) void toko.lihat({ id, key }).then((x) => { if (hidup && x.ok) aturKini((k) => ({ ...k, [id]: x.data })); });
    return () => { hidup = false; };
  }, [toko, semua]);
  return <Bingkai judul="Pesananku" onKembali={onKembali}><Daftar>{semua.map((x, n) => { const p = kini[x.id]; return <Baris key={x.id} n={n} judul={x.nomor} ket={formatPanjang(x.pada)} kanan={p ? <><b className="tabular-nums">{rupiah(Number(p.total))}</b><Lencana nada={KATA[p.status].nada}>{(p.status === 'accepted' && p.stage) || KATA[p.status].teks}</Lencana></> : <ChevronRightIcon className="size-5" aria-hidden />} onTekan={() => onPilih(x.id)} />; })}</Daftar><p className="px-3 text-base text-sekunder">Daftar ini cuma ada di HP ini.</p></Bingkai>;
}

function Satu({ h, toko, wa, kunci, onKembali, onChat }: { h: HalamanToko; toko: LayananPembeli; wa: TautanToko | null; kunci: { id: string; key: string }; onKembali: () => void; onChat?: () => void }) {
  const [p, aturP] = useState<KeadaanPesananToko | null>(null);
  const [galat, aturGalat] = useState<Galat | null>(null);
  const [yakin, aturYakin] = useState(false);
  const { id, key } = kunci;
  const muat = useCallback(async () => { const x = await toko.lihat({ id, key }); if (x.ok) { aturP(x.data); aturGalat(null); } else aturGalat(x.galat); }, [toko, id, key]);
  useEffect(() => { void muat(); }, [muat]);
  const bayar = p?.payment?.status === 'waiting';
  const jalan = !p || p.status === 'pending' || (p.status === 'accepted' && (!p.paid || p.stage !== p.stages?.at(-1)));
  /* Begitu tokonya menerima, menolak, atau memindahkan tahapnya, server langsung mengabari. */
  useEffect(() => (jalan ? toko.dengarPesanan({ id, key }, { berubah: () => void muat(), sambung: () => {} }) : undefined), [jalan, toko, id, key, muat]);
  /* Cadangannya: keadaannya tetap ditanya sesekali dan makin jarang. Berhenti sendiri kalau halamannya ditutup. */
  useEffect(() => (jalan ? tanyaMelar(() => void muat(), bayar ? 5000 : 12000, bayar ? 20000 : 90000) : undefined), [jalan, bayar, muat]);
  if (!p) return <Bingkai judul="Pesananku" onKembali={onKembali}>{galat ? <Gagal pesan={galat.kode === 'not_found' ? 'Pesanannya udah nggak disimpan.' : galat.pesan} onUlang={() => void muat()} /> : <Memuat baris={3} />}</Bingkai>;
  const kata = KATA[p.status], tahap = p.stages ?? [], sampai = tahap.indexOf(p.stage ?? '');
  const teksWa = `Halo ${h.content.title}, aku barusan pesan di toko online. Nomornya ${p.number}, totalnya ${rupiah(Number(p.total))}${p.shipping === undefined && p.receive !== 'pickup' ? ' belum sama ongkir' : ''}.`;
  return (
    <Bingkai judul={`Pesanan ${p.number}`} onKembali={onKembali}>
      <section aria-live="polite" className="grid justify-items-start gap-3 rounded-[2rem] bg-white p-6"><Lencana nada={kata.nada}>{kata.teks}</Lencana><p className="text-lg">{p.status === 'rejected' ? p.reason : p.cancelled_by === 'shop' ? KATA.cancelled.toko : kata.isi}</p>{p.paid && <Lencana nada="aman"><CheckIcon aria-hidden />Udah dibayar</Lencana>}
        {p.payment?.status === 'check' && <p className="rounded-3xl bg-krem px-5 py-4">Uangmu udah masuk ke tokonya, tapi pesanannya perlu dicek. Hubungi tokonya, ya.</p>}
      </section>
      {bayar && p.payment && <Bayar bayar={p.payment} />}
      {p.status === 'accepted' && tahap.length > 1 && <Kartu judul="Sampai mana?"><ol className="grid gap-0">{tahap.map((t, n) => (
        <li key={t} aria-current={n === sampai ? 'step' : undefined} className="relative flex gap-4 pb-5 last:pb-0"><span aria-hidden className={cn('relative z-1 grid size-7 shrink-0 place-items-center rounded-full', n <= sampai ? 'bg-hijau text-white' : 'bg-abu')}>{n <= sampai && <CheckIcon className="size-4" strokeWidth={3} />}</span>{n < tahap.length - 1 && <span aria-hidden className={cn('absolute top-3 bottom-[-0.75rem] left-[13px] w-0.5', n < sampai ? 'bg-hijau' : 'bg-garis')} />}<span className={cn(n === sampai ? 'font-bold' : n > sampai && 'text-sekunder')}>{t}</span></li>
      ))}</ol></Kartu>}
      {p.tracking && <Kartu judul="Resinya"><p className="[overflow-wrap:anywhere]"><b className="block text-xl select-all">{p.tracking}</b>{p.shipped_with}</p><Button type="button" variant="secondary" onClick={() => void navigator.clipboard?.writeText(p.tracking!).then(() => kabari('Resinya udah disalin'))}>Salin resi</Button></Kartu>}
      <Kartu judul="Isinya">
        <ul className="grid gap-3">{p.lines.map((l, n) => <li key={n} className="flex justify-between gap-4"><span className="min-w-0">{l.quantity} x {l.name}{l.note && <span className="block text-base text-sekunder">{l.note}</span>}</span><b className="shrink-0 tabular-nums">{rupiah(Number(l.total))}</b></li>)}</ul>
        <Uang {...p} terima={p.receive} />
        <p className="text-sekunder">{CARA_TERIMA[p.receive]}{p.area && `, ${p.area}`}. Dipesan {formatPanjang(p.at)}, jam {formatJam(p.at)}.</p>
      </Kartu>
      <div className="grid gap-2">
        {wa && !(p.status === 'expired' || (p.status === 'cancelled' && p.cancelled_by !== 'shop')) && <Button asChild size="lg"><a href={bukaTautan(wa, teksWa)} target="_blank" rel="noopener noreferrer nofollow" onClick={() => toko.tekan('whatsapp')}><MessageCircleIcon aria-hidden />Kabari tokonya lewat WA</a></Button>}
        {onChat && <Button size="lg" variant={wa ? 'putih' : 'default'} onClick={onChat}><MessageCircleIcon />Chat tokonya</Button>}
        {p.status === 'pending' && !p.paid && <Button size="lg" variant="ghost" onBlur={() => aturYakin(false)} onClick={async () => {
          if (!yakin) { aturYakin(true); return; }
          const x = await toko.batal({ id, key });
          aturYakin(false);
          if (x.ok) { aturP(x.data); kabari('Pesanannya udah dibatalin'); } else { ingatkan(x.galat.pesan); void muat(); }
        }}>{yakin ? 'Yakin dibatalin?' : 'Batalin pesanan'}</Button>}
      </div>
      {!p.paid && <p className="px-3 text-base text-sekunder">Bayarnya langsung ke tokonya, sesudah pesanannya diterima. BantuUMKM nggak pernah minta kamu transfer.</p>}
    </Bingkai>
  );
}

function Bayar({ bayar }: { bayar: NonNullable<KeadaanPesananToko['payment']> }) {
  const q = useMemo(() => { const m = bayar.qr ? buatQr(bayar.qr) : null; return m && { sisi: m.length + 8, jalur: jalurQr(m) }; }, [bayar.qr]);
  return <Kartu judul={`Bayar ${rupiah(Number(bayar.amount))}`}>{q ? <svg viewBox={`-4 -4 ${q.sisi} ${q.sisi}`} role="img" aria-label="Kode QRIS" shapeRendering="crispEdges" className="mx-auto w-full max-w-64 rounded-3xl bg-white"><path d={q.jalur} fill="#000" /></svg> : <p role="status">Kodenya lagi disiapin.</p>}<p className="text-center text-sekunder">Pindai pakai aplikasi bank atau dompet digital. Berlaku sampai jam {formatJam(bayar.until)}, dan halaman ini berubah sendiri begitu lunas.</p></Kartu>;
}
