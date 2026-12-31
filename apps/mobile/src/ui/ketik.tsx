import { createContext, use, useCallback, useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Keyboard, Platform, ScrollView, TextInput, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Tinggi papan ketik dari tepi bawah layar, supaya isian dan tombol di bawah tidak ketutupan. Di browser selalu 0. */
export function useKetik() {
  const [t, atur] = useState(0);
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => atur(e.endCoordinates.height));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => atur(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  /* Android tidak ikut menghitung garis navigasi di bawah papan ketiknya. */
  return t && Platform.OS === 'android' ? t + bottom : t;
}

const Fokus = createContext<() => void>(() => undefined);
/** Dipanggil isian waktu ditekan, supaya pindah dari satu isian ke isian lain tetap kelihatan. */
export const useFokusIsian = () => use(Fokus);

/** Isi yang bisa digulir, dan isian yang lagi diketik selalu digeser ke atas papan ketik. `tutup` itu bagian bawahnya yang ketutupan papan ketik. */
export function GulungKetik({ ketik, tutup = ketik, ref, onScroll, children, ...sisa }: ScrollViewProps & { ketik: number; tutup?: number; ref?: Ref<ComponentRef<typeof ScrollView>> }) {
  const dalam = useRef<ComponentRef<typeof ScrollView>>(null), letak = useRef(0), kini = useRef(0);
  useEffect(() => { kini.current = tutup; }, [tutup]);
  const geser = useCallback(() => {
    /* Ditunggu sebentar sampai ruang di bawahnya selesai ditambah. */
    setTimeout(() => {
      if (Platform.OS === 'web') return;
      const isian = TextInput.State.currentlyFocusedInput(), wadah = dalam.current?.getNativeScrollRef();
      if (!isian || !wadah || !Keyboard.isVisible()) return;
      wadah.measureInWindow((_x, y, _l, t) => isian.measureInWindow((_a, atas, _b, tinggi) => {
        /* Isian yang letaknya di luar gulungan ini, misalnya kolom cari di atasnya, dibiarkan. */
        const kurang = atas + tinggi + 28 - (y + t - kini.current);
        if (kurang > 0 && atas < y + t + 2000) dalam.current?.scrollTo({ y: letak.current + kurang, animated: true });
      }));
    }, 90);
  }, []);
  useEffect(() => { if (ketik) geser(); }, [ketik, geser]);
  return (
    <Fokus value={geser}>
      <ScrollView {...sisa} ref={(n) => { dalam.current = n; if (typeof ref === 'function') ref(n); else if (ref) ref.current = n; }} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { letak.current = e.nativeEvent.contentOffset.y; onScroll?.(e); }}>{children}</ScrollView>
    </Fokus>
  );
}
