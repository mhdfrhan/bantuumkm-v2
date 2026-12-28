'use client';
import { useState } from 'react';
import { CheckIcon, LockIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Cari } from '@bantu/ui/components/alat';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Tren } from '@bantu/ui/components/tren';
import { UangBesar } from '@bantu/ui/components/uang';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { beda, caraLaporan, ISI_DETAIL, jumlahnya, kataBeda, pilihBarang, ramai, SEBELUMNYA, simpulan, titikHari, untungBarang, URUT_BARANG, type UrutBarang } from '@bantu/data/laporan-detail';
import type { FiturPaket } from '@bantu/data/langganan';
import type { LaporanDetail, PeriodePanjang } from '@bantu/data/tipe';
import { PanelNaikPaket } from '@/komponen/beli-paket';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { TanyaLaporan } from '@/komponen/tanya-laporan';
import { Rinci } from './laporan';

const JUDUL = 'text-2xl font-extrabold tracking-[-0.035em]';
const KARTU = 'animate-naik rounded-[2rem] bg-white p-7 sm:p-9';

/** Buat pemilik yang paketnya belum sampai. */
export function DetailTerkunci({ kunci }: { kunci: FiturPaket }) {
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  return (
    <section className={cn(KARTU, 'grid gap-7')}>
      <div><Lencana nada="tunggu"><LockIcon aria-hidden />Paket {kunci.paket}</Lencana><h2 className="pt-4 text-3xl font-extrabold tracking-[-0.045em]">Laporan yang lebih detail</h2><p className="pt-2">Laporan biasa tetap kebuka. Yang ini buat kamu yang mau tahu sampai ke tiap barangnya.</p></div>
      <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{ISI_DETAIL.map((t) => <li key={t} className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-terang"><CheckIcon className="size-4" strokeWidth={3.5} aria-hidden /></span><span className="leading-snug">{t}</span></li>)}</ul>
      <Button size="lg" className="justify-self-start" onClick={() => aturNaik(kunci)}>Lihat paket {kunci.paket}</Button>
      <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} />
    </section>
  );
}

export function Detail({ periode }: { periode: PeriodePanjang }) {
  const { bisnis, cabangId, kunciPaket } = useRuang();
  const dari = useAmbil(`laporan-detail|${bisnis.id}|${cabangId}|${periode}`, () => layanan.laporanDetail(bisnis.id, cabangId, periode));
  return <Ambil dari={dari}>{(d) => {
    if (!Number(d.total.jual) && !Number(d.total.pengeluaran)) return <Keadaan gambar="laptop" judul="Belum ada yang bisa dihitung">Laporannya muncul begitu ada jualan pertama.</Keadaan>;
    const r = ramai(d), kata = simpulan(d, periode);
    return (
      <div key={periode} className="grid gap-4">
        <Angkanya d={d} periode={periode} />
        {(kata.length > 0 || !kunciPaket('tanya_ai')) && <section className="animate-naik rounded-[2rem] bg-krem p-7 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-4"><h2 className={JUDUL}>{kata.length > 0 ? 'Yang perlu kamu tahu' : 'Mau tahu lebih banyak?'}</h2>{!kunciPaket('tanya_ai') && <TanyaLaporan key={`${cabangId}`} periode={periode} />}</div>
          {kata.length > 0 && <ul className="mt-5 grid gap-x-10 gap-y-4 xl:grid-cols-2">{kata.map((k) => <li key={k} className="flex gap-3"><span className="mt-2.5 size-2 shrink-0 rounded-full bg-hijau" aria-hidden /><span>{k}</span></li>)}</ul>}
        </section>}
        {d.hari.length > 1 && <section className={KARTU}><Tren judul={periode === 'kuartal' ? 'Jualan tiap minggu' : 'Jualan tiap hari'} titik={titikHari(d, periode, true)} /></section>}
        <TabelBarang d={d} />
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {r.jam.length > 0 && <section className={KARTU}><Tren judul="Jam ramai" tulis={(n) => `${n} nota`} titik={r.jam.map((x, n) => ({ label: n % 2 ? '' : String(x.jam), panjang: `Jam ${x.jam} sampai ${x.jam + 1}`, nilai: x.nota }))} /></section>}
          {periode !== 'hari' && r.hari.some((x) => x.jual > 0) && <section className={KARTU}><Tren judul="Hari ramai" titik={r.hari.map((x) => ({ label: x.nama.slice(0, 3), panjang: x.nama, nilai: Math.max(x.jual, 0) }))} /></section>}
          {!!d.tambahan?.length && <Rinci judul="Tambahan di nota" isi={d.tambahan.map((x) => ({ nama: x.nama, nilai: x.jumlah, ket: x.jenis === 'pajak' ? 'Titipan, nggak masuk hasil jualan' : 'Udah masuk hasil jualan' }))} />}
          {d.cara.length > 0 && <Rinci judul="Dibayar pakai apa" isi={d.cara.map((x) => ({ nama: caraLaporan(x.nama), nilai: x.jumlah, ket: `${x.banyak} kali` }))} />}
          {d.pengeluaran.length > 0 && <Rinci judul="Pengeluarannya ke mana" isi={d.pengeluaran.slice(0, 10).map((x) => ({ nama: x.nama, nilai: x.jumlah, ket: `${x.banyak} kali` }))} />}
          {d.diam.length > 0 && <Ngendap d={d} />}
          {!!d.pelanggan?.length && <Rinci judul="Pelanggan paling banyak belanja" isi={d.pelanggan.slice(0, 10).map((x) => ({ nama: x.nama, nilai: x.jumlah, ket: `${x.banyak} nota` }))} />}
        </div>
      </div>
    );
  }}</Ambil>;
}

function Angkanya({ d, periode }: { d: LaporanDetail; periode: PeriodePanjang }) {
  const { total: a, sebelumnya: b } = d;
  const rata = (x: typeof a) => (x.nota ? String(Math.round(Number(x.jual) / x.nota)) : null);
  const utama = a.sisa ?? a.jual;
  const kecil: [string, string, number | null][] = [
    ...(a.sisa === null ? [] : [['Hasil jualan', rupiah(Number(a.jual)), beda(a.jual, b.jual)] as [string, string, number | null]]),
    ...(a.modal === null ? [] : [['Modal barang', rupiah(Number(a.modal)), beda(a.modal, b.modal)] as [string, string, number | null]]),
    ['Pengeluaran', rupiah(Number(a.pengeluaran)), beda(a.pengeluaran, b.pengeluaran)], ['Nota', String(a.nota), beda(String(a.nota), String(b.nota))], ['Rata-rata nota', rupiah(Number(rata(a) ?? 0)), beda(rata(a), rata(b))],
  ];
  return (
    <section className={KARTU}>
      <h2>{a.sisa === null ? 'Hasil jualan' : Number(a.sisa) < 0 ? 'Masih kurang' : Number(a.tanpa_modal) > 0 ? 'Sisa sementara' : 'Sisa buat kamu'}</h2>
      <UangBesar nilai={Math.abs(Number(utama))} paling={5} className={cn(Number(utama) < 0 && 'text-bahaya')} />
      <p className="pt-2 text-sekunder">{kataBeda(beda(utama, a.sisa === null ? b.jual : b.sisa))}{beda(utama, a.sisa === null ? b.jual : b.sisa) !== null && ` dibanding ${SEBELUMNYA[periode]}`}</p>
      <dl className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] gap-x-6 gap-y-7">{kecil.map(([nama, nilai, n]) => <div key={nama}><dt className="text-sekunder">{nama}</dt><dd><b className="block text-2xl font-extrabold tracking-[-0.035em] tabular-nums">{nilai}</b><span className="text-base text-sekunder">{kataBeda(n)}</span></dd></div>)}</dl>
      {Number(a.tanpa_modal) > 0 && a.modal !== null && <p className="mt-7 rounded-2xl bg-krem px-5 py-4">Jualan {rupiah(Number(a.tanpa_modal))} modalnya masih kosong, jadi untungnya belum pasti.</p>}
    </section>
  );
}

const TAMPIL = 12;
function TabelBarang({ d }: { d: LaporanDetail }) {
  const adaModal = d.total.modal !== null;
  const [cari, aturCari] = useState('');
  const [kelompok, aturKelompok] = useState('');
  const [urut, aturUrut] = useState<UrutBarang>('laku');
  const [semua, aturSemua] = useState(false);
  const pilihan = [...new Set(d.barang.map((b) => b.kelompok).filter(Boolean))].sort();
  const isi = pilihBarang(d, { cari, kelompok, urut });
  const judul = ['Barang', 'Terjual', 'Hasil jualan', ...(adaModal ? ['Untung'] : [])];
  if (!d.barang.length) return null;
  return (
    <section className={cn(KARTU, 'grid gap-5')}>
      <h2 className={JUDUL}>Jualan tiap barang</h2>
      <div className="flex flex-wrap items-center gap-3">
        <Cari nilai={cari} onUbah={aturCari} teks="Cari barang" className="min-w-56 flex-1 [&_input]:bg-abu" />
        {pilihan.length > 1 && <select aria-label="Kelompok barang" value={kelompok} onChange={(e) => aturKelompok(e.target.value)} className="min-h-[50px] rounded-2xl bg-abu px-4 font-bold max-sm:w-full"><option value="">Semua kelompok</option>{pilihan.map((k) => <option key={k}>{k}</option>)}</select>}
        {adaModal && <Pilihan nama="urut_barang" label="Urutkan" labelTersembunyi opsi={URUT_BARANG} nilai={urut} onUbah={aturUrut} className="grid-cols-3 max-sm:w-full" kelasOpsi="px-2.5 max-sm:text-base sm:px-4" />}
      </div>
      {isi.length ? <table className="w-full border-separate border-spacing-0 text-left max-md:block">
        <thead className="max-md:sr-only"><tr>{judul.map((j, n) => <th key={j} scope="col" className={cn('pb-3 text-base font-medium text-sekunder', n && 'pl-4 text-right')}>{j}</th>)}</tr></thead>
        <tbody className="max-md:block">{(semua ? isi : isi.slice(0, TAMPIL)).map((b) => { const u = untungBarang(b); return (
          <tr key={`${b.nama}|${b.satuan}`} className="border-garis max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-4 max-md:border-t max-md:py-4 max-md:first:border-t-0 md:[&>*]:border-t md:[&>*]:border-garis md:[&>*]:py-4">
            <th scope="row" className="font-bold [overflow-wrap:anywhere]">{b.nama}{b.kelompok && <span className="block text-base font-normal text-sekunder">{b.kelompok}</span>}</th>
            <td className="tabular-nums max-md:col-start-1 max-md:text-base max-md:text-sekunder md:pl-4 md:text-right">{jumlahnya(b.jumlah, b.satuan)}</td>
            <td className="text-right font-bold tabular-nums max-md:col-start-2 max-md:row-start-1 md:pl-4">{rupiah(Number(b.total))}</td>
            {adaModal && <td className="text-right tabular-nums max-md:col-start-2 max-md:row-start-2 max-md:text-base md:pl-4">{u === null ? <span className="text-sekunder">Modalnya kosong</span> : <><span className={cn('md:font-bold', u < 0 && 'text-bahaya')}>{rupiah(u)}</span>{Number(b.total) > 0 && <span className="text-base text-sekunder md:block"><span className="md:hidden">, </span>{Math.round((u / Number(b.total)) * 100)}%</span>}</>}</td>}
          </tr>); })}</tbody>
      </table> : <p className="py-6 text-center text-sekunder">Nggak ketemu. Coba kata atau pilihan lain.</p>}
      {isi.length > TAMPIL && <Button variant="secondary" className="justify-self-center" onClick={() => aturSemua(!semua)}>{semua ? 'Lihat sedikit aja' : `Lihat semua ${isi.length} barang`}</Button>}
      {d.barang_lebih && <p className="text-base text-sekunder">Yang ditampilin 500 barang teratas.</p>}
    </section>
  );
}
const Ngendap = ({ d }: { d: LaporanDetail }) => (
  <section className="animate-naik rounded-[2rem] bg-peach p-7 sm:p-9"><h2 className={JUDUL}>Belum laku sama sekali</h2><p className="pt-1">Stoknya masih ada, tapi belum ada yang beli.</p>
    <ul className="mt-5 grid gap-4">{d.diam.slice(0, 8).map((x, n) => <li key={`${n}${x.nama}`} className="flex items-baseline justify-between gap-4"><span><b>{x.nama}</b><span className="block text-base">Sisa {jumlahnya(x.jumlah, x.satuan)}</span></span>{x.nilai !== null && <b className="tabular-nums">{rupiah(Number(x.nilai))}</b>}</li>)}</ul>
    {d.diam.length > 8 && <p className="pt-5">Masih ada {d.diam.length - 8} lagi. Lengkapnya ada di Excel.</p>}
  </section>
);
