'use client';
import { useEffect, useRef, useState } from 'react';
import { PrinterIcon, QrCodeIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { rupiah } from '@bantu/ui/gerak';
import type { Hasil, KodeMeja, MintaMeja, PermintaanMeja as PermintaanMejaIni } from '@bantu/data/tipe';
import { Formulir, kapan, TombolYakin } from './alat';
import { cetak } from './cetak';
import { KodeQr } from './kode-qr';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';
import { TombolFitur } from './tombol-fitur';

const isiMinta = (m: MintaMeja) => m.baris.map((b) => `${b.nama} ${b.jumlah}${b.catatan ? ` (${b.catatan})` : ''}`).join(', ');
const TANYA = 15000;

/** Tombol di denah dan kasir. Kalau ada yang nunggu, tulisannya jadi jumlahnya. */
export function PermintaanMeja({ onMasuk }: { onMasuk: () => void }) {
  const { cabang, aktif, boleh, kunciPaket } = useRuang();
  const bisa = aktif('meja') && (boleh('kasir') || boleh('pesanan'));
  const jalan = bisa && !kunciPaket('pesan_meja');
  const dari = useAmbil(`minta-meja|${cabang}|${jalan}`, async (): Promise<Hasil<PermintaanMejaIni>> => (jalan ? layanan.permintaanMeja(cabang) : { ok: true, data: { buka: false, siap: false, isi: [] } }));
  const [buka, aturBuka] = useState(false);
  const { ulang } = dari;
  const ulangKini = useRef(ulang); ulangKini.current = ulang;
  const terima = !!dari.data?.buka;
  useEffect(() => { if (!terima) return; const t = setInterval(() => { if (document.visibilityState === 'visible') ulangKini.current(); }, TANYA); return () => clearInterval(t); }, [terima]);
  if (!bisa) return null;
  const nunggu = dari.data?.isi.filter((m) => m.status === 'menunggu') ?? [];
  return <>
    {nunggu.length > 0 ? <button type="button" onClick={() => aturBuka(true)} className="mb-5 flex min-h-20 w-full animate-naik items-center justify-between gap-4 rounded-[2rem] bg-peach px-7 py-5 text-left transition-[scale] ease-pegas active:scale-[0.98]"><span><b className="block text-xl font-extrabold tracking-[-0.03em]">{nunggu.length} pesanan nunggu diterima</b>Dari meja {[...new Set(nunggu.map((m) => m.meja))].join(', ')}</span><span className="font-bold">Cek</span></button>
      : <div className="mb-4"><TombolFitur kunci="pesan_meja" teks="Pesan dari meja" ikon={<QrCodeIcon />} onBuka={() => aturBuka(true)} /></div>}
    <Panel buka={buka} onBuka={aturBuka} judul="Pesan dari meja" ket="Pembeli scan QR di mejanya. Belum masuk dapur sebelum kamu terima.">{buka && <Isi dari={dari} onMasuk={onMasuk} />}</Panel>
  </>;
}
function Isi({ dari, onMasuk }: { dari: ReturnType<typeof useAmbil<PermintaanMejaIni>>; onMasuk: () => void }) {
  const { cabang, boleh, hak } = useRuang();
  const [qr, aturQr] = useState(false);
  const [tolak, aturTolak] = useState<MintaMeja | null>(null);
  const [sibuk, aturSibuk] = useState<string | null>(null);
  const atur = boleh('kasir') && hak('kasir') !== 'sendiri';
  if (qr) return <><QrMeja onBeres={dari.ulang} /><Button variant="secondary" onClick={() => aturQr(false)}>Balik</Button></>;
  if (tolak) return <><p className="rounded-3xl bg-abu px-5 py-4"><b className="block">Meja {tolak.meja}</b>{isiMinta(tolak)}</p><Formulir tombol="Tolak pesanannya" kirim={(d) => layanan.tolakMeja(cabang, tolak.id, d('alasan'))} onBeres={() => { aturTolak(null); dari.ulang(); kabari('Pesanannya ditolak'); }}>{(salah) => <Isian label="Alasannya" name="alasan" maxLength={160} autoComplete="off" placeholder="Misalnya: dapurnya udah tutup" bantu="Pembelinya baca ini di HP-nya." salah={salah.alasan} />}</Formulir><Button variant="secondary" onClick={() => aturTolak(null)}>Balik</Button></>;
  const terima = async (m: MintaMeja) => { aturSibuk(m.id); const h = await layanan.terimaMeja(cabang, m.id, m.total_kini!); aturSibuk(null); dari.ulang(); if (!h.ok) { ingatkan(h.galat.pesan); return; } onMasuk(); kabari(h.data.ke === 'dapur' ? `Meja ${m.meja} masuk dapur` : `Meja ${m.meja} ada di keranjang tersimpan, tinggal dibayar`); };
  return <Ambil dari={dari}>{(p) => {
    const nunggu = p.isi.filter((m) => m.status === 'menunggu'), lama = p.isi.filter((m) => m.status !== 'menunggu');
    return <>
      {p.siap ? <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Terima pesanan dari meja</b><span className="text-base">{p.buka ? 'Pembeli bisa pesan sekarang.' : 'Lagi ditutup. QR-nya nggak bisa dipakai pesan.'}</span></span><Switch checked={p.buka} onCheckedChange={async (ya) => { const h = await layanan.bukaPesanMeja(cabang, ya); if (!h.ok) ingatkan(h.galat.pesan); dari.ulang(); }} /></label>
        : <p className="rounded-3xl bg-krem px-6 py-5">Bikin dulu QR buat tiap meja, cetak, terus tempel. Sesudah itu baru bisa dibuka.</p>}
      {nunggu.length > 0 && <ul className="grid gap-3">{nunggu.map((m) => <li key={m.id} className="grid gap-3 rounded-3xl bg-krem p-5">
        <div className="flex items-start justify-between gap-3"><span><b className="block text-xl font-extrabold tracking-[-0.03em]">Meja {m.meja}{m.area && `, ${m.area}`}</b><span className="text-base">{kapan(m.waktu)}</span></span><b className="text-xl tabular-nums">{rupiah(Number(m.total_kini ?? m.total))}</b></div>
        <ul className="grid gap-1">{m.baris.map((b, n) => <li key={n}><b>{b.jumlah}</b> {b.nama}{b.catatan && <span className="block pl-5 text-base">{b.catatan}</span>}</li>)}</ul>
        {m.total_kini === null ? <p className="font-bold text-bahaya">Ada menunya yang udah nggak dijual. Tolak dulu, terus kasih tahu pembelinya.</p> : m.total_kini !== m.total && <p className="font-bold">Harganya berubah. Pembeli tadi lihat {rupiah(Number(m.total))}, jadi kasih tahu dulu.</p>}
        <div className="flex flex-wrap gap-2">{m.total_kini !== null && <Button disabled={!!sibuk} onClick={() => void terima(m)}>Terima</Button>}<Button variant="putih" disabled={!!sibuk} onClick={() => aturTolak(m)}>Tolak</Button></div></li>)}</ul>}
      {p.siap && !nunggu.length && <p className="rounded-3xl bg-abu px-6 py-5">Belum ada pesanan yang nunggu.</p>}
      {atur && <Button variant={p.siap ? 'secondary' : 'default'} onClick={() => aturQr(true)}><QrCodeIcon />{p.siap ? 'QR meja' : 'Bikin QR meja'}</Button>}
      {lama.length > 0 && <section><h3 className="pb-2 font-bold">Yang udah dijawab hari ini</h3><Daftar className="p-0! sm:p-0!">{lama.map((m, n) => <Baris key={m.id} n={n} ringkas judul={`Meja ${m.meja}, ${rupiah(Number(m.total))}`} ket={`${isiMinta(m)}. ${m.pemutus}${m.alasan ? `: ${m.alasan}` : ''}`} kanan={<Lencana nada={m.status === 'diterima' ? 'aman' : 'penting'}>{m.status === 'diterima' ? 'Diterima' : 'Ditolak'}</Lencana>} />)}</Daftar></section>}
    </>;
  }}</Ambil>;
}

function QrMeja({ onBeres }: { onBeres: () => void }) {
  const { cabang, bisnis } = useRuang();
  const dari = useAmbil(`kode-meja|${cabang}`, () => layanan.kodeMeja(cabang));
  const kertas = useRef<HTMLDivElement>(null);
  const [pilih, aturPilih] = useState<number | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const ganti = async (meja: number[], pesan: string) => { aturSibuk(true); const h = await layanan.gantiKodeMeja(cabang, meja); aturSibuk(false); if (!h.ok) { ingatkan(h.galat.pesan); return; } dari.ulang(); onBeres(); kabari(pesan); };
  return <Ambil dari={dari}>{(isi) => {
    const kurang = isi.filter((x) => !x.kode), ada = isi.filter((x): x is KodeMeja & { kode: string } => !!x.kode);
    const satu = ada.find((x) => x.meja === pilih);
    const alamat = (k: string) => `${location.origin}/meja#${k}`;
    if (satu) return <>
      <div className="grid gap-3 rounded-[2rem] bg-abu p-6 text-center"><b className="text-2xl font-extrabold tracking-[-0.04em]">Meja {satu.meja}</b><KodeQr isi={alamat(satu.kode)} label={`QR pesan dari meja ${satu.meja}`} /></div>
      <TombolYakin teks="Ganti QR meja ini" yakin="Yakin? QR yang udah ditempel langsung mati" onYakin={() => ganti([satu.meja], `QR meja ${satu.meja} diganti. Cetak lagi, ya`)} />
      <Button variant="secondary" onClick={() => aturPilih(null)}>Semua meja</Button>
    </>;
    return <>
      {kurang.length > 0 && <Button size="lg" disabled={sibuk} onClick={() => void ganti(kurang.map((x) => x.meja), 'QR-nya udah jadi')}>Bikin QR buat {kurang.length} meja</Button>}
      {ada.length > 0 && <>
        <Button size="lg" variant={kurang.length ? 'secondary' : 'default'} onClick={() => void cetak(kertas.current)}><PrinterIcon />Cetak {ada.length} QR</Button>
        <p className="text-base text-sekunder">Kertas A4, satu lembar isi 6. Kalau ada yang iseng, tekan mejanya terus ganti QR-nya.</p>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">{ada.map((x) => <li key={x.meja}><Button variant="secondary" className="h-16 w-full text-xl" aria-label={`QR meja ${x.meja}`} onClick={() => aturPilih(x.meja)}>{x.meja}</Button></li>)}</ul>
        <TombolYakin teks="Ganti semua QR" yakin="Yakin? Semua yang udah ditempel langsung mati" onYakin={() => ganti(isi.map((x) => x.meja), 'Semua QR diganti. Cetak lagi, ya')} />
        <div hidden><div ref={kertas}>{Array.from({ length: Math.ceil(ada.length / 6) }, (_, l) => <div key={l} data-stiker="" style={{ position: 'relative', width: '210mm', height: '296.9mm', overflow: 'hidden' }}>{ada.slice(l * 6, l * 6 + 6).map((x, n) => (
          <div key={x.meja} style={{ position: 'absolute', left: `${(n % 2) * 105}mm`, top: `${Math.floor(n / 2) * 98.9}mm`, width: '105mm', height: '98.9mm', boxSizing: 'border-box', padding: '6mm', textAlign: 'center', color: '#000', border: '0.2mm dashed #999' }}>
            <div style={{ fontSize: '4mm', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden' }}>{bisnis.nama}</div><div style={{ fontSize: '10mm', fontWeight: 800, lineHeight: 1.1 }}>Meja {x.meja}</div>
            <div style={{ width: '56mm', margin: '1mm auto' }}><KodeQr isi={alamat(x.kode)} label={`QR meja ${x.meja}`} className="max-w-none rounded-none" /></div><div style={{ fontSize: '4.2mm' }}>Scan buat lihat menu dan pesan</div></div>))}</div>)}</div></div>
      </>}
    </>;
  }}</Ambil>;
}
