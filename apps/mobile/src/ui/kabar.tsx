import { useEffect, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CheckIcon, TriangleAlertIcon } from 'lucide-react-native';
import { Kotak, T, Tekan } from './dasar';
import { Lompat } from './gerak';
import { useLayar, W } from './warna';
import { tanpaBeli } from '@/lib/paket';

type Aksi = { teks: string; jalankan: () => void };
let kini: { id: number; teks: string; aksi?: Aksi; awas?: boolean } | null = null;
const pendengar = new Set<() => void>();
const siarkan = () => pendengar.forEach((f) => f());
/** Kabar singkat setelah tindakan, di atas layar supaya tidak menutup tombol. `aksi` menambah satu tombol. */
export function kabari(teks: string, aksi?: Aksi) { kini = { id: (kini?.id ?? 0) + 1, teks, aksi }; siarkan(); }
/** Buat yang gagal atau perlu dibetulin, jadi tandanya bukan centang. */
export function ingatkan(teks: string) { kini = { id: (kini?.id ?? 0) + 1, teks: tanpaBeli(teks), awas: true }; siarkan(); }
/** Getar pendek supaya kasir tahu tekannya masuk tanpa melihat layar. */
export const getar = (jenis: 'ringan' | 'beres' = 'ringan') => { if (Platform.OS !== 'web') void (jenis === 'beres' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => {}); };

export function TempatKabar() {
  const { aman } = useLayar();
  const k = useSyncExternalStore((f) => { pendengar.add(f); return () => { pendengar.delete(f); }; }, () => kini, () => null);
  useEffect(() => {
    if (!k) return;
    const t = setTimeout(() => { kini = null; siarkan(); }, k.aksi ? 8000 : k.awas ? 5000 : 3600);
    return () => clearTimeout(t);
  }, [k]);
  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite" role="status" style={{ position: 'absolute', left: 16, right: 16, top: aman.top + 8, alignItems: 'center' }}>
      {k && (
        <Lompat key={k.id} style={{ maxWidth: '100%', pointerEvents: k.aksi ? 'auto' : 'none' }}>
          <Kotak baris gap={12} r={28} style={{ backgroundColor: W.teks, paddingVertical: 9, paddingLeft: 9, paddingRight: k.aksi ? 8 : 22 }}>
            <Kotak alas={k.awas ? 'peach' : 'terang'} tengah r={16} style={{ width: 32, height: 32 }}>{k.awas ? <TriangleAlertIcon size={19} color={W.bahaya} strokeWidth={2.6} /> : <CheckIcon size={20} color={W.teks} strokeWidth={3} />}</Kotak>
            <T b s={16} w="putih" style={{ flexShrink: 1 }}>{k.teks}</T>
            {k.aksi && <Tekan onTekan={() => { const { jalankan } = k.aksi!; kini = null; siarkan(); jalankan(); }} style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' }}><T b s={16} w="terang" style={{ textDecorationLine: 'underline' }}>{k.aksi.teks}</T></Tekan>}
          </Kotak>
        </Lompat>
      )}
    </View>
  );
}
