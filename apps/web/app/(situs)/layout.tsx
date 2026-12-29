import type { ReactNode } from 'react';
import { Bingkai } from '@/komponen/bingkai';

/** Halaman yang sudah jadi dibuat ulang tiap 30 detik, supaya yang diubah tim dari admin ikut tampil. */
export const revalidate = 30;
export default function KerangkaSitus({ children }: { children: ReactNode }) { return <Bingkai>{children}</Bingkai>; }
