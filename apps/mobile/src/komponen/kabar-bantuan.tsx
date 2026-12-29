import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ketBantuan } from '@bantu/data/pulih';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T } from '@/ui/dasar';
import { ingatkan, kabari } from '@/ui/kabar';
import { useLayar } from '@/ui/warna';
import { TombolYakin } from './alat';
import { useAmbil, useRuang } from './ruang';

/** Ada yang ngaku pemilik dan minta tim bukain akunnya. Tampil di semua halaman, karena cuma pemilik aslinya yang bisa tahu itu bohong. */
export function KabarBantuan() {
  const { urusan } = useRuang();
  return urusan.length ? <Isi /> : null;
}
function Isi() {
  const { tepi } = useLayar();
  const { data, ulang, ubah } = useAmbil('bantuan-masuk', () => layanan.bantuanMasuk());
  useEffect(() => { const t = setInterval(() => { if (AppState.currentState === 'active') ulang(); }, 60_000); return () => clearInterval(t); }, [ulang]);
  if (!data) return null;
  const tolak = async () => { const h = await layanan.tolakBantuanMasuk(); if (h.ok) { ubah(() => null); kabari('Udah ditolak. Akunmu aman'); } else { ingatkan(h.galat.pesan); ulang(); } };
  return <Kotak baris lipat gap={12} alas="peach" r={22} px={18} py={13} style={{ marginHorizontal: tepi, marginBottom: 12 }}><Kotak isi style={{ minWidth: 200 }}><B>Ada yang minta masuk ke akunmu</B><T s={16}>{ketBantuan(data)}</T></Kotak><TombolYakin gaya="putih" teks="Bukan aku, tolak" yakin="Yakin? Tekan lagi" onYakin={tolak} /></Kotak>;
}
