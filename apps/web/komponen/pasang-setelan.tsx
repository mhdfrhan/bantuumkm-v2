'use client';
import type { ReactNode } from 'react';
import { pasangSetelan, type Setelan } from '@bantu/data/setelan';

/** Dipasang sebelum isinya digambar, jadi harga dan tulisan dari admin langsung benar sejak awal. */
export function PasangSetelan({ isi, children }: { isi: Setelan | null; children: ReactNode }) {
  pasangSetelan(isi);
  return children;
}
