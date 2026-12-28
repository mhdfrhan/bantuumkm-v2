import type { Metadata } from 'next';
import { FormKontak } from '@/komponen/form-kontak';
import { Sampul } from '@/komponen/sampul';
import { siapkan } from '@/isi/setelan';
import { isiSetelan } from '@bantu/data/setelan';

export const metadata: Metadata = { title: 'Kontak', description: 'Hubungi BantuUMKM kalau ada yang mau ditanyakan.' };

const CARA = [['kontak_wa', 'WhatsApp'], ['kontak_email', 'Email'], ['kontak_jam', 'Jam balas'], ['kontak_alamat', 'Alamat']] as const;

export default async function Kontak() {
  await siapkan();
  /* Yang belum diisi tim nggak ditampilkan, daripada ngasih nomor yang nggak ada orangnya. */
  const cara = CARA.flatMap(([k, teks]) => { const v = isiSetelan(k); return v ? [[teks, v] as const] : []; });
  return (
    <>
      <Sampul judul="Tanya apa aja, yuk" gambar="kopi" warna="terang">Tulis aja di bawah, santai. Pakai bahasa sehari-hari.</Sampul>
      <div className="isi dua">
        <div>
          <FormKontak />
          <noscript><p>Nyalain JavaScript dulu ya, biar formulirnya bisa dipakai.</p></noscript>
        </div>
        <aside className="samping" aria-labelledby="judul-lain" data-masuk="naik">
          <h2 id="judul-lain">{cara.length ? 'Cara lain' : 'Udah jadi pelanggan?'}</h2>
          {cara.length
            ? <dl className="alamat mt-5!">{cara.map(([teks, v]) => <div key={teks}><dt>{teks}</dt><dd>{v}</dd></div>)}</dl>
            : <p className="mt-5!">Buka menu Bantuan di aplikasi. Dari sana kami langsung tahu usahamu yang mana.</p>}
        </aside>
      </div>
    </>
  );
}
