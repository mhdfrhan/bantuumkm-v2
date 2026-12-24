import type { Metadata } from 'next';
import { FormKontak } from '@/komponen/form-kontak';
import { Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Kontak', description: 'Hubungi BantuUMKM kalau ada yang mau ditanyakan.' };

export default function Kontak() {
  return (
    <>
      <Sampul judul="Tanya apa aja, yuk" gambar="kopi" warna="terang">Tulis aja di bawah, santai. Pakai bahasa sehari-hari.</Sampul>
      <div className="isi dua">
        <div>
          <FormKontak />
          <noscript><p>Nyalain JavaScript dulu ya, biar formulirnya bisa dipakai.</p></noscript>
        </div>
        <aside className="samping" aria-labelledby="judul-lain" data-masuk="naik">
          <h2 id="judul-lain">Cara lain</h2>
          <dl className="alamat mt-5!">
            <div><dt>WhatsApp</dt><dd>0800-0000-0000</dd></div>
            <div><dt>Email</dt><dd>halo@bantuumkm.example</dd></div>
            <div><dt>Jam balas</dt><dd>Senin sampai Sabtu, 08.00 sampai 17.00</dd></div>
          </dl>
          <p className="mt-6!">Nomor sama emailnya masih sementara, ya.</p>
        </aside>
      </div>
    </>
  );
}
