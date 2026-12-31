import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Warna yang sama persis dengan packages/ui/src/styles/globals.css. */
export const W = {
  hijau: '#005c3d', hijauGelap: '#00452e', terang: '#13e886', mint: '#dcf7e7', krem: '#fdf0d5', peach: '#ffe2d8', biru: '#dceffb', abu: '#eff4f0', putih: '#ffffff',
  teks: '#14261f', sekunder: '#476057', garis: '#d5dfd8', tepi: '#7d9388', bahaya: '#b42318', pudar: '#9fbcac', bata: '#e0765a', kosong: 'transparent',
} as const;
export type Warna = keyof typeof W;
export const HURUF = { m: 'PlusJakartaSans_500Medium', b: 'PlusJakartaSans_700Bold', x: 'PlusJakartaSans_800ExtraBold' } as const;

export const LEBAR_REL = 92;
/**
 * Bentuk layar ditentukan dari ruang yang ada, bukan dari merek HP.
 * `rel`: menu pindah ke samping karena layarnya lebar atau terlalu pendek untuk menu bawah.
 * `dua`: katalog dan keranjang muat berdampingan.
 */
export function useLayar() {
  const { width: lebar, height: tinggi, fontScale } = useWindowDimensions();
  const aman = useSafeAreaInsets();
  const rel = lebar >= 900 || (lebar > tinggi && tinggi < 500);
  const tepi = lebar < 600 ? 16 : 24;
  const isi = lebar - (rel ? LEBAR_REL + 12 + aman.left + aman.right : 0) - tepi * 2;
  return { lebar, tinggi, aman, rel, tepi, isi, dua: rel && isi >= 600, pendek: tinggi < 500, kecil: lebar < 600, /** HP kecil atau hurufnya digedein, jadi angka di kanan pindah ke bawah namanya. */ sempit: lebar / fontScale < 330, samping: lebar >= 700 };
}
