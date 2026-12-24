import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

/* Metro cuma mengenal require dengan alamat tetap, jadi daftarnya ditulis satu per satu. */
const BESAR = {
  baju: require('../../../../packages/ui/gambar/baju.webp'),
  beras: require('../../../../packages/ui/gambar/beras.webp'),
  cuci: require('../../../../packages/ui/gambar/cuci.webp'),
  dus: require('../../../../packages/ui/gambar/dus.webp'),
  gunting: require('../../../../packages/ui/gambar/gunting.webp'),
  kamera: require('../../../../packages/ui/gambar/kamera.webp'),
  koin: require('../../../../packages/ui/gambar/koin.webp'),
  kopi: require('../../../../packages/ui/gambar/kopi.webp'),
  label: require('../../../../packages/ui/gambar/label.webp'),
  laptop: require('../../../../packages/ui/gambar/laptop.webp'),
  mi: require('../../../../packages/ui/gambar/mi.webp'),
  pak: require('../../../../packages/ui/gambar/pak.webp'),
  roti: require('../../../../packages/ui/gambar/roti.webp'),
  servis: require('../../../../packages/ui/gambar/servis.webp'),
  toko: require('../../../../packages/ui/gambar/toko.webp'),
  truk: require('../../../../packages/ui/gambar/truk.webp'),
} as const;
export type NamaGambar = keyof typeof BESAR;
const KECIL: Record<NamaGambar, number> = {
  baju: require('../../../../packages/ui/gambar/baju-kecil.webp'),
  beras: require('../../../../packages/ui/gambar/beras-kecil.webp'),
  cuci: require('../../../../packages/ui/gambar/cuci-kecil.webp'),
  dus: require('../../../../packages/ui/gambar/dus-kecil.webp'),
  gunting: require('../../../../packages/ui/gambar/gunting-kecil.webp'),
  kamera: require('../../../../packages/ui/gambar/kamera-kecil.webp'),
  koin: require('../../../../packages/ui/gambar/koin-kecil.webp'),
  kopi: require('../../../../packages/ui/gambar/kopi-kecil.webp'),
  label: require('../../../../packages/ui/gambar/label-kecil.webp'),
  laptop: require('../../../../packages/ui/gambar/laptop-kecil.webp'),
  mi: require('../../../../packages/ui/gambar/mi-kecil.webp'),
  pak: require('../../../../packages/ui/gambar/pak-kecil.webp'),
  roti: require('../../../../packages/ui/gambar/roti-kecil.webp'),
  servis: require('../../../../packages/ui/gambar/servis-kecil.webp'),
  toko: require('../../../../packages/ui/gambar/toko-kecil.webp'),
  truk: require('../../../../packages/ui/gambar/truk-kecil.webp'),
};

/** Benda 3D BantuUMKM. Hanya hiasan, jadi dilewati pembaca layar. */
export const Gambar = ({ nama, u, kecil = true, style }: { nama: NamaGambar; /** Lebar dan tingginya. */ u: number; kecil?: boolean; style?: StyleProp<ImageStyle> }) => (
  <Image source={(kecil ? KECIL : BESAR)[nama]} contentFit="contain" accessible={false} aria-hidden style={[{ width: u, height: u }, style]} />
);
export const Logo = ({ t = 30 }: { t?: number }) => <Image source={require('../../gambar/logo.png')} contentFit="contain" accessibilityLabel="BantuUMKM" style={{ height: t, width: t * 4.054 }} />;
