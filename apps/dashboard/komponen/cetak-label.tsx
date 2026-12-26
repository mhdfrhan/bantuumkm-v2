'use client';
import { useRef, useState } from 'react';
import { PrinterIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Centang } from '@bantu/ui/components/checkbox';
import { Isian } from '@bantu/ui/components/isian';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { besarLabel, garisKode, jalurKode, lebarKode, lembarLabel, muatKode, PALING_GESER, PALING_LABEL, TEPI_LABEL, UKURAN_LABEL, type Label, type UkuranLabel } from '@bantu/data/label';
import type { Barang } from '@bantu/data/tipe';
import { angkaSaja, Cari, desimal } from './alat';
import { cetak } from './cetak';
import { layanan } from './layanan';
import { useRuang } from './ruang';

const UKURAN = (Object.keys(UKURAN_LABEL) as UkuranLabel[]).map((nilai) => ({ nilai, teks: UKURAN_LABEL[nilai].nama }));
type Isi = Record<'nama' | 'harga' | 'kode' | 'kedaluwarsa' | 'tanggal', boolean>;
type Geser = { kanan: string; bawah: string };
const tanggal = (t: string) => t.split('-').reverse().join('/');
const mm = (t: string) => { const n = Number(desimal(t || '0')); return Number.isFinite(n) && Math.abs(n) <= PALING_GESER ? n : null; };

export function CetakLabel({ barang, pakaiTanggal }: { barang: Barang[]; pakaiTanggal: boolean }) {
  const { cabang } = useRuang();
  const [cari, aturCari] = useState('');
  const [jumlah, aturJumlah] = useState<Record<string, string>>({});
  const [ukuran, aturUkuran] = useState<UkuranLabel>('3x8');
  const [isi, aturIsi] = useState<Isi>({ nama: true, harga: true, kode: true, kedaluwarsa: false, tanggal: false });
  const [geser, aturGeser] = useState<Geser>({ kanan: '0', bawah: '0' });
  const [kode, aturKode] = useState<Record<string, string>>({});
  const [atur, aturAtur] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [salah, aturSalah] = useState('');
  const kertas = useRef<HTMLDivElement>(null);

  const baris = barang.flatMap((b) => b.satuan.map((s) => ({ barang: b, satuan: { ...s, kode: s.kode ?? kode[s.id] ?? null } })));
  const pilih = baris.flatMap((x) => { const n = Number(jumlah[x.satuan.id] ?? 0); return n > 0 ? [{ ...x, n }] : []; });
  const total = pilih.reduce((a, x) => a + x.n, 0);
  const lembar = atur ? lembarLabel(pilih.map((x) => ({ barang: { ...x.barang, satuan: [x.satuan] }, satuan_id: x.satuan.id, jumlah: x.n })), ukuran) : [];
  const kepanjangan = isi.kode ? pilih.filter((x) => x.satuan.kode && !muatKode(x.satuan.kode, ukuran)) : [];
  const [kanan, bawah] = [mm(geser.kanan), mm(geser.bawah)];

  async function lanjut() {
    aturSalah('');
    if (!total) return aturSalah('Isi dulu jumlah labelnya.');
    if (total > PALING_LABEL) return aturSalah('Paling banyak 1.000 label sekali cetak.');
    const kosong = pilih.filter((x) => !x.satuan.kode).map((x) => x.satuan.id);
    aturSibuk(true);
    for (let i = 0; i < kosong.length; i += 500) {
      const h = await layanan.buatKode(cabang, kosong.slice(i, i + 500));
      if (!h.ok) { aturSibuk(false); return aturSalah(h.galat.isian.semua ?? h.galat.pesan); }
      aturKode((lama) => ({ ...lama, ...Object.fromEntries(h.data.map((x) => [x.satuan_id, x.kode])) }));
    }
    aturSibuk(false); aturAtur(true);
  }
  /* Coba cuma lembar pertama, jadi stikernya nggak kebuang kalau posisinya masih miring. */
  const kirim = (coba: boolean) => {
    const semua = kertas.current?.cloneNode(true) as HTMLElement | undefined;
    if (coba) [...(semua?.children ?? [])].slice(1).forEach((x) => x.remove());
    void cetak(semua ?? null);
  };

  if (!atur) {
    const tampil = baris.filter((x) => x.barang.nama.toLowerCase().includes(cari.trim().toLowerCase()));
    return <>
      <Cari nilai={cari} onUbah={aturCari} teks="Cari barang" className="[&_input]:bg-abu" />
      {tampil.length ? <ul className="grid gap-2">{tampil.map(({ barang: b, satuan: s }) => (
        <li key={s.id} className="rounded-3xl bg-abu p-3 pl-5"><label className="flex items-center gap-3">
          <span className="min-w-0 flex-1"><b className="block leading-snug">{b.nama}</b><span className="text-base text-sekunder">{rupiah(Number(s.harga))} per {s.nama}</span></span>
          <input inputMode="numeric" autoComplete="off" placeholder="0" value={jumlah[s.id] ?? ''} onFocus={(e) => e.target.select()} onChange={(e) => aturJumlah({ ...jumlah, [s.id]: angkaSaja(e.target.value).slice(0, 4) })} aria-label={`Jumlah label ${b.nama}, ${s.nama}`} className="h-12 w-20 shrink-0 rounded-xl border-2 border-transparent bg-white px-3 text-center font-bold focus:border-hijau" />
        </label></li>))}</ul> : <p className="py-6 text-center">Nggak ketemu. Coba kata lain.</p>}
      <p role="alert" className="font-bold text-bahaya empty:hidden">{salah}</p>
      <Button size="lg" disabled={sibuk} onClick={() => void lanjut()}>{total ? `Lanjut, ${total} label` : 'Lanjut'}</Button>
    </>;
  }
  const { lebar, tinggi } = besarLabel(ukuran);
  const siap = !kepanjangan.length && kanan !== null && bawah !== null && Object.values(isi).some(Boolean);
  const centang = (k: keyof Isi, teks: string, ket?: string) => <Centang nyala={isi[k]} onUbah={(ya) => aturIsi({ ...isi, [k]: ya })} ket={ket}>{teks}</Centang>;
  return <>
    <Pilihan nama="ukuran" label="Stiker di satu kertas" opsi={UKURAN} nilai={ukuran} onUbah={aturUkuran} className="grid-cols-3" />
    <fieldset className="grid gap-2"><legend className="pb-2.5 font-bold">Yang ditulis</legend>
      {centang('nama', 'Nama barang')}{centang('harga', 'Harga')}{centang('kode', 'Kode batang')}
      {pakaiTanggal && centang('kedaluwarsa', 'Tanggal kedaluwarsa')}{centang('tanggal', 'Tanggal dicetak', 'Biar ketahuan label mana yang harganya udah lama.')}
    </fieldset>
    <div className="grid grid-cols-2 gap-3">
      <Isian label="Geser ke kanan" inputMode="text" autoComplete="off" value={geser.kanan} onChange={(e) => aturGeser({ ...geser, kanan: e.target.value.slice(0, 5) })} bantu="Dalam milimeter." salah={kanan === null ? 'Isi -10 sampai 10.' : undefined} />
      <Isian label="Geser ke bawah" inputMode="text" autoComplete="off" value={geser.bawah} onChange={(e) => aturGeser({ ...geser, bawah: e.target.value.slice(0, 5) })} bantu="Pakai minus buat ke atas." salah={bawah === null ? 'Isi -10 sampai 10.' : undefined} />
    </div>
    <section><h3 className="pb-2.5 font-bold">Hasilnya</h3>
      <div className="grid place-items-center rounded-3xl bg-abu p-5"><div className="bg-white" style={{ width: `${lebar}mm`, height: `${tinggi}mm` }}>{lembar[0]?.[0] && <IsiLabel label={lembar[0][0]} isi={isi} ukuran={ukuran} />}</div></div>
      <p className="pt-3 text-base text-sekunder">{total} label, {lembar.length} lembar kertas. Di jendela cetak, pilih kertas A4 dan ukuran 100%.</p>
    </section>
    <p role="alert" className="font-bold text-bahaya empty:hidden">{kepanjangan.length > 0 && `Kode ${kepanjangan[0]!.barang.nama} kepanjangan atau hurufnya nggak bisa dicetak. Pilih stiker yang lebih besar.`}</p>
    <div className="grid gap-2"><Button size="lg" disabled={!siap} onClick={() => kirim(true)} variant={lembar.length > 1 ? 'secondary' : 'default'}><PrinterIcon />{lembar.length > 1 ? 'Cetak satu lembar coba' : 'Cetak'}</Button>
      {lembar.length > 1 && <Button size="lg" disabled={!siap} onClick={() => kirim(false)}>Cetak semua, {lembar.length} lembar</Button>}
      <Button variant="secondary" onClick={() => aturAtur(false)}>Balik</Button></div>
    <div hidden><div ref={kertas}>{lembar.map((l, n) => (
      <div key={n} data-stiker="" style={{ position: 'relative', width: '210mm', height: '296.9mm', overflow: 'hidden' }}>{l.map((x, i) => (
        <div key={i} style={{ position: 'absolute', left: `${(i % UKURAN_LABEL[ukuran].kolom) * lebar + (kanan ?? 0)}mm`, top: `${Math.floor(i / UKURAN_LABEL[ukuran].kolom) * tinggi + (bawah ?? 0)}mm`, width: `${lebar}mm`, height: `${tinggi}mm` }}><IsiLabel label={x} isi={isi} ukuran={ukuran} /></div>))}</div>))}</div></div>
  </>;
}

/** Ukurannya milimeter semua, jadi yang di layar sama dengan yang di kertas. */
function IsiLabel({ label: l, isi, ukuran }: { label: Label; isi: Isi; ukuran: UkuranLabel }) {
  const kecil = ukuran === '5x13';
  const garis = isi.kode && l.kode ? garisKode(l.kode) : null;
  const bawah = [isi.kedaluwarsa && l.kedaluwarsa && `Baik sebelum ${tanggal(l.kedaluwarsa)}`, isi.tanggal && `Dicetak ${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })}`].filter(Boolean);
  return (
    <div style={{ boxSizing: 'border-box', width: '100%', height: '100%', padding: `${kecil ? 1.2 : TEPI_LABEL}mm ${TEPI_LABEL}mm`, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.6mm', overflow: 'hidden', textAlign: 'center', color: '#000', lineHeight: 1.1 }}>
      {isi.nama && <div style={{ fontSize: kecil ? '2.5mm' : '3.2mm', fontWeight: 700, overflow: 'hidden', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: kecil ? 1 : 2, flexShrink: 0 }}>{l.nama}</div>}
      {isi.harga && <div style={{ fontSize: kecil ? '4mm' : '5.6mm', fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0 }}>{rupiah(Number(l.harga))}<span style={{ fontSize: kecil ? '2.2mm' : '2.8mm', fontWeight: 500 }}> / {l.satuan}</span></div>}
      {garis && <><svg viewBox={`0 0 ${lebarKode(garis)} 1`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={`Kode ${l.kode}`} style={{ display: 'block', width: '100%', flex: '1 1 0', minHeight: '4mm', maxHeight: '12mm' }}><path d={jalurKode(garis)} fill="#000" /></svg><div style={{ fontSize: kecil ? '2mm' : '2.5mm', letterSpacing: '0.2mm', flexShrink: 0 }}>{l.kode}</div></>}
      {bawah.map((t) => <div key={t as string} style={{ fontSize: kecil ? '1.9mm' : '2.3mm', flexShrink: 0 }}>{t}</div>)}
    </div>
  );
}
