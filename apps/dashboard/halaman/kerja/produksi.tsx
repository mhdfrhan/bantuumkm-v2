'use client';
import { useState } from 'react';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Batang, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { biayaBikin, takaran } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import type { Barang, Kerjaan } from '@bantu/data/tipe';
import { desimal, Formulir, kapan } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { gambarBarang } from '@/komponen/tema';
import { bacaKhas, IsianKhas } from '../papan';
import { JudulBagian, PanelKerja, Sepi, useKerja, type Kerja } from './dasar';

type Butuh = { bahan: Barang; perlu: number; ada: number };
/** Bahan yang dibutuhkan dibanding stoknya, dalam seperseribu satuan. */
export const butuhBahan = (b: Barang | undefined, jumlah: number, semua: Barang[]): Butuh[] => (b ? takaran(b, Math.round(jumlah * 1000)) : []).flatMap((r) => { const bahan = semua.find((x) => x.id === r.barang_id); return bahan ? [{ bahan, perlu: r.perlu, ada: keRibu(bahan.stok ?? '0') }] : []; });
/** Paling banyak bisa bikin berapa dari bahan yang ada. null berarti resepnya belum diisi. */
export const bisaBikin = (b: Barang, semua: Barang[]) => (b.resep.length ? Math.max(Math.min(...butuhBahan(b, 1000, semua).map((x) => (x.perlu ? Math.floor(x.ada * 1000 / x.perlu) : Infinity))), 0) : null);
const jumlahnya = (k: Kerjaan) => keRibu(k.barang[0]?.jumlah ?? '0') / 1000;

export function Produksi() {
  const kerja = useKerja('produksi');
  const { cabang } = useRuang();
  const barang = useAmbil(`bahan|${cabang}`, () => layanan.barang(cabang, ''));
  const segarkan = () => barang.ulang();
  return <><Ambil dari={kerja.dari}>{({ isi }) => barang.data ? <Dapur isi={isi} semua={barang.data.isi.filter((b) => !b.arsip)} kerja={kerja} segarkan={segarkan} /> : barang.galat ? <Keadaan gambar="roti" judul="Daftar barangnya belum bisa dibaca">Minta izin lihat barang ke pemilik, ya.</Keadaan> : null}</Ambil><PanelKerja kerja={kerja} /></>;
}

function Dapur({ isi, semua, kerja, segarkan }: { isi: Kerjaan[]; semua: Barang[]; kerja: Kerja; segarkan: () => void }) {
  const [bikin, aturBikin] = useState<Barang | null>(null);
  const [hasil, aturHasil] = useState<Kerjaan | null>(null);
  const jadi = semua.filter((b) => b.jenis === 'barang' || b.jenis === 'paket');
  const jalan = kerja.aktif(isi);
  const rencana = jalan.filter((k) => ['Rencana', 'Hitung bahan'].includes(k.tahap));
  const proses = jalan.filter((k) => ['Keluarkan bahan', 'Proses', 'Periksa hasil'].includes(k.tahap));
  const selesai = isi.filter((k) => k.stok_masuk && !k.dibatalkan);
  if (!jadi.length) return <Keadaan gambar="roti" judul="Belum ada yang bisa dibikin">Isi dulu barang jadinya dan resepnya di menu Hasil.</Keadaan>;
  return (
    <>
      <JudulBagian>Mau bikin apa?</JudulBagian>
      <ul className="-mx-4 mb-8 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))] sm:px-0">{jadi.map((b, n) => { const bisa = bisaBikin(b, semua); const g = gambarBarang(b.nama); return (
        <li key={b.id} className="w-[230px] shrink-0 animate-naik snap-start sm:w-auto" style={urut(n)}><button type="button" disabled={!kerja.bisaAtur} onClick={() => aturBikin(b)} className="flex h-full w-full flex-col rounded-[2rem] bg-white p-5 text-left transition-[scale] duration-150 ease-pegas enabled:active:scale-96">
          <span className="flex w-full items-start justify-between"><Gambar nama={g ?? 'pak'} kecil className="h-20 w-auto" /><span className="text-right text-base text-sekunder">Sisa jadi<b className="block text-lg text-teks tabular-nums">{b.stok === null ? '-' : angkaBiasa(b.stok)}</b></span></span>
          <b className="pt-3 text-lg leading-tight">{b.nama}</b><span className={cn('pt-1', bisa === 0 && 'font-bold text-bahaya')}>{bisa === null ? 'Resepnya belum diisi' : bisa ? `Bahan cukup buat ${angkaBiasa(String(bisa))} ${b.satuan_dasar}` : 'Bahannya habis'}</span>
        </button></li>); })}</ul>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section><JudulBagian jumlah={rencana.length}>Rencana</JudulBagian><div className="grid gap-4">{rencana.map((k, n) => <Rencana key={k.id} k={k} n={n} semua={semua} kerja={kerja} segarkan={segarkan} />)}{!rencana.length && <Sepi>Pilih barang di atas buat bikin rencana.</Sepi>}</div></section>
        <section><JudulBagian jumlah={proses.length}>Lagi dibikin</JudulBagian><div className="grid gap-4">{proses.map((k, n) => <Adonan key={k.id} k={k} n={n} kerja={kerja} onHasil={() => aturHasil(k)} />)}{!proses.length && <Sepi>Belum ada yang jalan.</Sepi>}</div></section>
      </div>
      {selesai.length > 0 && <section className="pt-8"><JudulBagian>Udah jadi</JudulBagian><Daftar>{selesai.map((k, n) => { const rusak = Number(k.rincian.hasil_rusak ?? 0); const biaya = biayaSatuan(k, semua, rusak); return <Baris key={k.id} n={n} judul={k.judul} ket={[k.rincian.batch, k.jejak?.['Masukkan stok jadi'] && kapan(k.jejak['Masukkan stok jadi'])].filter(Boolean).join(', ')} kanan={<><b>{angkaBiasa(String(jumlahnya(k) - rusak))} bagus{rusak ? `, ${angkaBiasa(String(rusak))} rusak` : ''}</b>{biaya !== null && <span className="text-base text-sekunder">{rupiah(biaya)} per {k.barang[0]?.satuan}</span>}</>} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />; })}</Daftar></section>}
      <Panel buka={!!bikin} onBuka={() => aturBikin(null)} judul={`Bikin ${bikin?.nama ?? ''}`}>{bikin && <Bikin b={bikin} semua={semua} onBeres={(k) => { aturBikin(null); kerja.taruh(k); kabari('Masuk rencana'); }} />}</Panel>
      <Panel buka={!!hasil} onBuka={() => aturHasil(null)} tengah judul="Jadinya berapa?" ket={hasil?.judul}>{hasil && <Hasil k={hasil} semua={semua} kerja={kerja} onBeres={() => { aturHasil(null); segarkan(); }} />}</Panel>
    </>
  );
}
/** Biaya bikin dibagi yang bagus saja, jadi yang rusak ikut terhitung. null kalau modalnya tidak boleh dilihat. */
function biayaSatuan(k: Kerjaan, semua: Barang[], rusak: number): number | null {
  const b = semua.find((x) => x.id === k.barang[0]?.barang_id);
  const bagus = jumlahnya(k) - rusak;
  const biaya = b && b.modal !== undefined && (b.resep.length || b.hpp) ? biayaBikin(b, keRibu(k.barang[0]!.jumlah), semua) : null;
  return biaya === null || bagus <= 0 ? null : Math.round(biaya / bagus);
}
const Bahan = ({ butuh }: { butuh: Butuh[] }) => <ul className="grid gap-3">{butuh.map((x, n) => { const kurang = x.perlu > x.ada; return <li key={x.bahan.id}><p className="flex justify-between gap-3 pb-1.5"><b>{x.bahan.nama}</b><span className={cn('text-right tabular-nums', kurang && 'font-bold text-bahaya')}>{kurang ? `Kurang ${angkaBiasa(dariRibu(x.perlu - x.ada))}` : `Pakai ${angkaBiasa(dariRibu(x.perlu))} dari ${angkaBiasa(dariRibu(x.ada))}`} {x.bahan.satuan_dasar}</span></p><Batang n={n} bagian={Math.min(x.perlu / Math.max(x.ada, 1), 1)} warna={kurang ? 'bg-bahaya' : undefined} /></li>; })}</ul>;

function Rencana({ k, n, semua, kerja, segarkan }: { k: Kerjaan; n: number; semua: Barang[]; kerja: Kerja; segarkan: () => void }) {
  const butuh = butuhBahan(semua.find((b) => b.id === k.barang[0]?.barang_id), jumlahnya(k), semua);
  const kurang = butuh.some((x) => x.perlu > x.ada);
  return (
    <article className="animate-naik rounded-[2rem] bg-white p-6" style={urut(n)}>
      <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="flex w-full items-start justify-between gap-4 pb-5 text-left"><span><b className="block text-4xl leading-none font-extrabold tracking-[-0.05em] tabular-nums">{angkaBiasa(k.barang[0]?.jumlah ?? '0')}</b><b className="block pt-1.5 text-lg">{k.barang[0]?.nama ?? k.judul}</b></span><span className="text-right text-base text-sekunder">{k.rincian.batch}{k.tenggat && <span className="block">Buat {kapan(k.tenggat)}</span>}</span></button>
      {butuh.length ? <Bahan butuh={butuh} /> : <p className="rounded-2xl bg-krem px-4 py-3">Resepnya belum diisi, jadi bahannya nggak kehitung.</p>}
      {kerja.bisaGerak && <Button size="lg" className="mt-5 w-full" disabled={kurang || kerja.sibuk === k.id} onClick={async () => { if (await kerja.majukan(k, 'Proses', 'Bahannya udah keluar dari stok')) segarkan(); }}>{kurang ? 'Bahannya belum cukup' : 'Ambil bahan, mulai bikin'}</Button>}
    </article>
  );
}
function Adonan({ k, n, kerja, onHasil }: { k: Kerjaan; n: number; kerja: Kerja; onHasil: () => void }) {
  const { bisnis } = useRuang();
  const langkah = khas(bisnis.subkategori).langkah;
  const beres = langkah.filter((l) => k.centang?.includes(l));
  const kini = langkah.find((l) => !k.centang?.includes(l));
  return (
    <article className="animate-naik rounded-[2rem] bg-white p-6" style={urut(n)}>
      <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="flex w-full items-start justify-between gap-4 text-left"><b className="text-xl leading-tight">{k.judul}</b><span className="text-right text-base text-sekunder">{k.rincian.batch}<span className="block">{k.petugas}</span></span></button>
      <ol className="flex gap-1.5 pt-5">{langkah.map((l) => { const s = beres.includes(l); return <li key={l} className="min-w-0 flex-1"><span className={cn('block h-3 rounded-full transition-colors duration-500', s ? 'bg-hijau' : l === kini ? 'bg-terang' : 'bg-abu')} /><span className={cn('block truncate pt-1.5 text-[0.9375rem] max-sm:sr-only', l === kini ? 'font-bold' : 'text-sekunder')}>{l}</span></li>; })}</ol>
      <p className="pt-2 text-base text-sekunder sm:hidden" aria-hidden>{kini ? `Lagi ${kini.toLowerCase()}` : 'Tinggal dihitung'}</p>
      {kerja.bisaGerak && <Button size="lg" className="mt-5 w-full" variant={kini ? 'secondary' : 'default'} disabled={kerja.sibuk === k.id} onClick={() => (kini ? void kerja.catat(k, { centang: [...(k.centang ?? []), kini] }) : onHasil())}>{kini ? <><CheckIcon />{kini} beres</> : 'Hitung hasilnya'}</Button>}
    </article>
  );
}
function Bikin({ b, semua, onBeres }: { b: Barang; semua: Barang[]; onBeres: (k: Kerjaan) => void }) {
  const { cabang, aktif, bisnis } = useRuang();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const bisa = bisaBikin(b, semua);
  const [jumlah, atur] = useState(bisa && Number.isFinite(bisa) ? Math.min(bisa, 20) : 10);
  const kolom = khas(bisnis.subkategori).isian;
  return (
    <Formulir tombol="Masukin rencana" onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'produksi', { judul: '', pelanggan: '', total: '0', dibayar: '0', petugas: d('petugas') || null, barang: [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: String(jumlah) }], rincian: { batch: d('batch'), ...bacaKhas(kolom, d) } })}>
      {(salah) => <>
        <div className="flex items-center justify-between gap-3 rounded-[1.75rem] bg-mint p-4"><Button type="button" size="icon" variant="putih" className="size-14" aria-label="Kurangi" onClick={() => atur(Math.max(jumlah - 1, 1))}><MinusIcon /></Button><label className="min-w-0 text-center"><span className="sr-only">Jumlah yang dibikin</span><input inputMode="numeric" value={jumlah} onFocus={(e) => e.target.select()} onChange={(e) => atur(Math.min(Number(desimal(e.target.value).replace(/\D/g, '')) || 0, 99999))} className="w-full bg-transparent text-center text-6xl leading-none font-extrabold tracking-[-0.055em] tabular-nums" />{b.satuan_dasar}</label><Button type="button" size="icon" variant="putih" className="size-14" aria-label="Tambah" onClick={() => atur(jumlah + 1)}><PlusIcon /></Button></div>
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.barang}</p>
        <Bahan butuh={butuhBahan(b, jumlah, semua)} />
        {bisa !== null && Number.isFinite(bisa) && <p className="text-base text-sekunder">Bahan yang ada cukup buat {angkaBiasa(String(bisa))} {b.satuan_dasar}.</p>}
        {aktif('batch') && <Isian label="Nomor produksi" opsional name="batch" maxLength={40} autoComplete="off" />}
        {kolom.map((m) => <IsianKhas key={m.kunci} m={m} />)}
        {!!orang.data?.length && <IsianPilih label="Siapa yang bikin?" opsional name="petugas" defaultValue=""><option value="">Belum ditentuin</option>{orang.data.map((x) => <option key={x}>{x}</option>)}</IsianPilih>}
      </>}
    </Formulir>
  );
}
function Hasil({ k, semua, kerja, onBeres }: { k: Kerjaan; semua: Barang[]; kerja: Kerja; onBeres: () => void }) {
  const { aktif } = useRuang();
  const [rusak, aturRusak] = useState(0);
  const semuanya = jumlahnya(k);
  const biaya = biayaSatuan(k, semua, rusak);
  const [awal] = useState(() => biayaSatuan(k, semua, 0));
  return (
    <Formulir tombol="Masukin ke stok" kirim={(_) => layanan.catatKerjaan(kerja.cabang, k.id, { rincian: { hasil_rusak: String(rusak) } })} onBeres={async (h) => { kerja.taruh(h); if (await kerja.majukan(h, 'Masukkan stok jadi', `${angkaBiasa(String(semuanya - rusak))} masuk stok`)) onBeres(); }}>
      {() => <>
        <div className="grid grid-cols-2 gap-3"><p className="rounded-3xl bg-mint p-5">Bagus<b className="block text-5xl font-extrabold tracking-[-0.055em] tabular-nums" aria-live="polite">{angkaBiasa(String(semuanya - rusak))}</b></p><p className={cn('rounded-3xl p-5 transition-colors', rusak ? 'bg-peach' : 'bg-abu')}>Rusak<b className="block text-5xl font-extrabold tracking-[-0.055em] tabular-nums">{rusak}</b></p></div>
        {aktif('hasil_rusak') ? <label className="grid gap-3 font-bold">Geser kalau ada yang rusak<input type="range" min={0} max={semuanya} value={rusak} onChange={(e) => aturRusak(Number(e.target.value))} className="h-11 w-full accent-hijau" /></label> : <Lencana>Mau catat yang rusak? Nyalain di menu Fitur</Lencana>}
        {biaya !== null && <p className="rounded-3xl bg-krem px-6 py-4">Modal tiap {k.barang[0]?.satuan}<b className="block text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(biaya)}</b>{rusak > 0 && awal !== null && <span>Naik {rupiah(biaya - awal)} gara-gara ada yang rusak</span>}</p>}
      </>}
    </Formulir>
  );
}
