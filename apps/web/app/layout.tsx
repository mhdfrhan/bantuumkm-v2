import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { jakarta } from '@bantu/ui/huruf';
import { Kaki } from '@/komponen/kaki';
import { Kepala } from '@/komponen/kepala';
import { GerakHalaman } from '@/komponen/gerak-halaman';
import { PasangSetelan } from '@/komponen/pasang-setelan';
import { siapkan } from '@/isi/setelan';
import { SkripAwal } from '@/komponen/skrip-awal';
import './globals.css';
import './halaman.css';
import './peraga.css';

export const metadata: Metadata = {
  title: { default: 'BantuUMKM: urus usaha jadi lebih gampang', template: '%s | BantuUMKM' },
  description: 'Catat jualan, stok, duit, sampai karyawan di satu aplikasi. Cocok buat warung, kafe, laundry, salon, bengkel, dan usaha kamu yang lain.',
  robots: { index: false }, // dilepas saat rilis, lihat docs/project/SEBELUM_RILIS.md
};

/** Halaman yang sudah jadi dibuat ulang tiap 30 detik, supaya yang diubah tim dari admin ikut tampil. */
export const revalidate = 30;
export default async function Kerangka({ children }: { children: ReactNode }) {
  const setelan = await siapkan();
  return (
    <html lang="id" className={jakarta.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><SkripAwal /></head>
      <body>
        <a className="lewati" href="#isi">Langsung ke isi</a>
        <PasangSetelan isi={setelan}>
          <Kepala />
          <main id="isi" tabIndex={-1}>{children}</main>
          <Kaki />
        </PasangSetelan>
        <GerakHalaman />
      </body>
    </html>
  );
}
