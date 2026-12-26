'use client';
import { angkaBiasa } from '@bantu/data/hitung';
import { UangBesar } from '@bantu/ui/components/uang';
import { useState } from 'react';
import { LockIcon } from 'lucide-react';
import { Batang, Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { untungLaporan as untung } from '@bantu/data/harga';
import type { FiturPaket } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { excelLaporan, PERIODE_PANJANG } from '@bantu/data/laporan-detail';
import type { Laporan, PeriodePanjang } from '@bantu/data/tipe';
import { PanelNaikPaket } from '@/komponen/beli-paket';
import { TombolUnduh } from '@/komponen/tombol-unduh';
import { unduhExcel, unduhTabel } from '@/komponen/unduh';
import { Bilah } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { Detail, DetailTerkunci } from './laporan-detail';

const BENTUK = [{ nilai: 'biasa', teks: 'Biasa' }, { nilai: 'detail', teks: 'Detail' }] as const;
function unduh(l: Laporan, nama: string) {
  const baris = [['Hasil jualan', l.jual], ...(l.modal === null ? [] : [['Modalnya belum diisi', l.tanpa_modal], ['Modal barang', l.modal], ['Barang rusak atau hilang', l.susut ?? '0'], ['Upah yang udah masuk modal', l.upah_ganda ?? '0'], ['Perkiraan untung', String(untung(l))]]), ['Pengeluaran', l.pengeluaran], ['Diskon yang dikasih', l.diskon], ['Uang masuk', l.uang_masuk], ['Uang keluar', l.uang_keluar], [], ['Cabang', 'Jualan', 'Pengeluaran'], ...l.cabang.map((c) => [c.nama, c.jual, c.pengeluaran]), [], ['Karyawan', 'Nota', 'Jualan', 'Diskon'], ...l.karyawan.map((k) => [k.nama, String(k.nota), k.jual, k.diskon]), ...(l.sales.length ? [[], ['Sales', 'Selisih harga', 'Haknya', 'Nunggu dibayar'], ...l.sales.map((s) => [s.nama, s.selisih, s.cair, s.nunggu])] : []), [], ['Terlaris', 'Jumlah', 'Satuan', 'Total'], ...l.terlaris.map((t) => [t.nama, t.jumlah, t.satuan, t.total])];
  unduhTabel(baris, nama);
}
export const Rinci = ({ judul, isi }: { judul: string; isi: { nama: string; nilai: string; ket: string }[] }) => { const atas = Math.max(...isi.map((x) => Number(x.nilai)), 1); return <section className="order-1 animate-naik rounded-[2rem] bg-white p-7 sm:p-9 xl:order-none"><h2 className="text-2xl font-extrabold tracking-[-0.035em]">{judul}</h2><ul className="mt-5 grid gap-5">{isi.map((x, n) => <li key={`${n}${x.nama}`} className="grid gap-2"><span className="flex items-baseline justify-between gap-4"><span><b>{x.nama}</b><span className="block text-base text-sekunder">{x.ket}</span></span><b className="tabular-nums">{rupiah(Number(x.nilai))}</b></span><Batang bagian={Math.max(Number(x.nilai), 0) / atas} n={n} /></li>)}</ul></section>; };
/** Perbandingan cabang ada di paket Maju. Di paket lain, pemilik lihat ajakannya dan daftar biasa tetap ada. */
function BandingCabang({ l, onUlang }: { l: Laporan; onUlang: () => void }) {
  const { peran, kunciPaket, muatUlang } = useRuang();
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const kunci = kunciPaket('banding_cabang');
  if (kunci) return peran === PEMILIK && <><button type="button" onClick={() => aturNaik(kunci)} className="flex w-full items-center justify-between gap-5 rounded-[2rem] bg-white p-7 text-left transition-[scale] duration-200 ease-pegas active:scale-98"><span><b className="block text-xl font-extrabold tracking-[-0.03em]">{kunci.nama}</b><span className="text-sekunder">{kunci.guna}</span></span><Lencana nada="tunggu"><LockIcon aria-hidden />{kunci.paket}</Lencana></button><PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={async () => { await muatUlang(); onUlang(); }} /></>;
  if (!l.cabang[0]!.banding) return null;
  const isi = [...l.cabang].sort((a, b) => Number(b.jual) - Number(a.jual));
  const atas = Math.max(...isi.map((c) => Number(c.jual)), 1);
  return (
    <section className="order-1 animate-naik rounded-[2rem] bg-white p-7 sm:p-9 xl:order-none"><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Bandingin cabang</h2>
      <ol className="mt-5 grid gap-7">{isi.map((c, n) => <li key={c.id}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4"><b className="text-lg">{c.nama}</b><b className="text-2xl font-extrabold tracking-[-0.035em] tabular-nums">{rupiah(Number(c.jual))}</b></div>
        <div className="py-3"><Batang bagian={Number(c.jual) / atas} n={n} /></div>
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-x-5 gap-y-2 text-base">{([['Nota', angkaBiasa(String(c.banding?.nota ?? 0))], ['Rata-rata nota', rupiah(c.banding?.nota ? Math.round(Number(c.jual) / c.banding.nota) : 0)], ['Keluar', rupiah(Number(c.pengeluaran))], ...(c.banding?.sisa != null ? [[Number(c.banding.sisa) < 0 ? 'Masih kurang' : 'Sisanya', rupiah(Math.abs(Number(c.banding.sisa)))]] : [])] as [string, string][]).map(([a, b]) => <div key={a}><dt className="text-sekunder">{a}</dt><dd className="font-bold tabular-nums">{b}</dd></div>)}</dl>
      </li>)}</ol>
    </section>
  );
}
export default function LaporanUsaha() {
  const { bisnis, cabangId, peran, khusus, kunciPaket } = useRuang();
  const [bentuk, aturBentuk] = useState<'biasa' | 'detail'>('biasa');
  const [dipilih, aturPeriode] = useState<PeriodePanjang>('minggu');
  const kunci = kunciPaket('laporan_detail');
  const detail = bentuk === 'detail';
  /* 90 hari cuma ada di laporan detail. */
  const periode = !detail && dipilih === 'kuartal' ? 'bulan' : dipilih;
  const ambil = async () => { const h = await layanan.laporan(bisnis.id, cabangId, periode === 'kuartal' ? 'bulan' : periode); if (!h.ok) return ingatkan(h.galat.pesan); unduh(h.data, `laporan-${periode === 'kuartal' ? 'bulan' : periode}.csv`); kabari('Laporannya diunduh'); };
  const excel = async () => {
    const h = await layanan.laporanDetail(bisnis.id, cabangId, periode);
    if (!h.ok) return ingatkan(h.galat.pesan);
    unduhExcel(excelLaporan(h.data, { usaha: bisnis.nama, tempat: bisnis.cabang.find((c) => c.id === cabangId)?.nama ?? 'Semua cabang', periode }), `laporan-${periode}.xlsx`); kabari('Excel-nya diunduh');
  };
  return (
    <>
      <Bilah>
        {(!kunci || peran === PEMILIK) && <Pilihan nama="bentuk" label="Bentuk laporan" labelTersembunyi alas="putih" opsi={BENTUK} nilai={bentuk} onUbah={aturBentuk} className="grid-cols-2" kelasOpsi="px-5 sm:px-6" />}
        {(!detail || !kunci) && <Pilihan nama="periode" label="Periode" labelTersembunyi alas="putih" opsi={detail ? PERIODE_PANJANG : PERIODE_PANJANG.slice(0, 3)} nilai={periode} onUbah={aturPeriode} className={cn('mr-auto', detail ? 'grid-cols-4 max-sm:w-full' : 'grid-cols-3')} kelasOpsi="px-3 sm:px-5" />}
        {khusus('unduh') && (!detail || !kunci) && <TombolUnduh onCsv={ambil} ketCsv={detail && periode === 'kuartal' ? 'Angkanya aja, 30 hari terakhir.' : undefined} onExcel={excel} />}
      </Bilah>
      {!detail ? <Biasa periode={periode as 'hari' | 'minggu' | 'bulan'} /> : kunci ? <DetailTerkunci kunci={kunci} /> : <Detail periode={periode} />}
    </>
  );
}
function Biasa({ periode }: { periode: 'hari' | 'minggu' | 'bulan' }) {
  const { bisnis, cabangId } = useRuang();
  const dari = useAmbil(`laporan|${bisnis.id}|${cabangId}|${periode}`, () => layanan.laporan(bisnis.id, cabangId, periode));
  return (
    <>
      <Ambil dari={dari}>{(l) => {
        const [jual, modal, keluar] = [Number(l.jual), Number(l.modal), Number(l.pengeluaran)];
        if (!jual && !keluar) return <Keadaan gambar="laptop" judul="Belum ada yang bisa dihitung">Laporannya muncul begitu ada jualan pertama.</Keadaan>;
        const adaModal = l.modal !== null;
        const [belum, ganda] = [Number(l.tanpa_modal), Number(l.upah_ganda ?? 0)];
        const sisa = untung(l);
        const baris: [string, number, string][] = [['Hasil jualan', jual, 'bg-hijau'], ...(adaModal ? [...(belum > 0 ? [['Belum dihitung, modalnya kosong', belum, 'bg-[#e6d9ae]'] as [string, number, string]] : []), ['Modal barang yang terjual', modal, 'bg-[#9fbcac]'] as [string, number, string], ...(Number(l.susut) ? [['Barang rusak atau hilang', Number(l.susut), 'bg-[#e6d9ae]'] as [string, number, string]] : [])] : []), ['Pengeluaran', keluar, 'bg-[#9fbcac]']];
        const atas = Number(l.terlaris[0]?.total ?? 1);
        return (
          <div key={periode} className="grid items-start gap-4 xl:grid-cols-[1.25fr_1fr]">
            <div className="contents xl:grid xl:gap-4">
            <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9">
              <h2>{!adaModal ? 'Hasil jualan' : l.modal_kurang ? 'Sisa sementara' : sisa >= 0 ? 'Sisa buat kamu' : 'Masih kurang'}</h2>
              <UangBesar nilai={adaModal ? Math.abs(sisa) : jual} paling={5} className={cn(adaModal && sisa < 0 && 'text-bahaya')} />
              <dl className="mt-7 grid gap-6">{baris.map(([l, n, w], i) => <div key={l} className="grid gap-2"><div className="flex items-baseline justify-between gap-4"><dt>{l}</dt><dd className="text-xl font-extrabold tracking-[-0.03em] tabular-nums">{rupiah(n)}</dd></div><Batang bagian={jual ? Math.min(n / jual, 1) : 1} n={i} warna={w} /></div>)}</dl>
              {adaModal && l.modal_kurang > 0 && <p className="mt-6 rounded-2xl bg-krem px-5 py-4">Ada {l.modal_kurang} penjualan yang modalnya kosong, jadi untungnya belum pasti. Isi modalnya di daftar jualan, ya.</p>}
              {adaModal && ganda > 0 && <p className="mt-6 rounded-2xl bg-mint px-5 py-4">Upah {rupiah(ganda)} udah masuk modal barang, jadi nggak dipotong lagi dari gaji.</p>}
              <p className="pt-6 text-base text-sekunder">{adaModal ? 'Hasil jualan dikurangi modal barang, barang rusak, dan pengeluaran yang kamu catat. Ini perkiraan, bukan buat lapor pajak.' : 'Modal dan untung cuma kelihatan buat peran yang diizinkan pemilik.'}</p>
            </section>
            {l.cabang.length > 1 && <BandingCabang l={l} onUlang={dari.ulang} />}
            {l.cabang.length > 1 && !l.cabang[0]!.banding && <Rinci judul="Tiap cabang" isi={l.cabang.map((c) => ({ nama: c.nama, nilai: c.jual, ket: `Keluar ${rupiah(Number(c.pengeluaran))}` }))} />}
            {l.karyawan.length > 0 && <Rinci judul="Yang melayani" isi={l.karyawan.map((k) => ({ nama: k.nama, nilai: k.jual, ket: `${angkaBiasa(String(k.nota))} nota${Number(k.diskon) ? `, diskon ${rupiah(Number(k.diskon))}` : ''}` }))} />}
            </div>
            <div className="contents xl:grid xl:gap-4"><section className="animate-naik rounded-[2rem] bg-biru p-7 sm:p-9"><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Uangnya sendiri</h2><p className="pt-1">Bayar nanti baru dihitung waktu uangnya masuk.</p><dl className="mt-4">{([['Uang masuk', l.uang_masuk], ['Uang keluar', l.uang_keluar], ['Diskon yang dikasih', l.diskon]] as const).map(([a, b]) => <div key={a} className="flex min-h-12 items-center justify-between gap-4"><dt>{a}</dt><dd className="text-xl font-extrabold tracking-[-0.03em] tabular-nums">{rupiah(Number(b))}</dd></div>)}</dl></section>
            {l.terlaris.length > 0 && <section className="animate-naik rounded-[2rem] bg-krem p-7 sm:p-9"><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Yang paling laku</h2><ol className="mt-5 grid gap-5">{l.terlaris.map((t, n) => <li key={`${n}${t.nama}`} className="grid gap-2"><span className="flex items-baseline justify-between gap-4"><span><b>{t.nama}</b><span className="block text-base text-[#4a5a50]">{angkaBiasa(t.jumlah)}{/^\d/.test(t.satuan) ? ' x' : ''} {t.satuan}</span></span><b className="tabular-nums">{rupiah(Number(t.total))}</b></span><Batang bagian={Number(t.total) / atas} n={n} /></li>)}</ol></section>}
            {l.sales.length > 0 && <Rinci judul="Tambahan harga dari sales" isi={l.sales.map((s) => ({ nama: s.nama, nilai: s.selisih, ket: `Haknya ${rupiah(Number(s.cair))}${Number(s.nunggu) ? `, ${rupiah(Number(s.nunggu))} nunggu dibayar pembeli` : ''}` }))} />}
            </div>
          </div>
        );
      }}</Ambil>
    </>
  );
}
