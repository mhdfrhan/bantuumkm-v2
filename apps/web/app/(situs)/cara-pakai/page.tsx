import type { Metadata } from 'next';
import { Ajak, Sampul } from '@/komponen/sampul';
import { PANDUAN } from '@/isi/panduan';

export const metadata: Metadata = { title: 'Cara pakai', description: 'Panduan singkat jualan, isi barang, stok masuk, tutup toko, dan tambah karyawan.' };

export default function CaraPakai() {
  return (
    <>
      <Sampul judul="Cara pakai" gambar="beras">Panduan singkat buat kerjaan sehari-hari. Pilih aja yang lagi kamu butuhin.</Sampul>
      <div className="isi dua dua--isi">
        <nav className="daftar-isi" aria-label="Isi panduan">{PANDUAN.map((p) => <a key={p.kunci} href={`#${p.kunci}`} data-masuk="samping">{p.judul}</a>)}</nav>
        <div className="panduan">
          {PANDUAN.map((p) => (
            <section key={p.kunci} id={p.kunci} aria-labelledby={`c-${p.kunci}`}>
              <h2 id={`c-${p.kunci}`} data-masuk="naik">{p.judul}</h2><p>{p.ringkas}</p>
              <ol>{p.langkah.map((l) => <li key={l} data-masuk="samping"><span>{l}</span></li>)}</ol>
            </section>
          ))}
          <p>Nama menunya masih bisa berubah sampai aplikasinya jadi, ya.</p>
        </div>
      </div>
      <Ajak judul="Belum ketemu jawabannya?" tombol="Buka bantuan" href="/bantuan" />
    </>
  );
}
