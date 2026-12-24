import { useState } from 'react';
import { LinkIcon } from 'lucide-react-native';
import { ALAMAT } from '@bantu/data/pengaturan';
import { layanan } from '@/lib/layanan';
import { Tombol } from '@/ui/dasar';
import { ingatkan } from '@/ui/kabar';
import { useRuang } from './ruang';

/** Tautan nota atau status pesanan buat pembeli. Halamannya di web, jadi pembeli nggak perlu pasang aplikasi. */
export function KirimNota({ jenis, id, teks, onKirim }: { jenis: 'transaksi' | 'kerjaan'; id: string; teks: string; onKirim: (judul: string, isi: string) => Promise<void> }) {
  const { cabang, bisnis } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  async function kirim() {
    aturSibuk(true);
    const h = await layanan.bagikanNota(cabang, jenis, id);
    aturSibuk(false);
    if (h.ok) await onKirim(`Nota ${bisnis.nama}`, `Nota dari ${bisnis.nama}: ${ALAMAT.dashboard}/nota#${h.data.kode}`); else ingatkan(h.galat.pesan);
  }
  return <Tombol gaya="kedua" Ikon={LinkIcon} mati={sibuk} teks={teks} onTekan={() => void kirim()} />;
}
