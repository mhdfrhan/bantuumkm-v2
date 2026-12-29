import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { W, type Warna } from './warna';

export const LEPAS = Easing.bezier(0.16, 1, 0.3, 1);
export const PEGAS = Easing.bezier(0.34, 1.5, 0.64, 1);
const ribuan = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
/** Ditulis sendiri karena Intl berat di mesin Android, dan ini dipanggil ratusan kali di satu layar. */
export const rupiah = (n: number) => `${n < 0 ? '-' : ''}Rp${ribuan(Math.round(Math.abs(n)))}`;

/** Bernilai true untuk semua yang ada di dalam panel. Panelnya sendiri sudah bergerak, jadi isinya diam. */
export const DiPanel = createContext(false);
/* Gerak masuk yang sama dengan web: naik, dari samping, dan melompat. Pendek, dan cuma untuk yang langsung kelihatan, supaya pindah halaman tetap kencang. */
const TERLIHAT = 9;
type Gerak = { n?: number; style?: StyleProp<ViewStyle>; children?: ReactNode };
type Jenis = 'naik' | 'samping' | 'lompat';
function Bergerak({ n = 0, style, children, jenis, lama }: Gerak & { jenis: Jenis; lama: number }) {
  const v = useSharedValue(0);
  const [mulai] = useState(() => Math.min(n, 6) * 26);
  useEffect(() => { v.value = withDelay(mulai, withTiming(1, { duration: lama, easing: jenis === 'lompat' ? PEGAS : LEPAS })); }, [mulai, v, lama, jenis]);
  const gaya = useAnimatedStyle(() => ({ opacity: Math.min(v.value * 2, 1), transform: jenis === 'naik' ? [{ translateY: (1 - v.value) * 16 }] : jenis === 'samping' ? [{ translateX: (v.value - 1) * 16 }] : [{ scale: 0.7 + v.value * 0.3 }] }));
  return <Animated.View style={[style, gaya]}>{children}</Animated.View>;
}
const buat = (jenis: Jenis, lama: number) => function Masuk({ n = 0, style, children }: Gerak) {
  const diam = useReducedMotion();
  const diPanel = use(DiPanel);
  /* Dipilih sekali saat dipasang. Kalau ikut berubah, isinya bakal terpasang ulang waktu daftarnya diurutkan. */
  const [gerak] = useState(!diam && n < TERLIHAT && (jenis === 'lompat' || !diPanel));
  return gerak ? <Bergerak n={n} style={style} jenis={jenis} lama={lama}>{children}</Bergerak> : <View style={style}>{children}</View>;
};
export const Naik = buat('naik', 340);
export const Samping = buat('samping', 300);
export const Lompat = buat('lompat', 380);

/* Pindah langkah: yang lama pergi utuh, yang baru datang satu-satu. Sama dengan `animate-maju` di web. */
const DATANG = (arah: number) => new Keyframe({ 0: { opacity: 0, transform: [{ translateX: arah * 72 }, { scale: 0.97 }] }, 100: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }], easing: LEPAS } });
const PERGI = (arah: number) => new Keyframe({ 0: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] }, 100: { opacity: 0, transform: [{ translateX: arah * -56 }, { scale: 0.95 }], easing: Easing.in(Easing.quad) } });
/** Bungkus satu langkah. Beri `key` langkahnya, dan `arah` -1 waktu mundur. */
export function Langkah({ arah = 1, style, children }: { arah?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const diam = useReducedMotion();
  return <Animated.View exiting={diam ? undefined : PERGI(arah).duration(180)} style={style}>{children}</Animated.View>;
}
export function Maju({ arah = 1, n = 0, style, children }: Gerak & { arah?: number }) {
  const diam = useReducedMotion();
  return <Animated.View entering={diam ? undefined : DATANG(arah).duration(460).delay(110 + n * 45)} style={style}>{children}</Animated.View>;
}

/** Kotak yang berdenyut selama data diambil. */
export function Denyut({ style, children }: Gerak) {
  const diam = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => { if (!diam) v.value = withRepeat(withTiming(0.5, { duration: 700 }), -1, true); }, [diam, v]);
  return <Animated.View style={[style, useAnimatedStyle(() => ({ opacity: v.value }))]}>{children}</Animated.View>;
}
/** Bergoyang tiap kali pesan salahnya muncul atau berganti. */
export function Goyang({ kunci, style, children }: Gerak & { kunci: string }) {
  const diam = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => { if (!diam) x.value = withSequence(...[-8, 7, -5, 3, 0].map((n) => withTiming(n, { duration: 84 }))); }, [kunci, diam, x]);
  return <Animated.View style={[style, useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))]}>{children}</Animated.View>;
}
/** Batang mendatar: panjangnya sebanding dengan nilai, tumbuh dari 0. */
export function Batang({ bagian, n = 0, warna = 'hijau', alas = 'abu', t = 12 }: { bagian: number; n?: number; warna?: Warna; alas?: Warna; t?: number }) {
  const diam = useReducedMotion();
  const v = useSharedValue(0);
  const tuju = Math.min(Math.max(bagian * 100, bagian > 0 ? 1.5 : 0), 100);
  useEffect(() => { v.value = diam ? tuju : withDelay(Math.min(n, 6) * 26, withTiming(tuju, { duration: 480, easing: LEPAS })); }, [tuju, n, diam, v]);
  const gaya = useAnimatedStyle(() => ({ width: `${v.value}%` }));
  return <Animated.View style={{ height: t, borderRadius: t / 2, backgroundColor: W[alas], overflow: 'hidden' }}><Animated.View style={[{ height: '100%', borderRadius: t / 2, backgroundColor: W[warna] }, gaya]} /></Animated.View>;
}

/** Angka yang berjalan ke nilai baru. `dariNol` cuma untuk satu angka utama di layar, supaya HP-nya nggak sibuk menghitung. */
export function useBerjalan(nilai: number, dariNol = false, lama = 420) {
  const diam = useReducedMotion();
  const [kini, atur] = useState(diam || !dariNol ? nilai : 0);
  const dari = useRef(kini);
  useEffect(() => {
    if (diam) { dari.current = nilai; atur(nilai); return; }
    const awal = dari.current;
    if (awal === nilai) return;
    const mulai = Date.now();
    const jam = setInterval(() => {
      const p = Math.min((Date.now() - mulai) / lama, 1);
      dari.current = p === 1 ? nilai : Math.round(awal + (nilai - awal) * (1 - (1 - p) ** 4));
      atur(dari.current);
      if (p === 1) clearInterval(jam);
    }, 32);
    return () => clearInterval(jam);
  }, [nilai, lama, diam]);
  return kini;
}
export const Angka = ({ nilai, format = rupiah, dariNol }: { nilai: number; format?: (n: number) => string; dariNol?: boolean }) => <>{format(useBerjalan(nilai, dariNol))}</>;
