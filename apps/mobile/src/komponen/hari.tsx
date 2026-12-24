import { View } from 'react-native';
import { B, Galat, Petak, Tekan } from '@/ui/dasar';
import { useLayar, W, type Warna } from '@/ui/warna';

/** Mulai dari Senin, seperti kalender di dinding. */
const HARI = [[1, 'Sen'], [2, 'Sel'], [3, 'Rab'], [4, 'Kam'], [5, 'Jum'], [6, 'Sab'], [0, 'Min']] as const;
export const namaHari = (h: number[]) => (h.length === 7 ? 'Tiap hari' : HARI.filter(([n]) => h.includes(n)).map(([, t]) => t).join(', '));
export function PilihHari({ label, nilai, onUbah, salah, alas = 'abu' }: { label: string; nilai: number[]; onUbah: (h: number[]) => void; salah?: string; alas?: Warna }) {
  const { lebar } = useLayar();
  return <View style={{ gap: 8 }}><B>{label}</B><Petak kolom={lebar < 480 ? 4 : 7} gap={6}>{HARI.map(([n, t]) => { const nyala = nilai.includes(n); return <Tekan key={n} keadaan={{ selected: nyala }} onTekan={() => onUbah(nyala ? nilai.filter((x) => x !== n) : [...nilai, n])} style={{ minHeight: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: nyala ? W.hijau : W[alas] }}><B w={nyala ? 'putih' : 'teks'}>{t}</B></Tekan>; })}</Petak><Galat>{salah}</Galat></View>;
}
