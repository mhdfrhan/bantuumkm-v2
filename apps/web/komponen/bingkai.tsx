import type { ReactNode } from 'react';
import { siapkan } from '@/isi/setelan';
import { GerakHalaman } from './gerak-halaman';
import { GuliranHalus } from './guliran-halus';
import { Kaki } from './kaki';
import { Kepala } from './kepala';
import { PasangSetelan } from './pasang-setelan';
import '@/app/halaman.css';
import '@/app/peraga.css';

/** Kepala dan kaki situs BantuUMKM. Halaman toko milik UMKM nggak memakainya. */
export async function Bingkai({ children }: { children: ReactNode }) {
  const setelan = await siapkan();
  return (
    <>
      <a className="lewati" href="#isi">Langsung ke isi</a>
      <PasangSetelan isi={setelan}>
        <Kepala />
        <main id="isi" tabIndex={-1}>{children}</main>
        <Kaki />
      </PasangSetelan>
      <GerakHalaman />
      <GuliranHalus />
    </>
  );
}
