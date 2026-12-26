'use client';
import { useState, type ReactNode } from 'react';
import { LockIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import type { FiturPaket } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { PanelNaikPaket } from './beli-paket';
import { useRuang } from './ruang';

/** Tombol buat kemampuan yang ada di paket tertentu. Yang belum kebuka cuma kelihatan pemilik, dan isinya contoh plus ajakan naik paket. */
export function TombolFitur({ kunci, teks, ikon, lebar, onBuka }: { kunci: string; teks: string; ikon: ReactNode; /** Di dalam panel, selebar tombol lainnya. */ lebar?: boolean; onBuka: () => void }) {
  const { peran, kunciPaket, muatUlang } = useRuang();
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const terkunci = kunciPaket(kunci);
  if (terkunci && peran !== PEMILIK) return null;
  return <>
    <Button variant={lebar ? 'secondary' : 'putih'} className={lebar ? undefined : 'min-h-[52px]'} onClick={() => (terkunci ? aturNaik(terkunci) : onBuka())}>{terkunci ? <LockIcon aria-label={`Paket ${terkunci.paket}`} /> : ikon}{teks}</Button>
    <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={async () => { await muatUlang(); onBuka(); }} />
  </>;
}
