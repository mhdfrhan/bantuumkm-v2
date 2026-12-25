import type { Metadata } from 'next';
import { ALAMAT, PENGATURAN } from '@bantu/data/pengaturan';
import { DARI_SERVER, siapkan } from '@/isi/setelan';
import { Ajak, Sampul } from '@/komponen/sampul';
import { TombolTautan } from '@bantu/ui/components/tombol';

export const metadata: Metadata = { title: 'Cara daftar', description: 'Empat langkah mendaftar BantuUMKM dan apa saja yang perlu disiapkan.' };

const langkah = () => [
  ['Ceritain usahamu', 'Tulis santai, misalnya “aku jualan sembako di depan rumah”. Kalau ada yang kurang jelas, nanti ditanya balik. Mau isi sendiri juga bisa.'],
  ['Cek isiannya', 'Jenis usaha dan menunya udah keisi. Ada yang nggak cocok? Ganti aja. Jenis usahamu belum ada? Ajukan ke kami.'],
  ['Bikin akun', 'Isi nama, nomor WA, dan kata sandi minimal 8 karakter. Nggak ada kode yang harus ditunggu.'],
  ['Mulai pakai', `Masukin satu barang, terus coba jualan. Masa coba gratis ${PENGATURAN.trialHari} hari langsung jalan.`],
];

export default async function CaraDaftar() {
  await siapkan();
  return (
    <>
      <Sampul judul="Cara daftar" gambar="kopi" warna="krem">Cuma empat langkah, dan semuanya bisa dari HP.</Sampul>
      <div className="isi dua">
        <div>
          <ol className="urutan">{langkah().map(([a, b]) => <li key={a} data-masuk="samping"><h3>{a}</h3><p>{b}</p></li>)}</ol>
          <p className="mt-10" data-masuk="naik"><TombolTautan teks="Coba halaman daftar" href={`${ALAMAT.dashboard}/daftar`} size="lg" /></p>
        </div>
        <aside className="samping" aria-labelledby="judul-siap" data-masuk="naik">
          <h2 id="judul-siap">Siapin ini dulu</h2>
          <ul><li>Nomor WA yang aktif</li><li>Nama usaha</li><li>Email, buat jaga-jaga kalau lupa kata sandi</li></ul>
          {!DARI_SERVER && <p>Sekarang masih versi percobaan, jadi langkahnya masih bisa berubah.</p>}
        </aside>
      </div>
      <Ajak judul="Udah daftar, terus apa?" tombol="Lihat cara pakai" href="/cara-pakai" />
    </>
  );
}
