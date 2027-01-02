import { Platform, Share, View } from 'react-native';
import { PrinterIcon, SendIcon } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState } from 'react';
import { useRouter } from 'expo-router';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { bagianBayar } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { isiStrukNota, NAMA_CARA } from '@bantu/data/isi-struk';
import type { Transaksi } from '@bantu/data/tipe';
import { ADA_ALAT, cetakStruk } from '@/lib/alat-hp';
import { formatJam, formatPanjang } from '@/lib/format';
import { layanan, perangkat } from '@/lib/layanan';
import { Kotak, T, Tombol } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { KertasCetak, Struk } from '@/ui/struk';
import { IsiKirim } from './kirim-nota';
import { useAmbil, useRuang } from './ruang';

export { NAMA_CARA };
export const namaBayar = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>) => bagianBayar(t).map((b) => NAMA_CARA[b.cara]).join(' + ');

/** Lewat menu bagikan di HP. Di browser yang belum punya, teksnya disalin. */
export async function bagikan(judul: string, teks: string) {
  try {
    if (Platform.OS === 'web' && !navigator.share) { await navigator.clipboard.writeText(teks); kabari('Udah disalin. Tinggal tempel di chat'); }
    else await Share.share({ title: judul, message: teks });
  } catch (g) { if ((g as Error).name !== 'AbortError') kabari('Belum bisa dibagikan dari sini.'); }
}
const pernah = new Set<string>();
const sekali = (id: string) => !pernah.has(id) && !!pernah.add(id);
/** Isi nota dibaca dari catatan transaksinya, bukan dari keranjang yang sedang terbuka. */
export function StrukNota({ t, tunai, kembalian = 0, lama }: { t: Transaksi; tunai?: number; kembalian?: number; /** Dibuka dari riwayat, bukan yang barusan dibayar. */ lama?: boolean }) {
  const { bisnis, cabang } = useRuang();
  const { printer, alamat, otomatis } = perangkat.usePakai();
  const router = useRouter();
  const { hias, logo: ada } = bisnis.nota;
  const logo = useAmbil(`logo|${ada ?? ''}`, async () => (ada ? layanan.logoUsaha(bisnis.id) : { ok: true as const, data: '' })).data || undefined;
  const total = Number(t.total);
  const teks = [bisnis.nama, `${t.nomor}, ${formatPanjang(t.waktu)} ${formatJam(t.waktu)}`, '', ...(t.baris.length ? t.baris.map((b) => `${angkaBiasa(b.jumlah)} ${b.satuan} ${b.nama}: ${rupiah(Number(b.total) + Number(b.potong_nota ?? 0))}`) : [t.ringkas]), ...(t.jenis !== 'retur' && t.baris.some((b) => Number(b.potong_nota)) ? [`Diskon nota: -${rupiah(t.baris.reduce((a, b) => a + Number(b.potong_nota ?? 0), 0))}`] : []), ...barisTambahan(t.tambahan).map(([l, x]) => `${l}: ${rupiah(x)}`), `Total: ${rupiah(total)}`, `Bayar: ${namaBayar(t)}`, '', bisnis.nota.penutup].join('\n').trim();
  /* Struk di layar dan di kertas memakai isi yang sama. */
  const isi = isiStrukNota(t, bisnis, cabang, { rupiah, formatPanjang, formatJam }, tunai, kembalian);
  /* Gagal mencetak tidak pernah membatalkan notanya. Kalau alatnya nggak ada, yang muncul contoh hasil cetaknya. */
  const [lihat, aturLihat] = useState(false);
  const [kirim, aturKirim] = useState(false);
  const [nyetak, aturNyetak] = useState(false);
  const cetak = async () => { if (printer && alamat) { aturNyetak(true); const h = await cetakStruk(alamat.id, isi, printer, logo); aturNyetak(false); if (h) ingatkan(h); else kabari('Notanya udah dikirim ke printer'); } else if (printer && !ADA_ALAT) aturLihat(!lihat); else kabari(printer ? 'Printernya belum disambungin' : 'Printernya belum dipilih', { teks: 'Pilih', jalankan: () => router.replace('/perangkat' as never) }); };
  /* Cuma sekali, cuma buat yang barusan dibayar, dan cuma kalau dinyalain di HP ini. */
  const sendiri = useEffectEvent(() => { if (!lama && otomatis && printer && alamat && sekali(t.id)) void cetak(); });
  useEffect(() => { const n = setTimeout(sendiri, 0); return () => clearTimeout(n); }, []);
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
