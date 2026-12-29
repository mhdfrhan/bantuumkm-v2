import type { Metadata } from 'next';
import { ALAT, cariAlat, GARANSI_BULAN, SET_ALAT } from '@bantu/data/alat';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { Ajak, Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Alat kasir', description: 'Printer struk, laci uang, scanner, dan set kasir lengkap buat tiap jenis usaha.' };

const GAMBAR: Record<string, NamaGambar> = { ringkas: 'gunting', toko: 'toko', timbang: 'beras', kafe: 'kopi', laundry: 'cuci', bengkel: 'servis', gudang: 'truk', layanan: 'kamera' };
const ISI_ULANG = /^kertas/;
/* Angka dan satuannya nggak boleh kepisah baris, misalnya "80 mm". */
const jumlahAlat = (nama: string, n: number) => (n > 1 ? `${n} ${nama[0]!.toLowerCase()}${nama.slice(1)}` : nama).replace(/(\d) mm/, '$1\u00a0mm');

export default function AlatKasir() {
  return (
    <>
      <Sampul judul="Alat kasir, tinggal pakai" gambar="laptop" warna="biru">Nggak wajib beli. Punya HP Android aja udah bisa mulai jualan.</Sampul>
      <section className="isi" aria-labelledby="judul-set">
        <h2 id="judul-set" data-masuk="naik">Set lengkap buat usahamu</h2>
        <ul className="kartu-info kartu-info--alat">
          {SET_ALAT.map((s) => (
            <li key={s.kunci} data-masuk="naik">
              <Gambar nama={GAMBAR[s.kunci] ?? 'dus'} sizes="(max-width: 979px) 104px, 148px" /><h3>{s.nama}</h3><p>{s.untuk}</p>
              <ul>{Object.entries(s.isi).map(([k, n]) => <li key={k}>{jumlahAlat(cariAlat(k)?.nama ?? k, n)}</li>)}</ul>
            </li>
          ))}
        </ul>
      </section>
      <section className="isi" aria-labelledby="judul-satuan">
        <h2 id="judul-satuan" data-masuk="naik">Beli satuan juga bisa</h2>
        <ul className="satuan-alat">{ALAT.filter((a) => !ISI_ULANG.test(a.kunci)).map((a) => <li key={a.kunci} data-masuk="naik"><h3>{a.nama}</h3><p>{a.guna}</p></li>)}</ul>
        <p className="pesan"><Gambar nama="label" kecil />Harganya belum kami tetapin. Nanti kamu pilih alatnya dari aplikasi, terus kami kabarin harga sama ongkirnya dulu.</p>
      </section>
      <section className="isi" aria-labelledby="judul-beres">
        <h2 id="judul-beres" data-masuk="naik">Datang, colok, jualan</h2>
        <ul className="kartu-info kartu-info--tiga">
          <li data-masuk="naik"><Gambar nama="servis" kecil /><h3>Dipasangin dulu</h3><p>Alatnya kami siapin sebelum dikirim.</p></li>
          <li data-masuk="naik"><Gambar nama="label" kecil /><h3>Tes cetak bareng</h3><p>Pesanan baru dianggap selesai setelah struknya keluar.</p></li>
          <li data-masuk="naik"><Gambar nama="dus" kecil /><h3>Garansi {GARANSI_BULAN} bulan</h3><p>Rusak? Laporin dari aplikasi. Kertas dan dudukan nggak termasuk.</p></li>
        </ul>
      </section>
      <Ajak judul="Bingung pilih yang mana?" tombol="Tanya kami aja" href="/kontak" />
    </>
  );
}
