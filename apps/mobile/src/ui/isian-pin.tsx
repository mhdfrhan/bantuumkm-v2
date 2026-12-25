import { View } from 'react-native';
import { DeleteIcon } from 'lucide-react-native';
import { Galat, Judul, Kotak, Petak, T, Tekan } from './dasar';
import { Goyang } from './gerak';
import { W } from './warna';

/** Sama dengan packages/ui/src/components/isian-pin.tsx: papan angka sendiri, langsung lanjut begitu lengkap. */
export function IsianPin({ label, ket, nilai, onUbah, onLengkap, salah, sibuk, panjang = 6 }: { label: string; ket?: string; nilai: string; onUbah: (n: string) => void; onLengkap: (n: string) => void; salah?: string; sibuk?: boolean; panjang?: number }) {
  const isi = (n: string) => { if (sibuk || n.length > panjang) return; onUbah(n); if (n.length === panjang) onLengkap(n); };
  const kotak = { minHeight: 60, borderRadius: 22, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={{ gap: 18, alignItems: 'center' }}>
      <View style={{ alignItems: 'center', gap: 3 }}><Judul s={20} rata="center">{label}</Judul>{!!ket && <T w="sekunder" rata="center">{ket}</T>}</View>
      <Goyang kunci={salah ?? ''}><View accessible accessibilityLabel={`${nilai.length} dari ${panjang} angka udah diisi`} style={{ flexDirection: 'row', gap: 12, padding: 8, opacity: sibuk ? 0.5 : 1 }}>{Array.from({ length: panjang }, (_, n) => <View key={n} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: n < nilai.length ? W.hijau : salah ? W.peach : W.tepi }} />)}</View></Goyang>
      <Galat>{salah}</Galat>
      <Kotak style={{ width: '100%', maxWidth: 310 }}><Petak kolom={3} gap={9}>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'hapus'].map((t) => (t === '' ? <View key="kosong" /> : t === 'hapus' ? <Tekan key={t} label="Hapus satu angka" mati={sibuk || !nilai} onTekan={() => isi(nilai.slice(0, -1))} style={kotak}><DeleteIcon size={26} color={W.teks} /></Tekan>
        : <Tekan key={t} label={t} mati={sibuk} skala={0.92} onTekan={() => isi(nilai + t)} style={[kotak, { backgroundColor: W.abu }]}><T x s={24}>{t}</T></Tekan>))}</Petak></Kotak>
    </View>
  );
}
