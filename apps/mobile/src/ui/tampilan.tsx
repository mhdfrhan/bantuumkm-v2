import { AlignJustifyIcon, LayoutListIcon } from 'lucide-react-native';
import { buatSimpanan } from '@/lib/simpan';
import { Kotak, TombolIkon } from './dasar';

export type Tampilan = 'detail' | 'ringkas';
const simpanan = buatSimpanan<Record<string, Tampilan>>('tampilan', {});

/** Pilihan detail atau ringkas milik satu halaman. Diingat di HP ini, jadi nggak balik ke bawaan waktu aplikasinya dibuka lagi. */
export function useTampilan(halaman: string) {
  const nilai: Tampilan = simpanan.usePakai()[halaman] === 'ringkas' ? 'ringkas' : 'detail';
  return { nilai, ringkas: nilai === 'ringkas', atur: (t: Tampilan) => { simpanan.ubah((x) => ({ ...x, [halaman]: t })); } };
}

const OPSI = [['detail', LayoutListIcon], ['ringkas', AlignJustifyIcon]] as const;
export const PilihTampilan = ({ dari }: { dari: ReturnType<typeof useTampilan> }) => (
  <Kotak baris gap={2} alas="putih" r={26} p={3}>{OPSI.map(([nilai, I]) => { const ya = dari.nilai === nilai; return <TombolIkon key={nilai} Ikon={I} bulat u={46} alas={ya ? 'hijau' : 'putih'} w={ya ? 'putih' : 'teks'} label={`Tampilan ${nilai}${ya ? ', lagi dipakai' : ''}`} onTekan={() => dari.atur(nilai)} />; })}</Kotak>
);
