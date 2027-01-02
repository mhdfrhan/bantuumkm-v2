import { View } from 'react-native';
import { useState } from 'react';
import { ArmchairIcon, ChevronRightIcon } from 'lucide-react-native';
import { areaCabang, areaDari, BUNGKUS, sebutMeja } from '@bantu/data/meja';
import type { Kerjaan } from '@bantu/data/tipe';
import { B, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { useRuang } from './ruang';

/** Nomor meja di atas keranjang. Boleh dipilih sebelum atau sesudah menunya, dan boleh dibiarkan kosong. */
export function PilihMeja({ nilai, tagihan, onUbah }: { nilai?: string; tagihan?: Map<number, Kerjaan>; onUbah: (meja: string) => void }) {
  const { bisnis, cabang } = useRuang();
  const [buka, aturBuka] = useState(false);
  const area = areaCabang(bisnis, cabang);
  const pilih = (meja: string) => { onUbah(meja); aturBuka(false); };
  const ikut = tagihan?.get(Number(nilai));
  return (
    <>
      <Tekan skala={0.98} onTekan={() => aturBuka(true)} style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: nilai ? W.mint : W.abu }}>
        <ArmchairIcon size={20} color={W.teks} strokeWidth={2.3} />
        <Kotak isi><B>{nilai ? sebutMeja(nilai) : 'Nomor meja'}</B><T s={16} w="sekunder">{ikut ? 'Ditambahin ke tagihan meja ini' : nilai ? areaDari(area, Number(nilai)) ?? 'Tekan buat ganti' : 'Boleh kosong'}</T></Kotak>
        <ChevronRightIcon size={20} color={W.teks} strokeWidth={2.3} />
      </Tekan>
      <Panel buka={buka} onBuka={aturBuka} judul="Di meja berapa?">
        <Kotak baris gap={8}><Tombol penuh gaya={nilai ? 'kedua' : 'utama'} teks="Tanpa meja" onTekan={() => pilih('')} /><Tombol penuh gaya={nilai === BUNGKUS ? 'utama' : 'kedua'} teks="Bungkus" onTekan={() => pilih(BUNGKUS)} /></Kotak>
        {area.map((a) => <View key={a.nama} style={{ gap: 8 }}>{!!a.nama && <B>{a.nama}</B>}<Petak kolom={4} gap={8}>{a.meja.map((n) => {
          const ini = nilai === String(n), isi = !!tagihan?.has(n);
          return <Tekan key={n} label={`Meja ${n}${isi ? ', ada tagihannya' : ''}`} keadaan={{ selected: ini }} onTekan={() => pilih(String(n))} style={{ height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: ini ? W.hijau : isi ? W.krem : W.abu }}><T x s={20} angka w={ini ? 'putih' : 'teks'}>{n}</T>{isi && <T s={15} w={ini ? 'putih' : 'teks'}>Keisi</T>}</Tekan>;
        })}</Petak></View>)}
      </Panel>
    </>
  );
}
