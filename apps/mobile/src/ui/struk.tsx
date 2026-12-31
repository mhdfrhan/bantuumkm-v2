import { useEffect, useState, type ReactNode } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { type IsiStruk, KOLOM, type LebarKertas, susunStruk } from '@bantu/data/cetak';
import { garisKode, jalurKode, lebarKode } from '@bantu/data/label';
import { B, Judul, Kotak, T, Tekan } from './dasar';
import { LEPAS, rupiah } from './gerak';
import { useLayar, W } from './warna';

/** Tepi bawah kertas yang bergerigi, selebar kertasnya. */
export function Gerigi({ l }: { l: number }) {
  const gigi = Math.max(Math.round(l / 12), 1);
  return l > 0 ? <Svg width={l} height={7} viewBox={`0 0 ${gigi * 2} 1`} preserveAspectRatio="none"><Path d={`M0 0 ${Array.from({ length: gigi }, (_, i) => `L${i * 2 + 1} 1 L${i * 2 + 2} 0`).join(' ')} Z`} fill={W.putih} /></Svg> : null;
}
/** Struk atas nama usaha pelanggan. Kertasnya turun dari celah printer, tepi bawahnya halus atau bergerigi sesuai pilihan pemilik. */
export function Struk({ nama, ket, baris, total, children, bentuk = 'halus', logo, tagline, kaki = [] }: { bentuk?: 'halus' | 'gerigi'; logo?: string; tagline?: string; kaki?: string[]; nama: string; ket: string; baris: { judul: string; ket?: string; nilai: string }[]; total: [label: string, nilai: string][]; children?: ReactNode }) {
  const [{ l, t }, ukur] = useState({ l: 0, t: 0 });
  const diam = useReducedMotion();
  const v = useSharedValue(diam ? 1 : 0);
  const ada = t > 0;
  useEffect(() => { if (ada) v.value = withTiming(1, { duration: diam ? 0 : 620, easing: LEPAS }); }, [ada, diam, v]);
  const turun = useAnimatedStyle(() => ({ transform: [{ translateY: (v.value - 1) * t }], opacity: t ? 1 : 0 }));
  return (
    <Kotak alas="krem" r={24} style={{ padding: 18, paddingBottom: 24, alignItems: 'center' }}>
      <Kotak alas="teks" r={7} style={{ height: 14, width: '100%', maxWidth: 350 }} />
      <View style={{ marginTop: -7, width: '92%', maxWidth: 322, overflow: 'hidden' }}>
        <Animated.View onLayout={(e) => ukur({ l: e.nativeEvent.layout.width, t: e.nativeEvent.layout.height })} style={turun}>
          <View style={{ backgroundColor: W.putih, paddingHorizontal: 18, paddingTop: 32, paddingBottom: 20, ...(bentuk === 'halus' && { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }) }}>
            {!!logo && <Image source={{ uri: logo }} accessibilityLabel={`Logo ${nama}`} resizeMode="contain" style={{ height: 72, marginBottom: 10 }} />}
            <Judul s={20} rata="center">{nama}</Judul>
            {!!tagline && <T s={16} rata="center">{tagline}</T>}
            {!!ket && <T s={15} w="sekunder" rata="center">{ket}</T>}
            <View style={{ gap: 11, paddingTop: 18 }}>{baris.map((b, i) => <Kotak key={i} baris antara gap={14} style={{ alignItems: 'flex-start' }}><Kotak isi><B s={16}>{b.judul}</B>{b.ket && <T s={15} w="sekunder">{b.ket}</T>}</Kotak><T s={16} angka>{b.nilai}</T></Kotak>)}</View>
            <View style={{ gap: 7, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderColor: W.garis }}>{total.map(([a, n]) => <Kotak key={a} baris antara gap={14}><T s={16} style={{ flexShrink: 1 }}>{a}</T><T s={a === 'Total' ? 24 : 16} x={a === 'Total'} b angka>{n}</T></Kotak>)}</View>
            {children}
            {kaki.length > 0 && <View style={{ paddingTop: 14 }}>{kaki.map((k) => <T key={k} s={15} w="sekunder" rata="center">{k}</T>)}</View>}
          </View>
          {bentuk === 'gerigi' && <Gerigi l={l} />}
        </Animated.View>
      </View>
    </Kotak>
  );
}

function KodeBatang({ kode }: { kode: string }) {
  const garis = garisKode(kode);
  return garis && <Svg width="75%" height={52} viewBox={`0 0 ${lebarKode(garis)} 1`} preserveAspectRatio="none" style={{ alignSelf: 'center', marginVertical: 6 }} accessibilityLabel={`Kode ${kode}`}><Path d={jalurKode(garis)} fill={W.teks} /></Svg>;
}
/** Contoh hasil printer thermal: hurufnya sama lebar dan jumlah per barisnya persis seperti di kertas. */
export function KertasCetak({ isi, kertas }: { isi: IsiStruk; kertas: LebarKertas }) {
  const [l, ukur] = useState(0);
  const u = Math.floor((l / KOLOM[kertas] / 0.602) * 10) / 10;
  return (
    <View style={{ gap: 10 }}>
      <Kotak alas="abu" r={24} style={{ padding: 16, alignItems: 'center' }}>
        <View style={{ backgroundColor: W.putih, width: '100%', maxWidth: kertas === '58' ? 330 : 460, paddingHorizontal: 12, paddingVertical: 20 }}>
          <View onLayout={(e) => ukur(e.nativeEvent.layout.width)}>{l > 0 && susunStruk(isi, kertas).map((b, i) => (b.kode ? <KodeBatang key={i} kode={b.kode} /> : <Text key={i} maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: u, lineHeight: u * (b.tinggi ? 2.1 : 1.45), fontWeight: b.tebal ? '700' : '400', color: W.teks, textAlign: 'center' }}>{(b.tengah ? b.teks.padStart((KOLOM[kertas] + b.teks.length) >> 1) : b.teks).padEnd(KOLOM[kertas], '\u00a0').replace(/ /g, '\u00a0')}</Text>))}</View>
        </View>
      </Kotak>
      <T s={16} w="sekunder">Ini contoh hasilnya di kertas {kertas} mm. Belum ada kertas yang keluar.</T>
    </View>
  );
}

export type TitikTren = { label: string; panjang: string; nilai: number };
function Tiang({ bagian, n, nyala }: { bagian: number; n: number; nyala: boolean }) {
  const diam = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => { v.value = diam ? bagian : withDelay(Math.min(n, 6) * 26, withTiming(bagian, { duration: 480, easing: LEPAS })); }, [bagian, n, diam, v]);
  return <Animated.View style={[{ width: '100%', maxWidth: 56, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: nyala ? W.hijau : W.pudar }, useAnimatedStyle(() => ({ height: `${v.value * 100}%` }))]} />;
}
/** Grafik batang satu rangkaian. Yang tertinggi diberi angka, sisanya muncul saat disentuh. */
export function Tren({ judul, titik, t = 180, tulis = rupiah }: { judul: string; titik: TitikTren[]; t?: number; /** Buat angka selain uang. */ tulis?: (n: number) => string }) {
  const atas = Math.max(...titik.map((x) => x.nilai), 1);
  const puncak = titik.findIndex((x) => x.nilai === atas);
  const [dipilih, pilih] = useState<number | null>(null);
  const [l, ukur] = useState(0);
  const kini = dipilih ?? puncak;
  /* Kalau tempatnya sempit, tulisan tanggalnya dijarangkan supaya tidak bertabrakan. */
  const loncat = l ? Math.ceil(46 / (l / titik.length)) : 1;
  return (
    <View style={{ gap: 18 }}>
      <Kotak baris antara lipat style={{ columnGap: 20, rowGap: 2 }}><Judul s={20}>{judul}</Judul><T s={16} w="sekunder" angka>{titik[kini] ? <>{titik[kini].panjang} <B w="teks">{tulis(titik[kini].nilai)}</B></> : 'Belum ada jualan'}</T></Kotak>
      <View>
        <View onLayout={(e) => ukur(e.nativeEvent.layout.width)} style={{ height: t, flexDirection: 'row', gap: 2, borderBottomWidth: 2, borderColor: W.garis }}>
          {titik.map((x, i) => <Tekan key={x.panjang} skala={1} label={`${x.panjang}, ${tulis(x.nilai)}`} onTekan={() => pilih(i === dipilih ? null : i)} luar={{ flex: 1 }} style={{ height: '100%', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: '6%' }}><Tiang bagian={x.nilai / atas} n={i} nyala={i === kini} /></Tekan>)}
        </View>
        <View style={{ flexDirection: 'row', gap: 2, paddingTop: 8 }} aria-hidden>{titik.map((x, i) => <View key={x.panjang} style={{ flex: 1, alignItems: 'center' }}>{i % loncat === 0 && <T s={15} b={i === kini} w={i === kini ? 'teks' : 'sekunder'} numberOfLines={1} style={{ minWidth: 46, textAlign: 'center' }}>{x.label}</T>}</View>)}</View>
      </View>
    </View>
  );
}
