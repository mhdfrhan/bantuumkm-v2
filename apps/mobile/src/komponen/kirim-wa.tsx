import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { AppState, Linking } from 'react-native';
import { MessageCircleIcon } from 'lucide-react-native';
import { tautanWa } from '@bantu/data/nota';
import { JEDA_CEK_WA, TULISAN_PULIH } from '@bantu/data/pulih';
import type { CaraPulih, PesanWa } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { KODE_CONTOH } from '@/lib/sumber';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { ingatkan } from '@/ui/kabar';

/** Orangnya yang ngirim duluan, baru kami balas. Balik ke aplikasi, isian kodenya masih ada. */
export function KirimWa({ pesan, dari, onCara, lain }: { pesan: PesanWa; dari: string; onCara?: (cara: CaraPulih) => void; lain?: (cara: CaraPulih) => ReactNode }) {
  /** WA kami bisa berhenti waktu orangnya lagi nunggu. Dicek tiap 15 detik selama aplikasinya kebuka, dan waktu balik dari WhatsApp. */
  const [cara, aturCara] = useState<CaraPulih | null>(null);
  const kabar = useEffectEvent((c: CaraPulih) => onCara?.(c));
  useEffect(() => {
    let buang = false;
    const cek = () => { if (AppState.currentState === 'active') void layanan.caraPulih().then((h) => { if (!buang && h.ok) { aturCara(h.data); kabar(h.data); } }); };
    const t = setInterval(cek, JEDA_CEK_WA), s = AppState.addEventListener('change', cek);
    return () => { buang = true; clearInterval(t); s.remove(); };
  }, []);
  if (cara && !cara.wa) return <Kotak alas="peach" r={24} p={18} gap={14}><B>{TULISAN_PULIH.berhenti}</B><T>{TULISAN_PULIH.berhenti_ket}</T>{lain?.(cara)}</Kotak>;
  return (
  <Kotak alas="abu" r={24} p={18} gap={14}>
    <T>Kirim pesan ini dari <B>{dari}</B>. Kodenya kami balas di situ.</T>
    <Kotak alas="putih" r={16} px={16} py={13}><B selectable>{pesan.pesan}</B></Kotak>
    {KODE_CONTOH
      ? <Kotak alas="krem" r={16} px={18} py={13}><T>Masih percobaan, jadi nggak perlu ngirim pesan. Pakai kode <B>{KODE_CONTOH}</B>.</T></Kotak>
      : <Tombol Ikon={MessageCircleIcon} teks="Buka WhatsApp" onTekan={() => void Linking.openURL(tautanWa(pesan.nomor, pesan.pesan)).catch(() => ingatkan('WA belum bisa dibuka dari HP ini.'))} />}
    <T s={16} w="sekunder">{pesan.nomor ? `Nggak kebuka? Kirim manual ke ${pesan.nomor}. ` : ''}Pesannya ditunggu {pesan.menit} menit.</T>
  </Kotak>
);
}
