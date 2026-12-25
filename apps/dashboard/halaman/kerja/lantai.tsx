'use client';
import { useState } from 'react';
import { ArrowLeftIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { hitungNota, nilaiAwal, persenPotongan, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { biasanyaTerpakai } from '@bantu/data/sebagian';
import type { Kerjaan, Potongan } from '@bantu/data/tipe';
import { Formulir, PilihCara, type CaraUang } from '@/komponen/alat';
import { Isian } from '@bantu/ui/components/isian';
import { layanan } from '@/komponen/layanan';
import { Ambil, useRuang } from '@/komponen/ruang';
import { RincianBiaya } from '@/komponen/pilih-banyak';
import { rapikanPotongan } from '@/komponen/potongan';
import { Etalase } from '../kasir';
import { BahanBatal, PotonganNota, StatusHarga } from '../papan';
import { isiKerjaan, JudulBagian, lama, sisaBayar, useKerja, useKini, type Kerja } from './dasar';
import { namaMeja } from './dapur';

export const nomorMeja = (k: Kerjaan) => { const m = /\d+/.exec(k.rincian.meja ?? (/^meja/i.test(k.pelanggan ?? '') ? k.pelanggan! : '')); return m ? Number(m[0]) : null; };
/** Meja, dapur, dan bayaran dibaca jadi satu keadaan yang gampang dilihat pelayan. */
export function keadaan(k: Kerjaan): { teks: string; alas: string; urutan: number } {
  if (k.tahap === 'Siap disajikan') return { teks: 'Siap diantar', alas: 'bg-terang', urutan: 3 };
  if (k.tahap === 'Serahkan') return sisaBayar(k) ? { teks: 'Tinggal bayar', alas: 'bg-peach', urutan: 2 } : { teks: 'Udah bayar', alas: 'bg-mint', urutan: 0 };
  return { teks: 'Lagi dibikin', alas: 'bg-krem', urutan: 1 };
}
type Pesan = { meja: string | null; ke?: Kerjaan };

/** Layar pertama usaha makan: denah meja kalau pakai meja, antrean nomor kalau tidak. */
export function Lantai() {
  const { aktif } = useRuang();
  const kerja = useKerja('dapur');
  const kini = useKini();
  const pakaiMeja = aktif('meja');
  const [pesan, aturPesan] = useState<Pesan | null>(null);
  const [lihat, aturLihat] = useState<{ judul: string; ids: string[]; meja: string | null } | null>(null);
  const selesai = () => { aturPesan(null); kerja.dari.ulang(); };
  if (pesan) return (
    <>
      <div className="mb-4 flex items-center gap-3"><Button variant="putih" size="icon" className="size-[52px]" aria-label="Balik ke denah" onClick={() => aturPesan(null)}><ArrowLeftIcon /></Button><p><b className="block text-2xl leading-tight font-extrabold tracking-[-0.035em]">{pesan.meja ? `Meja ${pesan.meja}` : pesan.ke ? namaMeja(pesan.ke) : 'Bungkus'}</b><span className="text-sekunder">{pesan.ke ? 'Tambahan masuk ke tagihan yang sama' : 'Pesanan baru'}</span></p></div>
      <Etalase pesanan={{ ...pesan, onBeres: selesai }} />
    </>
  );
  return (
    <Ambil dari={kerja.dari}>{({ isi }) => {
      const jalan = kerja.aktif(isi);
      const luar = jalan.filter((k) => !pakaiMeja || nomorMeja(k) === null);
      const dilihat = lihat && jalan.filter((k) => lihat.ids.includes(k.id));
      return (
        <>
          {pakaiMeja ? (
            <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
              <Denah jalan={jalan} kini={kini} onKosong={(n) => aturPesan({ meja: String(n) })} onIsi={(n, k) => aturLihat({ judul: `Meja ${n}`, ids: k.map((x) => x.id), meja: String(n) })} />
              <section><JudulBagian jumlah={luar.length}>Bungkus</JudulBagian>
                <Button size="lg" className="mb-3 w-full" onClick={() => aturPesan({ meja: null })}><PlusIcon />Pesanan bungkus</Button>
                <ul className="grid gap-2">{luar.map((k, n) => <Nomor key={k.id} k={k} n={n} kini={kini} onTekan={() => aturLihat({ judul: namaMeja(k), ids: [k.id], meja: null })} />)}</ul>
              </section>
            </div>
          ) : (
            <>
              {luar.length > 0 && <section className="mb-5"><JudulBagian jumlah={luar.length}>Antrean sekarang</JudulBagian><ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0">{luar.map((k, n) => <li key={k.id} className="w-[230px] shrink-0 snap-start"><Nomor k={k} n={n} kini={kini} onTekan={() => aturLihat({ judul: k.nomor, ids: [k.id], meja: null })} polos /></li>)}</ul></section>}
              <Etalase pesanan={{ meja: null, bayarDulu: true, onBeres: kerja.dari.ulang }} />
            </>
          )}
          <Panel buka={!!dilihat?.length} onBuka={() => aturLihat(null)} judul={lihat?.judul ?? ''}>
            {dilihat?.map((k) => <Tagihan key={k.id} k={k} kerja={kerja} jalan={jalan} meja={lihat!.meja} onTambah={() => { aturLihat(null); aturPesan({ meja: lihat!.meja, ke: k }); }} />)}
          </Panel>
        </>
      );
    }}</Ambil>
  );
}

function Denah({ jalan, kini, onKosong, onIsi }: { jalan: Kerjaan[]; kini: number; onKosong: (n: number) => void; onIsi: (n: number, k: Kerjaan[]) => void }) {
  const { bisnis, boleh, hak, muatUlang } = useRuang();
  const banyak = Math.max(bisnis.meja ?? 8, ...jalan.map((k) => nomorMeja(k) ?? 0));
  const [atur, bukaAtur] = useState(false);
  const isi = Array.from({ length: Math.min(banyak, 60) }, (_, i) => ({ n: i + 1, k: jalan.filter((k) => nomorMeja(k) === i + 1) }));
  const terisi = isi.filter((x) => x.k.length).length;
  const ganti = async (n: number) => { const h = await layanan.aturMeja(bisnis.id, n); if (h.ok) await muatUlang(); else ingatkan(h.galat.pesan); };
  return (
    <section>
      <div className="flex items-start justify-between gap-3"><JudulBagian>{terisi ? `${terisi} dari ${banyak} meja keisi` : 'Semua meja masih kosong'}</JudulBagian>{boleh('kasir') && hak('kasir') !== 'sendiri' && (atur
        ? <div className="flex items-center gap-2 rounded-full bg-white p-1"><Button size="icon" variant="ghost" className="bg-abu" aria-label="Kurangi meja" disabled={banyak <= 1 || !!isi.at(-1)?.k.length} onClick={() => ganti(banyak - 1)}><MinusIcon /></Button><b className="min-w-16 text-center tabular-nums" aria-live="polite">{banyak} meja</b><Button size="icon" variant="ghost" className="bg-abu" aria-label="Tambah meja" onClick={() => ganti(banyak + 1)}><PlusIcon /></Button><Button size="sm" onClick={() => bukaAtur(false)}>Beres</Button></div>
        : <Button size="sm" variant="putih" onClick={() => bukaAtur(true)}>Atur meja</Button>)}</div>
      <ul className="grid grid-cols-2 gap-x-7 gap-y-5 px-3 pt-2 sm:grid-cols-3 lg:grid-cols-4">
        {isi.map(({ n, k }) => {
          const utama = [...k].sort((a, b) => keadaan(b).urutan - keadaan(a).urutan)[0];
          const s = utama && keadaan(utama);
          return (
            <li key={n} className="relative animate-naik" style={urut(n / 2)}>
              {/* Kursinya cuma hiasan, biar kebaca sebagai meja. */}
              <span aria-hidden className={cn('absolute top-1/4 -left-3 h-1/2 w-2 rounded-full', s ? 'bg-hijau' : 'bg-garis')} /><span aria-hidden className={cn('absolute top-1/4 -right-3 h-1/2 w-2 rounded-full', s ? 'bg-hijau' : 'bg-garis')} />
              <button type="button" onClick={() => (k.length ? onIsi(n, k) : onKosong(n))} className={cn('flex aspect-[5/4] w-full flex-col justify-between rounded-[1.75rem] p-4 text-left transition-[scale,background-color] duration-200 ease-pegas active:scale-95 sm:p-5', s?.alas ?? 'bg-white')}>
                <span className="flex items-start justify-between gap-2"><b className="text-4xl leading-none font-extrabold tracking-[-0.05em] tabular-nums"><span className="sr-only">Meja </span>{n}</b>{utama && <span className="text-[0.9375rem] tabular-nums">{utama.dibuat && lama(kini - +new Date(utama.dibuat))}</span>}</span>
                <span className="leading-tight">{s ? <><b className="block">{s.teks}</b><span className="tabular-nums">{rupiah(k.reduce((a, x) => a + sisaBayar(x), 0))}</span></> : <span className="text-sekunder">Kosong</span>}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Nomor({ k, n, kini, onTekan, polos }: { k: Kerjaan; n: number; kini: number; onTekan: () => void; polos?: boolean }) {
  const s = keadaan(k);
  const T = polos ? 'div' : 'li';
  return <T className="animate-samping" style={urut(n)}><button type="button" onClick={onTekan} className="w-full rounded-3xl bg-white p-4 text-left transition-[scale] active:scale-98"><span className="flex justify-between gap-3"><b className="text-lg">{polos ? k.nomor : namaMeja(k)}</b><span className="text-base text-sekunder">{k.dibuat && lama(kini - +new Date(k.dibuat))}</span></span><span className="line-clamp-1 pb-2 text-base text-sekunder">{k.judul}</span><span className={cn('inline-flex min-h-7 items-center rounded-lg px-2.5 text-[0.9375rem] font-bold', s.alas)}>{s.teks}</span></button></T>;
}

function Tagihan({ k, kerja, jalan, meja, onTambah }: { k: Kerjaan; kerja: Kerja; jalan: Kerjaan[]; meja: string | null; onTambah: () => void }) {
  const { cabang, boleh, bisnis } = useRuang();
  const [mode, aturMode] = useState<'lihat' | 'bayar' | 'pindah' | 'diskon'>('lihat');
  const [orang, aturOrang] = useState(1);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const sisa = sisaBayar(k);
  const s = keadaan(k);
  if (mode === 'bayar') return (
    <Formulir key={`${orang}|${sisa}`} tombol="Uangnya udah diterima" kirim={(d) => layanan.bayarKerjaan(cabang, k.id, d('jumlah').replace(/\D/g, ''), cara)} onBeres={(h) => {
      kerja.taruh(h);
      if (h.status_bayar !== 'lunas') { kabari(`Kecatat. Sisanya ${rupiah(sisaBayar(h))}`); aturOrang(Math.max(orang - 1, 1)); return; }
      /* Sudah diantar dan lunas berarti mejanya langsung kosong lagi. */
      if (h.tahap === 'Serahkan') void kerja.majukan(h, 'Tutup pesanan', `${namaMeja(h)} lunas dan kosong lagi`); else kabari('Lunas! Tinggal nunggu makanannya');
      aturMode('lihat');
    }}>
      {(salah) => <>
        <p className="rounded-3xl bg-mint px-6 py-4">Sisa tagihan<b className="block text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(sisa)}</b></p>
        <fieldset><legend className="pb-2.5 font-bold">Bayar bareng atau dibagi?</legend><div className="grid grid-cols-4 gap-2">{[1, 2, 3, 4].map((n) => <Button key={n} type="button" variant="ghost" className="bg-abu aria-pressed:bg-hijau aria-pressed:text-white" aria-pressed={orang === n} onClick={() => aturOrang(n)}>{n === 1 ? 'Semua' : `${n} orang`}</Button>)}</div></fieldset>
        <Isian label={orang === 1 ? 'Yang dibayar' : 'Bagian orang ini'} name="jumlah" inputMode="numeric" defaultValue={String(Math.ceil(sisa / orang))} bantu={orang > 1 ? 'Terima satu-satu. Sisanya kami hitung lagi.' : undefined} salah={salah.jumlah} />
        <PilihCara nilai={cara} onUbah={aturCara} />
      </>}
    </Formulir>
  );
  if (mode === 'diskon') return <Diskon k={k} onBeres={(h) => { kerja.taruh(h); kabari(h.izin_harga?.status === 'menunggu' ? 'Udah dikirim. Tinggal nunggu disetujui' : 'Diskonnya kepasang'); aturMode('lihat'); }} />;
  if (mode === 'pindah') return (
    <div><p className="pb-3 font-bold">Pindah ke meja mana?</p><div className="grid grid-cols-4 gap-2">{Array.from({ length: bisnis.meja ?? 8 }, (_, i) => i + 1).filter((n) => !jalan.some((x) => nomorMeja(x) === n)).map((n) => <Button key={n} variant="ghost" className="bg-abu text-lg" onClick={async () => { if (await kerja.catat(k, { rincian: { meja: String(n) } }, `Pindah ke meja ${n}`)) aturMode('lihat'); }}>{n}</Button>)}</div><Button variant="secondary" className="mt-4 w-full" onClick={() => aturMode('lihat')}>Nggak jadi</Button></div>
  );
  return (
    <section className="grid gap-4 not-first:border-t-2 not-first:border-abu not-first:pt-5">
      <div className="flex items-center justify-between"><span className="text-sekunder">{k.nomor}</span><span className={cn('rounded-lg px-2.5 py-0.5 font-bold', s.alas)}>{s.teks}</span></div>
      <ul className="grid gap-3">{(k.barang.length ? k.barang : isiKerjaan(k).map((b) => ({ ...b, total: '' }))).map((b, n) => <li key={n} className="flex justify-between gap-4"><span><b>{b.jumlah && `${angkaBiasa(b.jumlah)} `}{b.nama}</b>{b.catatan && <span className="block text-base text-sekunder">{b.catatan}</span>}</span>{b.total && <span className="tabular-nums">{rupiah('harga' in b ? nilaiAwal(b) + tambahanBaris(b) : Number(b.total))}</span>}</li>)}<PotonganNota k={k} /></ul>
      <StatusHarga k={k} />
      <p className="flex items-baseline justify-between border-t-2 border-dashed border-garis pt-4"><span>{Number(k.dibayar) && sisa ? 'Sisa' : 'Total'}</span><b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(sisa || Number(k.total))}</b></p>
      {!sisa && <Lencana nada="aman">Udah lunas</Lencana>}
      <div className="grid gap-2">
        {sisa > 0 && boleh('kas') && k.izin_harga?.status !== 'menunggu' && <Button size="lg" onClick={() => aturMode('bayar')}>Bayar</Button>}
        {k.tahap === 'Siap disajikan' && kerja.bisaGerak && <Button size="lg" variant={sisa ? 'secondary' : 'default'} onClick={() => kerja.majukan(k, sisa ? 'Serahkan' : 'Tutup pesanan', 'Udah diantar')}>Udah diantar</Button>}
        {!sisa && k.tahap === 'Serahkan' && kerja.bisaGerak && <Button size="lg" onClick={() => kerja.majukan(k, 'Tutup pesanan', `${namaMeja(k)} kosong lagi`)}>Kosongin mejanya</Button>}
        {sisa > 0 && k.barang.length > 0 && boleh('kasir') && <Button variant="secondary" onClick={() => aturMode('diskon')}>{k.diskon ? 'Ubah diskon' : 'Kasih diskon'}</Button>}
        {boleh('kasir') && (sisa > 0 || k.nomor.startsWith('P')) && <Button variant="secondary" onClick={onTambah}><PlusIcon />Tambah pesanan</Button>}
        {meja && kerja.bisaGerak && <Button variant="secondary" onClick={() => aturMode('pindah')}>Pindah meja</Button>}
        {kerja.bisaAtur && <BatalPesanan k={k} kerja={kerja} />}
      </div>
    </section>
  );
}
function BatalPesanan({ k, kerja }: { k: Kerjaan; kerja: Kerja }) {
  const [buka, aturBuka] = useState(false);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [terpakai, aturTerpakai] = useState(() => biasanyaTerpakai(k));
  if (!buka) return <Button variant="ghost" onClick={() => aturBuka(true)}>Batalin pesanan</Button>;
  return <Formulir tombol="Batalin" kirim={(d) => layanan.batalkanKerjaan(kerja.cabang, k.id, { alasan: d('alasan'), uang_kembali: Number(k.dibayar) > 0 && kerja.bisaTerimaUang ? cara : null, terpakai })} onBeres={(h) => { kerja.taruh(h); kabari(`${k.nomor} dibatalin`); }}>{(salah) => <><Isian label="Kenapa dibatalin?" name="alasan" maxLength={200} autoComplete="off" salah={salah.alasan} /><BahanBatal k={k} nilai={terpakai} onUbah={aturTerpakai} />{Number(k.dibayar) > 0 && (kerja.bisaTerimaUang ? <PilihCara label={`Balikin ${rupiah(Number(k.dibayar))} pakai apa?`} nilai={cara} onUbah={aturCara} /> : <p className="rounded-2xl bg-krem px-5 py-4">Udah dibayar {rupiah(Number(k.dibayar))}. Uangnya dibalikin sama yang pegang kas.</p>)}</>}</Formulir>;
}
function Diskon({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const [diskon, atur] = useState<Potongan | null>(() => (k.diskon ? { ...k.diskon, nilai: k.diskon.nilai.replace('.', ',') } : null));
  const h = hitungNota(k.barang, rapikanPotongan(diskon));
  const barisnya = 'salah' in h ? k.barang : h.baris;
  const total = barisnya.reduce((a, b) => a + Number(b.total), 0);
  return (
    <Formulir tombol={`Pakai, jadi ${rupiah(total + Number(k.biaya_lain ?? 0))}`} onBeres={onBeres} kirim={(d) => layanan.aturDiskon(cabang, k.id, { diskon: rapikanPotongan(diskon), alasan: d('alasan') })}>
      {(salah) => <RincianBiaya cumaDiskon hitung={{ baris: barisnya, awal: barisnya.reduce((a, b) => a + nilaiAwal(b), 0), total, persen: persenPotongan(barisnya), salah: null }} diskon={diskon} onDiskon={atur} lain={k.biaya_lain ?? ''} onLain={() => {}} salah={salah} />}
    </Formulir>
  );
}
