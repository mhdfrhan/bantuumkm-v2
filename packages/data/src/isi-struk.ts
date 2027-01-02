/* Isi nota buat printer thermal. Dashboard dan aplikasi memakai yang ini, jadi kertasnya sama dari mana pun dicetak. */
import { barisTambahan } from './biaya-nota';
import type { IsiStruk } from './cetak';
import { nilaiAwal, potonganBaris, tambahanBaris } from './harga';
import { angkaBiasa } from './hitung';
import { cariKhas } from './khas';
import { sosmedNota } from './nota';
import { cariModul } from './peta';
import { barisPoin, tulisPoin } from './poin';
import type { Bisnis, CaraBayar, Transaksi } from './tipe';

export const NAMA_CARA: Record<CaraBayar, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer', nanti: 'Bayar nanti' };
type Tulis = { rupiah: (n: number) => string; formatPanjang: (w: string) => string; formatJam: (w: string) => string };
export function isiStrukNota(t: Transaksi, bisnis: Bisnis, cabang: string, { rupiah, formatPanjang, formatJam }: Tulis, tunai?: number, kembalian = 0): IsiStruk {
  const { hias } = bisnis.nota;
  const total = Number(t.total);
  const hemat = t.baris.reduce((a, b) => a + potonganBaris(b), 0);
  const awal = t.baris.reduce((a, b) => a + nilaiAwal(b) + tambahanBaris(b), 0);
  const tempat = bisnis.cabang.length > 1 ? `${bisnis.cabang.find((c) => c.id === cabang)!.nama}, ` : '';
  const rincian = Object.entries(t.rincian).filter(([, n]) => n);
  return {
    nama: bisnis.nama, ket: [bisnis.nota.alamat, bisnis.nota.telepon, `${tempat}${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, t.nomor === 'Belum terkirim' ? t.nomor : `Nota ${t.nomor}`].filter((x): x is string => !!x),
    baris: t.baris.length ? t.baris.map((b) => ({ judul: b.nama, ket: `${angkaBiasa(b.jumlah)} ${b.satuan} x ${rupiah(Number(b.harga_awal && Number(b.harga_awal) > Number(b.harga) ? b.harga_awal : b.harga))}`, nilai: rupiah(t.jenis === 'retur' ? Number(b.total) : nilaiAwal(b) + tambahanBaris(b)) })) : t.ringkas.split(', ').map((r) => ({ judul: r, nilai: '' })),
    total: [...(hemat > 0 && t.jenis !== 'retur' ? [['Sebelum diskon', rupiah(awal)], ['Diskon', `-${rupiah(hemat)}`]] as [string, string][] : Number(t.poin) > 0 && t.jenis !== 'retur' ? [['Sebelum poin', rupiah(awal)]] as [string, string][] : t.tambahan?.length && t.baris.length ? [['Harga barang', rupiah(t.jenis === 'retur' ? -t.baris.reduce((a, b) => a + Number(b.total), 0) : awal)]] as [string, string][] : []), ...barisPoin(t), ...barisTambahan(t.tambahan).map(([l, x]): [string, string] => [l, rupiah(x)]), ['Total', rupiah(total)], ...(t.bayar ? t.bayar.map((b): [string, string] => [NAMA_CARA[b.cara], rupiah(Number(b.jumlah))]) : [['Dibayar pakai', NAMA_CARA[t.cara_bayar]] as [string, string]]), ...(tunai ? [['Uang tunai', rupiah(tunai)], ['Kembalian', rupiah(kembalian)]] as [string, string][] : [])],
    bawah: [...(t.pelanggan ? [['Pelanggan', t.pelanggan] as [string, string]] : []), ...(Number(t.utang) > 0 && t.jatuh_tempo ? [['Janji bayar', formatPanjang(t.jatuh_tempo)] as [string, string]] : []), ...(t.poin_dapat ? [['Dapat', tulisPoin(t.poin_dapat)] as [string, string]] : []), ...rincian.map(([m, n]): [string, string] => [cariModul(m)?.isian?.label ?? cariKhas(bisnis.subkategori, m)?.label ?? m, n])],
    penutup: bisnis.nota.penutup, tagline: hias?.tagline, kaki: sosmedNota(hias).map((x) => `${x.nama} ${x.isi}`),
  };
}
