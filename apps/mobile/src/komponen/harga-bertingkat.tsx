import { View } from 'react-native';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { contohTingkat, type IsianTingkat, PALING_TINGKAT } from '@bantu/data/hitung';
import { angkaSaja } from '@/lib/format';
import { B, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { Ketikan } from '@/ui/isian';

/** Harga satuan yang turun begitu belinya cukup banyak. Pasangannya di web ada di `komponen/harga-bertingkat.tsx`. */
export function HargaBertingkat({ nilai, onUbah, satuan, salah }: { nilai: IsianTingkat[]; onUbah: (n: IsianTingkat[]) => void; satuan: string; salah?: string }) {
  const nama = satuan || 'satuan';
  const ubah = (i: number, isi: Partial<IsianTingkat>) => onUbah(nilai.map((g, n) => (n === i ? { ...g, ...isi } : g)));
  const contoh = contohTingkat(nilai);
  return (
    <View style={{ gap: 8 }}>
      <View><B>Beli banyak lebih murah</B><T s={16} w="sekunder">Tulis minimal belinya, terus harga satuannya. Harganya kepakai sendiri di kasir.</T></View>
      {nilai.map((g, i) => (
        <Kotak key={i} alas="abu" r={24} p={12} baris gap={8}>
          <Ketikan label={`Minimal beli tingkat ${i + 1}`} contoh={`Mulai ${[3, 5, 10, 20, 50][i]}`} rata="left" nilai={g.min} onUbah={(t) => ubah(i, { min: t })} style={{ flex: 1 }} />
          <Ketikan label={`Harga satuan tingkat ${i + 1}`} contoh={`Rp0 per ${nama}`} jenis="angka" rata="right" maks={16} nilai={g.harga ? rupiah(Number(g.harga)) : ''} onUbah={(t) => ubah(i, { harga: angkaSaja(t).slice(0, 11) })} style={{ flex: 1.3 }} />
          <TombolIkon Ikon={Trash2Icon} label={`Hapus tingkat ${i + 1}`} alas="putih" u={48} onTekan={() => onUbah(nilai.filter((_, n) => n !== i))} />
        </Kotak>))}
      {nilai.length < PALING_TINGKAT && <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks={nilai.length ? 'Tambah tingkat' : 'Tambah harga grosir'} luar={{ alignSelf: 'flex-start' }} onTekan={() => onUbah([...nilai, { min: '', harga: '' }])} />}
      {contoh.length > 0 && <T s={16} w="sekunder">{contoh.map((g, n) => `${n ? 'beli' : 'Beli'} ${g.beli} jadi ${rupiah(g.jadi)}`).join(', ')}.</T>}
      <Galat>{salah}</Galat>
    </View>
  );
}
