import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon } from 'lucide-react-native';
import { fiturBaru, type FiturPaket } from '@bantu/data/langganan';
import { PENGATURAN } from '@bantu/data/pengaturan';
import { ContohFitur } from '@/komponen/contoh-fitur';
import { layanan } from '@/lib/layanan';
import { BUKAN_DI_SINI } from '@/lib/paket';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import { Lompat } from '@/ui/gerak';
import { GalatUmum } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { useRuang } from './ruang';

export const Isi = ({ teks }: { teks: string }) => <Kotak baris gap={12} style={{ alignItems: 'flex-start' }}><Kotak tengah alas="terang" r={13} style={{ width: 25, height: 25 }}><CheckIcon size={16} color={W.teks} strokeWidth={3.5} /></Kotak><T style={{ flex: 1 }}>{teks}</T></Kotak>;

/** Muncul waktu fitur yang terkunci ditekan. Selama masa coba paketnya boleh dicoba gratis. Selain itu cuma dikasih tahu ada di paket mana. */
export function PanelKunciPaket({ fitur, onTutup, onBeres }: { fitur: FiturPaket | null; onTutup: () => void; /** Paketnya udah berubah, fiturnya boleh dilanjutin. */ onBeres?: (f: FiturPaket) => Promise<void> | void }) {
  const { bisnis, sesi: { langganan }, muatUlang } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const tutup = () => { aturGalat(null); onTutup(); };
  const p = PENGATURAN.paket.find((x) => x.nama === fitur?.paket);
  const mencoba = langganan.status === 'coba';
  const lain = fitur ? fiturBaru(fitur.paket, bisnis.subkategori).filter((x) => x.kunci !== fitur.kunci) : [];
  async function coba() {
    if (!fitur) return;
    aturSibuk(true); aturGalat(null);
    const h = await layanan.cobaPaket(bisnis.id, fitur.paket);
    if (h.ok) { await muatUlang(); await onBeres?.(fitur); tutup(); kabari(`Paket ${fitur.paket} udah kebuka`); } else aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
    aturSibuk(false);
  }
  return (
    <Panel buka={!!fitur} onBuka={tutup} judul={fitur?.nama ?? ''} ket={fitur?.guna}
      kaki={!p ? undefined : mencoba ? <View style={{ gap: 6 }}><Tombol u="besar" mati={sibuk} teks={sibuk ? 'Sebentar' : `Coba ${p.nama} gratis`} onTekan={() => void coba()} /><Tombol gaya="polos" teks="Nanti aja" onTekan={tutup} /></View> : <Tombol u="besar" gaya="kedua" teks="Oke" onTekan={tutup} />}>
      {!!p && <>
        <Kotak alas="krem" r={28} px={20} py={24} gap={3} style={{ alignItems: 'center' }}><Lompat><Gambar nama="label" u={92} /></Lompat><T>Fitur ini ada di</T><T x s={28}>Paket {p.nama}</T>{!mencoba && <T rata="center">Paketmu sekarang {langganan.paket}. {BUKAN_DI_SINI}</T>}</Kotak>
        {!!fitur && <ContohFitur kunci={fitur.kunci} />}
        {mencoba && <><View style={{ gap: 11 }}><B>Yang ikut kebuka</B>{[p.isi, ...lain.map((x) => x.nama)].map((t) => <Isi key={t} teks={t} />)}</View><T s={16} w="sekunder">Selama masa coba semuanya gratis.</T></>}
        <GalatUmum pesan={galat} />
      </>}
    </Panel>
  );
}
