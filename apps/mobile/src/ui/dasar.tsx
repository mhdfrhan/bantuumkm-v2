import { Children, cloneElement, createContext, isValidElement, use, useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View, type AccessibilityRole, type AccessibilityState, type StyleProp, type TextProps, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';
import { Angka, rupiah } from './gerak';
import { HURUF, useLayar, W, type Warna } from './warna';

/* Kotak: View dengan nama pendek untuk ukuran yang paling sering dipakai. */
type Kotak = ViewProps & { alas?: Warna; r?: number; p?: number; px?: number; py?: number; gap?: number; /** Isinya berjajar ke samping. */ baris?: boolean; antara?: boolean; tengah?: boolean; isi?: boolean; lipat?: boolean };
export const Kotak = ({ alas, r, p, px, py, gap, baris, antara, tengah, isi, lipat, style, children, ...sisa }: Kotak) => (
  <View {...sisa} style={[{ backgroundColor: alas && W[alas], borderRadius: r, padding: p, paddingHorizontal: px, paddingVertical: py, gap }, baris && { flexDirection: 'row', alignItems: 'center' }, antara && { justifyContent: 'space-between' }, tengah && { alignItems: 'center', justifyContent: 'center' }, isi && { flex: 1, minWidth: 0 }, lipat && { flexWrap: 'wrap' }, style]}>{baris && lipat && semuaTombol(children) ? <DeretTombol>{children}</DeretTombol> : children}</View>
);
const semuaTombol = (isi: ReactNode) => { const x = Children.toArray(isi); return x.length > 1 && x.every((t) => isValidElement(t) && t.type === Tombol); };
/** Di HP deretan tombol selalu mengisi lebarnya, jadi yang turun ke bawah tetap sejajar tepinya. */
function DeretTombol({ children }: { children: ReactNode }) {
  const sempit = useLayar().isi < 600;
  /* Melarnya dipasang di tombolnya sendiri. Kalau lewat pembungkus, di Android tombolnya melar ke bawah dan keluar dari kartu. */
  return Children.toArray(children).map((x) => (sempit && isValidElement<{ luar?: StyleProp<ViewStyle> }>(x) ? cloneElement(x, { luar: [{ flexGrow: 1 }, x.props.luar] }) : x));
}

/* Teks. b tebal, x paling tebal untuk judul dan angka. Teks di dalam teks ikut ukuran induknya. */
const DiDalam = createContext(false);
type Teks = TextProps & { s?: number; b?: boolean; x?: boolean; w?: Warna; rata?: TextStyle['textAlign']; angka?: boolean };
/** Android memotong ekor huruf g dan y di baris yang rapat. Barisnya dilonggarkan lalu kelebihannya ditarik lagi, jadi jaraknya tetap. */
const EKOR = Platform.OS === 'android';
export function T({ s, b, x, w, rata, angka, style, ...sisa }: Teks) {
  const dalam = use(DiDalam);
  const u = s ?? (dalam ? undefined : 17);
  const rapat = u === undefined ? 0 : Math.round(u * (u >= 34 ? 1.14 : u >= 22 ? 1.22 : 1.42)), longgar = EKOR && !dalam && u !== undefined && u >= 22 ? Math.ceil(u * 1.34) - rapat : 0;
  return (
    <DiDalam value>
      <Text maxFontSizeMultiplier={1.35} textBreakStrategy="simple" {...sisa} style={[
        { fontFamily: x ? HURUF.x : b ? HURUF.b : dalam && !u ? undefined : HURUF.m },
        u !== undefined && { fontSize: u, lineHeight: rapat + longgar, letterSpacing: x ? -u * (u >= 34 ? 0.045 : 0.032) : 0 },
        longgar > 0 && { marginTop: -Math.floor(longgar / 2), marginBottom: -Math.ceil(longgar / 2) },
        (w || !dalam) && { color: W[w ?? 'teks'] }, rata && { textAlign: rata }, angka && !x && { fontVariant: ['tabular-nums'] }, style,
      ]} />
    </DiDalam>
  );
}
export const B = (p: Omit<Teks, 'b'>) => <T b {...p} />;
export const Judul = ({ s = 22, ...p }: Teks) => <T x s={s} accessibilityRole="header" {...p} />;
/** Rupiah besar yang ukurannya menyesuaikan tempatnya, jadi angka panjang tidak terpotong. */
export function Besar({ nilai, s = 44, w, style }: { nilai: number; s?: number; w?: Warna; style?: StyleProp<ViewStyle> }) {
  const [l, ukur] = useState(0);
  const u = l ? Math.min(s, Math.floor(l / (rupiah(nilai).length * (s < 30 ? 0.65 : 0.57)))) : s;
  return <View onLayout={(e) => ukur(e.nativeEvent.layout.width)} style={style}><T x s={u} w={w} numberOfLines={1} maxFontSizeMultiplier={1}><Angka dariNol nilai={nilai} /></T></View>;
}
export const Galat = ({ children }: { children?: ReactNode }) => (children ? <T b s={16} w="bahaya" accessibilityRole="alert">{children}</T> : null);

/* Tekan: semua yang bisa ditekan mengecil sedikit, jadi sentuhannya terasa. Tulisan dan ikonnya tidak ikut keblok. */
const TANPA_BLOK = { userSelect: 'none' } as ViewStyle;
/* Transisi gaya, bukan nilai animasi sendiri-sendiri: satu layar bisa punya ratusan tombol. */
const MENGECIL = { transitionProperty: 'transform', transitionDuration: 130, transitionTimingFunction: 'ease-out' } as const;
type Tekan = { onTekan?: () => void; onLama?: () => void; label?: string; peran?: AccessibilityRole; keadaan?: AccessibilityState; mati?: boolean; skala?: number; style?: StyleProp<ViewStyle>; luar?: StyleProp<ViewStyle>; children?: ReactNode };
export function Tekan({ onTekan, onLama, label, peran = 'button', keadaan, mati, skala = 0.95, style, luar, children }: Tekan) {
  const diam = useReducedMotion();
  const [ditekan, atur] = useState(false);
  return (
    <Animated.View style={[luar, MENGECIL, { transform: [{ scale: ditekan && !diam ? skala : 1 }] }]}>
      <Pressable onPress={onTekan} onLongPress={onLama} onPressIn={() => atur(true)} onPressOut={() => atur(false)} disabled={mati} accessibilityRole={peran} accessibilityLabel={label} accessibilityState={{ disabled: !!mati, ...keadaan }} aria-pressed={peran === 'button' ? keadaan?.selected : undefined} style={[TANPA_BLOK, mati && { opacity: 0.5 }, style]}>{children}</Pressable>
    </Animated.View>
  );
}

const GAYA = { utama: ['hijau', 'putih'], kedua: ['mint', 'teks'], putih: ['putih', 'hijau'], terang: ['terang', 'teks'], abu: ['abu', 'teks'], polos: ['kosong', 'teks'], garis: ['kosong', 'teks'] } as const;
export type GayaTombol = keyof typeof GAYA;
export function Tombol({ teks, onTekan, gaya = 'utama', u = 'sedang', Ikon, IkonKanan, mati, label, penuh, luar, style }: { teks: string; onTekan?: () => void; gaya?: GayaTombol; u?: 'kecil' | 'sedang' | 'besar'; Ikon?: LucideIcon; IkonKanan?: LucideIcon; mati?: boolean; label?: string; penuh?: boolean; luar?: StyleProp<ViewStyle>; style?: StyleProp<ViewStyle> }) {
  const [alas, w] = GAYA[gaya];
  return (
    <Tekan onTekan={onTekan} mati={mati} label={label} luar={[penuh && { flex: 1, minWidth: 0 }, luar]} style={[{ minHeight: u === 'besar' ? 58 : u === 'kecil' ? 44 : 50, paddingHorizontal: penuh ? 8 : u === 'besar' ? 26 : u === 'kecil' ? 16 : 20, paddingVertical: 8, borderRadius: 999, backgroundColor: W[alas], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, gaya === 'garis' && { borderWidth: 2, borderColor: W.teks }, style]}>
      {Ikon && <Ikon size={20} color={W[w]} strokeWidth={2.3} />}
      <T b s={u === 'kecil' || penuh ? 16 : 17} w={w} rata="center" style={{ flexShrink: 1 }}>{teks}</T>
      {IkonKanan && <IkonKanan size={20} color={W[w]} strokeWidth={2.3} />}
    </Tekan>
  );
}
export const TombolIkon = ({ Ikon, label, onTekan, alas = 'abu', w = 'teks', u = 46, mati, r = 16, bulat }: { Ikon: LucideIcon; label: string; onTekan?: () => void; alas?: Warna; w?: Warna; u?: number; mati?: boolean; r?: number; bulat?: boolean }) => (
  <Tekan onTekan={onTekan} label={label} mati={mati} skala={0.9} style={{ width: u, height: u, borderRadius: bulat ? u / 2 : r, backgroundColor: W[alas], alignItems: 'center', justifyContent: 'center' }}><Ikon size={Math.round(u * 0.44)} color={W[w]} strokeWidth={2.3} /></Tekan>
);
/** Tulisan yang bisa ditekan, dengan garis bawah. */
export const Tautan = ({ teks, onTekan }: { teks: string; onTekan: () => void }) => <Tekan peran="link" onTekan={onTekan} style={{ minHeight: 44, justifyContent: 'center' }}><T b style={{ textDecorationLine: 'underline' }}>{teks}</T></Tekan>;

/** Petak dengan jumlah kolom tetap. Tinggi tiap baris disamakan. */
export function Petak({ kolom, gap = 12, children, style }: { kolom: number; gap?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', margin: -gap / 2 }, style]}>{Children.toArray(children).map((x, n) => <View key={(x as { key?: string }).key ?? n} style={{ width: `${100 / kolom}%`, padding: gap / 2 }}>{x}</View>)}</View>;
}
