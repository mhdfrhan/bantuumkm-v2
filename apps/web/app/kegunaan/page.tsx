import type { Metadata } from 'next';
import { Gambar } from '@bantu/ui/components/gambar';
import { Ajak, Sampul } from '@/komponen/sampul';
import { KEGUNAAN } from '@/isi/kegunaan';

export const metadata: Metadata = { title: 'Kegunaan', description: 'Kasir, stok, uang, karyawan, cabang, dan laporan dalam satu aplikasi.' };

export default function Kegunaan() {
  return (
    <>
      <Sampul judul="Semua urusan usaha, satu tempat" gambar="laptop" warna="biru">Nggak harus dipakai semua. Mulai dari yang kamu butuhin dulu aja.</Sampul>
      <div className="deretan">
        {KEGUNAAN.map((g) => (
          <section key={g.kunci} id={g.kunci} className="guna" data-tampak aria-labelledby={`g-${g.kunci}`}>
            <div className="guna__alas"><Gambar nama={g.gambar} data-melayang="34" /></div>
            <div>
              <h2 id={`g-${g.kunci}`} data-masuk="naik">{g.nama}</h2>
              <p data-masuk="naik">{g.ringkas}</p>
              <ul>{g.isi.map((x) => <li key={x} data-masuk="samping">{x}</li>)}</ul>
            </div>
          </section>
        ))}
      </div>
      <Ajak judul="Mau coba kasirnya dulu?" tombol="Coba kasir" href="/#kasir" />
    </>
  );
}
