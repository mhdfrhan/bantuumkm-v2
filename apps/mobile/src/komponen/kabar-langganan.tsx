import { useRouter } from 'expo-router';
import { kataLangganan } from '@bantu/data/langganan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { useLayar } from '@/ui/warna';
import { useModulKini, useRuang } from './ruang';

/** Muncul cuma kalau ada yang perlu dilakukan. Karyawan nggak pernah lihat harga atau tawaran paket. */
export function KabarLangganan() {
  const { sesi: { langganan }, urusan } = useRuang();
  const { tepi } = useLayar();
  const router = useRouter();
  const k = kataLangganan(langganan);
  if (k.nada === 'biasa' || useModulKini() === 'paket') return null;
  if (!urusan.length) return langganan.status === 'baca_saja' ? <Kotak alas="peach" r={22} px={18} py={13} style={{ marginHorizontal: tepi, marginBottom: 12 }}><B>Belum bisa nyatet dulu</B><T s={16}>Kabarin pemilik usahamu, ya. Catatan lama masih bisa dilihat.</T></Kotak> : null;
  return <Kotak baris lipat gap={12} alas={k.nada === 'penting' ? 'peach' : 'krem'} r={22} px={18} py={13} style={{ marginHorizontal: tepi, marginBottom: 12 }}><Kotak isi style={{ minWidth: 200 }}><B>{k.judul}</B><T s={16}>{k.ket}</T></Kotak><Tombol gaya="putih" u="kecil" teks={langganan.status === 'coba' ? 'Pilih paket' : 'Perpanjang'} onTekan={() => router.replace('/paket' as never)} /></Kotak>;
}
