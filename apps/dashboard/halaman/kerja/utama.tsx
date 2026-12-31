'use client';
import { berpaket } from '@bantu/data/alur';
import { areaCabang, denahMeja, nomorMeja, semuaMeja } from '@bantu/data/meja';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRightIcon } from 'lucide-react';
import { Batang } from '@bantu/ui/components/daftar';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { alurModul } from '@bantu/data/peta';
import { urut } from '@bantu/ui/lib/urut';
import { angkaBiasa } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import type { Kerjaan } from '@bantu/data/tipe';
import { awalHari } from '@bantu/data/waktu';
import { formatJam, kapan } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import { JAM, lama, sisaBayar, useKerja, useKini } from './dasar';
import { jatuhTempo } from './grosir';
import { keadaan } from './lantai';
import { bisaBikin } from './produksi';
import { terminKini } from './proyek';
import { Plat } from './servis';

const HARI = 24 * JAM;
type Isi = { semua: Kerjaan[]; jalan: Kerjaan[]; kini: number };

/** Blok utama beranda. Tiap usaha membuka hal yang paling dulu ditanya pemiliknya. */
const BLOK: Record<string, [string, (p: Isi) => ReactNode]> = {
  fnb: ['dapur', Meja], work: ['pekerjaan', Cucian], booking: ['jadwal', Janji], repair: ['servis', Bengkel], rental: ['sewa', KeluarMasuk],
  wholesale: ['pesanan', Umur], production: ['produksi', Bahan], project: ['proyek', Tenggat], digital: ['pesanan', Diproses],
};
/** Kafe tanpa meja nggak punya denah buat ditampilkan, jadi berandanya memakai kartu uang masuk. */
const punyaBlok = (pola: string, aktif: (k: string) => boolean) => (pola === 'fnb' && !aktif('meja') ? null : BLOK[pola]?.[0] ?? null);

/** Menu kerja yang dibuka di kartu utama, atau null kalau belum ada isinya. Kartu setinggi itu nggak pernah dibiarkan kosong. */
export function useBlok() {
  const { bisnis, cabang, aktif, hak } = useRuang();
  const modul = punyaBlok(bisnis.pola, aktif), buka = modul && hak(modul) ? modul : null;
  const dari = useAmbil(`blok|${buka}|${cabang}`, async () => {
    if (!buka) return { ok: true as const, data: false };
    const h = await layanan.kerjaan(cabang, buka), akhir = alurModul(bisnis.pola, buka)?.at(-1);
    if (!h.ok) return h;
    if (h.data.isi.some((k) => !k.dibatalkan && k.tahap !== akhir)) return { ok: true as const, data: true };
    if (bisnis.pola !== 'production') return { ok: true as const, data: false };
    const b = await layanan.barang(cabang, '');
    return { ok: true as const, data: b.ok && b.data.isi.some((x) => !x.arsip && x.resep.length > 0) };
  });
  return { siap: dari.data !== null || !!dari.galat, blok: dari.data ? buka : null };
}

export default function Utama() {
  const { bisnis, cabangId, cabang } = useRuang();
  const [modul, Blok] = BLOK[bisnis.pola]!;
  const kerja = useKerja(modul);
  const kini = useKini();
  const semua = (kerja.dari.data?.isi ?? []).filter((k) => !k.dibatalkan);
  return (
    <section className={cn('flex min-h-[340px] animate-naik flex-col rounded-[2rem] p-6 sm:p-9 xl:col-span-2 xl:row-span-2', temaPola(bisnis.pola, bisnis.subkategori).alas)} aria-busy={!kerja.dari.data}>
      {kerja.dari.data ? <Blok semua={semua} jalan={kerja.aktif(semua)} kini={kini} /> : <p>{kerja.dari.galat ? kerja.dari.galat.pesan : 'Lagi dibuka'}</p>}
      {!cabangId && bisnis.cabang.length > 1 && <p className="pt-4 text-base">Ini di {bisnis.cabang.find((c) => c.id === cabang)?.nama}. Ganti cabang di atas buat lihat yang lain.</p>}
    </section>
  );
}
const Judul = ({ angka, children }: { angka: ReactNode; children: ReactNode }) => <h2 className="pb-6"><b className="block text-[clamp(2.75rem,6vw,4.75rem)] leading-none font-extrabold tracking-[-0.055em] tabular-nums">{angka}</b><span className="block pt-1.5 text-xl">{children}</span></h2>;
const Buka = ({ ke, children }: { ke: string; children: ReactNode }) => <Link href={ke} className="mt-auto flex min-h-12 w-fit items-center gap-1 pt-5 text-lg font-extrabold underline-offset-4 hover:underline">{children}<ChevronRightIcon className="size-5" aria-hidden /></Link>;

function Meja({ jalan }: Isi) {
  const { bisnis, cabang } = useRuang();
  const siap = jalan.filter((k) => k.tahap === 'Siap disajikan').length;
  const bayar = jalan.filter((k) => k.tahap === 'Serahkan' && sisaBayar(k)).reduce((a, k) => a + sisaBayar(k), 0);
  const isi = new Map<number, Kerjaan[]>();
  for (const k of jalan) { const n = nomorMeja(k); if (n) isi.set(n, [...(isi.get(n) ?? []), k]); }
  const meja = semuaMeja(denahMeja(areaCabang(bisnis, cabang), isi.keys()));
  const ket = [siap && `${siap} pesanan siap diantar`, bayar && `${rupiah(bayar)} belum dibayar`].filter(Boolean).join(', ') || 'Dapur lagi santai';
  return (
    <><Judul angka={`${isi.size} dari ${meja.length}`}>meja keisi. {ket}</Judul>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] gap-2">{meja.map((n, i) => { const k = (isi.get(n) ?? []).toSorted((a, b) => keadaan(b).urutan - keadaan(a).urutan)[0]; return <li key={n} style={urut(i)} className={cn('grid aspect-square animate-lompat place-items-center rounded-2xl text-xl font-extrabold tabular-nums', k ? k.tahap === 'Siap disajikan' ? 'bg-terang' : 'bg-hijau text-white' : 'bg-white')}><span aria-label={`Meja ${n}, ${k ? keadaan(k).teks : 'kosong'}`} role="img">{n}</span></li>; })}</ul>
      <Buka ke="/kasir">Buka denah meja</Buka></>
  );
}

function Cucian({ jalan, kini }: Isi) {
  const { bisnis } = useRuang();
  const langkah = khas(bisnis.subkategori).langkah;
  const belum = jalan.filter((k) => k.tahap !== 'Siap diambil');
  const hariIni = belum.filter((k) => k.tenggat && +new Date(k.tenggat) < awalHari(kini, 1));
  const telat = hariIni.filter((k) => +new Date(k.tenggat!) < kini).length;
  const di = (k: Kerjaan) => (k.tahap === 'Periksa' ? 'Cek akhir' : k.tahap === 'Kerjakan' ? langkah.find((l) => !k.centang?.includes(l)) ?? 'Cek akhir' : 'Antre');
  const rak = [...['Antre', ...langkah, 'Cek akhir'].map((r) => [r, belum.filter((k) => di(k) === r).length] as const), ['Siap diambil', jalan.length - belum.length] as const];
  const puncak = Math.max(...rak.map((r) => r[1]), 1);
  return (
    <><Judul angka={hariIni.length}>harus selesai hari ini{telat ? `, ${telat} udah telat` : ''}</Judul>
      <ol className="grid gap-2">{rak.map(([r, n], i) => <li key={r} className="flex items-center gap-3"><span className="w-28 shrink-0">{r}</span><span className="h-9 flex-1 overflow-hidden rounded-xl bg-white/55"><span className={cn('block h-full origin-left animate-panjang rounded-xl', r === 'Siap diambil' ? 'bg-terang' : 'bg-hijau')} style={{ ...urut(i), width: `${(n / puncak) * 100}%` }} /></span><b className="w-7 text-right text-xl tabular-nums">{n}</b></li>)}</ol>
      <Buka ke="/pekerjaan?bagian=proses">Lihat rak pengerjaan</Buka></>
  );
}

function Janji({ semua, kini }: Isi) {
  const hari = semua.filter((k) => !k.kelas_id && k.mulai && +new Date(k.mulai) >= awalHari(kini) && +new Date(k.mulai) < awalHari(kini, 1)).sort((a, b) => a.mulai!.localeCompare(b.mulai!));
  const nanti = hari.filter((k) => k.tahap !== 'Selesai' && (k.tahap !== 'Hadir' || berpaket(k)));
  const berikut = nanti.find((k) => +new Date(k.mulai!) >= kini) ?? nanti[0];
  const [a, z] = [8, 21];
  const letak = (w: string) => Math.min(Math.max(((+new Date(w) - awalHari(kini)) / JAM - a) / (z - a), 0), 1) * 100;
  return (
    <>{berikut ? <Judul angka={formatJam(berikut.mulai!)}>berikutnya {berikut.pelanggan}, {berikut.judul}</Judul> : <Judul angka="Kosong">nggak ada janji lagi hari ini</Judul>}
      <div className="relative h-24 rounded-3xl bg-white" role="img" aria-label={`${hari.length} janji hari ini`}>
        <div className="absolute inset-x-4 inset-y-3">{hari.map((k, i) => <span key={k.id} className={cn('absolute h-8 animate-lompat rounded-lg', k.tahap === 'Selesai' ? 'bg-garis' : k.tahap === 'Hadir' && !berpaket(k) ? 'bg-terang' : 'bg-hijau')} style={{ ...urut(i), left: `${letak(k.mulai!)}%`, width: `max(${letak(k.tenggat ?? k.mulai!) - letak(k.mulai!)}%, 8px)`, top: i % 2 ? 40 : 0 }} />)}<span className="absolute -inset-y-1 w-0.5 bg-bahaya" style={{ left: `${letak(new Date(kini).toISOString())}%` }} /></div>
      </div>
      <p className="flex justify-between px-4 pt-2 text-base tabular-nums"><span>08.00</span><span>14.30</span><span>21.00</span></p>
      <p className="pt-4">{hari.filter((k) => k.tahap === 'Selesai').length} udah beres, {nanti.length} masih nunggu.</p><Buka ke="/jadwal?bagian=antrean">Panggil yang berikutnya</Buka></>
  );
}

function Bengkel({ jalan }: Isi) {
  const bagi: [string, Kerjaan[]][] = [['Nunggu kata pelanggan', jalan.filter((k) => k.tahap === 'Ajukan biaya')], ['Perlu diperiksa', jalan.filter((k) => ['Terima', 'Periksa'].includes(k.tahap))], ['Lagi dikerjain', jalan.filter((k) => ['Disetujui', 'Perbaiki', 'Uji'].includes(k.tahap))]];
  return (
    <><Judul angka={jalan.length}>masih ada di tempatmu</Judul>
      <dl className="grid gap-5">{bagi.map(([t, k]) => <div key={t}><dt className="pb-2 font-bold">{t}</dt><dd className="flex flex-wrap gap-2">{k.length ? k.map((x, n) => <span key={x.id} className="max-w-full animate-lompat" style={urut(n)}><Plat k={x} /></span>) : <span className="opacity-75">Nggak ada</span>}</dd></div>)}</dl>
      <Buka ke="/servis">Buka papan servis</Buka></>
  );
}

function KeluarMasuk({ jalan, kini }: Isi) {
  const besok = awalHari(kini, 1);
  const keluar = jalan.filter((k) => ['Cek ketersediaan', 'Reservasi', 'Serah keluar'].includes(k.tahap) && k.mulai && +new Date(k.mulai) < besok);
  const balik = jalan.filter((k) => ['Dipakai', 'Dikembalikan'].includes(k.tahap) && k.tenggat && +new Date(k.tenggat) < besok);
  return (
    <div className="grid flex-1 gap-4 sm:grid-cols-2">{([['Diambil hari ini', keluar, 'mulai', '/sewa?bagian=keluar', 'Siapin barangnya'], ['Balik hari ini', balik, 'tenggat', '/sewa?bagian=kembali', 'Terima yang balik']] as const).map(([t, isi, w, ke, teks]) => (
      <div key={t} className="flex flex-col rounded-[1.75rem] bg-white p-6"><p className="text-lg">{t}</p><b className="pb-3 text-6xl leading-none font-extrabold tracking-[-0.055em] tabular-nums">{isi.length}</b>
        <ul className="grid gap-2">{isi.slice(0, 4).map((k) => { const telat = w === 'tenggat' && +new Date(k.tenggat!) < kini; return <li key={k.id} className="leading-snug"><b className="block">{k.barang.map((b) => b.nama).join(', ') || k.judul}</b><span className={cn('text-base', telat ? 'font-bold text-bahaya' : 'text-sekunder')}>{k.pelanggan}, {telat ? `telat ${lama(kini - +new Date(k.tenggat!))}` : kapan(k[w]!)}</span></li>; })}</ul><Buka ke={ke}>{teks}</Buka></div>
    ))}</div>
  );
}

function Umur({ jalan, kini }: Isi) {
  const nota = jalan.filter((k) => ['Terima', 'Tagih'].includes(k.tahap));
  const jml = (f: (w: number) => boolean) => nota.filter((k) => f(jatuhTempo(k))).reduce((a, k) => a + sisaBayar(k), 0);
  const bagi = [['Lewat jatuh tempo', jml((w) => w < kini), 'bg-bahaya'], ['Minggu ini', jml((w) => w >= kini && w < kini + 7 * HARI), 'bg-hijau'], ['Nanti', jml((w) => w >= kini + 7 * HARI), 'bg-terang']] as const;
  const total = bagi.reduce((a, b) => a + b[1], 0);
  const muat = jalan.filter((k) => ['Pesan', 'Periksa batas kredit', 'Alokasikan stok'].includes(k.tahap)).length;
  return (
    <><Judul angka={rupiah(total)}>masih di tangan toko langganan</Judul>
      {total > 0 && <div aria-hidden className="flex h-12 gap-0.5 overflow-hidden rounded-2xl">{bagi.map(([t, n, w]) => n > 0 && <span key={t} className={cn('origin-left animate-panjang', w)} style={{ flexGrow: n }} />)}</div>}
      <dl className="grid gap-3 pt-5 sm:grid-cols-3">{bagi.map(([t, n, w]) => <div key={t}><dt className="flex items-center gap-2"><span aria-hidden className={cn('size-3.5 rounded', w)} />{t}</dt><dd className="text-xl font-extrabold tabular-nums">{rupiah(n)}</dd></div>)}</dl>
      <p className="pt-5">{muat ? <><b>{muat} pesanan</b> belum berangkat, {jalan.filter((k) => k.tahap === 'Kirim').length} lagi di jalan.</> : 'Semua pesanan udah berangkat.'}</p>
      <div className="mt-auto flex flex-wrap gap-x-8"><Buka ke="/pesanan?bagian=tagihan">Tagih sekarang</Buka><Buka ke="/pesanan">Lihat pengiriman</Buka></div></>
  );
}

function Bahan({ jalan }: Isi) {
  const { cabang } = useRuang();
  const barang = useAmbil(`bahan|${cabang}`, () => layanan.barang(cabang, ''));
  const semua = (barang.data?.isi ?? []).filter((b) => !b.arsip);
  const jadi = semua.filter((b) => b.resep.length).map((b) => ({ b, bisa: bisaBikin(b, semua) ?? 0 })).sort((a, b) => a.bisa - b.bisa).slice(0, 5);
  const proses = jalan.filter((k) => ['Keluarkan bahan', 'Proses', 'Periksa hasil'].includes(k.tahap));
  const puncak = Math.max(...jadi.map((x) => x.bisa), 1);
  return (
    <><Judul angka={proses.length}>{proses.length ? `lagi dibikin: ${proses.map((k) => k.judul).join(', ')}` : 'yang lagi dibikin'}</Judul>
      <p className="pb-3 font-bold">Bahan yang ada cukup buat</p>
      {jadi.length ? <ul className="grid gap-3.5">{jadi.map(({ b, bisa }, n) => <li key={b.id}><p className="flex justify-between gap-3 pb-1.5"><span>{b.nama}</span><b className={cn('tabular-nums', !bisa && 'text-bahaya')}>{bisa ? `${angkaBiasa(String(bisa))} ${b.satuan_dasar}` : 'Bahannya habis'}</b></p><Batang bagian={bisa / puncak} n={n} /></li>)}</ul> : <p>Isi resepnya dulu, nanti kelihatan bisa bikin berapa.</p>}
      <Buka ke="/produksi">Bikin sekarang</Buka></>
  );
}

function Tenggat({ jalan, kini }: Isi) {
  const kerja = jalan.filter((k) => !['Permintaan', 'Penawaran'].includes(k.tahap));
  const urutan = kerja.filter((k) => k.tenggat && ['Disepakati', 'Kerjakan', 'Tinjau'].includes(k.tahap)).sort((a, b) => a.tenggat!.localeCompare(b.tenggat!)).slice(0, 5);
  const tagih = kerja.flatMap((k) => { const t = terminKini(k).find((x) => x.kurang > 0); return t && Number(k.total) ? [{ k, t }] : []; });
  return (
    <>{urutan[0] ? <Judul angka={+new Date(urutan[0].tenggat!) < kini ? `Lewat ${lama(kini - +new Date(urutan[0].tenggat!))}` : `${lama(+new Date(urutan[0].tenggat!) - kini)} lagi`}>{urutan[0].judul} buat {urutan[0].pelanggan}</Judul> : <Judul angka="Lega">nggak ada tenggat yang dekat</Judul>}
      <div className="grid gap-4 sm:grid-cols-2"><div className="rounded-3xl bg-white p-5"><p className="pb-2 font-bold">Habis itu</p>{urutan.length > 1 ? <ul className="grid gap-2">{urutan.slice(1).map((k) => <li key={k.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{k.judul}</span><b className="shrink-0">{+new Date(k.tenggat!) < kini ? 'Lewat' : lama(+new Date(k.tenggat!) - kini)}</b></li>)}</ul> : <p className="text-sekunder">Belum ada</p>}</div>
        <div className="rounded-3xl bg-white p-5"><p className="pb-2 font-bold">Bayaran berikutnya</p>{tagih.length ? <ul className="grid gap-2">{tagih.slice(0, 4).map(({ k, t }) => <li key={k.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{t.nama}, {k.pelanggan}</span><b className="shrink-0 tabular-nums">{rupiah(t.kurang)}</b></li>)}</ul> : <p className="text-sekunder">Semua lunas</p>}</div></div>
      <Buka ke="/proyek?bagian=tugas">Lihat tugas</Buka></>
  );
}

function Diproses({ jalan, kini }: Isi) {
  const isi = jalan.filter((k) => ['Proses', 'Cek hasil'].includes(k.tahap)).sort((a, b) => (a.dibuat ?? '').localeCompare(b.dibuat ?? ''));
  return (
    <><Judul angka={isi.length}>{isi.length ? 'uangnya udah diterima, isinya belum pasti masuk' : 'yang nunggu. Semua udah masuk'}</Judul>
      <ul className="grid gap-2">{isi.slice(0, 5).map((k, n) => <li key={k.id} className="flex animate-samping items-center justify-between gap-4 rounded-3xl bg-white px-5 py-3.5" style={urut(n)}><span className="min-w-0"><b className="block truncate">{k.barang[0]?.nama ?? k.judul}</b><span className="text-base text-sekunder">{k.pelanggan}</span></span><b className="shrink-0 tabular-nums">{lama(kini - +new Date(k.jejak?.Proses ?? k.dibuat ?? kini))}</b></li>)}</ul>
      <div className="mt-auto flex flex-wrap gap-x-8"><Buka ke="/pesanan">Isi pulsa atau token</Buka>{isi.length > 0 && <Buka ke="/pesanan?bagian=diproses">Cek hasilnya</Buka>}</div></>
  );
}
