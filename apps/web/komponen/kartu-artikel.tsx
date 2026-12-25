import Link from 'next/link';
import { formatPanjang } from '@bantu/data/waktu';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { alamatGambar, type Kartu } from '@/isi/artikel';

const GAMBAR: Record<string, NamaGambar> = { Jualan: 'label', Stok: 'dus', Keuangan: 'koin', Karyawan: 'toko', Pelanggan: 'kopi', 'Cerita usaha': 'roti' };
/** Artikel tanpa foto sampul dapat gambar menurut topiknya. */
export const gambarTopik = (topik: string): NamaGambar => GAMBAR[topik] ?? 'laptop';
export function KartuArtikel({ isi }: { isi: Kartu[] }) {
  return (
    <ul className="kartu-artikel">{isi.map((a) => (
      <li key={a.alamat} data-masuk="naik">
        <Link href={`/artikel/${a.alamat}`}>
          <span className="kartu-artikel__sampul">{a.sampul ? <img src={alamatGambar(a.sampul)} alt={a.sampul_teks} loading="lazy" decoding="async" /> : <Gambar nama={gambarTopik(a.topik)} />}</span>
          <small>{[a.topik, `${a.menit} menit baca`].filter(Boolean).join(', ')}</small>
          <h3>{a.judul}</h3>
          <p>{a.ringkas}</p>
          <small>{formatPanjang(a.terbit)}</small>
        </Link>
      </li>
    ))}</ul>
  );
}
