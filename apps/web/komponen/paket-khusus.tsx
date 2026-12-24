import type { ReactNode } from 'react';
import { PENGATURAN } from '@bantu/data/pengaturan';
import { rp } from '@bantu/data/tambahan';

/** Paket sendiri buat modul khusus, terpisah dari Mulai, Tumbuh, dan Maju. */
export const PaketKhusus = ({ children }: { children?: ReactNode }) => (
  <div className="khusus" data-masuk="naik">
    <div><h3>{PENGATURAN.khusus.nama}</h3><p>{PENGATURAN.khusus.isi}</p>{children}</div>
    <div><small>Mulai dari</small><b>{rp(PENGATURAN.khusus.dari)}</b><span>{PENGATURAN.khusus.ket}</span></div>
  </div>
);
