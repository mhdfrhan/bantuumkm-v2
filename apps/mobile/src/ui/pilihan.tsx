import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { B, Kotak, T, Tekan } from './dasar';
import { PEGAS } from './gerak';
import { W, type Warna } from './warna';

/** Pilihan satu dari beberapa, dibagi rata sesuai jumlah kolomnya. */
export function Pilihan<X extends string>({ label, opsi, nilai, onUbah, tanpaLabel, alas = 'abu', kolom = opsi.length, style }: { label: string; opsi: readonly { nilai: X; teks: string }[]; nilai: X; onUbah: (n: X) => void; tanpaLabel?: boolean; alas?: Warna; kolom?: number; style?: StyleProp<ViewStyle> }) {
  /* Baris terakhir selalu penuh, dan nggak ada satu pilihan yang turun sendirian kalau bisa dibagi rata. */
  const banyak = opsi.length, petak = kolom === 3 && banyak === 4 ? 2 : Math.min(kolom, banyak), ekor = banyak % petak;
  return (
    <View style={style} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {!tanpaLabel && <B style={{ paddingBottom: 9 }}>{label}</B>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>
        {opsi.map((o, n) => {
          const ya = o.nilai === nilai;
          return <View key={o.nilai} style={{ width: `${100 / (n >= banyak - ekor ? ekor : petak)}%`, padding: 4 }}><Tekan peran="radio" keadaan={{ checked: ya }} onTekan={() => onUbah(o.nilai)} style={{ minHeight: 50, borderRadius: 16, paddingHorizontal: 2, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? W.hijau : W[alas] }}><B rata="center" w={ya ? 'putih' : 'teks'}>{o.teks}</B></Tekan></View>;
        })}
      </View>
    </View>
  );
}
/** Deretan pilihan bulat yang bisa digeser ke samping kalau tidak muat. */
export function Keping<X extends string | null>({ label, opsi, nilai, onUbah, tepi = 0, alas = 'putih', nyala = 'teks', banyak }: { /** Kalau diisi, boleh lebih dari satu yang nyala. */ banyak?: readonly X[]; label: string; opsi: readonly { nilai: X; teks: string }[]; nilai: X; onUbah: (n: X) => void; tepi?: number; alas?: Warna; nyala?: Warna }) {
  const deret = useRef<ComponentRef<typeof ScrollView>>(null);
  /* Yang dipilih digeser ke tempat yang kelihatan, jadi nggak kepotong di pinggir. */
  const letak = useRef(new Map<X, number>());
  const lihat = () => { const x = letak.current.get(nilai); if (x !== undefined) deret.current?.scrollTo({ x: Math.max(x - 72, 0), animated: true }); };
  useEffect(lihat, [nilai]);
  return (
    <ScrollView ref={deret} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityLabel={label} style={{ flexGrow: 0, marginHorizontal: -tepi }} contentContainerStyle={{ gap: 8, paddingHorizontal: tepi }}>
      {opsi.map((o) => { const ya = banyak ? banyak.includes(o.nilai) : o.nilai === nilai; return <View key={o.nilai ?? 'semua'} onLayout={(e) => { letak.current.set(o.nilai, e.nativeEvent.layout.x); if (o.nilai === nilai) lihat(); }}><Tekan keadaan={{ selected: ya }} onTekan={() => onUbah(o.nilai)} style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: W[ya ? nyala : alas] }}><B s={16} w={ya ? 'putih' : 'teks'}>{o.teks}</B></Tekan></View>; })}
    </ScrollView>
  );
}
function Geser({ nyala }: { nyala: boolean }) {
  const diam = useReducedMotion();
  const v = useSharedValue(nyala ? 1 : 0);
  useEffect(() => { v.value = withTiming(nyala ? 1 : 0, { duration: diam ? 0 : 280, easing: PEGAS }); }, [nyala, diam, v]);
  const alas = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(Math.min(Math.max(v.value, 0), 1), [0, 1], [W.tepi, W.hijau]) }));
  const bulat = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * 22 }] }));
  return <Animated.View style={[{ width: 56, height: 34, borderRadius: 17, padding: 4, justifyContent: 'center' }, alas]}><Animated.View style={[{ width: 26, height: 26, borderRadius: 13, backgroundColor: W.putih }, bulat]} /></Animated.View>;
}
const Garis = Animated.createAnimatedComponent(Path);
/** Kotak centang. Hijaunya mengembang dari tengah, lalu centangnya tergambar. */
function KotakCentang({ nyala }: { nyala: boolean }) {
  const diam = useReducedMotion();
  const v = useSharedValue(nyala ? 1 : 0);
  const garis = useSharedValue(nyala ? 1 : 0);
  useEffect(() => { v.value = withTiming(nyala ? 1 : 0, { duration: diam ? 0 : 280, easing: PEGAS }); garis.value = withTiming(nyala ? 1 : 0, { duration: diam ? 0 : nyala ? 360 : 140 }); }, [nyala, diam, v, garis]);
  const isi = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(v.value, 0) }] }));
  const gambar = useAnimatedProps(() => ({ strokeDashoffset: 22 * (1 - garis.value), opacity: garis.value > 0.02 ? 1 : 0 }));
  return <View style={{ width: 30, height: 30, borderRadius: 11, borderWidth: 2, borderColor: nyala ? W.hijau : W.tepi, backgroundColor: W.putih, alignItems: 'center', justifyContent: 'center' }}><Animated.View style={[{ position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 11, backgroundColor: W.hijau }, isi]} /><View style={{ zIndex: 1 }}><Svg width={20} height={20} viewBox="0 0 24 24"><Garis d="M5 12.5 10 17.5 19.5 7" fill="none" stroke={W.putih} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="22 22" animatedProps={gambar} /></Svg></View></View>;
}
/** Satu baris yang bisa dicentang. Seluruh barisnya bisa ditekan. */
export function Centang({ judul, ket, nyala, onUbah, mati, alas = 'abu', coret }: { judul: ReactNode; ket?: string; nyala: boolean; onUbah: (n: boolean) => void; mati?: boolean; alas?: Warna; coret?: boolean }) {
  return (
    <Tekan skala={0.985} peran="checkbox" keadaan={{ checked: nyala }} mati={mati} onTekan={() => onUbah(!nyala)} style={{ minHeight: 56, borderRadius: 20, paddingHorizontal: alas === 'kosong' ? 0 : 16, paddingVertical: 12, backgroundColor: alas === 'kosong' ? W.kosong : nyala ? W.mint : W[alas], flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <KotakCentang nyala={nyala} /><Kotak isi gap={1}>{typeof judul === 'string' ? <B w={coret && nyala ? 'sekunder' : 'teks'} style={coret && nyala ? { textDecorationLine: 'line-through' } : undefined}>{judul}</B> : judul}{ket && <T s={16} w="sekunder">{ket}</T>}</Kotak>
    </Tekan>
  );
}
/** Satu baris dengan sakelar. Seluruh barisnya bisa ditekan. */
export function Saklar({ judul, ket, nyala, onUbah, mati, alas = 'abu' }: { judul: ReactNode; ket?: string; nyala: boolean; onUbah: (n: boolean) => void; mati?: boolean; alas?: Warna }) {
  return (
    <Tekan skala={0.985} peran="switch" keadaan={{ checked: nyala }} mati={mati} onTekan={() => onUbah(!nyala)} style={{ minHeight: 62, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: nyala ? W.mint : W[alas], flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Kotak isi gap={1}><B>{judul}</B>{ket && <T s={16} w="sekunder">{ket}</T>}</Kotak><Geser nyala={nyala} />
    </Tekan>
  );
}
