import type { Metadata } from 'next';
import Link from 'next/link';
import { Gambar } from '@bantu/ui/components/gambar';
import { DaftarHarga } from '@/komponen/daftar-harga';
import { MasaCoba } from '@/komponen/masa-coba';
import { Ajak, Sampul } from '@/komponen/sampul';
import { TanyaJawab } from '@/komponen/tanya-jawab';
import { siapkan } from '@/isi/setelan';
import { tanyaBayar } from '@/isi/tanya';

export const metadata: Metadata = { title: 'Harga', description: 'Paket BantuUMKM menurut ukuran usaha, plus paket Khusus buat alur yang beda sendiri.' };

export default async function Harga() {
  await siapkan();
  return (
    <>
      <Sampul judul="Bayar sesuai ukuran usaha" gambar="label" warna="peach">Makin lama langganannya, makin hemat per bulannya.</Sampul>
      <DaftarHarga />
      <MasaCoba />
      <section className="isi" aria-labelledby="judul-pisah">
        <h2 id="judul-pisah" data-masuk="naik">Yang dihitung terpisah</h2>
        <ul className="kartu-info">
          <li data-masuk="naik"><Gambar nama="laptop" kecil /><h3>Alat kasir</h3><p>Printer struk, laci uang, atau tablet. Udah punya HP Android? Nggak wajib beli.</p><Link className="tautan" href="/alat-kasir">Lihat alatnya</Link></li>
          <li data-masuk="naik"><Gambar nama="dus" kecil /><h3>Fitur tambahan</h3><p>Misalnya ngabarin pelanggan kalau cuciannya udah siap diambil.</p><Link className="tautan" href="/tambahan">Lihat semuanya</Link></li>
        </ul>
      </section>
      <section className="isi" aria-labelledby="judul-tj">
        <h2 id="judul-tj" className="mb-7!" data-masuk="naik">Soal pembayaran</h2>
        <div className="tj__daftar"><TanyaJawab isi={tanyaBayar()} /></div>
      </section>
      <Ajak judul="Masih bingung pilih yang mana?" tombol="Tanya kami aja" href="/kontak" />
    </>
  );
}
