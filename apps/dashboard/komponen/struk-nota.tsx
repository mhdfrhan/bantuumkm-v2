'use client';
import { useRef } from 'react';
import { PrinterIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Struk } from '@bantu/ui/components/struk';
import { rupiah } from '@bantu/ui/gerak';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { bagianBayar, nilaiAwal, potonganBaris, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { sosmedNota } from '@bantu/data/nota';
import { cariKhas } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import { barisPoin, tulisPoin } from '@bantu/data/poin';
import type { CaraBayar, Transaksi } from '@bantu/data/tipe';
import { formatJam, formatPanjang } from './alat';
import { cetak } from './cetak';
import { KirimNota } from './kirim-nota';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

export const NAMA_CARA: Record<CaraBayar, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer', nanti: 'Bayar nanti' };
/** Logo usaha buat dicetak. Diambil sekali, lalu diingat sampai logonya ganti. */
export function useLogo(): string | undefined {
  const { bisnis } = useRuang();
  const ada = bisnis.nota.logo;
  return useAmbil(`logo|${ada ?? ''}`, async () => (ada ? layanan.logoUsaha(bisnis.id) : { ok: true as const, data: '' })).data || undefined;
}
/** Isi nota dibaca dari catatan transaksinya, bukan dari keranjang yang sedang terbuka. */
export const namaBayar = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>) => bagianBayar(t).map((b) => NAMA_CARA[b.cara]).join(' + ');
export function StrukNota({ t, tunai, kembalian = 0, lama }: { t: Transaksi; tunai?: number; kembalian?: number; /** Dibuka dari riwayat, bukan yang barusan dibayar. */ lama?: boolean }) {
  const { bisnis, cabang } = useRuang();
  const logo = useLogo();
  const { hias } = bisnis.nota;
  const total = Number(t.total);
  const hemat = t.baris.reduce((a, b) => a + potonganBaris(b), 0);
  const awal = t.baris.reduce((a, b) => a + nilaiAwal(b) + tambahanBaris(b), 0);
  const tempat = bisnis.cabang.length > 1 ? `${bisnis.cabang.find((c) => c.id === cabang)!.nama}, ` : '';
  const rincian = Object.entries(t.rincian).filter(([, n]) => n);
  const lembar = useRef<HTMLDivElement>(null);
  /* Yang barusan dibayar tombolnya di atas, karena itu yang ditunggu pembelinya. */
  const aksi = <div className="grid grid-cols-2 gap-2 [&_[data-slot=button]]:max-sm:px-2"><Button variant="secondary" className={t.jenis === 'titipan' ? 'col-span-full' : undefined} onClick={() => cetak(lembar.current, bisnis.cabang.find((c) => c.id === cabang)?.perangkat?.find((p) => p.printer)?.printer)}><PrinterIcon />Cetak nota</Button>{t.jenis !== 'titipan' && <KirimNota jenis="transaksi" nota={t} teks="Kirim nota" bisaMatiin={lama} />}</div>;
  return (<div className="grid gap-3">{!lama && aksi}<div ref={lembar}>
    <Struk gaya={bisnis.nota.gaya} bentuk={hias?.bentuk} logo={logo} tagline={hias?.tagline} sosmed={sosmedNota(hias)} penutup={bisnis.nota.penutup}
      nama={bisnis.nama} ket={[bisnis.nota.alamat, bisnis.nota.telepon, `${tempat}${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, t.nomor].filter(Boolean).join('\n')}
      baris={t.baris.length ? t.baris.map((b) => ({ judul: b.nama, ket: `${angkaBiasa(b.jumlah)} ${b.satuan} x ${rupiah(Number(b.harga_awal && Number(b.harga_awal) > Number(b.harga) ? b.harga_awal : b.harga))}`, nilai: rupiah(t.jenis === 'retur' ? Number(b.total) : nilaiAwal(b) + tambahanBaris(b)) })) : t.ringkas.split(', ').map((r) => ({ judul: r, nilai: '' }))}
      total={[...(hemat > 0 && t.jenis !== 'retur' ? [['Sebelum diskon', rupiah(awal)], ['Diskon', `-${rupiah(hemat)}`]] as [string, string][] : Number(t.poin) > 0 && t.jenis !== 'retur' ? [['Sebelum poin', rupiah(awal)]] as [string, string][] : t.tambahan?.length && t.baris.length ? [['Harga barang', rupiah(t.jenis === 'retur' ? -t.baris.reduce((a, b) => a + Number(b.total), 0) : awal)]] as [string, string][] : []), ...barisPoin(t), ...barisTambahan(t.tambahan).map(([l, x]): [string, string] => [l, rupiah(x)]), ['Total', rupiah(total)], ...(t.bayar ? t.bayar.map((b): [string, string] => [NAMA_CARA[b.cara], rupiah(Number(b.jumlah))]) : [['Dibayar pakai', NAMA_CARA[t.cara_bayar]] as [string, string]]), ...(tunai ? [['Uang tunai', rupiah(tunai)], ['Kembalian', rupiah(kembalian)]] as [string, string][] : [])]}
    >
      {(t.pelanggan || rincian.length > 0) && <dl className="grid gap-1 pt-4 text-[0.9375rem]">{t.pelanggan && <div className="flex justify-between gap-4"><dt>Pelanggan</dt><dd>{t.pelanggan}</dd></div>}{Number(t.utang) > 0 && t.jatuh_tempo && <div className="flex justify-between gap-4"><dt>Janji bayar</dt><dd>{formatPanjang(t.jatuh_tempo)}</dd></div>}{!!t.poin_dapat && <div className="flex justify-between gap-4"><dt>Dapat</dt><dd>{tulisPoin(t.poin_dapat)}</dd></div>}{rincian.map(([m, n]) => <div key={m} className="flex justify-between gap-4"><dt>{cariModul(m)?.isian?.label ?? cariKhas(bisnis.subkategori, m)?.label}</dt><dd className="text-right">{n}</dd></div>)}</dl>}
    </Struk></div>
    {lama && aksi}</div>
  );
}
