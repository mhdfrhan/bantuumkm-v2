import type { ReactNode } from 'react';
import { View } from 'react-native';

/** Kartu yang tingginya beda-beda disusun rapat dalam dua kolom di tablet. Tiap kartu masuk ke kolom yang lagi paling pendek. `berat` kira-kira jumlah barisnya. */
export function Susun({ dua, isi }: { dua: boolean; isi: { kunci: string; berat: number; kartu: ReactNode }[] }) {
  if (!dua || isi.length < 2) return <>{isi.map((x) => x.kartu)}</>;
  const kolom: [ReactNode[], ReactNode[]] = [[], []], tinggi = [0, 0] as [number, number];
  for (const x of isi) { const k = tinggi[1] < tinggi[0] ? 1 : 0; kolom[k].push(x.kartu); tinggi[k] += x.berat + 1; }
  return <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>{kolom.map((k, n) => <View key={n} style={{ flex: 1, minWidth: 0, gap: 14 }}>{k}</View>)}</View>;
}
