import { useState } from 'react';
import { useRouter } from 'expo-router';
import { CloudOffIcon } from 'lucide-react-native';
import { PEMILIK } from '@bantu/data/peran';
import { layanan, perangkat, perangkatKini } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { ingatkan, kabari } from '@/ui/kabar';
import { W } from '@/ui/warna';
import { useRuang } from './ruang';

/**
 * HP ini belum terdaftar di cabangnya, jadi waktu internetnya mati kasirnya bakal berhenti.
 * Dikasih tahu dari sekarang, selagi masih bisa disiapin. Kosong kalau udah siap.
 */
export function SiapPutus({ bawah = 0 }: { bawah?: number }) {
  const { bisnis, cabang, peran, boleh, muatUlang } = useRuang();
  const router = useRouter();
  perangkat.usePakai();
  const [sibuk, aturSibuk] = useState(false);
  const c = bisnis.cabang.find((x) => x.id === cabang);
  if (!c || !boleh('kasir') || perangkatKini(cabang, c.perangkat ?? [])) return null;
  const banyak = (c.perangkat ?? []).length > 1;
  const siapin = async () => {
    aturSibuk(true);
    const h = await layanan.aturCabang(bisnis.id, c.id, { zona_waktu: c.zona_waktu, jam: c.jam, perangkat: [{ id: '', nama: 'HP kasir', printer: perangkat.baca().printer, dicatat: '' }] });
    if (h.ok) { await muatUlang(); kabari('HP ini udah siap'); } else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
    aturSibuk(false);
  };
  return (
    <Kotak alas="krem" r={24} p={16} gap={12} style={{ marginBottom: bawah }}>
      <Kotak baris gap={12} style={{ alignItems: 'flex-start' }}><CloudOffIcon size={22} color={W.teks} style={{ marginTop: 2 }} /><Kotak isi><B>HP ini belum siap jualan tanpa internet</B><T s={16}>{banyak ? 'Pilih dulu HP ini dipakai sebagai apa.' : peran === PEMILIK ? 'Siapin sekarang, biar kasirnya tetap jalan waktu internetnya mati.' : 'Minta pemilik nambahin perangkat di menu Cabang, ya.'}</T></Kotak></Kotak>
      {banyak ? <Tombol gaya="putih" u="kecil" teks="Pilih" luar={{ alignSelf: 'flex-start' }} onTekan={() => router.push('/perangkat' as never)} /> : peran === PEMILIK && <Tombol gaya="putih" u="kecil" mati={sibuk} teks={sibuk ? 'Lagi disiapin' : 'Siapin HP ini'} luar={{ alignSelf: 'flex-start' }} onTekan={() => void siapin()} />}
    </Kotak>
  );
}
