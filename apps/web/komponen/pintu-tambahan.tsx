import Link from 'next/link';
import { Gambar } from '@bantu/ui/components/gambar';

/** Dua jalan kalau paket biasa belum cukup. */
export const PintuTambahan = () => (
  <nav className="pilih-dua" aria-label="Kalau butuh lebih">
    <Link href="/tambahan" data-masuk="naik"><Gambar nama="dus" sizes="(max-width: 979px) 100px, 170px" /><b>Fitur tambahan</b><span>Kurang satu dua fitur? Beli yang perlu aja.</span></Link>
    <Link href="/modul-khusus" data-masuk="naik"><Gambar nama="servis" sizes="(max-width: 979px) 100px, 170px" /><b>Modul khusus</b><span>Alurmu beda sendiri? Kami buatin, kamu sewa per bulan.</span></Link>
  </nav>
);
