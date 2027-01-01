'use client';
import { useEffect, useRef, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurBulanan, alurCabang, berpaket, tertahan } from '@bantu/data/alur';
import { khas } from '@bantu/data/khas';
import { hargaBerlaku } from '@bantu/data/harga';
import { tambahanRamai } from '@bantu/data/kelas';
import type { Kerjaan } from '@bantu/data/tipe';
import { formatHari, awalHari, jamKe, tanggalKe } from '@bantu/data/waktu';
import { formatJam, Formulir } from '@/komponen/alat';
import { DaftarBulanan } from '@/komponen/bulanan';
import { PermintaanBooking } from '@/komponen/booking';
import { layanan } from '@/komponen/layanan';
import { dariNota, kirimPilih } from '@/komponen/pilih-banyak';
import { hargaKerja } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { DaftarKelas } from './kelas';
import { DaftarPaket, Datang } from './paket';
import { JAM, JudulBagian, lama, PanelKerja, PanelTambah, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const [BUKA, TUTUP, TINGGI] = [7, 22, 96];
const ALAS = ['bg-mint', 'bg-biru', 'bg-peach'];

/** Janji yang jamnya beririsan dijejer, supaya tidak saling menutupi. */
function jejer(isi: Kerjaan[]) {
  const rapi = isi.map((k) => ({ k, a: +new Date(k.mulai!), z: Math.max(+new Date(k.tenggat ?? k.mulai!), +new Date(k.mulai!) + JAM / 2), jalur: 0, dari: 1 })).sort((x, y) => x.a - y.a);
  for (let i = 0; i < rapi.length;) {
    let [j, akhir] = [i, rapi[i]!.z];
    while (rapi[j + 1] && rapi[j + 1]!.a < akhir) { j += 1; akhir = Math.max(akhir, rapi[j]!.z); }
    const grup = rapi.slice(i, j + 1);
    const ujung: number[] = [];
    for (const x of grup) { const n = ujung.findIndex((z) => z <= x.a); x.jalur = n < 0 ? ujung.length : n; ujung[x.jalur] = x.z; }
    for (const x of grup) x.dari = ujung.length;
    i = j + 1;
  }
  return rapi;
}

type Lihat = 'kelas' | 'kalender' | 'paket' | 'langganan';
export function Jadwal({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('jadwal');
  const { bisnis, cabang } = useRuang();
  const berkelas = !!khas(bisnis.subkategori).kelas;
  const [pilih, aturLihat] = useState<Lihat | null>(null);
  /* Paket lama tetap kelihatan walau cara jualannya udah nggak dipakai. */
  const berjatah = alurCabang(bisnis, cabang).some((a) => a.paket) || !!kerja.dari.data?.isi.some(berpaket);
  const opsi: { nilai: Lihat; teks: string }[] = [...(berkelas ? [{ nilai: 'kelas' as const, teks: 'Kelas' }] : []), { nilai: 'kalender', teks: berkelas ? 'Privat' : 'Kalender' }, ...(berjatah ? [{ nilai: 'paket' as const, teks: 'Paket' }] : []), ...(kerja.bisaAtur && alurBulanan(bisnis, cabang, 'jadwal') ? [{ nilai: 'langganan' as const, teks: 'Langganan' }] : [])];
  const lihat = opsi.some((x) => x.nilai === pilih) ? pilih! : opsi[0]!.nilai;
  /* Peserta kelas punya layar sendiri, jadi tidak memenuhi kalender dan antrean. */
  const lepas = (isi: Kerjaan[]) => isi.filter((k) => !k.kelas_id && !k.bulanan_id);
  return <><PermintaanBooking onMasuk={kerja.dari.ulang} />{opsi.length > 1 && bagian !== 'antrean' && <Pilihan nama="lihat" label="Tampilkan" labelTersembunyi alas="putih" opsi={opsi} nilai={lihat} onUbah={aturLihat} className={cn('mb-5 w-fit', opsi.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : opsi.length > 2 ? 'grid-cols-3' : 'grid-cols-2')} kelasOpsi={opsi.length > 2 ? 'px-4 sm:px-6' : 'px-6'} />}
    <Ambil dari={kerja.dari}>{({ isi }) => (bagian === 'antrean' ? <Antrean isi={lepas(isi)} kerja={kerja} /> : lihat === 'kelas' ? <DaftarKelas isi={isi} kerja={kerja} /> : lihat === 'paket' ? <DaftarPaket isi={isi} kerja={kerja} /> : lihat === 'langganan' ? <DaftarBulanan isi={isi} kerja={kerja} /> : <Kalender isi={lepas(isi)} kerja={kerja} />)}</Ambil><PanelKerja kerja={kerja} atas={(k) => <Aksi k={k} kerja={kerja} />} /></>;
}

/** Datang, selesai, atau tidak datang. Selesai sekalian menerima bayarannya. */
function Aksi({ k, kerja }: { k: Kerjaan; kerja: Kerja }) {
  if (berpaket(k)) return <Datang k={k} kerja={kerja} />;
  if (!kerja.bisaGerak || k.dibatalkan || k.kelas_id || k.bulanan_id || k.tahap === 'Selesai') return null;
  const hadir = k.tahap === 'Hadir';
  /* Uangnya belum masuk, jadi janjinya belum pasti. */
  const tahan = hadir ? null : tertahan('booking', k, 'Konfirmasi');
  return (
    <div className="grid gap-2 rounded-3xl bg-abu p-4">
      {tahan && <p className="px-1 pb-1">{tahan.kode === 'belum_muka' ? 'Jamnya belum dikunci. Nunggu uang mukanya dulu.' : 'Jamnya belum dikunci. Nunggu dibayar lunas dulu.'}</p>}
      {tahan ? <Button size="lg" onClick={() => kerja.majukan(k, 'Konfirmasi', `Jam ${k.pelanggan} udah dikunci`)}>{tahan.kode === 'belum_muka' ? 'Terima uang muka' : 'Terima bayarannya'}</Button>
        : hadir ? <Beres k={k} kerja={kerja} besar /> : <Button size="lg" onClick={() => void kerja.majukan(k, 'Hadir', `${k.pelanggan} udah ${k.alur === 'J5' ? 'dititip' : 'datang'}`)}>{k.alur === 'J5' ? 'Udah dititip' : 'Udah datang'}</Button>}
      {!hadir && kerja.bisaAtur && <Button variant="putih" onClick={() => kerja.jalankan(k, layanan.batalkanKerjaan(kerja.cabang, k.id, { alasan: 'Nggak datang', uang_kembali: null }), `${k.pelanggan} dicatat nggak datang`)}>Nggak datang</Button>}
    </div>
  );
}
const SIAP = 'Siap dijemput';
/** Yang dititip dikabarin dulu kalau udah siap, baru dibayar dan diserahin waktu dijemput. */
function Beres({ k, kerja, besar }: { k: Kerjaan; kerja: Kerja; besar?: boolean }) {
  const ukuran = besar ? 'lg' : 'default';
  if (k.alur === 'J5' && !k.centang?.includes(SIAP)) return <Button size={ukuran} onClick={() => kerja.catat(k, { centang: [...(k.centang ?? []), SIAP] }, `${k.pelanggan} siap dijemput`)}>{SIAP}</Button>;
  const sisa = sisaBayar(k);
  return <Button size={ukuran} onClick={() => selesai(k, kerja)}>{k.alur === 'J5' ? 'Dijemput' : besar ? 'Selesai dilayani' : 'Selesai'}{sisa ? `, ${rupiah(sisa)}` : ''}</Button>;
}
const selesai = (k: Kerjaan, kerja: Kerja) => (sisaBayar(k) && kerja.bisaTerimaUang ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Selesai' }) : void kerja.majukan(k, 'Selesai', `${k.pelanggan} beres`));

/* Kalender harian: satu kolom untuk tiap petugas atau tempat. Jam kosong ditekan untuk mencatat. */
function Kalender({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis, aktif, cabang } = useRuang();
  const kini = useKini();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [hari, aturHari] = useState(() => awalHari(Date.now()));
  const [tambah, aturTambah] = useState<{ mulai: string; petugas?: string | null; ruangan?: string } | null>(null);
  const wadah = useRef<HTMLDivElement>(null);
  const perTempat = aktif('ruangan') && !aktif('petugas');
  const pakai = isi.filter((k) => !k.dibatalkan && k.mulai);
  const hariIni = pakai.filter((k) => +new Date(k.mulai!) >= hari && +new Date(k.mulai!) < awalHari(hari, 1));
  const dimana = (k: Kerjaan) => (perTempat ? k.rincian.ruangan : k.petugas) ?? null;
  const nama = [...new Set([...(perTempat ? khas(bisnis.subkategori).tempat : (orang.data ?? []).filter((n) => pakai.some((k) => k.petugas === n) || aktif('petugas'))), ...hariIni.flatMap((k) => dimana(k) ?? [])])];
  const kolom: (string | null)[] = [...nama, ...(!nama.length || hariIni.some((k) => !dimana(k)) ? [null] : [])];
  /* Setengah jam yang kena tarif ramai diberi warna, supaya kelihatan sebelum dipesan. */
  const ramai = Array.from({ length: (TUTUP - BUKA) * 2 }, (_, s) => { const m = hari + (BUKA + s / 2) * JAM; return tambahanRamai(100000, bisnis.jam_ramai, new Date(m).toISOString(), new Date(m + JAM / 2).toISOString()) > 0; });
  const sekarang = kini >= hari && kini < awalHari(hari, 1) ? (kini - hari) / JAM - BUKA : null;
  /* Langsung ke jam sekarang, supaya tidak perlu menggulir dari pagi. */
  useEffect(() => { wadah.current?.scrollTo({ top: Math.max((jamKe() - BUKA - 1) * TINGGI, 0) }); }, []);
  const tekan = (k: string | null, jam: number) => { const mulai = new Date(hari + (BUKA + jam) * JAM); aturTambah({ mulai: mulai.toISOString(), ...(perTempat ? { ruangan: k ?? undefined } : { petugas: k }) }); };
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Tanggal" className="-mx-4 flex min-w-0 flex-1 basis-full gap-2 overflow-x-auto px-4 py-1 sm:basis-0 [scrollbar-width:none] sm:mx-0 sm:px-0">{Array.from({ length: 10 }, (_, n) => awalHari(kini, n - 1)).map((h) => { const ada = pakai.filter((k) => +new Date(k.mulai!) >= h && +new Date(k.mulai!) < awalHari(h, 1)).length; return <button key={h} type="button" aria-pressed={h === hari} onClick={() => aturHari(h)} className="grid min-w-[68px] shrink-0 justify-items-center rounded-3xl bg-white px-3 py-2.5 transition-[background-color,color,scale] active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white"><span className="text-base">{h === awalHari(kini) ? 'Hari ini' : formatHari(h)}</span><b className="text-2xl leading-none font-extrabold tabular-nums">{tanggalKe(h)}</b><span className="pt-1 text-[0.8125rem]">{ada ? `${ada} orang` : 'kosong'}</span></button>; })}</div>
        {kerja.bisaAtur && <Button className="min-h-[52px] max-sm:w-full" onClick={() => aturTambah({ mulai: new Date(Math.max(hari + 9 * JAM, Math.ceil(kini / (JAM / 2)) * (JAM / 2))).toISOString() })}><PlusIcon />Catat jadwal</Button>}
      </div>
      {ramai.some(Boolean) && <p className="flex items-center gap-2 px-2 pb-3 text-base"><span className="size-4 rounded-md bg-krem" aria-hidden />Jam ramai, harganya nambah sendiri</p>}
      <div ref={wadah} className="relative max-h-[calc(100dvh-230px)] min-h-[420px] overflow-auto overscroll-contain rounded-[2rem] bg-white" tabIndex={0} role="region" aria-label="Kalender">
        <div style={{ minWidth: 64 + kolom.length * 150 }}>
          <div className="sticky top-0 z-20 flex bg-white pl-16">{kolom.map((k) => <b key={k ?? '-'} className="min-w-0 flex-1 truncate border-b-2 border-abu px-3 py-4 text-center text-lg">{k ?? (nama.length ? 'Belum ada petugas' : 'Semua jadwal')}</b>)}</div>
          <div className="relative flex pl-16" style={{ height: (TUTUP - BUKA) * TINGGI }}>
            {Array.from({ length: TUTUP - BUKA }, (_, j) => <div key={j} className="pointer-events-none absolute inset-x-0 border-b-2 border-abu" style={{ top: j * TINGGI, height: TINGGI }}><span className="block px-3 pt-1.5 text-base text-sekunder tabular-nums">{String(BUKA + j).padStart(2, '0')}.00</span></div>)}
            {kolom.map((k, i) => (
              <div key={k ?? '-'} className="relative min-w-0 flex-1 border-l-2 border-abu">
                {ramai.map((r, s) => r && <span key={s} aria-hidden className="pointer-events-none absolute inset-x-0 bg-krem/60" style={{ top: s * TINGGI / 2, height: TINGGI / 2 }} />)}
                {kerja.bisaAtur && Array.from({ length: (TUTUP - BUKA) * 2 }, (_, s) => { const lewat = hari + (BUKA + s / 2 + 0.5) * JAM < kini; return !lewat && <button key={s} type="button" aria-label={`Catat jam ${formatJam(new Date(hari + (BUKA + s / 2) * JAM).toISOString())}${k ? `, ${k}` : ''}`} onClick={() => tekan(k, s / 2)} className="group absolute inset-x-1 grid place-items-center rounded-xl transition-colors hover:bg-abu" style={{ top: s * TINGGI / 2 + 1, height: TINGGI / 2 - 2 }}><PlusIcon className="size-5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden /></button>; })}
                {jejer(hariIni.filter((x) => dimana(x) === k)).map(({ k: x, jalur, dari }) => {
                  const a = (+new Date(x.mulai!) - hari) / JAM - BUKA;
                  const p = Math.max((+new Date(x.tenggat ?? x.mulai!) - +new Date(x.mulai!)) / JAM, 0.5);
                  const beres = x.tahap === 'Selesai';
                  return <button key={x.id} type="button" onClick={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} className={cn('absolute z-10 animate-lompat overflow-hidden rounded-2xl px-3 py-1.5 text-left leading-tight transition-[scale] active:scale-97', x.tahap === 'Hadir' && !berpaket(x) ? 'bg-hijau text-white' : beres ? 'bg-abu text-sekunder' : ALAS[i % ALAS.length])} style={{ left: `calc(${(jalur / dari) * 100}% + 4px)`, width: `calc(${100 / dari}% - 8px)`, top: Math.max(a, 0) * TINGGI + 2, height: Math.max(p * TINGGI - 4, 32) }}><b className="block truncate">{x.pelanggan}</b>{p > 0.5 && <span className="block truncate text-base">{formatJam(x.mulai!)}, {x.judul}</span>}</button>;
                })}
              </div>
            ))}
            {sekarang !== null && sekarang > 0 && sekarang < TUTUP - BUKA && <div className="pointer-events-none absolute right-0 left-14 z-[5] h-0.5 bg-bahaya" style={{ top: sekarang * TINGGI }}><span className="absolute -top-1.5 -left-1 size-3.5 rounded-full bg-bahaya" /></div>}
          </div>
        </div>
      </div>
      <PanelTambah kerja={kerja} buka={!!tambah} onBuka={() => aturTambah(null)} judul="Jadwal baru" ket="Kalau jamnya bentrok, kami kasih tahu." mula={tambah ? { mulai: tambah.mulai, petugas: tambah.petugas, rincian: tambah.ruangan ? { ruangan: tambah.ruangan } : undefined } : undefined} sesudah={(k) => { void kerja.majukan(k, 'Konfirmasi', `${k.pelanggan} masuk jadwal`); }} />
    </>
  );
}

/* Antrean: yang lagi dilayani di atas, lalu siapa berikutnya. */
function Antrean({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang, bisnis, aktif } = useRuang();
  const kini = useKini();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [datang, aturDatang] = useState(false);
  const [panggil, aturPanggil] = useState<Kerjaan | null>(null);
  const besok = awalHari(kini, 1);
  const jalan = kerja.aktif(isi);
  const dilayani = jalan.filter((k) => k.tahap === 'Hadir' && !berpaket(k));
  const nunggu = jalan.filter((k) => (k.tahap !== 'Hadir' || berpaket(k)) && k.mulai && +new Date(k.mulai) < besok).sort((a, b) => Number(!!b.rincian.antrean) - Number(!!a.rincian.antrean) || a.mulai!.localeCompare(b.mulai!) || (Number(a.rincian.antrean) || 0) - (Number(b.rincian.antrean) || 0));
  const langsung = nunggu.filter((k) => k.rincian.antrean);
  const janji = nunggu.filter((k) => !k.rincian.antrean).sort((a, b) => a.mulai!.localeCompare(b.mulai!));
  const nomor = Math.max(0, ...isi.filter((k) => k.mulai && +new Date(k.mulai) >= awalHari(kini)).map((k) => Number(k.rincian.antrean) || 0)) + 1;
  const cara = alurCabang(bisnis, cabang);
  const bisaLangsung = (cara.length ? cara.some((a) => a.langsung) : aktif('antrean')) || langsung.length > 0;
  const berikut = langsung[0] ?? janji[0];
  const kosong = (orang.data ?? []).filter((n) => !dilayani.some((k) => k.petugas === n));
  async function mulai(k: Kerjaan, petugas: string | null) {
    const durasi = Math.max(+new Date(k.tenggat ?? kini) - +new Date(k.mulai ?? kini), 15 * 60000);
    const h = await layanan.ubahKerjaan(cabang, k.id, { judul: k.judul, pelanggan: k.pelanggan ?? '', total: String(hargaKerja(k)), petugas, mulai: new Date().toISOString(), tenggat: new Date(Date.now() + durasi).toISOString(), rincian: k.rincian, barang: await barangLama(cabang, k), diskon: k.diskon ?? null });
    if (!h.ok) { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    aturPanggil(null);
    await kerja.majukan(h.data, 'Hadir', `${k.pelanggan} dipanggil`);
  }
  return (
    <>
      <div className="mb-6 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="flex min-h-[230px] flex-col justify-between rounded-[2rem] bg-hijau p-7 text-white sm:p-9">
          <p className="text-lg">Berikutnya</p>
          {berikut ? <div><b className="block text-[clamp(2.75rem,7vw,5rem)] leading-none font-extrabold tracking-[-0.055em]">{berikut.rincian.antrean ? `Nomor ${berikut.rincian.antrean}` : formatJam(berikut.mulai!)}</b><p className="pt-2 text-xl">{berikut.pelanggan}, {berikut.judul}</p>{kerja.bisaGerak && <Button size="lg" variant="terang" className="mt-5" disabled={!!kerja.sibuk} onClick={() => (berpaket(berikut) ? kerja.aturBuka({ id: berikut.id, mode: 'lihat' }) : kerja.bisaAtur && orang.data?.length ? aturPanggil(berikut) : void kerja.majukan(berikut, 'Hadir', `${berikut.pelanggan} dipanggil`))}>Panggil</Button>}</div> : <b className="text-4xl leading-tight font-extrabold tracking-[-0.045em]">Nggak ada yang nunggu</b>}
        </section>
        <section className="rounded-[2rem] bg-white p-6"><h2 className="pb-3 text-xl font-extrabold tracking-[-0.03em]">Lagi dilayani</h2>
          {dilayani.length ? <ul className="grid gap-2">{dilayani.map((k) => <li key={k.id} className="flex animate-samping flex-wrap items-center gap-3 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-[11rem] flex-1"><b className="block text-lg leading-tight">{k.pelanggan}</b><span className="text-base text-sekunder">{k.petugas ? `Sama ${k.petugas}, ` : ''}{lama(kini - +new Date(k.jejak?.Hadir ?? k.mulai!))}</span></span>{kerja.bisaGerak && <Button onClick={() => selesai(k, kerja)}>{sisaBayar(k) ? `Selesai, ${rupiah(sisaBayar(k))}` : 'Selesai'}</Button>}</li>)}</ul> : <p className="text-sekunder">Belum ada.</p>}
          {kosong.length > 0 && aktif('petugas') && <p className="pt-4">Lagi kosong: <b>{kosong.join(', ')}</b></p>}
        </section>
      </div>
      <div className={cn('grid items-start gap-6', bisaLangsung && 'lg:grid-cols-2')}>
        {bisaLangsung && <section><div className="flex flex-wrap items-start justify-between gap-x-3 pb-2"><JudulBagian jumlah={langsung.length}>Tanpa janji</JudulBagian>{kerja.bisaAtur && <Button size="sm" onClick={() => aturDatang(true)}><PlusIcon />Ambil nomor</Button>}</div>
          {langsung.length ? <ol className="grid gap-2.5">{langsung.map((k, n) => <Orang key={k.id} k={k} n={n} depan={k.rincian.antrean!} ket={`Nunggu ${lama(kini - +new Date(k.mulai!))}`} kerja={kerja} />)}</ol> : <Sepi>Belum ada yang datang tanpa janji.</Sepi>}
        </section>}
        <section><JudulBagian jumlah={janji.length}>Udah janjian hari ini</JudulBagian>
          {janji.length ? <ol className="grid gap-2.5">{janji.map((k, n) => <Orang key={k.id} k={k} n={n} depan={formatJam(k.mulai!)} ket={k.petugas ? `Sama ${k.petugas}` : 'Belum ada petugas'} telat={+new Date(k.mulai!) < kini} kerja={kerja} />)}</ol> : <Sepi>Nggak ada janji lagi hari ini.</Sepi>}
        </section>
      </div>
      <Panel buka={datang} onBuka={aturDatang} tengah judul={`Nomor ${nomor}`} ket="Buat yang datang tanpa janji."><AmbilNomor nomor={nomor} onBeres={(k) => { aturDatang(false); kerja.taruh(k); void kerja.majukan(k, 'Konfirmasi', `Nomor ${nomor} buat ${k.pelanggan}`); }} /></Panel>
      <Panel buka={!!panggil} onBuka={() => aturPanggil(null)} tengah judul={`Panggil ${panggil?.pelanggan ?? ''}`} ket="Siapa yang ngelayanin?">
        {panggil && <div className="grid gap-2">{(orang.data ?? []).map((n) => <Button key={n} size="lg" variant={kosong.includes(n) ? 'secondary' : 'ghost'} disabled={!kosong.includes(n)} onClick={() => mulai(panggil, n)}>{n}{kosong.includes(n) ? '' : ', lagi melayani'}</Button>)}<Button size="lg" variant="ghost" onClick={() => mulai(panggil, null)}>Siapa aja</Button></div>}
      </Panel>
    </>
  );
}
async function barangLama(cabang: string, k: Kerjaan) {
  const h = await layanan.barang(cabang, '');
  return h.ok ? kirimPilih(dariNota(k.barang, h.data.isi.filter((x) => !x.arsip)), h.data.isi) : [];
}
const Orang = ({ k, n, depan, ket, telat, kerja }: { k: Kerjaan; n: number; depan: string; ket: string; telat?: boolean; kerja: Kerja }) => (
  <li className="animate-samping" style={urut(n)}><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="flex w-full items-center gap-4 rounded-[1.75rem] bg-white p-3.5 text-left transition-[scale] active:scale-[0.985]"><b className="grid h-16 min-w-16 shrink-0 place-items-center rounded-2xl bg-krem px-3 text-xl font-extrabold tabular-nums">{depan}</b><span className="min-w-0 flex-1"><b className="block text-lg leading-snug">{k.pelanggan}</b><span className="block truncate text-base text-sekunder">{k.judul}</span>{!telat && <span className="block text-base text-sekunder sm:hidden">{ket}</span>}</span>{telat ? <Lencana nada="penting">Lewat jamnya</Lencana> : <span className="text-right text-base text-sekunder max-sm:hidden">{ket}</span>}</button></li>
);
function AmbilNomor({ nomor, onBeres }: { nomor: number; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kini = useKini();
  const jasa = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  return (
    <Formulir tombol="Masukin antrean" onBeres={onBeres} kirim={(d) => { const b = jasa.find((x) => x.id === d('layanan')); const kini = Date.now(); return layanan.tambahKerjaan(cabang, 'jadwal', { judul: '', pelanggan: d('pelanggan'), total: '', dibayar: '0', mulai: new Date(kini).toISOString(), tenggat: new Date(kini + 30 * 60000).toISOString(), barang: b ? [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1' }] : [], rincian: { antrean: String(nomor) } }); }}>
      {(salah) => <><Isian label="Namanya siapa?" name="pelanggan" maxLength={80} autoComplete="off" salah={salah.pelanggan} /><IsianPilih label="Mau apa?" name="layanan" defaultValue="" salah={salah.judul ?? salah.barang}><option value="" disabled>Pilih layanan</option>{jasa.map((b) => <option key={b.id} value={b.id}>{b.nama}, {rupiah(Number(hargaBerlaku(b, b.satuan[0]!, '1', { bertingkat: false, ramai: { aturan: bisnis.jam_ramai, mulai: new Date(kini).toISOString(), tenggat: new Date(kini + JAM / 2).toISOString() } }).harga))}</option>)}</IsianPilih></>}
    </Formulir>
  );
}
