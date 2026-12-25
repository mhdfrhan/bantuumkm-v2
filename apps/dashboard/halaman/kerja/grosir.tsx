'use client';
import { useRef, useState } from 'react';
import { PlusIcon, PrinterIcon, TruckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Batang, Lencana } from '@bantu/ui/components/daftar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Isian } from '@bantu/ui/components/isian';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import type { Kerjaan, Pelanggan } from '@bantu/data/tipe';
import { Cari, desimal, formatPanjang, formatTanggal, Formulir, kapan, PilihCara, type CaraUang } from '@/komponen/alat';
import { cetak } from '@/komponen/cetak';
import { JumlahBaris, teksJumlah } from '@/komponen/jumlah-baris';
import { layanan } from '@/komponen/layanan';
import { dariNota } from '@/komponen/pilih-banyak';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JAM, JudulBagian, lama, PanelKerja, PanelTambah, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';
import { tanpaTahap } from '@bantu/data/alur';
import { Cara } from '../papan';

const HARI = 24 * JAM;
const terkirim = (k: Kerjaan, n: number) => (k.kiriman ?? []).reduce((a, x) => a + keRibu(x.jumlah[n] ?? '0'), 0);
const kurang = (k: Kerjaan) => k.barang.some((b, n) => terkirim(k, n) < keRibu(b.jumlah));
/** Jatuh tempo dihitung dari barang diterima. */
export const jatuhTempo = (k: Kerjaan) => +new Date(k.jejak?.Terima ?? k.tenggat ?? k.dibuat ?? Date.now()) + (parseInt(k.rincian['khas.tempo'] ?? '0', 10) || 0) * HARI;

export function Grosir({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('pesanan');
  const { bisnis, cabang, hak } = useRuang();
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const orang = hak('pelanggan') ? kenal.data?.isi ?? [] : [];
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const [lagi, aturLagi] = useState<Kerjaan | null>(null);
  return <><Ambil dari={kerja.dari}>{({ isi }) => (bagian === 'tagihan' ? <Tagihan isi={kerja.aktif(isi)} orang={orang} kerja={kerja} /> : <Pesanan isi={isi} orang={orang} kerja={kerja} />)}</Ambil>
    <PanelKerja kerja={kerja} atas={(k) => (k.alur === 'G3' && kerja.bisaAtur && katalog.data && !k.dibatalkan ? <Button size="lg" onClick={() => { kerja.aturBuka(null); aturLagi(k); }}>Pesan lagi kayak gini</Button> : null)} />
    {/* Isinya disalin dari kiriman lama, harganya tetap dihitung dari daftar yang sekarang. */}
    <PanelTambah key={lagi?.id} kerja={kerja} buka={!!lagi} onBuka={() => aturLagi(null)} judul="Kiriman berikutnya" ket="Pastiin jumlahnya masih sama." mula={lagi ? { alur: 'G3', pelanggan: lagi.pelanggan, barang: dariNota(lagi.barang, (katalog.data?.isi ?? []).filter((b) => !b.arsip)).map(({ barang_id, satuan_id, jumlah }) => ({ barang_id, satuan_id, jumlah, total: '' })), rincian: lagi.rincian } : undefined} /></>;
}
/** Sisa di semua cabang, sama dengan yang dipakai layanan waktu memeriksa batas. */
const utang = (nama: string | null, isi: Kerjaan[], p?: Pelanggan) => (p?.sisa_pesanan !== undefined ? Number(p.sisa_pesanan) : isi.filter((k) => k.pelanggan === nama && !k.dibatalkan).reduce((a, k) => a + sisaBayar(k), 0)) + Number(p?.belum_bayar ?? 0);

/* Pesanan: tiap kartu memperlihatkan tagihan tokonya dan berapa yang sudah terkirim. */
function Pesanan({ isi, orang, kerja }: { isi: Kerjaan[]; orang: Pelanggan[]; kerja: Kerja }) {
  const [tambah, aturTambah] = useState(false);
  const [kirim, aturKirim] = useState<Kerjaan | null>(null);
  const [sampai, aturSampai] = useState<Kerjaan | null>(null);
  const [surat, aturSurat] = useState<{ k: Kerjaan; n: number } | null>(null);
  const [cari, aturCari] = useState('');
  const kata = cari.trim().toLowerCase();
  const jalan = kerja.aktif(isi).filter((k) => !['Terima', 'Tagih'].includes(k.tahap) && `${k.pelanggan} ${k.judul} ${k.nomor}`.toLowerCase().includes(kata));
  const bagi: [string, string, Kerjaan[]][] = [
    ['Baru masuk', 'Cek dulu tagihan tokonya sebelum barangnya disiapin.', jalan.filter((k) => ['Pesan', 'Periksa batas kredit'].includes(k.tahap))],
    ['Siap dimuat', 'Barangnya udah disisihin dari stok.', jalan.filter((k) => k.tahap === 'Alokasikan stok')],
    ['Di jalan', 'Tandai kalau tokonya udah terima.', jalan.filter((k) => k.tahap === 'Kirim')],
  ];
  const dikirim = isi.find((k) => k.id === kirim?.id) ?? null;
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-3"><Cari nilai={cari} onUbah={aturCari} teks="Cari toko atau barang" />{kerja.bisaAtur && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Catat pesanan</Button>}</div>
      {!jalan.length && <Keadaan gambar="truk" judul="Nggak ada yang harus dikirim">Pesanan yang udah diterima toko ada di menu Tagihan.</Keadaan>}
      {bagi.map(([judul, ket, k]) => k.length > 0 && (
        <section key={judul} className="pb-8"><JudulBagian jumlah={k.length} className="pb-0">{judul}</JudulBagian><p className="px-1 pb-3 text-sekunder">{ket}</p>
          <ul className="grid gap-3">{k.map((x, n) => {
            const p = orang.find((y) => y.nama.toLowerCase() === x.pelanggan?.toLowerCase());
            const u = utang(x.pelanggan, isi, p);
            const batas = Number(p?.batas ?? 0);
            /* Diambil di gudang dan dibayar di tempat, jadi nggak nambah tagihan. */
            const ambil = tanpaTahap(x, 'Kirim');
            const lewat = !ambil && batas > 0 && u > batas;
            return (
              <li key={x.id} className="grid animate-naik gap-5 rounded-[2rem] bg-white p-5 sm:p-6 lg:grid-cols-[1.1fr_1.5fr_auto] lg:items-center" style={urut(n)}>
                <button type="button" onClick={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} className="text-left"><span className="text-base text-sekunder">{x.nomor}{x.tenggat && `, sampai ${kapan(x.tenggat)}`}</span><b className="block text-xl leading-tight">{x.pelanggan}</b><b className="block pt-1 text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(Number(x.total))}</b>{x.rincian['khas.tempo'] && !ambil && <span className="block text-base">Bayar {x.rincian['khas.tempo'].toLowerCase()}</span>}<Cara k={x} />{(x.rincian['khas.area'] || x.rincian['khas.rutin']) && <span className="text-base">{[x.rincian['khas.area'], x.rincian['khas.sales'] && `sales ${x.rincian['khas.sales']}`, x.rincian['khas.rutin'] && `rutin ${x.rincian['khas.rutin']}`].filter(Boolean).join(', ')}</span>}</button>
                {!ambil && ['Pesan', 'Periksa batas kredit'].includes(x.tahap)
                  ? <div><p className="flex justify-between gap-3 pb-2"><span>Tagihan toko ini, termasuk yang baru</span><b className={cn('tabular-nums', lewat && 'text-bahaya')}>{rupiah(u)}</b></p><Batang bagian={batas ? Math.min(u / batas, 1) : 0} warna={lewat ? 'bg-bahaya' : undefined} /><p className={cn('pt-2 text-base', lewat ? 'font-bold text-bahaya' : 'text-sekunder')}>{!batas ? 'Batasnya belum diatur di menu Pelanggan' : lewat ? `Lewat ${rupiah(u - batas)} dari batasnya` : `Batasnya ${rupiah(batas)}`}</p><ul className="flex flex-wrap gap-2 pt-3">{x.barang.map((b, i) => <li key={i} className="rounded-lg bg-abu px-3 py-1 font-bold">{angkaBiasa(b.jumlah)} {b.satuan} {b.nama}</li>)}</ul></div>
                  : <ul className="grid gap-3">{x.barang.map((b, i) => <li key={i}><p className="flex justify-between gap-3 pb-1.5"><b>{b.nama}</b><span className="tabular-nums">{angkaBiasa(dariRibu(terkirim(x, i)))} dari {angkaBiasa(b.jumlah)} {b.satuan}</span></p><Batang bagian={terkirim(x, i) / Math.max(keRibu(b.jumlah), 1)} n={i} /></li>)}{(x.kiriman ?? []).length > 0 && <li className="flex flex-wrap gap-2">{x.kiriman!.map((_, i) => <Button key={i} size="sm" variant="ghost" className="bg-abu" onClick={() => aturSurat({ k: x, n: i })}>Surat jalan {i + 1}</Button>)}</li>}</ul>}
                {kerja.bisaGerak && <div className="grid gap-2 lg:w-44">{['Pesan', 'Periksa batas kredit'].includes(x.tahap) ? <Button disabled={kerja.sibuk === x.id} variant={lewat ? 'secondary' : 'default'} onClick={() => kerja.majukan(x, 'Alokasikan stok', 'Barangnya udah disisihin')}>Siapin barang</Button> : ambil ? <Button disabled={kerja.sibuk === x.id} onClick={() => kerja.majukan(x, 'Lunas', `${x.pelanggan} udah bawa barangnya`)}>{sisaBayar(x) ? 'Bayar dan dibawa' : 'Udah dibawa'}</Button> : <>{kurang(x) && <Button onClick={() => aturKirim(x)}><TruckIcon />{x.kiriman?.length ? 'Kirim sisanya' : 'Kirim'}</Button>}{x.tahap === 'Kirim' && !kurang(x) && <><Button disabled={kerja.sibuk === x.id} onClick={() => kerja.majukan(x, 'Tagih', `${x.pelanggan} masuk Tagihan`)}>Udah diterima</Button>{x.barang.length > 0 && <Button variant="secondary" disabled={kerja.sibuk === x.id} onClick={() => aturSampai(x)}>Ada yang kurang</Button>}</>}</>}</div>}
              </li>
            );
          })}</ul></section>
      ))}
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul="Pesanan baru" ket="Harga grosirnya ikut jumlah yang dipesan." />
      <Panel buka={!!dikirim} onBuka={() => aturKirim(null)} tengah judul={`Kirim ke ${dikirim?.pelanggan ?? ''}`} ket="Isi yang beneran dimuat ke mobil.">{dikirim && <Muat k={dikirim} onBeres={(h) => { aturKirim(null); kerja.taruh(h); aturSurat({ k: h, n: h.kiriman!.length - 1 }); }} />}</Panel>
      <Panel buka={!!sampai} onBuka={() => aturSampai(null)} tengah judul={`Yang diterima ${sampai?.pelanggan ?? ''}`} ket="Tokonya cuma ditagih yang beneran sampai.">{sampai && <TerimaKurang k={sampai} onBeres={(h) => { aturSampai(null); kerja.taruh(h); void kerja.majukan(h, 'Tagih', `${h.pelanggan} masuk Tagihan`); }} />}</Panel>
      <Panel buka={!!surat} onBuka={() => aturSurat(null)} judul="Surat jalan">{surat && <SuratJalan k={surat.k} n={surat.n} />}</Panel>
    </>
  );
}
function Muat({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { aktif } = useRuang();
  const sisa = k.barang.map((b, n) => keRibu(b.jumlah) - terkirim(k, n));
  const [jumlah, atur] = useState(() => sisa.map((n) => dariRibu(n).replace('.', ',')));
  const { cabang } = useRuang();
  return (
    <Formulir tombol="Berangkat" onBeres={onBeres} kirim={() => layanan.kirimBarang(cabang, k.id, jumlah.map((j) => desimal(j) || '0'))}>
      {() => <><ul className="grid gap-2">{k.barang.map((b, i) => <li key={i} className="flex items-center gap-4 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-0 flex-1"><b className="block leading-snug">{b.nama}</b><span className="text-base text-sekunder">{sisa[i] ? `Belum dikirim ${angkaBiasa(dariRibu(sisa[i]!))} ${b.satuan}` : 'Udah semua'}</span></span><input aria-label={`Jumlah ${b.nama} yang dimuat`} inputMode="decimal" disabled={!sisa[i] || !aktif('kirim_sebagian')} value={jumlah[i]} onFocus={(e) => e.target.select()} onChange={(e) => atur(jumlah.map((x, n) => (n === i ? e.target.value.slice(0, 10) : x)))} className="h-14 w-24 rounded-xl border-2 border-transparent bg-white text-center text-xl font-extrabold focus:border-hijau disabled:opacity-60" /></li>)}</ul>{!aktif('kirim_sebagian') && <p className="text-base text-sekunder">Mau kirim sebagian dulu? Nyalain di menu Fitur.</p>}</>}
    </Formulir>
  );
}
/** Yang sampai lebih sedikit dari yang dikirim. Tokonya cuma ditagih yang beneran diterima, selisihnya dicatat hilang. */
function TerimaKurang({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const semua = k.barang.map((b) => keRibu(b.jumlah));
  const [jumlah, atur] = useState(() => teksJumlah(semua));
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [lebih, aturLebih] = useState<string | null>(null);
  return (
    <Formulir tombol="Simpan" onBeres={onBeres} kirim={async (d) => {
      const h = await layanan.terimaKiriman(cabang, k.id, { jumlah: jumlah.map((j) => desimal(j) || '0'), alasan: d('alasan'), ...(lebih && { cara }) });
      if (!h.ok && h.galat.isian.cara) aturLebih(h.galat.isian.cara);
      return h;
    }}>
      {(salah) => <><JumlahBaris judul="Yang beneran sampai" kata="Dikirim" barang={k.barang} sisa={semua} nilai={jumlah} onUbah={atur} salah={salah.jumlah} /><Isian label="Kenapa kurang?" name="alasan" maxLength={160} autoComplete="off" placeholder="Pecah di jalan" salah={salah.alasan} />{lebih && <PilihCara label={lebih} nilai={cara} onUbah={aturCara} />}</>}
    </Formulir>
  );
}
/** Surat jalan sengaja tanpa harga, karena dibawa sopir. */
function SuratJalan({ k, n }: { k: Kerjaan; n: number }) {
  const { bisnis } = useRuang();
  const x = k.kiriman![n]!;
  const lembar = useRef<HTMLDivElement>(null);
  return (<div className="grid gap-3">
      <div ref={lembar} className="rounded-3xl border-2 border-teks bg-white p-6"><div className="flex justify-between gap-4 border-b-2 border-teks pb-4"><span><b className="block text-xl font-extrabold">{bisnis.nama}</b><span className="text-base">{bisnis.nota.alamat || 'Alamat belum diisi'}</span></span><span className="text-right whitespace-nowrap"><b className="block">Surat jalan</b>{k.nomor}/{n + 1}</span></div>
        <p className="pt-4">Buat <b>{k.pelanggan}</b>{k.rincian.kirim && `, ${k.rincian.kirim}`}<span className="block text-base text-sekunder">{formatPanjang(x.waktu)}{k.petugas && `, dibawa ${k.petugas}`}</span></p>
        <ul className="my-4 border-y-2 border-abu py-2">{k.barang.map((b, i) => keRibu(x.jumlah[i] ?? '0') > 0 && <li key={i} className="flex justify-between gap-4 py-1.5"><span>{b.nama}</span><b className="tabular-nums">{angkaBiasa(x.jumlah[i]!)} {b.satuan}</b></li>)}</ul>
        <div className="grid grid-cols-2 gap-6 pt-1 text-center text-base"><span className="border-b-2 border-garis pb-14">Yang kirim</span><span className="border-b-2 border-garis pb-14">Yang terima</span></div></div>
      <Button variant="secondary" onClick={() => cetak(lembar.current)}><PrinterIcon />Cetak</Button></div>
  );
}

/* Tagihan: dikumpulkan per toko, yang paling telat paling atas. */
function Tagihan({ isi, orang, kerja }: { isi: Kerjaan[]; orang: Pelanggan[]; kerja: Kerja }) {
  const kini = useKini();
  const nota = isi.filter((k) => ['Terima', 'Tagih'].includes(k.tahap));
  const toko = [...new Set(nota.map((k) => k.pelanggan!))].map((nama) => { const k = nota.filter((x) => x.pelanggan === nama).sort((a, b) => jatuhTempo(a) - jatuhTempo(b)); return { nama, k, sisa: k.reduce((a, x) => a + sisaBayar(x), 0), dulu: jatuhTempo(k[0]!) }; }).sort((a, b) => a.dulu - b.dulu);
  const telat = nota.filter((k) => jatuhTempo(k) < kini).reduce((a, k) => a + sisaBayar(k), 0);
  const minggu = nota.filter((k) => jatuhTempo(k) >= kini && jatuhTempo(k) < kini + 7 * HARI).reduce((a, k) => a + sisaBayar(k), 0);
  const semua = nota.reduce((a, k) => a + sisaBayar(k), 0);
  if (!nota.length) return <Keadaan gambar="koin" judul="Nggak ada tagihan">Pesanan yang udah diterima toko bakal ditagih dari sini.</Keadaan>;
  return (
    <>
      <dl className="mb-6 grid gap-3 sm:grid-cols-3">{([['Lewat jatuh tempo', telat, 'bg-peach'], ['Minggu ini', minggu, 'bg-krem'], ['Semua tagihan', semua, 'bg-white']] as const).map(([t, n, w], i) => <div key={t} className={cn('animate-naik rounded-[2rem] p-6', w)} style={urut(i)}><dt>{t}</dt><dd className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(n)}</dd></div>)}</dl>
      <ul className="grid gap-4">{toko.map((t, n) => { const p = orang.find((x) => x.nama === t.nama); return (
        <li key={t.nama} className="animate-naik rounded-[2rem] bg-white p-5 sm:p-7" style={urut(n + 2)}>
          <div className="flex flex-wrap items-end justify-between gap-3 pb-4"><h2 className="text-2xl font-extrabold tracking-[-0.035em]">{t.nama}{p?.batas && <span className="block text-base font-medium tracking-normal text-sekunder">Batas tagihan {rupiah(Number(p.batas))}</span>}</h2><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(t.sisa)}</b></div>
          <ul className="grid gap-2">{t.k.map((k) => { const beda = kini - jatuhTempo(k); return <li key={k.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-3xl bg-abu p-3 pl-5"><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="min-w-[9rem] flex-1 text-left"><b className="block">{k.nomor}</b><span className="text-base text-sekunder">{k.judul}</span></button>{beda > 0 ? <Lencana nada="penting">Telat {lama(beda)}</Lencana> : <Lencana nada="tunggu">Jatuh tempo {formatTanggal(new Date(jatuhTempo(k)).toISOString())}</Lencana>}<span className="text-right tabular-nums"><b className="block text-lg">{rupiah(sisaBayar(k))}</b>{Number(k.dibayar) > 0 && <span className="text-base text-sekunder">dari {rupiah(Number(k.total))}</span>}</span>{kerja.bisaTerimaUang && <Button onClick={() => (sisaBayar(k) ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Lunas' }) : void kerja.majukan(k, 'Lunas', 'Lunas'))}>{sisaBayar(k) ? 'Terima bayaran' : 'Tutup'}</Button>}</li>; })}</ul>
        </li>); })}</ul>
      {!toko.length && <Sepi>Semua udah lunas.</Sepi>}
    </>
  );
}
