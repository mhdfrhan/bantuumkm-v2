import { Platform, Share, View } from 'react-native';
import { PrinterIcon, SendIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { bagianBayar, nilaiAwal, potonganBaris, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { sosmedNota } from '@bantu/data/nota';
import { type IsiStruk } from '@bantu/data/cetak';
import { cariKhas } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import { barisPoin, tulisPoin } from '@bantu/data/poin';
import type { CaraBayar, Transaksi } from '@bantu/data/tipe';
import { ADA_ALAT, cetakStruk } from '@/lib/alat-hp';
import { formatJam, formatPanjang } from '@/lib/format';
import { layanan, perangkat } from '@/lib/layanan';
import { Kotak, T, Tombol } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { KertasCetak, Struk } from '@/ui/struk';
import { IsiKirim } from './kirim-nota';
import { useAmbil, useRuang } from './ruang';

export const NAMA_CARA: Record<CaraBayar, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer', nanti: 'Bayar nanti' };
export const namaBayar = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>) => bagianBayar(t).map((b) => NAMA_CARA[b.cara]).join(' + ');

/** Lewat menu bagikan di HP. Di browser yang belum punya, teksnya disalin. */
export async function bagikan(judul: string, teks: string) {
  try {
    if (Platform.OS === 'web' && !navigator.share) { await navigator.clipboard.writeText(teks); kabari('Udah disalin. Tinggal tempel di chat'); }
    else await Share.share({ title: judul, message: teks });
  } catch (g) { if ((g as Error).name !== 'AbortError') kabari('Belum bisa dibagikan dari sini.'); }
}
/** Isi nota dibaca dari catatan transaksinya, bukan dari keranjang yang sedang terbuka. */
export function StrukNota({ t, tunai, kembalian = 0, lama }: { t: Transaksi; tunai?: number; kembalian?: number; /** Dibuka dari riwayat, bukan yang barusan dibayar. */ lama?: boolean }) {
  const { bisnis, cabang } = useRuang();
  const { printer, alamat } = perangkat.usePakai();
  const router = useRouter();
  const { hias, logo: ada } = bisnis.nota;
  const logo = useAmbil(`logo|${ada ?? ''}`, async () => (ada ? layanan.logoUsaha(bisnis.id) : { ok: true as const, data: '' })).data || undefined;
  const total = Number(t.total);
  const hemat = t.baris.reduce((a, b) => a + potonganBaris(b), 0);
  const awal = t.baris.reduce((a, b) => a + nilaiAwal(b) + tambahanBaris(b), 0);
  const tempat = bisnis.cabang.length > 1 ? `${bisnis.cabang.find((c) => c.id === cabang)!.nama}, ` : '';
  const rincian = Object.entries(t.rincian).filter(([, n]) => n);
  const teks = [bisnis.nama, `${t.nomor}, ${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, '', ...(t.baris.length ? t.baris.map((b) => `${angkaBiasa(b.jumlah)} ${b.satuan} ${b.nama}: ${rupiah(Number(b.total) + Number(b.potong_nota ?? 0))}`) : [t.ringkas]), ...(t.jenis !== 'retur' && t.baris.some((b) => Number(b.potong_nota)) ? [`Diskon nota: -${rupiah(t.baris.reduce((a, b) => a + Number(b.potong_nota ?? 0), 0))}`] : []), ...barisTambahan(t.tambahan).map(([l, x]) => `${l}: ${rupiah(x)}`), `Total: ${rupiah(total)}`, `Bayar: ${namaBayar(t)}`, '', bisnis.nota.penutup].join('\n').trim();
  /* Struk di layar dan di kertas memakai isi yang sama. */
  const isi: IsiStruk = {
    nama: bisnis.nama, ket: [bisnis.nota.alamat, bisnis.nota.telepon, `${tempat}${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, t.nomor === 'Belum terkirim' ? t.nomor : `Nota ${t.nomor}`].filter((x): x is string => !!x),
    baris: t.baris.length ? t.baris.map((b) => ({ judul: b.nama, ket: `${angkaBiasa(b.jumlah)} ${b.satuan} x ${rupiah(Number(b.harga_awal && Number(b.harga_awal) > Number(b.harga) ? b.harga_awal : b.harga))}`, nilai: rupiah(t.jenis === 'retur' ? Number(b.total) : nilaiAwal(b) + tambahanBaris(b)) })) : t.ringkas.split(', ').map((r) => ({ judul: r, nilai: '' })),
    total: [...(hemat > 0 && t.jenis !== 'retur' ? [['Sebelum diskon', rupiah(awal)], ['Diskon', `-${rupiah(hemat)}`]] as [string, string][] : Number(t.poin) > 0 && t.jenis !== 'retur' ? [['Sebelum poin', rupiah(awal)]] as [string, string][] : t.tambahan?.length && t.baris.length ? [['Harga barang', rupiah(t.jenis === 'retur' ? -t.baris.reduce((a, b) => a + Number(b.total), 0) : awal)]] as [string, string][] : []), ...barisPoin(t), ...barisTambahan(t.tambahan).map(([l, x]): [string, string] => [l, rupiah(x)]), ['Total', rupiah(total)], ...(t.bayar ? t.bayar.map((b): [string, string] => [NAMA_CARA[b.cara], rupiah(Number(b.jumlah))]) : [['Dibayar pakai', NAMA_CARA[t.cara_bayar]] as [string, string]]), ...(tunai ? [['Uang tunai', rupiah(tunai)], ['Kembalian', rupiah(kembalian)]] as [string, string][] : [])],
    bawah: [...(t.pelanggan ? [['Pelanggan', t.pelanggan] as [string, string]] : []), ...(Number(t.utang) > 0 && t.jatuh_tempo ? [['Janji bayar', formatPanjang(t.jatuh_tempo)] as [string, string]] : []), ...(t.poin_dapat ? [['Dapat', tulisPoin(t.poin_dapat)] as [string, string]] : []), ...rincian.map(([m, n]): [string, string] => [cariModul(m)?.isian?.label ?? cariKhas(bisnis.subkategori, m)?.label ?? m, n])],
    penutup: bisnis.nota.penutup, tagline: hias?.tagline, kaki: sosmedNota(hias).map((x) => `${x.nama} ${x.isi}`),
  };
  /* Gagal mencetak tidak pernah membatalkan notanya. Kalau alatnya nggak ada, yang muncul contoh hasil cetaknya. */
  const [lihat, aturLihat] = useState(false);
  const [kirim, aturKirim] = useState(false);
  const [nyetak, aturNyetak] = useState(false);
  const cetak = async () => { if (printer && alamat) { aturNyetak(true); const h = await cetakStruk(alamat.id, isi, printer, logo); aturNyetak(false); if (h) ingatkan(h); else kabari('Notanya udah dikirim ke printer'); } else if (printer && !ADA_ALAT) aturLihat(!lihat); else kabari(printer ? 'Printernya belum disambungin' : 'Printernya belum dipilih', { teks: 'Pilih', jalankan: () => router.replace('/perangkat' as never) }); };
  const kecil = (label: string, n: string) => <Kotak key={label} baris antara gap={12}><T s={15}>{label}</T><T s={15} rata="right" style={{ flexShrink: 1 }}>{n}</T></Kotak>;
  /* Yang barusan dibayar tombolnya di atas, karena itu yang ditunggu pembelinya. */
  const aksi = <>
    <Kotak baris gap={8}><Tombol gaya="kedua" Ikon={PrinterIcon} mati={nyetak} teks={nyetak ? 'Lagi nyetak' : lihat ? 'Tutup' : 'Cetak'} onTekan={() => void cetak()} penuh />{t.jenis !== 'titipan' && <Tombol gaya="kedua" Ikon={SendIcon} teks="Kirim" onTekan={() => aturKirim(!kirim)} penuh />}</Kotak>
    {kirim && <IsiKirim jenis="transaksi" nota={t} bisaMatiin={lama} onMati={() => aturKirim(false)} onKirim={bagikan} polos={t.nomor === 'Belum terkirim' ? teks : undefined} />}
  </>;
  return (
    <View style={{ gap: 10 }}>
      {!lama && aksi}
      {lihat && printer ? <KertasCetak isi={isi} kertas={printer} /> : <Struk
        bentuk={hias?.bentuk} logo={logo} tagline={isi.tagline} kaki={isi.kaki} nama={isi.nama} ket={isi.ket.join('\n')} baris={isi.baris} total={isi.total}
      >
        {isi.bawah.length > 0 && <View style={{ gap: 4, paddingTop: 14 }}>{isi.bawah.map(([a, n]) => kecil(a, n))}</View>}
        {!!isi.penutup && <T s={16} w="sekunder" rata="center" style={{ paddingTop: 16 }}>{isi.penutup}</T>}
      </Struk>}
      {lama && aksi}
    </View>
  );
}
