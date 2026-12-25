import type { Metadata } from 'next';
import { Gambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { Ajak, Sampul } from '@/komponen/sampul';
import { siapkan } from '@/isi/setelan';
import { usahaTampil } from '@/isi/usaha';

export const metadata: Metadata = { title: 'Jenis usaha', description: 'Pilih jenis usaha kamu dan lihat cara kerjanya di BantuUMKM.' };

export default async function JenisUsaha() {
  await siapkan();
  const semua = usahaTampil();
  return (
    <>
      <Sampul judul="Tiap usaha, beda menunya" gambar="toko">Pilih yang paling mirip sama usaha kamu. Usahanya campur? Nanti bisa digabung.</Sampul>
      <nav className="loncat" aria-label="Pilih jenis usaha">
        {semua.map((u) => <a key={u.kunci} href={`#${u.kunci}`} data-masuk="muncul"><Gambar nama={u.gambar} kecil segera />{u.singkat}</a>)}
      </nav>
      <div className="deretan">
        {semua.map((u) => (
          <section key={u.kunci} id={u.kunci} className={cn('usaha', u.warna !== 'mint' && `usaha--${u.warna}`)} data-tampak aria-labelledby={`u-${u.kunci}`}>
            <Gambar nama={u.gambar} data-melayang="34" />
            <div>
              <h2 id={`u-${u.kunci}`} data-masuk="naik">{u.lengkap.nama}</h2>
              <p data-masuk="naik">{u.lengkap.ringkas}</p>
              <ol>{u.lengkap.langkah.map((l) => <li key={l} data-masuk="samping">{l}</li>)}</ol>
              <p className="usaha__tambah" data-masuk="naik">Bisa ditambah: {u.lengkap.tambah}</p>
              <p className="usaha__tahap" data-masuk="naik">{u.tahap}</p>
            </div>
          </section>
        ))}
      </div>
      <Ajak judul="Terus, bisa bantu apa aja?" tombol="Lihat kegunaannya" href="/kegunaan" />
    </>
  );
}
