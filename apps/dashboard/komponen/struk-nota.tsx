'use client';
import { useRef } from 'react';
import { PrinterIcon, Share2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Struk } from '@bantu/ui/components/struk';
import { rupiah } from '@bantu/ui/gerak';
import { bagianBayar, nilaiAwal, potonganBaris, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { cariKhas } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import type { CaraBayar, Transaksi } from '@bantu/data/tipe';
import { formatJam, formatPanjang } from './alat';
import { bagikan, cetak } from './cetak';
import { KirimNota } from './kirim-nota';
import { useRuang } from './ruang';

export const NAMA_CARA: Record<CaraBayar, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer', nanti: 'Bayar nanti' };
/** Isi nota dibaca dari catatan transaksinya, bukan dari keranjang yang sedang terbuka. */
export const namaBayar = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>) => bagianBayar(t).map((b) => NAMA_CARA[b.cara]).join(' + ');
export function StrukNota({ t, tunai, kembalian = 0, lama }: { t: Transaksi; tunai?: number; kembalian?: number; /** Dibuka dari riwayat, bukan yang barusan dibayar. */ lama?: boolean }) {
  const { bisnis, cabang } = useRuang();
  const total = Number(t.total);
  const hemat = t.baris.reduce((a, b) => a + potonganBaris(b), 0);
  const awal = t.baris.reduce((a, b) => a + nilaiAwal(b) + tambahanBaris(b), 0);
  const tempat = bisnis.cabang.length > 1 ? `${bisnis.cabang.find((c) => c.id === cabang)!.nama}, ` : '';
  const rincian = Object.entries(t.rincian).filter(([, n]) => n);
  const lembar = useRef<HTMLDivElement>(null);
  const teks = [bisnis.nama, `${t.nomor}, ${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, '', ...(t.baris.length ? t.baris.map((b) => `${angkaBiasa(b.jumlah)} ${b.satuan} ${b.nama}: ${rupiah(Number(b.total) + Number(b.potong_nota ?? 0))}`) : [t.ringkas]), ...(t.jenis !== 'retur' && t.baris.some((b) => Number(b.potong_nota)) ? [`Diskon nota: -${rupiah(t.baris.reduce((a, b) => a + Number(b.potong_nota ?? 0), 0))}`] : []), `Total: ${rupiah(total)}`, `Bayar: ${namaBayar(t)}`, '', bisnis.nota.penutup].join('\n').trim();
  return (<div className="grid gap-3"><div ref={lembar}>
    <Struk
      nama={bisnis.nama} ket={[bisnis.nota.alamat, bisnis.nota.telepon, `${tempat}${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, t.nomor].filter(Boolean).join(', ')}
      baris={t.baris.length ? t.baris.map((b) => ({ judul: b.nama, ket: `${angkaBiasa(b.jumlah)} ${b.satuan} x ${rupiah(Number(b.harga_awal && Number(b.harga_awal) > Number(b.harga) ? b.harga_awal : b.harga))}`, nilai: rupiah(t.jenis === 'retur' ? Number(b.total) : nilaiAwal(b) + tambahanBaris(b)) })) : t.ringkas.split(', ').map((r) => ({ judul: r, nilai: '' }))}
      total={[...(hemat > 0 && t.jenis !== 'retur' ? [['Sebelum diskon', rupiah(awal)], ['Diskon', `-${rupiah(hemat)}`]] as [string, string][] : []), ['Total', rupiah(total)], ...(t.bayar ? t.bayar.map((b): [string, string] => [NAMA_CARA[b.cara], rupiah(Number(b.jumlah))]) : [['Dibayar pakai', NAMA_CARA[t.cara_bayar]] as [string, string]]), ...(tunai ? [['Uang tunai', rupiah(tunai)], ['Kembalian', rupiah(kembalian)]] as [string, string][] : [])]}
    >
      {(t.pelanggan || rincian.length > 0) && <dl className="grid gap-1 pt-4 text-[0.9375rem]">{t.pelanggan && <div className="flex justify-between gap-4"><dt>Pelanggan</dt><dd>{t.pelanggan}</dd></div>}{rincian.map(([m, n]) => <div key={m} className="flex justify-between gap-4"><dt>{cariModul(m)?.isian?.label ?? cariKhas(bisnis.subkategori, m)?.label}</dt><dd className="text-right">{n}</dd></div>)}</dl>}
      {bisnis.nota.penutup && <p className="pt-5 text-center text-sekunder">{bisnis.nota.penutup}</p>}
    </Struk></div>
    <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => cetak(lembar.current, bisnis.cabang.find((c) => c.id === cabang)?.perangkat?.find((p) => p.printer)?.printer)}><PrinterIcon />Cetak</Button><Button variant="secondary" onClick={() => bagikan(`Nota ${t.nomor}`, teks)}><Share2Icon />Bagikan</Button></div>{t.jenis !== 'titipan' && <KirimNota jenis="transaksi" id={t.id} teks="Kirim tautan nota" bisaMatiin={lama} />}</div>
  );
}
