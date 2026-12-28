import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import type { Absen } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T } from '@/ui/dasar';
import { useAmbil, useRuang } from './ruang';

/** Foto muka waktu masuk dan pulang. Diambil satu-satu waktu dibuka, dan nggak pernah disimpan di HP. */
export function FotoAbsen({ a }: { a: Absen }) {
  const saat = ['masuk', 'pulang'] as const;
  if (!saat.some((s) => a.foto?.[s] || a.tanpa_foto?.[s])) return null;
  return <View style={{ flexDirection: 'row', gap: 12 }}>{saat.map((s) => a.foto?.[s] ? <Satu key={s} id={a.id} saat={s} /> : <Bingkai key={s} saat={s}><Kosong judul={a.tanpa_foto?.[s] ? 'Tanpa foto' : undefined}>{a.tanpa_foto?.[s] || (a[s] ? 'Nggak ada fotonya' : 'Belum pulang')}</Kosong></Bingkai>)}</View>;
}
const Bingkai = ({ saat, children }: { saat: 'masuk' | 'pulang'; children: ReactNode }) => <Kotak alas="abu" r={24} style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>{children}<T b s={16} rata="center" style={{ padding: 12 }}>{saat === 'masuk' ? 'Foto masuk' : 'Foto pulang'}</T></Kotak>;
const Kosong = ({ judul, children }: { judul?: string; children: ReactNode }) => <View style={{ aspectRatio: 3 / 4, alignItems: 'center', justifyContent: 'center', padding: 14 }}>{!!judul && <B>{judul}</B>}<T s={16} w="sekunder" rata="center">{children}</T></View>;
function Satu({ id, saat }: { id: string; saat: 'masuk' | 'pulang' }) {
  const { bisnis } = useRuang();
  const f = useAmbil(`foto-absen|${id}|${saat}`, () => layanan.fotoAbsen(bisnis.id, id, saat));
  return <Bingkai saat={saat}>{f.data ? <Image source={f.data} cachePolicy="none" contentFit="cover" accessibilityLabel={`Foto waktu ${saat}`} style={{ width: '100%', aspectRatio: 3 / 4 }} /> : <Kosong>{f.galat ? f.galat.pesan : 'Sebentar'}</Kosong>}</Bingkai>;
}
