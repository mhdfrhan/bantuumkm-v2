import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { CalendarIcon, ClockIcon } from 'lucide-react-native';
import { B, Kotak, Petak, T, Tekan, Tombol } from './dasar';
import { bacaTanggal, Bingkai, BULAN, Kalender, keTanggal, KOLOM, useKolom } from './isian';
import { Panel } from './panel';
import { W } from './warna';

const dua = (n: number) => String(n).padStart(2, '0');
const jamnya = (d: Date) => `${dua(d.getHours())}:${dua(d.getMinutes())}`;
const keIso = (t: string, j: string) => (t ? new Date(`${t}T${j}:00`).toISOString() : '');
/** Tanggal dan jam sekaligus. Nilainya waktu ISO, atau kosong. */
export function IsianWaktu({ name, nilai, awal, onUbah, jamAwal = '09:00', ...u }: { label: string; salah?: string; bantu?: ReactNode; opsional?: boolean; style?: StyleProp<ViewStyle>; name?: string; nilai?: string | null; awal?: string | null; onUbah?: (w: string) => void; jamAwal?: string }) {
  const [dalam, atur] = useState(awal ?? '');
  const [buka, aturBuka] = useState<'tanggal' | 'jam' | null>(null);
  const isi = (nilai === undefined ? dalam : nilai) || '';
  const d = isi ? new Date(isi) : null;
  useKolom(name, isi, () => aturBuka(d ? 'jam' : 'tanggal'));
  const pasang = (w: string) => { atur(w); onUbah?.(w); };
  const tombol = (I: typeof ClockIcon, teks: string, jenis: 'tanggal' | 'jam', lebar: number) => <Tekan skala={0.98} mati={jenis === 'jam' && !d} label={`${u.label}, ${jenis}: ${teks}`} onTekan={() => aturBuka(jenis)} luar={{ flex: lebar, minWidth: 0 }} style={[KOLOM, { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12 }, !!u.salah && { borderColor: W.bahaya }]}><T style={{ flex: 1 }} numberOfLines={1} w={d ? 'teks' : 'sekunder'}>{teks}</T><I size={19} color={W.sekunder} /></Tekan>;
  const kini = d ? jamnya(d) : jamAwal;
  const tanggal = d ? keTanggal(d) : '';
  return (
    <Bingkai {...u}>
      <Kotak baris gap={8}>{tombol(CalendarIcon, d ? `${d.getDate()} ${BULAN[d.getMonth()]!.slice(0, 3)} ${d.getFullYear()}` : 'Pilih tanggal', 'tanggal', 1.5)}{tombol(ClockIcon, d ? kini.replace(':', '.') : 'Jam', 'jam', 1)}</Kotak>
      <Panel buka={buka === 'tanggal'} onBuka={() => aturBuka(null)} judul={u.label}>
        <Kalender nilai={tanggal} onPilih={(t) => { pasang(keIso(t, kini)); aturBuka('jam'); }} />
        {u.opsional && !!isi && <Tombol gaya="abu" teks="Kosongin" onTekan={() => { pasang(''); aturBuka(null); }} />}
      </Panel>
      <Panel buka={buka === 'jam' && !!d} onBuka={() => aturBuka(null)} judul="Jam berapa?" ket={tanggal && `${bacaTanggal(tanggal).getDate()} ${BULAN[bacaTanggal(tanggal).getMonth()]}`} kaki={<Tombol u="besar" teks={`Pakai jam ${kini.replace(':', '.')}`} onTekan={() => aturBuka(null)} />}>
        <PapanJam nilai={kini} onUbah={(j) => pasang(keIso(tanggal, j))} />
      </Panel>
    </Bingkai>
  );
}
/** Jam dan menit dipilih dari petak, jadi nggak perlu mengetik titik dua. */
function PapanJam({ nilai, onUbah }: { nilai: string; onUbah: (j: string) => void }) {
  const [j, m] = nilai.split(':') as [string, string];
  const petak = (teks: string, ya: boolean, tekan: () => void) => <Tekan key={teks} keadaan={{ selected: ya }} onTekan={tekan} style={{ minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? W.hijau : W.abu }}><B w={ya ? 'putih' : 'teks'}>{teks}</B></Tekan>;
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 10 }}><B>Jam</B><Petak kolom={6} gap={6}>{Array.from({ length: 24 }, (_, i) => petak(dua(i), dua(i) === j, () => onUbah(`${dua(i)}:${m}`)))}</Petak></View>
      <View style={{ gap: 10 }}><B>Menit</B><Petak kolom={4} gap={6}>{[...new Set(['00', '15', '30', '45', m])].sort().map((x) => petak(x, x === m, () => onUbah(`${j}:${x}`)))}</Petak></View>
    </View>
  );
}
