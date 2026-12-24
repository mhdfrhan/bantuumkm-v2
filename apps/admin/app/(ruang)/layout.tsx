import type { ReactNode } from 'react';
import { KerangkaAdmin } from '@/komponen/kerangka';
import { PenyediaAdmin } from '@/komponen/ruang';
export default function Kerangka({ children }: { children: ReactNode }) { return <PenyediaAdmin><KerangkaAdmin>{children}</KerangkaAdmin></PenyediaAdmin>; }
