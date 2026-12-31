import { useState } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { DownloadIcon } from 'lucide-react-native';
import type { FiturPaket } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Lencana } from '@/ui/daftar';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { PanelKunciPaket } from './kunci-paket';
import { useRuang } from './ruang';

/** null berarti kabarnya udah disampaikan sendiri. */
type Kerja = () => Promise<boolean | null>;
/** Satu tombol unduh buat semua halaman. CSV biasa kebuka di semua paket, Excel yang rapi ikut Laporan detail. */
export function TombolUnduh({ teks = 'Unduh', luar, ketCsv, onCsv, onExcel }: { teks?: string; luar?: StyleProp<ViewStyle>; ketCsv?: string; onCsv: Kerja; onExcel: Kerja }) {
  const { peran, kunciPaket } = useRuang();
  const kunci = kunciPaket('laporan_detail');
  const [buka, aturBuka] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const jalankan = async (f: Kerja) => {
    if (sibuk) return;
    aturBuka(false); aturSibuk(true);
    const h = await f().catch(() => false);
    aturSibuk(false);
    if (h === false) ingatkan('Berkasnya belum bisa disimpan di HP ini.'); else if (h && Platform.OS === 'web') kabari('Berkasnya diunduh');
  };
  const pilih = (judul: string, ket: string, onTekan: () => void, paket?: string) => <Tekan skala={0.98} onTekan={onTekan} style={{ minHeight: 64, borderRadius: 22, backgroundColor: W.abu, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Kotak isi><B>{judul}</B><T s={16} w="sekunder">{ket}</T></Kotak>{!!paket && <Lencana nada="tunggu" teks={paket} />}</Tekan>;
  return <>
    {/* Karyawan nggak bisa naik paket, jadi langsung dapat yang kebuka aja. */}
    <Tombol gaya="putih" luar={luar} Ikon={DownloadIcon} mati={sibuk} teks={sibuk ? 'Lagi disiapin' : teks} onTekan={() => { if (kunci && peran !== PEMILIK) void jalankan(onCsv); else aturBuka(true); }} />
    <Panel buka={buka} onBuka={aturBuka} judul="Mau yang mana?"><View style={{ gap: 10 }}>
      {pilih('Excel', 'Rapi, ada warna dan grafiknya.', () => { if (kunci) { aturBuka(false); aturNaik(kunci); } else void jalankan(onExcel); }, kunci?.paket)}
      {pilih('CSV', ketCsv ?? 'Angkanya aja, buat dipindah ke aplikasi lain.', () => void jalankan(onCsv))}
    </View></Panel>
    <PanelKunciPaket fitur={naik} onTutup={() => aturNaik(null)} />
  </>;
}
