import { createContext, isValidElement, use, useEffect, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { ChevronRightIcon } from 'lucide-react-native';
import { B, Judul, Kotak, T, Tekan, Tombol } from './dasar';
import { Denyut, DiPanel, Lompat, Naik, Samping } from './gerak';
import { Gambar, type NamaGambar } from './gambar';
import { useLayar, W } from './warna';

export const Daftar = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <Kotak alas="putih" r={28} p={8} gap={2} style={style}>{children}</Kotak>;
/** Satu baris daftar. Kalau `onTekan` diisi, seluruh barisnya jadi tombol. */
/** Label di kolom kanan sebuah baris ikut rata kanan, sejajar sama angkanya. */
const DiKanan = createContext(false);
export function Baris({ n = 0, depan, judul, ket, kanan, bawah, onTekan, ringkas, lebar }: { n?: number; depan?: ReactNode; judul: ReactNode; ket?: ReactNode; kanan?: ReactNode; bawah?: ReactNode; onTekan?: () => void; /** Sebaris pendek. Gambar dan batangnya disembunyikan, angka dan tandanya tetap ada. */ ringkas?: boolean; /** Judulnya selalu selebar baris, misalnya karena di kanannya ada angka dan tanda. */ lebar?: boolean }) {
  if (ringkas) { depan = undefined; bawah = undefined; }
  const gaya = { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, paddingHorizontal: 12, paddingVertical: ringkas ? 5 : 12, minHeight: ringkas ? 48 : 60 } as const;
  const { sempit, kecil } = useLayar();
  const panah = isValidElement(kanan) && kanan.type === ChevronRightIcon;
  /* Nama yang panjang dapat selebar barisnya, angkanya turun ke sebelah keterangannya. Sama dengan di web. */
  const panjang = kecil && !sempit && !ringkas && !panah && (lebar ?? (typeof judul === 'string' && judul.length > 20));
  /* Panah saja nggak perlu pindah ke bawah. */
  const turun = sempit && !!kanan && !panah;
  const tulisan = typeof ket === 'string' ? <T s={16} w="sekunder">{ket}</T> : ket;
  const isi = <>{depan}<Kotak isi gap={2}><B>{judul}</B>{panjang && kanan ? <Kotak baris gap={12} style={{ alignItems: 'flex-start' }}><View style={{ flex: 1 }}>{tulisan}</View><View style={{ alignItems: 'flex-end', gap: 4, maxWidth: '60%' }}><DiKanan value>{kanan}</DiKanan></View></Kotak> : tulisan}{turun && <Kotak baris lipat gap={8} style={{ paddingTop: 2 }}>{kanan}</Kotak>}</Kotak>{kanan && !turun && !panjang && <View style={ringkas ? { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', columnGap: 8, rowGap: 2, maxWidth: '58%' } : { alignItems: 'flex-end', gap: 4, maxWidth: '54%' }}><DiKanan value>{kanan}</DiKanan></View>}</>;
  return <Samping n={n}>{onTekan ? <Tekan skala={0.985} onTekan={onTekan} style={gaya}>{isi}</Tekan> : <View style={gaya}>{isi}</View>}{bawah && <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>{bawah}</View>}</Samping>;
}
const NADA = { aman: 'mint', tunggu: 'krem', penting: 'peach', biasa: 'abu' } as const;
export function Lencana({ nada = 'biasa', teks }: { nada?: keyof typeof NADA; teks: string }) { const kanan = use(DiKanan); return <Kotak alas={NADA[nada]} r={9} px={10} py={4} style={{ alignSelf: kanan ? 'flex-end' : 'flex-start', maxWidth: '100%' }}><B s={15} rata={kanan ? 'right' : undefined}>{teks}</B></Kotak>; }

/** Kartu putih dengan judul, dipakai di banyak halaman. */
export const Kartu = ({ judul, kanan, children, n = 0, style, alas = 'putih' }: { judul?: string; kanan?: ReactNode; children?: ReactNode; n?: number; style?: StyleProp<ViewStyle>; alas?: 'putih' | 'mint' | 'krem' | 'biru' | 'peach' | 'terang' }) => (
  <Naik n={n} style={[{ backgroundColor: W[alas], borderRadius: 28, padding: 20, gap: 14 }, style]}>{judul && <Kotak baris antara gap={12}><Judul s={20} style={{ flex: 1 }}>{judul}</Judul>{kanan}</Kotak>}{children}</Naik>
);

/** Kotak pengganti selama data diambil. Baru kelihatan kalau agak lama, dan di dalam panel cuma sebaris supaya tingginya nggak naik lalu turun lagi. */
export function Memuat({ baris = 4 }: { baris?: number }) {
  const diPanel = use(DiPanel);
  const [lama, atur] = useState(false);
  useEffect(() => { const t = setTimeout(() => atur(true), 160); return () => clearTimeout(t); }, []);
  return <View accessibilityLabel="Lagi diambil" role="status" style={{ gap: 12, opacity: lama ? 1 : 0 }}>{Array.from({ length: diPanel ? 1 : baris }, (_, i) => <View key={i} style={{ opacity: 1 - i * 0.18 }}><Denyut style={{ height: diPanel ? 48 : 76, borderRadius: diPanel ? 18 : 24, backgroundColor: diPanel ? W.abu : W.putih }} /></View>)}</View>;
}
/** Keadaan kosong, gagal, atau tanpa izin: sebabnya apa dan langkah berikutnya apa. */
export function Keadaan({ gambar, judul, children, tindakan }: { gambar: NamaGambar; judul: string; children?: ReactNode; tindakan?: ReactNode }) {
  const { pendek } = useLayar();
  return (
    <Kotak alas="putih" r={28} px={24} py={pendek ? 20 : 40} gap={6} style={{ alignItems: 'center' }}>
      <Lompat><Gambar nama={gambar} u={pendek ? 84 : 128} /></Lompat>
      <Naik n={1} style={{ paddingTop: 10 }}><Judul s={24} rata="center">{judul}</Judul></Naik>
      {children && <Naik n={2} style={{ maxWidth: 400 }}><T rata="center" w="sekunder">{children}</T></Naik>}
      {tindakan && <Naik n={3} style={{ paddingTop: 14 }}>{tindakan}</Naik>}
    </Kotak>
  );
}
export const Gagal = ({ pesan, onUlang }: { pesan: string; onUlang: () => void }) => <Keadaan gambar="servis" judul="Yah, belum kebuka" tindakan={<Tombol teks="Coba lagi" onTekan={onUlang} />}>{pesan}</Keadaan>;
/** Pasangan label dan nilai, satu baris satu. */
/** Nomor HP dan uang jangan patah di tengah, mengecil saja kalau hurufnya besar. */
const UTUH = /^[-+]?(Rp)?[\d.,]+$/;
export const Rinci = ({ isi, style }: { isi: readonly (readonly [string, ReactNode, string?])[]; style?: StyleProp<ViewStyle> }) => <View style={style}>{isi.map(([l, n, ket], i) => <Kotak key={`${l}${i}`} baris antara gap={14} style={{ minHeight: 44, paddingVertical: 5 }}><Kotak isi><T>{l}</T>{!!ket && <T s={15} w="sekunder">{ket}</T>}</Kotak>{typeof n === 'string' ? <B rata="right" {...(UTUH.test(n) && { numberOfLines: 1, adjustsFontSizeToFit: true })} style={{ flexShrink: 1, maxWidth: '62%' }}>{n}</B> : n}</Kotak>)}</View>;
