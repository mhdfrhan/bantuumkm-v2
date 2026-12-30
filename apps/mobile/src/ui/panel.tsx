import { createContext, use, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, LinearTransition, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { ArrowDownIcon, XIcon } from 'lucide-react-native';
import { Judul, Kotak, T, Tombol, TombolIkon } from './dasar';
import { DiPanel, Lompat } from './gerak';
import { useLayar, W } from './warna';

/* Buka: langsung bergerak lalu melambat. Tutup: lebih cepat, tapi turunnya tetap kelihatan. */
const BUKA = { duration: 340, easing: Easing.bezier(0.32, 0.72, 0, 1) };
const TUTUP = { duration: 230, easing: Easing.bezier(0.4, 0, 0.7, 0.5) };
/** Kalau isinya bertambah atau berkurang, tinggi panelnya ikut pelan-pelan. Di browser gerak ini menarik tulisannya, jadi dilewati. */
const IKUT = Platform.OS === 'web' ? undefined : LinearTransition.duration(220).easing(Easing.out(Easing.cubic));

type Isi = { judul: string; ket?: string; isi: ReactNode; /** Selalu kelihatan di bawah, tidak ikut tergulir. */ kaki?: ReactNode; /** Tiap nilainya berubah, isinya digulir ke paling bawah. Buat obrolan. */ turun?: string; /** Pesan barunya kirimannya sendiri, jadi selalu ikut turun. */ milikku?: boolean; tutup: () => void };
type Satu = Isi & { id: string; buka: boolean };
const Tempat = createContext<{ taruh: (id: string, isi: Isi | null) => void } | null>(null);

/** Tinggi papan ketik, supaya tombol di bawah tidak ketutupan. Di browser selalu 0. */
export function useKetik() {
  const [t, atur] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => atur(e.endCoordinates.height));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => atur(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return t;
}

/**
 * Tempat semua panel digambar, di atas layar tapi masih di dalam penyedia datanya.
 * Kabar singkat tetap tampil di atas panel, dan panel bisa membuka panel lagi.
 */
export function TempatPanel({ children }: { children: ReactNode }) {
  const [semua, atur] = useState<Satu[]>([]);
  const taruh = useCallback((id: string, isi: Isi | null) => atur((l) => {
    const ada = l.find((x) => x.id === id);
    if (!isi) return ada?.buka ? l.map((x) => (x.id === id ? { ...x, buka: false } : x)) : l;
    return ada ? l.map((x) => (x.id === id ? { ...isi, id, buka: true } : x)) : [...l, { ...isi, id, buka: true }];
  }), []);
  const hilang = useCallback((id: string) => atur((l) => l.filter((x) => x.id !== id || x.buka)), []);
  return (
    <Tempat value={useMemo(() => ({ taruh }), [taruh])}>
      <View style={{ flex: 1 }} aria-hidden={semua.some((x) => x.buka)} importantForAccessibility={semua.some((x) => x.buka) ? 'no-hide-descendants' : 'auto'}>{children}</View>
      {semua.map((x) => <Lembar key={x.id} x={x} onHilang={hilang} />)}
    </Tempat>
  );
}
/** Panel isian: naik dari bawah di HP, masuk dari kanan di layar lebar. Bisa ditarik turun buat nutup. */
export function Panel({ buka, onBuka, judul, ket, kaki, turun, milikku = true, children }: { buka: boolean; onBuka: (buka: boolean) => void; judul: string; ket?: string; kaki?: ReactNode; turun?: string; milikku?: boolean; children: ReactNode }) {
  const id = useId();
  const { taruh } = use(Tempat)!;
  /* Tanpa daftar pantauan: isinya mengikuti tiap gambar ulang pemiliknya. Saat menutup, isi terakhir tetap tampil sampai panelnya turun. */
  useLayoutEffect(() => { taruh(id, buka ? { judul, ket, kaki, turun, milikku, isi: children, tutup: () => onBuka(false) } : null); });
  useEffect(() => () => taruh(id, null), [id, taruh]);
  return null;
}
function Lembar({ x, onHilang }: { x: Satu; onHilang: (id: string) => void }) {
  const { samping, aman, tinggi, lebar, pendek } = useLayar();
  const ketik = useKetik();
  const diam = useReducedMotion();
  const v = useSharedValue(0);
  const tarik = useSharedValue(0);
  /* Jarak geraknya setinggi panelnya sendiri, bukan setinggi layar. Sebelum terukur, panelnya masih di luar layar. */
  const ukuran = useSharedValue(0);
  const [terukur, aturTerukur] = useState(false);
  const { id, buka } = x;
  useEffect(() => {
    if (!terukur) { if (!buka) onHilang(id); return; }
    if (buka) tarik.value = withTiming(0, { duration: 160 });
    v.value = withTiming(buka ? 1 : 0, diam ? { duration: 0 } : buka ? BUKA : TUTUP, (selesai) => { if (selesai && !buka) runOnJS(onHilang)(id); });
  }, [buka, terukur, id, diam, v, tarik, onHilang]);
  const tutup = useRef(x.tutup);
  useEffect(() => { tutup.current = x.tutup; });
  useEffect(() => {
    if (!buka) return;
    const b = Platform.OS === 'web' ? null : BackHandler.addEventListener('hardwareBackPress', () => { tutup.current(); return true; });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); tutup.current(); } };
    if (Platform.OS === 'web') addEventListener('keydown', esc);
    return () => { b?.remove(); if (Platform.OS === 'web') removeEventListener('keydown', esc); };
  }, [buka]);
  const gulung = useRef<ComponentRef<typeof ScrollView>>(null);
  const sampai = useRef<string>(undefined);
  /* Ditunggu sampai isinya selesai diukur, supaya berhentinya pas di balon terakhir. */
  const dibawah = useRef(true), letak = useRef(0);
  const [baru, aturBaru] = useState(false);
  const keUjung = (animated: boolean) => { dibawah.current = true; aturBaru(false); gulung.current?.scrollToEnd({ animated: animated && !diam }); };
  /* Yang lagi baca pesan lama di atas nggak ditarik turun, kecuali pesan barunya kirimannya sendiri. */
  const ikutTurun = () => { if (x.turun === undefined || x.turun === sampai.current) return; const awal = sampai.current === undefined; sampai.current = x.turun; if (awal || x.milikku || dibawah.current) keUjung(!awal); else aturBaru(true); };
  /* Gerakan turun yang belum selesai nggak dihitung sebagai naik. */
  const gulir = ({ nativeEvent: e }: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const y = e.contentOffset.y;
    if (e.contentSize.height - y - e.layoutMeasurement.height < 80) { dibawah.current = true; if (baru) aturBaru(false); } else if (y < letak.current) dibawah.current = false;
    letak.current = y;
  };
  /* Papan ketik yang muncul atau kotak tulis yang meninggi nggak boleh menutupi pesan terakhir. */
  const ukurUlang = () => { if (x.turun !== undefined && sampai.current !== undefined && dibawah.current) keUjung(false); };
  const pergi = useCallback(() => tutup.current(), []);
  const geser = useMemo(() => Gesture.Pan().enabled(!samping).activeOffsetY(12).onUpdate((e) => { tarik.value = Math.max(e.translationY, 0); })
    .onEnd((e) => { if (e.translationY > 110 || e.velocityY > 900) runOnJS(pergi)(); else tarik.value = withTiming(0, { duration: 220 }); }), [samping, tarik, pergi]);
  const jauh = samping ? lebar : tinggi;
  const gaya = useAnimatedStyle(() => { const n = (1 - v.value) * (ukuran.value || jauh); return { transform: samping ? [{ translateX: n }] : [{ translateY: n + tarik.value }] }; });
  const tirai = useAnimatedStyle(() => ({ opacity: v.value }));
  const p = samping && !pendek ? 28 : 22;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={buka ? 'auto' : 'none'} accessibilityViewIsModal role="dialog" aria-label={x.judul}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(16,38,29,0.45)' }, tirai]}><Pressable accessibilityLabel="Tutup" onPress={pergi} style={{ flex: 1 }} /></Animated.View>
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, gaya]}><Animated.View layout={diam ? undefined : IKUT} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; ukuran.value = samping ? width + 24 + aman.right : height; if (!terukur) aturTerukur(true); }} style={[{ position: 'absolute', backgroundColor: W.putih, overflow: 'hidden' }, samping
        ? { top: 12 + aman.top, bottom: 12 + Math.max(aman.bottom, ketik), right: 12 + aman.right, width: Math.min(460, lebar - 24), borderRadius: 32 }
        : { left: 0, right: 0, bottom: 0, maxHeight: tinggi * 0.92 - aman.top, borderTopLeftRadius: 32, borderTopRightRadius: 32 }]}><DiPanel value>
        <GestureDetector gesture={geser}>
          <View>
            {!samping && <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: W.garis, marginTop: 10 }} />}
            <Kotak baris gap={12} style={{ paddingHorizontal: p, paddingTop: samping ? p - 4 : 12, paddingBottom: 12, alignItems: 'flex-start' }}>
              <Kotak isi style={{ paddingTop: 6 }}><Judul s={24}>{x.judul}</Judul>{x.ket && <T s={16} w="sekunder" style={{ paddingTop: 4 }}>{x.ket}</T>}</Kotak>
              <TombolIkon Ikon={XIcon} label="Tutup" onTekan={pergi} bulat />
            </Kotak>
          </View>
        </GestureDetector>
        <ScrollView ref={gulung} onContentSizeChange={ikutTurun} onLayout={ukurUlang} {...(x.turun !== undefined && { onScroll: gulir, scrollEventThrottle: 32 })} style={samping && x.turun !== undefined ? { flex: 1 } : { flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: p, paddingTop: 6, gap: 20, paddingBottom: x.kaki ? 14 : p + (samping ? 0 : Math.max(aman.bottom, ketik)) }}>{x.isi}</ScrollView>
        {baru && <Lompat style={{ alignItems: 'center', paddingVertical: 6 }}><Tombol u="kecil" Ikon={ArrowDownIcon} teks="Pesan baru" onTekan={() => keUjung(true)} /></Lompat>}
        {x.kaki && <View style={{ paddingHorizontal: p, paddingTop: 12, paddingBottom: (pendek ? 12 : p) + (samping ? 0 : Math.max(aman.bottom, ketik)), borderTopWidth: 2, borderColor: W.abu }}>{x.kaki}</View>}
      </DiPanel></Animated.View></Animated.View>
    </View>
  );
}
