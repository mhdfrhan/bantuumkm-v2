import type { Metadata } from 'next';
import Link from 'next/link';
import { CariBantuan } from '@/komponen/cari-bantuan';
import { Ajak, Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Bantuan', description: 'Jawaban untuk pertanyaan yang sering muncul soal BantuUMKM.' };

const PINTU = [['/cara-daftar', 'Cara daftar', 'Empat langkah dari HP'], ['/cara-pakai', 'Cara pakai', 'Panduan buat sehari-hari'], ['/kontak', 'Kontak', 'Tanya langsung ke kami']] as const;

export default function Bantuan() {
  return (
    <>
      <Sampul judul="Butuh bantuan apa?" gambar="servis" warna="biru">Cari jawabannya di sini, atau langsung tanya kami aja.</Sampul>
      <div className="isi">
        <nav className="pintu" aria-label="Bantuan lain">{PINTU.map(([h, a, b]) => <Link key={h} href={h} data-masuk="muncul"><b>{a}</b><span>{b}</span></Link>)}</nav>
      </div>
      <CariBantuan />
      <Ajak judul="Lebih enak ngobrol langsung?" tombol="Hubungi kami" href="/kontak" />
    </>
  );
}
