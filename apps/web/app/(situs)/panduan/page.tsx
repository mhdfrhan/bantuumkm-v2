import type { Metadata } from 'next';
import Link from 'next/link';
import { TAMBAHAN, usahaBerpanduan } from '@bantu/data/panduan';
import { Ajak, Sampul } from '@/komponen/sampul';
import { siapkan } from '@/isi/setelan';
import { usahaTampil } from '@/isi/usaha';

export const metadata: Metadata = { title: 'Panduan', description: 'Cara pakai BantuUMKM buat jenis usahamu, lengkap dengan gambarnya.' };

export default async function DaftarPanduan() {
  await siapkan();
  const semua = usahaBerpanduan();
  const kelompok = usahaTampil().map((u) => ({ ...u, isi: semua.filter((s) => s.pola === u.kunci) })).filter((u) => u.isi.length);
  return (
    <>
      <Sampul judul="Usahamu apa?" gambar="toko">Pilih satu, nanti panduannya langsung sesuai sama usahamu.</Sampul>
      <div className="isi pandu-pilih">
        {kelompok.map((k) => (
          <section key={k.kunci} aria-labelledby={`k-${k.kunci}`}>
            <h2 id={`k-${k.kunci}`} data-masuk="naik">{k.nama}</h2>
            <ul>{k.isi.map((s) => <li key={s.kunci} data-masuk="muncul"><Link href={`/panduan/${s.kunci}`}>{s.nama}</Link></li>)}</ul>
          </section>
        ))}
        <section aria-labelledby="k-tambahan">
          <h2 id="k-tambahan" data-masuk="naik">Fitur tambahan</h2>
          <ul>{TAMBAHAN.map((t) => <li key={t.kunci} data-masuk="muncul"><Link href={`/panduan/tambahan/${t.kunci}`}>{t.judul}</Link></li>)}</ul>
        </section>
      </div>
      <Ajak judul="Belum ketemu jawabannya?" tombol="Buka bantuan" href="/bantuan" />
    </>
  );
}
