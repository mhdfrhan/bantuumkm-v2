import { useRef, useState } from 'react';
import { View } from 'react-native';
import { LightbulbIcon, SparklesIcon } from 'lucide-react-native';
import { MAKS_TANYA, TAHAP_TANYA, TANYA_CEPAT } from '@bantu/data/laporan-detail';
import type { JawabanAI, PeriodePanjang } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { Kotak, T, Tautan, Tombol } from '@/ui/dasar';
import { Lompat } from '@/ui/gerak';
import { Gelembung, KetikPesan, Mikir } from '@/ui/obrolan';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { useRuang } from '@/komponen/ruang';

type Obrolan = { id: number; tanya: string; jawab?: JawabanAI; galat?: string };
/** Tombol yang membuka obrolan soal laporan. Obrolannya tetap ada selama halamannya kebuka, tapi nggak disimpan. */
export function TanyaLaporan({ periode }: { periode: PeriodePanjang }) {
  const { bisnis, cabangId } = useRuang();
  const [buka, aturBuka] = useState(false);
  const [isi, aturIsi] = useState<Obrolan[]>([]);
  const [teks, aturTeks] = useState('');
  const nomor = useRef(0);
  const sibuk = isi.some((x) => !x.jawab && !x.galat);
  const sisa = [...isi].reverse().find((x) => x.jawab)?.jawab?.sisa;
  async function kirim(tanya: string) {
    tanya = tanya.trim();
    if (tanya.length < 3 || sibuk) return;
    const id = ++nomor.current;
    const lama = isi.filter((x) => x.jawab && !x.jawab.luar).map((x) => x.tanya).slice(-2);
    aturTeks(''); aturIsi((x) => [...x.slice(-9), { id, tanya }]);
    const h = await layanan.tanyaLaporan(bisnis.id, cabangId, periode, tanya, lama);
    if (!h.ok) aturTeks((t) => t || tanya);
    aturIsi((x) => x.map((o) => (o.id !== id ? o : h.ok ? { ...o, jawab: h.data } : { ...o, galat: Object.values(h.galat.isian)[0] ?? h.galat.pesan })));
  }
  return <>
    <Tombol Ikon={SparklesIcon} teks="Tanya AI" onTekan={() => aturBuka(true)} />
    <Panel buka={buka} onBuka={aturBuka} judul="Tanya soal usahamu" ket="Dijawab AI dari angka laporan ini. Bisa keliru, jadi cocokin dulu sebelum ambil keputusan besar." turun={`${isi.length}|${sibuk}`}
      kaki={<View style={{ gap: 8 }}>
        <KetikPesan label="Pertanyaanmu" contoh="Tulis pertanyaanmu" nilai={teks} onUbah={aturTeks} onKirim={() => void kirim(teks)} sibuk={sibuk} maks={MAKS_TANYA} paling={3} />
        {sisa !== undefined && <T s={16} w="sekunder">Hari ini bisa nanya {sisa} kali lagi.</T>}
      </View>}>
      {!isi.length && <View style={{ gap: 10, alignItems: 'flex-start' }}><T w="sekunder">Bingung mulai dari mana? Coba salah satu:</T>{TANYA_CEPAT.map((t) => <Tombol key={t} gaya="kedua" teks={t} onTekan={() => void kirim(t)} />)}</View>}
      {isi.map((o) => <View key={o.id} style={{ gap: 10 }}>
        <Gelembung dari="kamu">{o.tanya}</Gelembung>
        {!o.jawab && !o.galat && <Mikir tahap={TAHAP_TANYA} />}
        {o.galat && <Gelembung dari="kami" alas="peach" genting>{o.galat}</Gelembung>}
        {o.jawab && <Jawaban j={o.jawab} />}
      </View>)}
    </Panel>
  </>;
}
function Jawaban({ j }: { j: JawabanAI }) {
  const [asal, aturAsal] = useState(false);
  return <>
    <Gelembung dari="kami">{j.jawab}</Gelembung>
    {j.saran.map((s, n) => <Lompat key={s} n={n + 3} style={{ alignSelf: 'flex-start', maxWidth: '88%' }}><Kotak baris alas="krem" r={22} px={18} py={12} gap={10} style={{ alignItems: 'flex-start' }}><LightbulbIcon size={20} color={W.teks} /><T style={{ flexShrink: 1 }}>{s}</T></Kotak></Lompat>)}
    {j.fakta.length > 0 && (asal ? j.fakta.map((f) => <T key={f} s={16} w="sekunder">{f}</T>) : <Tautan teks="Dari angka mana?" onTekan={() => aturAsal(true)} />)}
    {j.contoh && <T s={16} w="sekunder">Ini jawaban contoh, bukan dari AI.</T>}
  </>;
}
