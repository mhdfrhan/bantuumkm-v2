import { useState } from 'react';
import { View } from 'react-native';
import { ChevronRightIcon, HeadsetIcon, KeyRoundIcon, LogInIcon, MailIcon, MessageCircleIcon } from 'lucide-react-native';
import { jalanLain, type KeLain, type TahapPulih } from '@bantu/data/pulih';
import type { CaraPulih } from '@bantu/data/tipe';
import { Baris } from '@/ui/daftar';
import { Kotak, Tombol } from '@/ui/dasar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';

const IKON = { nomor: MessageCircleIcon, email: MailIcon, tim: KeyRoundIcon, kontak: HeadsetIcon, masuk: LogInIcon } as const;
/** Satu tautan di bawah tombol. Pilihannya baru muncul kalau ditekan, supaya layarnya tetap lega. */
export function JalanLain({ tahap, cara, onPilih }: { tahap: TahapPulih; cara: CaraPulih | null; onPilih: (ke: KeLain) => void }) {
  const [buka, aturBuka] = useState(false);
  const j = jalanLain(tahap, cara);
  if (!j) return null;
  const satu = j.isi.length === 1 ? j.isi[0]! : null;
  return (
    <View style={{ paddingTop: 10 }}>
      <Tombol gaya="polos" teks={j.teks} onTekan={() => (satu ? onPilih(satu.ke) : aturBuka(true))} />
      {!satu && <Panel buka={buka} onBuka={aturBuka} judul={j.teks} ket={j.ket}>
        <View style={{ gap: 2, marginHorizontal: -12 }}>{j.isi.map((x, n) => { const Ikon = IKON[x.ke]; return <Baris key={x.ke} n={n} depan={<Kotak alas="mint" r={16} tengah style={{ width: 48, height: 48 }}><Ikon size={20} color={W.teks} strokeWidth={2.3} /></Kotak>} judul={x.judul} ket={x.ket} kanan={<ChevronRightIcon size={20} color={W.sekunder} />} onTekan={() => { aturBuka(false); onPilih(x.ke); }} />; })}</View>
      </Panel>}
    </View>
  );
}
