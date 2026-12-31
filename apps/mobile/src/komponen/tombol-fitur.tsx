import { useState } from 'react';
import { LockIcon, type LucideIcon } from 'lucide-react-native';
import type { FiturPaket } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { Tombol, type GayaTombol } from '@/ui/dasar';
import { PanelKunciPaket } from './kunci-paket';
import { useRuang } from './ruang';

/** Tombol buat kemampuan yang ada di paket tertentu. Pasangannya di web ada di `komponen/tombol-fitur.tsx`. */
export function TombolFitur({ kunci, teks, Ikon, gaya = 'putih', penuh, onBuka }: { penuh?: boolean; gaya?: GayaTombol; kunci: string; teks: string; Ikon: LucideIcon; onBuka: () => void }) {
  const { peran, kunciPaket, muatUlang } = useRuang();
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const terkunci = kunciPaket(kunci);
  if (terkunci && peran !== PEMILIK) return null;
  return <>
    <Tombol gaya={gaya} penuh={penuh} teks={teks} label={terkunci ? `${teks}, ada di paket ${terkunci.paket}` : undefined} Ikon={terkunci ? LockIcon : Ikon} onTekan={() => (terkunci ? aturNaik(terkunci) : onBuka())} />
    <PanelKunciPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={async () => { await muatUlang(); onBuka(); }} />
  </>;
}
