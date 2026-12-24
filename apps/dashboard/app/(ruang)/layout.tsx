import type { ReactNode } from 'react';
import { KerangkaRuang } from '@/komponen/kerangka';
import { PenyediaRuang } from '@/komponen/ruang';
export default function Kerangka({ children }: { children: ReactNode }) { return <PenyediaRuang><KerangkaRuang>{children}</KerangkaRuang></PenyediaRuang>; }
