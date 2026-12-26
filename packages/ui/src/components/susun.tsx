import { Children, type ReactNode } from 'react';
import { cn } from '../lib/utils';

/** Kartu yang tingginya beda-beda disusun rapat dalam dua kolom di layar lebar, jadi nggak ada ruang kosong di bawah yang pendek. Bacanya dari atas ke bawah, lalu kolom sebelahnya. Satu kartu nggak pernah kepotong. */
export const Susun = ({ mulai = 'xl', className, children }: { mulai?: 'lg' | 'xl'; className?: string; children: ReactNode }) => (
  <div className={cn('-mb-4 gap-4 *:mb-4 *:break-inside-avoid', Children.toArray(children).length > 1 && (mulai === 'lg' ? 'lg:columns-2' : 'xl:columns-2'), className)}>{children}</div>
);
