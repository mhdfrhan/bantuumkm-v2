import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, XIcon } from 'lucide-react-native';
import { ATURAN_TOKO, tujuanToko } from '@bantu/data/toko';
import type { TautanToko } from '@bantu/data/tipe';
import { Kotak, Tombol, TombolIkon } from '@/ui/dasar';
import { Isian } from '@/ui/isian';

/** Tempat jualan yang lain: WA, Instagram, marketplace. Dipakai buat tokonya dan buat satu barang. */
export function IsianTautan({ nilai, onUbah, salah, tanpaWa }: { nilai: TautanToko[]; onUbah: (l: TautanToko[]) => void; salah: Record<string, string>; /** WA satu barang selalu ikut tokonya. */ tanpaWa?: boolean }) {
  const [pilih, atur] = useState(false);
  const sisa = ATURAN_TOKO.tautan.filter((t) => !nilai.some((l) => l.kind === t.kunci) && !(tanpaWa && t.kunci === 'whatsapp'));
  return (
    <View style={{ gap: 14 }}>
      {nilai.map((l, n) => { const t = tujuanToko(l.kind); return (
        <Kotak key={l.kind} baris gap={6} style={{ alignItems: 'flex-start' }}><Isian style={{ flex: 1, minWidth: 0 }} label={t?.nama ?? l.kind} name={`links.${l.kind}`} nilai={l.value} maks={300} contoh={t?.contoh} jenis={l.kind === 'whatsapp' ? 'tel' : 'teks'} onUbah={(value) => onUbah(nilai.map((x, i) => (i === n ? { ...x, value } : x)))} salah={salah[`links.${l.kind}`]} /><View style={{ paddingTop: 36 }}><TombolIkon Ikon={XIcon} alas="kosong" label={`Hapus ${t?.nama ?? l.kind}`} onTekan={() => onUbah(nilai.filter((_, i) => i !== n))} /></View></Kotak>
      ); })}
      {pilih ? <Kotak baris lipat gap={8}>{sisa.map((t) => <Tombol key={t.kunci} u="kecil" gaya="kedua" teks={t.nama} onTekan={() => { onUbah([...nilai, { kind: t.kunci, value: '' }]); atur(false); }} />)}</Kotak>
        : sisa.length > 0 && <Tombol gaya="kedua" Ikon={PlusIcon} teks="Tambah tempat jualan" onTekan={() => atur(true)} />}
    </View>
  );
}
