'use client';
import { Batang } from '@bantu/ui/components/daftar';
import { rupiah } from '@bantu/ui/gerak';
import type { JenisUang, Pendapatan } from '@bantu/data/tipe-admin';
import { TombolUnduh } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil } from '@/komponen/ruang';

const JENIS: Record<JenisUang, string> = { paket: 'Paket', khusus: 'Modul khusus', tambahan: 'Fitur tambahan', perangkat: 'Perangkat', lain: 'Lainnya' };
const uang = (x: string) => rupiah(Number(x));
const jumlah = (b: Pendapatan['bulan'][number]) => Object.values(b.uang).reduce((n, x) => n + Number(x), 0);
const namaBulan = (b: string) => new Date(`${b}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const Kartu = ({ judul, ket, children }: { judul: string; ket?: string; children: React.ReactNode }) => <section className="rounded-[2rem] bg-white p-6 sm:p-8"><h2 className="text-xl font-extrabold tracking-[-0.03em]">{judul}</h2>{ket && <p className="pt-1 text-base text-sekunder">{ket}</p>}<div className="pt-5">{children}</div></section>;
const Fakta = ({ isi }: { isi: [string, string][] }) => <dl className="grid gap-3">{isi.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4"><dt>{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}</dl>;

export function BagianPendapatan() {
  const dari = useAmbil('pendapatan', () => layanan.pendapatan());
  return (
    <Ambil dari={dari}>{(p) => {
      const puncak = Math.max(1, ...p.bulan.map(jumlah));
      const total = Number(p.berulang.paket) + Number(p.berulang.tambahan);
      return (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-5">
            <section aria-label="Pendapatan berulang" className="rounded-[2rem] bg-hijau p-6 text-white sm:p-8"><p>Masuk rutin tiap bulan</p><p className="pt-1 text-[clamp(1.75rem,3.4vw,2.75rem)] leading-tight font-extrabold tracking-[-0.045em] wrap-anywhere tabular-nums">{rupiah(total)}</p><p className="pt-2">Paket {uang(p.berulang.paket)}, fitur tambahan {uang(p.berulang.tambahan)}. Paket 6 dan 12 bulan dibagi rata per bulan.</p></section>
            <Kartu judul="Uang masuk 6 bulan ini" ket="Udah dikurangi uang yang dibalikin. Ongkir alat masih ikut di sini.">
              <ul className="grid gap-5">{p.bulan.map((b, n) => <li key={b.bulan}><div className="flex items-baseline justify-between gap-4 pb-1.5"><span>{namaBulan(b.bulan)}</span><b className="tabular-nums">{rupiah(jumlah(b))}</b></div><Batang bagian={Math.max(0, jumlah(b)) / puncak} n={n} /><p className="pt-1.5 text-base text-sekunder">{(Object.keys(JENIS) as JenisUang[]).filter((j) => Number(b.uang[j])).map((j) => `${JENIS[j]} ${uang(b.uang[j])}`).join(', ') || 'Belum ada yang masuk'}</p></li>)}</ul>
              <div className="pt-6"><TombolUnduh apa="pendapatan" baris={() => [['Bulan', ...Object.values(JENIS), 'Total'], ...p.bulan.map((b) => [b.bulan, ...(Object.keys(JENIS) as JenisUang[]).map((j) => b.uang[j]), jumlah(b)])]} /></div>
            </Kartu>
          </div>
          <div className="grid content-start gap-5">
            <Kartu judul="Pelanggan"><Fakta isi={[['Yang lagi bayar', String(p.pelanggan_bayar)], ['Paketnya mau habis', String(p.mau_habis)], ['Habis dan belum lanjut', String(p.lewat)], ['Belum dibayar', uang(p.belum_dibayar)]]} /></Kartu>
            <Kartu judul="Per paket" ket="Rutin tiap bulan."><Fakta isi={p.per_paket.map((x) => [`${x.nama}, ${x.usaha} usaha`, uang(x.berulang)])} /></Kartu>
            {p.kuota_sisa.length > 0 && <Kartu judul="Kuota belum kepakai" ket="Udah dibayar pelanggan, jadi masih jadi kewajibanmu."><Fakta isi={p.kuota_sisa.map((x) => [x.nama, `${x.saldo.toLocaleString('id-ID')} kredit`])} /></Kartu>}
            <Kartu judul="Beban bantuan"><Fakta isi={[['Tiket 30 hari terakhir', String(p.tiket_30_hari)], ['Per 100 cabang aktif', p.cabang ? (p.tiket_30_hari / p.cabang * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : 'Belum ada cabang']]} /><p className="pt-4 text-base text-sekunder">Waktu dari daftar sampai jualan pertama baru bisa dihitung setelah servernya jalan.</p></Kartu>
          </div>
        </div>
      );
    }}</Ambil>
  );
}
