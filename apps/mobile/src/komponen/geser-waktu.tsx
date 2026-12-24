import { useState } from 'react';
import { View } from 'react-native';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react-native';
import { bulanSetahun, geserBulan, geserHari, namaBulan, tulisTanggal } from '@bantu/data/absensi';
import { B, Kotak, Petak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Kalender } from '@/ui/isian';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';

/** Panah buat geser satu-satu, dan tulisan di tengahnya buat lompat langsung ke tanggal atau bulan mana pun. */
export function GeserWaktu({ jenis, nilai, maks, onUbah }: { jenis: 'hari' | 'bulan'; nilai: string; maks: string; onUbah: (n: string) => void }) {
  const [buka, aturBuka] = useState(false);
  const geser = (n: number) => (jenis === 'hari' ? geserHari(nilai, n) : geserBulan(nilai, n));
  const teks = jenis === 'bulan' ? namaBulan(nilai) : nilai === maks ? 'Hari ini' : tulisTanggal(nilai);
  const pilih = (n: string) => { onUbah(n); aturBuka(false); };
  return (
    <Kotak baris alas="putih" r={30} p={5} gap={4} style={{ flexGrow: 1, maxWidth: 420 }}>
      <TombolIkon bulat alas="abu" Ikon={ChevronLeftIcon} label="Sebelumnya" onTekan={() => onUbah(geser(-1))} />
      <Tekan luar={{ flex: 1, minWidth: 150 }} label={`${teks}, tekan buat pilih ${jenis === 'hari' ? 'tanggal' : 'bulan'}`} onTekan={() => aturBuka(true)} style={{ minHeight: 46, borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><CalendarIcon size={19} color={W.teks} strokeWidth={2.3} /><B style={{ flexShrink: 1 }}>{teks}</B></Tekan>
      <TombolIkon bulat alas="abu" Ikon={ChevronRightIcon} label="Berikutnya" mati={nilai >= maks} onTekan={() => onUbah(geser(1))} />
      <Panel buka={buka} onBuka={aturBuka} judul={jenis === 'hari' ? 'Lihat tanggal berapa?' : 'Lihat bulan apa?'}>
        {jenis === 'hari' ? <><Kalender nilai={nilai} maks={maks} onPilih={pilih} />{nilai !== maks && <Tombol gaya="kedua" teks="Balik ke hari ini" onTekan={() => pilih(maks)} />}</> : <KisiBulan nilai={nilai} maks={maks} onPilih={pilih} />}
      </Panel>
    </Kotak>
  );
}
function KisiBulan({ nilai, maks, onPilih }: { nilai: string; maks: string; onPilih: (b: string) => void }) {
  const [lihat, aturLihat] = useState(nilai);
  return (
    <View style={{ gap: 12 }}>
      <Kotak baris antara><TombolIkon bulat Ikon={ChevronLeftIcon} label="Tahun sebelumnya" onTekan={() => aturLihat(geserBulan(lihat, -12))} /><T x s={20}>{lihat.slice(0, 4)}</T><TombolIkon bulat Ikon={ChevronRightIcon} label="Tahun berikutnya" mati={lihat.slice(0, 4) >= maks.slice(0, 4)} onTekan={() => aturLihat(geserBulan(lihat, 12))} /></Kotak>
      <Petak kolom={3} gap={8}>{bulanSetahun(lihat).map((b) => <Tekan key={b} label={namaBulan(b)} mati={b > maks} keadaan={{ selected: b === nilai }} onTekan={() => onPilih(b)} style={{ minHeight: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: b === nilai ? W.hijau : b === maks ? W.mint : W.abu }}><B s={16} w={b === nilai ? 'putih' : 'teks'}>{namaBulan(b).split(' ')[0]}</B></Tekan>)}</Petak>
    </View>
  );
}
