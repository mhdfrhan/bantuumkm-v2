import { Image } from 'expo-image';
import { View } from 'react-native';
import { W } from './warna';

/* Potret tiap template, sama dengan packages/ui/src/toko/potret.ts. */
const POTRET: Record<string, number> = {
  segar: require('../../../../packages/ui/gambar/toko/segar.webp'),
  bersih: require('../../../../packages/ui/gambar/toko/bersih.webp'),
  hangat: require('../../../../packages/ui/gambar/toko/hangat.webp'),
  berani: require('../../../../packages/ui/gambar/toko/berani.webp'),
  butik: require('../../../../packages/ui/gambar/toko/butik.webp'),
  pasar: require('../../../../packages/ui/gambar/toko/pasar.webp'),
  malam: require('../../../../packages/ui/gambar/toko/malam.webp'),
  ceria: require('../../../../packages/ui/gambar/toko/ceria.webp'),
  studio: require('../../../../packages/ui/gambar/toko/studio.webp'),
  rumah: require('../../../../packages/ui/gambar/toko/rumah.webp'),
};
/** Bagian atas halaman toko dengan satu template. */
export const PotretToko = ({ kunci, tinggi, nyala }: { kunci: string; tinggi: number; nyala?: boolean }) => (
  <View style={{ height: tinggi, borderRadius: 22, overflow: 'hidden', backgroundColor: W.abu, borderWidth: 3, borderColor: nyala ? W.hijau : W.garis }}>{!!POTRET[kunci] && <Image source={POTRET[kunci]} contentFit="cover" contentPosition="top" accessible={false} style={{ flex: 1 }} />}</View>
);
