'use client';
import { useState } from 'react';
import { ArmchairIcon, ArrowLeftIcon, BanknoteIcon, BellRingIcon, CheckIcon, ChefHatIcon, PlusIcon, QrCodeIcon, SlidersHorizontalIcon, type LucideIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { PilihTampilan, useTampilan } from '@bantu/ui/components/tampilan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurCabang, alurKasir, bolehBelakangan } from '@bantu/data/alur';
import { selisihBulat, TANPA_ATURAN } from '@bantu/data/biaya-nota';
import { hitungNota, nilaiAwal, persenPotongan, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { biasanyaTerpakai } from '@bantu/data/sebagian';
import { areaCabang, areaDari, bolehCatatMakan, BUNGKUS as DIBUNGKUS, denahMeja, nomorMeja, sebutMeja, semuaMeja, tagihanMeja, tanpaMeja } from '@bantu/data/meja';
import type { Kerjaan, Potongan } from '@bantu/data/tipe';
import { Formulir, PilihCara, type CaraUang } from '@/komponen/alat';
import { Isian } from '@bantu/ui/components/isian';
import { layanan } from '@/komponen/layanan';
import { tagihanBaru } from '@/komponen/biaya';
import { Ambil, useRuang } from '@/komponen/ruang';
import { RincianBiaya } from '@/komponen/pilih-banyak';
import { CaraIni } from '@/komponen/pilih-alur';
import { rapikanPotongan } from '@/komponen/potongan';
import { Etalase } from '../kasir';
import { BahanBatal, PotonganNota, StatusHarga } from '../papan';
import { PermintaanMeja } from '@/komponen/permintaan-meja';
import { TombolFitur } from '@/komponen/tombol-fitur';
import { AturMeja } from './atur-meja';
import { isiKerjaan, JudulBagian, lama, sisaBayar, useKerja, useKini, type Kerja } from './dasar';
import { diambil, namaMeja } from './dapur';

/** Meja, dapur, dan bayaran dibaca jadi satu keadaan yang gampang dilihat pelayan. */
export function keadaan(k: Kerjaan): { teks: string; alas: string; urutan: number } {
  if (k.tahap === 'Siap disajikan') return { teks: diambil(k) ? 'Tinggal dipanggil' : 'Siap diantar', alas: 'bg-terang', urutan: 3 };
  if (k.tahap === 'Serahkan') return sisaBayar(k) ? { teks: 'Tinggal bayar', alas: 'bg-peach', urutan: 2 } : { teks: 'Udah bayar', alas: 'bg-mint', urutan: 0 };
  return { teks: 'Lagi dibikin', alas: 'bg-krem', urutan: 1 };
}
type Pesan = { meja: string | null; ke?: Kerjaan };

/** Layar pertama usaha makan, ngikutin caranya: denah meja kalau bayarnya di akhir, kasir dan antrean kalau bayar dulu. */
export function Lantai() {
  const { aktif, bisnis, boleh, cabang, hak } = useRuang();
  const [qr, aturQr] = useState(false);
  const bisaPesanMeja = aktif('meja') && (bolehCatatMakan(bisnis.pola, hak) || boleh('pesanan'));
  const kerja = useKerja('dapur');
  const kini = useKini();
  const opsi = alurKasir(bisnis, cabang);
  const [pilih, aturPilih] = useState<string>();
  const cara = opsi.find((a) => a.kunci === pilih) ?? opsi[0];
  /* Usaha yang belum milih cara tetap ngikutin fitur mejanya. */
  const pakaiMeja = cara ? cara.papan === 'dapur' && bolehBelakangan(cara) && !!cara.modul?.includes('meja') : aktif('meja');
  const tampilan = useTampilan('meja');
  const [pesan, aturPesan] = useState<Pesan | null>(null);
  const [lihat, aturLihat] = useState<{ judul: string; ids: string[]; meja: string | null } | null>(null);
  const selesai = () => { aturPesan(null); kerja.dari.ulang(); };
  if (pesan) return (
    <>
      <div className="mb-4 flex items-center gap-3"><Button variant="putih" size="icon" className="size-[52px]" aria-label="Balik ke denah" onClick={() => aturPesan(null)}><ArrowLeftIcon /></Button><p><b className="block text-2xl leading-tight font-extrabold tracking-[-0.035em]">{pesan.meja ? sebutMeja(pesan.meja) : pesan.ke ? namaMeja(pesan.ke) : 'Pesanan baru'}</b><span className="text-sekunder">{[areaDari(areaCabang(bisnis, cabang), Number(pesan.meja)), pesan.ke ? 'Tambahan masuk ke tagihan yang sama' : pesan.meja ? 'Pesanan baru' : 'Nomor mejanya boleh belakangan, boleh kosong'].filter(Boolean).join(', ')}</span></p></div>
      <Etalase pesanan={{ ...pesan, cara, tagihan: tagihanMeja(kerja.aktif(kerja.dari.data?.isi ?? [])), onBeres: selesai }} />
    </>
  );
  return (
    <Ambil dari={kerja.dari}>{({ isi }) => {
      const jalan = kerja.aktif(isi);
      const luar = jalan.filter((k) => !pakaiMeja || nomorMeja(k) === null);
      const dilihat = lihat && jalan.filter((k) => lihat.ids.includes(k.id));
      return (
        <>
          {opsi.length > 1 && <div className="mb-5 max-w-2xl"><CaraIni opsi={opsi} cara={cara} aturCara={aturPilih} alas="putih" tanpaLabel /></div>}
          <PermintaanMeja onMasuk={kerja.dari.ulang} kendali={pakaiMeja ? [qr, aturQr] : undefined} />
          {pakaiMeja ? (() => {
            const tombol = <div className="mb-3 grid grid-cols-[1fr_auto] gap-2"><Button size="lg" className="px-4" onClick={() => aturPesan({ meja: null })}><PlusIcon />Pilih menu dulu</Button><Button size="lg" variant="secondary" className="px-5" onClick={() => aturPesan({ meja: DIBUNGKUS })}>Bungkus</Button></div>;
            const daftar = luar.length ? <ul className="grid gap-2 sm:max-xl:grid-cols-2">{luar.map((k, n) => <Nomor key={k.id} k={k} n={n} kini={kini} ringkas={tampilan.ringkas} onTekan={() => aturLihat({ judul: namaMeja(k), ids: [k.id], meja: null })} />)}</ul> : <p className="rounded-3xl bg-white px-5 py-4 text-sekunder">Belum ada pesanan tanpa meja.</p>;
            return (
              <div className="grid items-start gap-7 xl:grid-cols-[1fr_308px]">
                <Denah onQr={bisaPesanMeja ? () => aturQr(true) : undefined} tampilan={tampilan} jalan={jalan} kini={kini} tombol={tombol} bungkus={daftar} jumlahBungkus={luar.length} onKosong={(n) => aturPesan({ meja: String(n) })} onIsi={(n, k) => aturLihat({ judul: `Meja ${n}`, ids: k.map((x) => x.id), meja: String(n) })} />
                <section className="max-xl:hidden"><JudulBagian jumlah={luar.length}>Tanpa meja</JudulBagian>{tombol}{daftar}</section>
              </div>
            );
          })() : (
            <>
              {luar.length > 0 && <section className="mb-5"><JudulBagian jumlah={luar.length}>Antrean sekarang</JudulBagian><ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0">{luar.map((k, n) => <li key={k.id} className="w-[230px] shrink-0 snap-start"><Nomor k={k} n={n} kini={kini} onTekan={() => aturLihat({ judul: namaMeja(k), ids: [k.id], meja: null })} polos /></li>)}</ul></section>}
              {!boleh('kasir') && !(cara && bolehBelakangan(cara)) ? <p className="rounded-3xl bg-white px-6 py-5">Cara ini dibayar dulu di kasir. Pesanannya masuk ke sini begitu udah dibayar.</p> : cara || !alurCabang(bisnis, cabang).length ? <Etalase key={cara?.kunci} pesanan={{ meja: null, bayarDulu: true, cara, onBeres: kerja.dari.ulang }} /> : <Etalase />}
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

const KOSONG = 'Kosong';
const GAMBAR: Record<string, LucideIcon> = { 'Siap diantar': BellRingIcon, 'Tinggal dipanggil': BellRingIcon, 'Tinggal bayar': BanknoteIcon, 'Lagi dibikin': ChefHatIcon, 'Udah bayar': CheckIcon };
const PIL = 'flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 font-bold transition-[background-color,color,scale] duration-150 ease-pegas active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white';
const BUNGKUS = '*bungkus';
/** Area dan bungkus sebaris di atas, dan petaknya kecil di HP, supaya 50 meja tetap gampang dijangkau. */
function Denah({ tampilan, jalan, kini, onKosong, onIsi, bungkus, jumlahBungkus, tombol, onQr }: { /** Buka pengaturan pesan lewat QR. */ onQr?: () => void; tampilan: ReturnType<typeof useTampilan>; jalan: Kerjaan[]; kini: number; onKosong: (n: number) => void; onIsi: (n: number, k: Kerjaan[]) => void; bungkus: React.ReactNode; jumlahBungkus: number; tombol: React.ReactNode }) {
  const { bisnis, cabang, boleh, hak, muatUlang } = useRuang();
  const [atur, bukaAtur] = useState(false);
  const [menu, aturMenu] = useState(false);
  const [pilih, aturPilih] = useState('');
  const [saring, aturSaring] = useState('');
  const per = new Map<number, Kerjaan[]>();
  for (const k of jalan) { const n = nomorMeja(k); if (n) per.set(n, [...(per.get(n) ?? []), k]); }
  const daftar = areaCabang(bisnis, cabang);
  const area = denahMeja(daftar, per.keys());
  const semua = semuaMeja(area);
  const lihatBungkus = pilih === BUNGKUS;
  const dipilih = area.some((a) => a.nama === pilih) ? pilih : '';
  const jenis = (n: number) => { const s = (per.get(n) ?? []).map(keadaan).sort((a, b) => b.urutan - a.urutan)[0]; return s; };
  const terlihat = area.filter((a) => !dipilih || a.nama === dipilih).map((a) => ({ ...a, isi: a.meja.map((n) => ({ n, s: jenis(n) })) }));
  const keadaannya = (s?: { teks: string }) => s?.teks ?? KOSONG;
  /* Meja kosong paling depan, karena itu yang dicari waktu ada tamu datang. */
  const status = [KOSONG, ...Object.keys(GAMBAR)].map((t) => ({ t, n: terlihat.reduce((a, x) => a + x.isi.filter((y) => keadaannya(y.s) === t).length, 0) })).filter((x) => x.n);
  /* Kalau yang disaring sudah habis, balik ke semua meja. */
  const saringan = status.some((x) => x.t === saring) ? saring : '';
  return (
    <section>
      <div className="flex items-center justify-between gap-3 pb-4"><JudulBagian className="pb-0">{per.size ? `${per.size} dari ${semua.length} meja keisi` : 'Semua meja masih kosong'}</JudulBagian><Button variant={saringan ? 'default' : 'putih'} className="min-h-12 shrink-0" onClick={() => aturMenu(true)}><SlidersHorizontalIcon />{saringan || 'Atur'}</Button></div>
      <div className="xl:hidden">{tombol}</div>
      <div role="group" aria-label="Pilih area" className={cn('-mx-4 flex gap-2 overflow-x-auto px-4 pb-5 [scrollbar-width:none] sm:mx-0 sm:px-0', area.length < 2 && 'xl:hidden')}>
        <button type="button" className={PIL} aria-pressed={!lihatBungkus && !dipilih} onClick={() => aturPilih('')}>{area.length > 1 ? 'Semua' : 'Meja'} <span className="font-medium tabular-nums">{per.size}/{semua.length}</span></button>
        <button type="button" className={cn(PIL, 'xl:hidden')} aria-pressed={lihatBungkus} onClick={() => aturPilih(BUNGKUS)}>Tanpa meja <span className="font-medium tabular-nums">{jumlahBungkus}</span></button>
        {area.length > 1 && area.map((a) => <button key={a.nama} type="button" className={PIL} aria-pressed={!lihatBungkus && dipilih === a.nama} onClick={() => aturPilih(a.nama)}>{a.nama} <span className="font-medium tabular-nums">{a.meja.filter((n) => per.has(n)).length}/{a.meja.length}</span></button>)}
      </div>
      {lihatBungkus && <div className="xl:hidden">{bungkus}</div>}
      <div className={cn(lihatBungkus && 'max-xl:hidden')}>
        <div className="grid gap-8">{terlihat.map((a) => { const isi = a.isi.filter((x) => !saringan || keadaannya(x.s) === saringan); return isi.length > 0 && (
          <div key={a.nama}>
            {area.length > 1 && !dipilih && <h3 className="pb-2.5 text-lg font-bold">{a.nama}</h3>}
            {/* Di layar lebar, meja isi dan meja kosong mengalir di baris yang sama, jadi sisa barisnya selalu keisi. */}
            <div className={cn(!tampilan.ringkas && 'sm:flex sm:flex-wrap sm:gap-4')}>
            {!tampilan.ringkas && isi.some((x) => x.s) && <ul className="grid gap-4 pb-4 sm:contents">{isi.filter((x) => x.s).map(({ n }, i) => <MejaIsi key={n} n={n} k={per.get(n)!} kini={kini} urutan={i} onTekan={() => onIsi(n, per.get(n)!)} />)}</ul>}
            <ul className={cn('grid grid-cols-[repeat(auto-fill,minmax(62px,1fr))] gap-2', tampilan.ringkas ? 'sm:grid-cols-[repeat(auto-fit,minmax(132px,1fr))] sm:gap-3' : 'sm:contents')}>{isi.filter((x) => tampilan.ringkas || !x.s).map(({ n, s }, i) => {
              const k = per.get(n) ?? [];
              const utama = [...k].sort((x, y) => keadaan(y).urutan - keadaan(x).urutan)[0];
              const sisa = rupiah(k.reduce((x, y) => x + sisaBayar(y), 0));
              const I = s && GAMBAR[s.teks];
              return (
                <li key={n} className={cn('animate-naik', !tampilan.ringkas && 'sm:flex-[1_1_96px]')} style={urut(Math.min(i, 16) / 3)}>
                  <button type="button" aria-label={`Meja ${n}, ${s ? `${s.teks}, sisa tagihan ${sisa}` : 'kosong'}`} onClick={() => (k.length ? onIsi(n, k) : onKosong(n))} className={cn('flex h-16 w-full flex-col items-center justify-center gap-0.5 rounded-2xl transition-[scale,background-color] duration-200 ease-pegas active:scale-94', !tampilan.ringkas && 'sm:h-full sm:min-h-20 sm:rounded-3xl', tampilan.ringkas && 'sm:h-auto sm:min-h-[112px] sm:items-stretch sm:justify-between sm:rounded-3xl sm:p-4 sm:text-left', s?.alas ?? 'bg-white')}>
                    <span className="flex items-start justify-between gap-2"><b className="text-2xl leading-none font-extrabold tracking-[-0.05em] tabular-nums">{n}</b>{utama?.dibuat && <span className="text-[0.9375rem] tabular-nums max-sm:hidden">{lama(kini - +new Date(utama.dibuat))}</span>}</span>
                    {I && <I className="size-4 sm:hidden" strokeWidth={2.4} />}
                    <span className={cn('leading-tight max-sm:hidden', !tampilan.ringkas && 'text-[0.9375rem]')}>{s ? <><b className="block">{s.teks}</b><span className="tabular-nums">{sisa}</span></> : <span className="text-sekunder">Kosong</span>}</span>
                  </button>
                </li>
              );
            })}</ul>
            </div>
          </div>
        ); })}</div>
      </div>
      <Panel buka={menu} onBuka={aturMenu} tengah judul="Atur tampilan">
        {per.size > 0 && <div role="group" aria-label="Saring keadaan meja"><p className="pb-2.5 font-bold">Tampilin meja yang</p><div className="flex flex-wrap gap-2">{[{ t: '', n: semua.length }, ...status].map(({ t, n }) => { const I = GAMBAR[t] ?? ArmchairIcon; return <button key={t} type="button" className={cn(PIL, 'bg-abu')} aria-pressed={saringan === t} onClick={() => { aturSaring(t); aturMenu(false); }}><I className="size-5" aria-hidden />{t || 'Semua'} <span className="font-medium tabular-nums">{n}</span></button>; })}</div></div>}
        <div className="flex items-center justify-between gap-4"><p className="font-bold">Isi pesanannya</p><PilihTampilan dari={tampilan} /></div>
        {(boleh('kasir') && hak('kasir') !== 'sendiri' || onQr) && <div className="flex flex-wrap gap-2">{boleh('kasir') && hak('kasir') !== 'sendiri' && <Button variant="secondary" className="flex-1" onClick={() => { aturMenu(false); bukaAtur(true); }}>Atur meja</Button>}{onQr && <TombolFitur kunci="pesan_meja" teks="Pesan dari meja" ikon={<QrCodeIcon />} onBuka={() => { aturMenu(false); onQr(); }} />}</div>}
      </Panel>
      <Panel buka={atur} onBuka={bukaAtur} judul="Atur meja" ket="Isi semua areanya, terus simpan sekali."><AturMeja terpakai={[...per.keys()].filter((n) => semuaMeja(daftar).includes(n))} onBeres={async () => { await muatUlang(); bukaAtur(false); kabari('Mejanya udah diatur'); }} /></Panel>
    </section>
  );
}

/** Isi pesanan sampai empat baris. Yang sudah dicentang dapur dapat tanda beres. */
function IsiPesanan({ pesanan }: { pesanan: Kerjaan[] }) {
  const baris = pesanan.flatMap((k) => isiKerjaan(k).map((b, i) => ({ ...b, beres: k.tahap === 'Siap disajikan' || k.tahap === 'Serahkan' || !!k.centang?.includes(String(i)) })));
  return (
    <span className="grid gap-1">
      {baris.slice(0, 4).map((b, i) => <span key={i} className="flex items-start gap-2 text-base leading-snug"><b className="shrink-0 tabular-nums">{angkaBiasa(b.jumlah || '1')}x</b><span className="min-w-0 flex-1 break-words">{b.nama}{b.catatan && <span className="block text-[0.9375rem]">{b.catatan}</span>}</span>{b.beres && <CheckIcon className="mt-0.5 size-4 shrink-0" strokeWidth={3} aria-label="Udah jadi" />}</span>)}
      {baris.length > 4 && <span className="text-base font-bold">{baris.length - 4} menu lagi</span>}
    </span>
  );
}
function MejaIsi({ n, k, kini, urutan, onTekan }: { n: number; k: Kerjaan[]; kini: number; urutan: number; onTekan: () => void }) {
  const utama = [...k].sort((x, y) => keadaan(y).urutan - keadaan(x).urutan)[0]!;
  const s = keadaan(utama);
  const I = GAMBAR[s.teks]!;
  const sisa = k.reduce((a, x) => a + sisaBayar(x), 0);
  return (
    <li className="animate-naik sm:flex-[4_1_280px]" style={urut(Math.min(urutan, 16) / 3)}>
      <button type="button" onClick={onTekan} className={cn('flex h-full w-full flex-col gap-4 rounded-3xl p-5 text-left transition-[scale,background-color] duration-200 ease-pegas active:scale-98', s.alas)}>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="mr-1 text-3xl leading-none font-extrabold tracking-[-0.05em] tabular-nums"><span className="sr-only">Meja </span>{n}</b><span className="flex min-h-8 items-center gap-1.5 rounded-full bg-white px-2.5 text-base font-bold whitespace-nowrap"><I className="size-4" strokeWidth={2.4} aria-hidden />{s.teks}</span>{utama.dibuat && <span className="ml-auto text-base whitespace-nowrap tabular-nums">{lama(kini - +new Date(utama.dibuat))}</span>}</span>
        <IsiPesanan pesanan={k} />
        <span className="mt-auto flex items-baseline justify-between gap-3 pt-1"><span>{sisa ? 'Belum dibayar' : 'Lunas'}</span>{sisa > 0 && <b className="text-lg tabular-nums">{rupiah(sisa)}</b>}</span>
      </button>
    </li>
  );
}

function Nomor({ k, n, kini, onTekan, polos, ringkas = true }: { ringkas?: boolean; k: Kerjaan; n: number; kini: number; onTekan: () => void; polos?: boolean }) {
  const s = keadaan(k);
  const T = polos ? 'div' : 'li';
  return <T className="animate-samping" style={urut(n)}><button type="button" onClick={onTekan} className="w-full rounded-3xl bg-white p-5 text-left transition-[scale] active:scale-98"><span className="flex justify-between gap-3"><b className="text-lg">{polos && !k.rincian.meja ? k.nomor : namaMeja(k)}</b><span className="text-base text-sekunder">{k.dibuat && lama(kini - +new Date(k.dibuat))}</span></span>{ringkas ? <span className="line-clamp-1 mb-2 text-base text-sekunder">{k.judul}</span> : <span className="block pt-1 pb-3"><IsiPesanan pesanan={[k]} /></span>}<span className={cn('inline-flex min-h-7 items-center rounded-lg px-2.5 text-[0.9375rem] font-bold', s.alas)}>{s.teks}</span></button></T>;
}

function Tagihan({ k, kerja, jalan, meja, onTambah }: { k: Kerjaan; kerja: Kerja; jalan: Kerjaan[]; meja: string | null; onTambah: () => void }) {
  const { cabang, boleh, bisnis, hak } = useRuang();
  const [mode, aturMode] = useState<'lihat' | 'bayar' | 'pindah' | 'diskon'>('lihat');
  const [orang, aturOrang] = useState(1);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const sisa = sisaBayar(k);
  const s = keadaan(k);
  /* Dibulatkan cuma kalau dibayar tunai sekaligus. */
  const pas = orang === 1 && cara === 'tunai' && !Number(k.dibayar) ? sisa + selisihBulat(sisa, bisnis.biaya ?? TANPA_ATURAN) : Math.ceil(sisa / orang);
  if (mode === 'bayar') return (
    <Formulir key={`${orang}|${sisa}|${pas}`} tombol="Uangnya udah diterima" kirim={(d) => layanan.bayarKerjaan(cabang, k.id, d('jumlah').replace(/\D/g, ''), cara)} onBeres={(h) => {
      kerja.taruh(h);
      if (h.status_bayar !== 'lunas') { kabari(`Kecatat. Sisanya ${rupiah(sisaBayar(h))}`); aturOrang(Math.max(orang - 1, 1)); return; }
      /* Sudah diantar dan lunas berarti mejanya langsung kosong lagi. */
      if (h.tahap === 'Serahkan') void kerja.majukan(h, 'Tutup pesanan', `${namaMeja(h)} lunas dan kosong lagi`); else kabari('Lunas! Tinggal nunggu makanannya');
      aturMode('lihat');
    }}>
      {(salah) => <>
        <p className="rounded-3xl bg-mint px-6 py-4">Sisa tagihan<b className="block text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(sisa)}</b></p>
        <fieldset><legend className="pb-2.5 font-bold">Bayar bareng atau dibagi?</legend><div className="grid grid-cols-4 gap-2 max-sm:gap-1.5">{[1, 2, 3, 4].map((n) => <Button key={n} type="button" variant="ghost" className="bg-abu whitespace-nowrap max-sm:px-1 max-sm:text-base aria-pressed:bg-hijau aria-pressed:text-white" aria-pressed={orang === n} onClick={() => aturOrang(n)}>{n === 1 ? 'Semua' : `${n} orang`}</Button>)}</div></fieldset>
        <Isian label={orang === 1 ? 'Yang dibayar' : 'Bagian orang ini'} name="jumlah" inputMode="numeric" defaultValue={String(pas)} bantu={pas !== Math.ceil(sisa / orang) ? 'Udah dibulatkan karena bayar tunai.' : orang > 1 ? 'Terima satu-satu. Sisanya kami hitung lagi.' : undefined} salah={salah.jumlah} />
        <PilihCara nilai={cara} onUbah={aturCara} />
      </>}
    </Formulir>
  );
  if (mode === 'diskon') return <Diskon k={k} onBeres={(h) => { kerja.taruh(h); kabari(h.izin_harga?.status === 'menunggu' ? 'Udah dikirim. Tinggal nunggu disetujui' : 'Diskonnya kepasang'); aturMode('lihat'); }} />;
  if (mode === 'pindah') return (
    <div className="grid gap-5"><p className="font-bold">{meja ? 'Pindah ke meja mana?' : 'Di meja berapa?'}</p>{areaCabang(bisnis, cabang).map((a) => ({ ...a, meja: a.meja.filter((n) => !jalan.some((x) => nomorMeja(x) === n)) })).filter((a) => a.meja.length).map((a) => <div key={a.nama}>{a.nama && <p className="pb-2 text-sekunder">{a.nama}</p>}<div className="grid grid-cols-4 gap-2">{a.meja.map((n) => <Button key={n} variant="ghost" aria-label={`Meja ${n}`} className="bg-abu text-lg" onClick={async () => { if (await kerja.catat(k, { rincian: { meja: String(n) } }, meja ? `Pindah ke meja ${n}` : `Sekarang di meja ${n}`)) aturMode('lihat'); }}>{n}</Button>)}</div></div>)}<Button variant="secondary" className="w-full" onClick={() => aturMode('lihat')}>Nggak jadi</Button></div>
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
        {k.tahap === 'Siap disajikan' && kerja.bisaGerak && <Button size="lg" variant={sisa ? 'secondary' : 'default'} onClick={() => kerja.majukan(k, sisa ? 'Serahkan' : 'Tutup pesanan', diambil(k) ? 'Udah diambil' : 'Udah diantar')}>{diambil(k) ? 'Udah diambil' : 'Udah diantar'}</Button>}
        {!sisa && k.tahap === 'Serahkan' && kerja.bisaGerak && <Button size="lg" onClick={() => kerja.majukan(k, 'Tutup pesanan', `${namaMeja(k)} kosong lagi`)}>Kosongin mejanya</Button>}
        {sisa > 0 && k.barang.length > 0 && boleh('kasir') && <Button variant="secondary" onClick={() => aturMode('diskon')}>{k.diskon ? 'Ubah diskon' : 'Kasih diskon'}</Button>}
        {bolehCatatMakan(bisnis.pola, hak) && (sisa > 0 || k.nomor.startsWith('P')) && <Button variant="secondary" onClick={onTambah}><PlusIcon />Tambah pesanan</Button>}
        {meja && kerja.bisaGerak && <Button variant="secondary" onClick={() => aturMode('pindah')}>Pindah meja</Button>}
        {!meja && tanpaMeja(k) && kerja.bisaGerak && <Button variant="secondary" onClick={() => aturMode('pindah')}>Kasih nomor meja</Button>}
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
    <Formulir tombol={`Pakai, jadi ${rupiah(tagihanBaru(k, total + Number(k.biaya_lain ?? 0)))}`} onBeres={onBeres} kirim={(d) => layanan.aturDiskon(cabang, k.id, { diskon: rapikanPotongan(diskon), alasan: d('alasan') })}>
      {(salah) => <RincianBiaya cumaDiskon hitung={{ baris: barisnya, awal: barisnya.reduce((a, b) => a + nilaiAwal(b), 0), total, persen: persenPotongan(barisnya), salah: null }} diskon={diskon} onDiskon={atur} lain={k.biaya_lain ?? ''} onLain={() => {}} salah={salah} />}
    </Formulir>
  );
}
