import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ChevronDownIcon } from 'lucide-react-native';
import { B, Kotak, T, Tekan } from '@/ui/dasar';
import { W } from '@/ui/warna';

/** Bagian formulir yang dilipat. Terbuka sendiri kalau ada yang salah di dalamnya, supaya tidak tersembunyi. Isinya tetap terpasang, jadi yang sudah diketik ikut terkirim. */
export function Lipat({ judul, ket, buka, salah, polos, children }: { judul: string; ket?: string; buka?: boolean; salah?: boolean; polos?: boolean; children: ReactNode }) {
  const [terbuka, atur] = useState(!!buka);
  const nyala = terbuka || !!salah;
  return (
    <View style={polos ? { gap: 20 } : { borderRadius: 24, borderWidth: 2, borderColor: W.abu }}>
      <Tekan skala={0.985} keadaan={{ expanded: nyala }} onTekan={() => atur(!terbuka)} style={{ minHeight: 56, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: polos ? W.abu : W.kosong }}><Kotak isi><B>{judul}</B>{ket && <T s={16} w="sekunder">{ket}</T>}</Kotak><ChevronDownIcon size={21} color={W.teks} style={{ transform: [{ rotate: nyala ? '180deg' : '0deg' }] }} /></Tekan>
      <View style={[{ gap: 20 }, !polos && { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 18 }, !nyala && { display: 'none' }]}>{children}</View>
    </View>
  );
}
