import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { areaCabang, drafArea, drafBanyak, drafNomor, MAKS_AREA, periksaDraf, SARAN_AREA, tambahDraf } from '@bantu/data/meja';
import { areaAI } from '@bantu/data/isi-ai';
import type { Hasil } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Formulir, Isian } from '@/ui/isian';
import { PakaiAI } from '@/komponen/isi-ai';
import { useRuang } from '@/komponen/ruang';

/** Semua area diisi di satu layar dan disimpan sekali. */
export function AturMeja({ terpakai, onBeres }: { terpakai: number[]; onBeres: () => void }) {
  const { bisnis, cabang } = useRuang();
  const [isi, atur] = useState(() => drafArea(areaCabang(bisnis, cabang)));
  const jumlah = isi.reduce((a, x) => a + x.meja.length, 0);
  const kirim = async (): Promise<Hasil<unknown>> => {
    const isian = periksaDraf(isi, terpakai);
    if (Object.keys(isian).length) return { ok: false, galat: { kode: 'isian_salah', pesan: isian.areas ?? 'Cek lagi isiannya.', isian, request_id: '' } };
    return layanan.aturMeja(cabang, isi.map((x) => ({ nama: x.nama.trim(), meja: x.meja })));
  };
  return (
    <Formulir tombol={`Simpan ${jumlah} meja`} kirim={kirim} onBeres={onBeres}>{(salah) => <>
      <PakaiAI form="meja" onHasil={(h) => atur(areaAI(h.area))} />
      {isi.map((x, i) => (
        <Kotak key={i} alas="abu" r={24} p={14} gap={14}>
          <Kotak baris gap={8} style={{ alignItems: 'flex-end' }}>
            <Isian style={{ flex: 1, minWidth: 0 }} label={isi.length > 1 ? 'Nama area' : 'Nama area, kalau ada'} maks={30} contoh="Misalnya: Teras" nilai={x.nama} onUbah={(t) => atur(isi.map((y, j) => (j === i ? { ...y, nama: t } : y)))} />
            {isi.length > 1 && <TombolIkon Ikon={Trash2Icon} alas="putih" u={56} label={`Hapus area ${x.nama || i + 1}`} onTekan={() => atur(isi.filter((_, j) => j !== i))} />}
          </Kotak>
          {salah[`areas.${i}.name`] && <T s={16} b w="bahaya" accessibilityRole="alert">{salah[`areas.${i}.name`]}</T>}
          <Kotak baris gap={10}>
            <Isian style={{ flex: 2, minWidth: 0 }} label="Jumlah" jenis="angka" contoh="8" maks={3} nilai={x.banyak} onUbah={(t) => atur(drafBanyak(isi, i, t))} />
            <Isian style={{ flex: 3, minWidth: 0 }} label="Nomornya" contoh="1-8" nilai={x.nomor} onUbah={(t) => atur(drafNomor(isi, i, t))} />
          </Kotak>
          {salah[`areas.${i}.tables`] && <T s={16} b w="bahaya" accessibilityRole="alert">{salah[`areas.${i}.tables`]}</T>}
        </Kotak>
      ))}
      {isi.length < MAKS_AREA && <View style={{ gap: 10 }}><B>Tambah area</B><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[...SARAN_AREA.filter((s) => !isi.some((x) => x.nama.trim().toLowerCase() === s.toLowerCase())), ''].map((s) => <Tombol key={s} u="kecil" gaya="abu" Ikon={PlusIcon} teks={s || 'Area lain'} onTekan={() => atur(tambahDraf(isi, s))} />)}</View></View>}
    </>}</Formulir>
  );
}
