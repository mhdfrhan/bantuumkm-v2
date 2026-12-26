import { useEffect, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { ArrowUpIcon } from 'lucide-react-native';
import { Kotak, T, TombolIkon } from './dasar';
import { Lompat } from './gerak';
import { HURUF, W, type Warna } from './warna';

/** Satu balon obrolan, muncul dari ujung yang dekat pengirimnya. */
export const Gelembung = ({ dari, alas = 'abu', genting, children }: { dari: 'kami' | 'kamu'; alas?: Warna; genting?: boolean; children: ReactNode }) => (
  <Lompat style={{ alignSelf: dari === 'kamu' ? 'flex-end' : 'flex-start', maxWidth: '88%', transformOrigin: dari === 'kamu' ? 'bottom right' : 'bottom left' }}>
    <Kotak alas={dari === 'kamu' ? 'hijau' : alas} r={22} px={18} py={12} accessibilityRole={genting ? 'alert' : undefined} style={dari === 'kamu' ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }}>{typeof children === 'string' ? <T w={dari === 'kamu' ? 'putih' : 'teks'}>{children}</T> : children}</Kotak>
  </Lompat>
);
function Titik({ n }: { n: number }) {
  const diam = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => { if (!diam) v.value = withDelay(n * 180, withRepeat(withSequence(withTiming(0.35, { duration: 480 }), withTiming(1, { duration: 480 })), -1)); }, [diam, n, v]);
  return <Animated.View style={[{ width: 9, height: 9, borderRadius: 5, backgroundColor: W.hijau }, useAnimatedStyle(() => ({ opacity: v.value }))]} />;
}
/** Tanda AI lagi kerja. Tulisannya berganti kalau nunggunya lama, dan berhenti di yang terakhir. */
export function Mikir({ tahap }: { tahap: readonly string[] }) {
  const [n, aturN] = useState(0);
  useEffect(() => { if (n >= tahap.length - 1) return; const t = setTimeout(() => aturN(n + 1), n ? 4500 : 1500); return () => clearTimeout(t); }, [n, tahap.length]);
  return <Gelembung dari="kami"><Kotak baris gap={12} accessibilityLiveRegion="polite"><View style={{ flexDirection: 'row', gap: 5 }}>{[0, 1, 2].map((i) => <Titik key={i} n={i} />)}</View><T>{tahap[n]}</T></Kotak></Gelembung>;
}
/** Kolom tulis dan tombol kirim, buat ditaruh di kaki panel. */
export function KetikPesan({ label, contoh, nilai, onUbah, onKirim, sibuk, maks, paling = 1 }: { label: string; contoh: string; nilai: string; onUbah: (t: string) => void; onKirim: () => void; sibuk?: boolean; maks: number; paling?: number }) {
  const bisa = !sibuk && nilai.trim().length >= paling;
  return (
    <Kotak baris alas="abu" r={28} gap={8} style={{ paddingLeft: 18, paddingRight: 6, minHeight: 58 }}>
      <TextInput value={nilai} onChangeText={onUbah} onSubmitEditing={() => { if (bisa) onKirim(); }} submitBehavior="submit" maxLength={maks} placeholder={contoh} placeholderTextColor={W.sekunder} accessibilityLabel={label} returnKeyType="send" maxFontSizeMultiplier={1.25} style={{ flex: 1, minWidth: 0, height: 50, fontFamily: HURUF.m, fontSize: 17, color: W.teks }} />
      <TombolIkon Ikon={ArrowUpIcon} label="Kirim" alas="hijau" w="putih" bulat mati={!bisa} onTekan={onKirim} />
    </Kotak>
  );
}
