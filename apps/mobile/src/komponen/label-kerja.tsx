import { useState } from 'react';
import { TagIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { labelKerja } from '@bantu/data/cetak';
import type { Kerjaan } from '@bantu/data/tipe';
import { ADA_ALAT, cetakStruk } from '@/lib/alat-hp';
import { perangkat } from '@/lib/layanan';
import { Tombol } from '@/ui/dasar';
import { ingatkan, kabari } from '@/ui/kabar';
import { KertasCetak } from '@/ui/struk';

/** Ditempel di cucian, sepatu, atau jahitannya. Kode batangnya isi nomor kerjaan. */
export function LabelKerja({ k }: { k: Kerjaan }) {
  const { printer, alamat } = perangkat.usePakai();
  const router = useRouter();
  const [lihat, aturLihat] = useState(false);
  const [nyetak, aturNyetak] = useState(false);
  const isi = labelKerja(k);
  const cetak = async () => {
    if (printer && alamat) {
      aturNyetak(true);
      const h = await cetakStruk(alamat.id, isi, printer);
      aturNyetak(false);
      if (h) ingatkan(h); else kabari('Labelnya udah dikirim ke printer');
    } else if (printer && !ADA_ALAT) aturLihat(!lihat);
    else kabari(printer ? 'Printernya belum disambungin' : 'Printernya belum dipilih', { teks: 'Pilih', jalankan: () => router.replace('/perangkat' as never) });
  };
  return <>
    <Tombol gaya="kedua" Ikon={TagIcon} mati={nyetak} teks={nyetak ? 'Lagi nyetak' : lihat ? 'Tutup' : 'Cetak label'} onTekan={() => void cetak()} />
    {lihat && printer && <KertasCetak isi={isi} kertas={printer} />}
  </>;
}
