import type { Metadata } from 'next';
import Link from 'next/link';
import { KELOMPOK_TAMBAHAN, katalogTambahan, rp, satuanHarga } from '@bantu/data/tambahan';
import { Gambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { Ajak, Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Fitur tambahan', description: 'Fitur tambahan BantuUMKM yang bisa dibeli satu-satu, lengkap dengan harganya.' };

const KATALOG = katalogTambahan();

export default function Tambahan() {
  return (
    <>
      <Sampul judul="Tambah yang kamu perlu aja" gambar="dus" warna="krem">Semua fitur ini nggak wajib. Belinya satu-satu, langsung dari aplikasi.</Sampul>
      <nav className="loncat" aria-label="Pilih kelompok fitur">
        {KELOMPOK_TAMBAHAN.map((k) => <a key={k.kunci} href={`#${k.kunci}`} data-masuk="muncul"><Gambar nama={k.gambar} kecil segera />{k.singkat}</a>)}
      </nav>
      <div className="deretan">
        {KELOMPOK_TAMBAHAN.map((k) => (
          <section key={k.kunci} id={k.kunci} className={cn('usaha usaha--jual', k.alas !== 'mint' && `usaha--${k.alas}`)} data-tampak aria-labelledby={`t-${k.kunci}`}>
            <div className="jual__kepala"><Gambar nama={k.gambar} data-melayang="34" /><h2 id={`t-${k.kunci}`} data-masuk="naik">{k.nama}</h2></div>
            <ul className="jual">
              {k.isi.map((kunci) => KATALOG.find((t) => t.kunci === kunci)!).map((t) => (
                <li key={t.kunci} data-masuk="samping">
                  <div><h3>{t.nama}</h3><p>{t.guna}</p>{t.biaya_lain && <p className="jual__lain">{t.biaya_lain}</p>}</div>
                  <p className="jual__harga"><b>{rp(t.harga)}</b><span>{satuanHarga(t)}</span></p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="pesan pesan--luar" data-masuk="naik"><Gambar nama="label" kecil />Harganya masih rancangan ya. Fiturnya juga belum bisa dipakai sekarang.</p>
      <section className="isi" aria-labelledby="judul-beli">
        <h2 id="judul-beli" data-masuk="naik">Sebelum beli, baca ini dulu</h2>
        <ul className="kartu-info">
          <li data-masuk="naik"><Gambar nama="toko" kecil /><h3>Ikut jenis usahamu</h3><p>Di aplikasi, yang muncul cuma fitur yang cocok sama usahamu.</p></li>
          <li data-masuk="naik"><Gambar nama="dus" kecil /><h3>Perlu paket yang aktif</h3><p>Fitur tambahan jalan bareng paketmu.</p><Link className="tautan" href="/harga">Lihat paketnya</Link></li>
          <li data-masuk="naik"><Gambar nama="koin" kecil /><h3>Nggak nagih diam-diam</h3><p>Perpanjang otomatis awalnya mati. Kamu sendiri yang nyalain.</p></li>
          <li data-masuk="naik"><Gambar nama="laptop" kecil /><h3>Yang dasar nggak dijual lagi</h3><p>Kasir, diskon, untung, nota, hak akses karyawan, dan ekspor data udah masuk paket.</p></li>
        </ul>
      </section>
      <Ajak judul="Alur usahamu beda sendiri?" tombol="Lihat modul khusus" href="/modul-khusus" />
    </>
  );
}
