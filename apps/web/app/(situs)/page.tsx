import { tulisan } from '@bantu/data/tulisan';
import { Gambar } from '@bantu/ui/components/gambar';
import { Poster } from '@bantu/ui/components/poster';
import { TombolTautan } from '@bantu/ui/components/tombol';
import { posterDi } from '@bantu/data/setelan';
import { CobaKasir } from '@/komponen/coba-kasir';
import { Barisan, LabelAyun } from '@/komponen/hiasan-depan';
import { Judul } from '@/komponen/judul';
import { HakKaryawan, LaciUang, PantauCabang, SisaMi } from '@/komponen/kegunaan-depan';
import { LangkahMulai } from '@/komponen/langkah-mulai';
import { MasaCoba } from '@/komponen/masa-coba';
import { Panggung } from '@/komponen/panggung';
import { PintuTambahan } from '@/komponen/pintu-tambahan';
import { PilihUsaha } from '@/komponen/pilih-usaha';
import { TanyaJawab } from '@/komponen/tanya-jawab';
import { KartuArtikel } from '@/komponen/kartu-artikel';
import { daftarArtikel } from '@/isi/artikel';
import { ALAMAT } from '@bantu/data/pengaturan';
import { ajakan, daftarDibuka, DARI_SERVER, siapkan } from '@/isi/setelan';
import { tanyaDepan } from '@/isi/tanya';

const jeda = (d: string) => ({ '--d': d }) as React.CSSProperties;

export default async function Depan() {
  const [setelan, artikel] = await Promise.all([siapkan(), daftarArtikel()]);
  return (
    <>
      <Poster semua={posterDi(setelan, 'site')} sesudahGulir />
      <section className="pembuka" aria-labelledby="judul-utama">
        <Judul tingkat="h1" id="judul-utama" className="judul--utama" teks={tulisan('depan.judul')} />
        <p className="pembuka__ringkas masuk" style={jeda('0ms')}>{tulisan('depan.ringkas')}</p>
        <div className="pembuka__aksi masuk" style={jeda('160ms')}>
          <TombolTautan {...ajakan(tulisan('depan.tombol'))} size="lg" />
          <TombolTautan teks={tulisan('depan.tombol2')} href="#jenis-usaha" size="lg" variant="outline" />
        </div>
        <p className="pembuka__status masuk" style={jeda('240ms')}>{daftarDibuka() ? <>{tulisan('depan.status')}{ALAMAT.contoh && <> <a href={`${ALAMAT.dashboard}/masuk#contoh`} className="font-bold underline underline-offset-4">Coba usaha contoh</a></>}</> : ALAMAT.contoh ? 'Pendaftarannya belum dibuka, tapi usaha contohnya udah bisa kamu coba.' : 'Pendaftarannya belum dibuka. Harga dan isinya udah bisa kamu lihat.'}</p>
        <Panggung />
      </section>

      <section id="jenis-usaha" className="bagian modul" aria-labelledby="judul-modul">
        <Judul id="judul-modul" teks={tulisan('depan.usaha')} />
        <p className="ringkas" data-masuk="naik">{tulisan('depan.usaha_ket')}</p>
        <PilihUsaha />
      </section>

      <section id="kelola" className="bagian kelola" aria-labelledby="judul-kelola">
        <Judul id="judul-kelola" teks={tulisan('depan.kelola')} />
        <p className="ringkas" data-masuk="naik">{tulisan('depan.kelola_ket')}</p>
        <div className="lembaran">
          <article className="lembar lembar--uang" data-tampak aria-labelledby="l-uang">
            <div className="lembar__teks">
              <Gambar nama="koin" sizes="(max-width: 979px) 100px, 190px" className="lembar__ikon" data-melayang="34" />
              <h3 id="l-uang" data-masuk="naik">Uang di laci harus pas</h3>
              <p data-masuk="naik">Mau tutup toko? Hitung dulu uangnya. Pas, kurang, atau lebih, langsung ketahuan.</p>
            </div>
            <LaciUang />
          </article>
          <article className="lembar lembar--stok" data-tampak aria-labelledby="l-stok"><SisaMi /></article>
          <article className="lembar lembar--staf" data-tampak aria-labelledby="l-staf"><HakKaryawan /></article>
          <article className="lembar lembar--cabang" data-tampak aria-labelledby="l-cabang"><PantauCabang /></article>
        </div>
        <p className="catatan">Nama dan angka di sini cuma contoh, ya.</p>
        <p className="lanjut" data-masuk="naik"><TombolTautan teks="Lihat semua yang bisa" href="/kegunaan" size="lg" /></p>
      </section>

      <section id="kasir" className="bagian coba" aria-labelledby="judul-kasir">
        <Judul id="judul-kasir" teks="Coba jadi kasirnya" />
        <p className="ringkas" data-masuk="naik">Ada pembeli nih. Pilih belanjaannya, struknya langsung jadi.</p>
        <noscript><p className="ringkas">Biar bisa dicoba, nyalain JavaScript dulu ya. Misalnya beras 250 gram: totalnya Rp4.000, dibayar Rp10.000, kembaliannya Rp6.000.</p></noscript>
        <CobaKasir />
      </section>

      <LangkahMulai />
      <MasaCoba />

      <section id="harga" className="bagian harga" aria-labelledby="judul-harga">
        <div>
          <Judul id="judul-harga" teks={tulisan('depan.harga')} />
          <p className="ringkas" data-masuk="naik">{tulisan('depan.harga_ket')}</p>
          <p className="mt-7" data-masuk="naik"><TombolTautan teks="Lihat harga" href="/harga" size="lg" /></p>
        </div>
        <LabelAyun />
      </section>

      <section id="tambahan" className="bagian" aria-labelledby="judul-tambahan">
        <Judul id="judul-tambahan" teks="Paketnya masih kurang?" />
        <PintuTambahan />
      </section>

      {artikel.isi.length > 0 && <section id="artikel" className="bagian" aria-labelledby="judul-artikel">
        <Judul id="judul-artikel" teks="Baca-baca dulu" />
        <p className="ringkas" data-masuk="naik">Tips singkat dan cerita dari sesama pemilik usaha.</p>
        <KartuArtikel isi={artikel.isi.slice(0, 3)} />
        <p className="lanjut" data-masuk="naik"><TombolTautan teks="Lihat semua artikel" href="/artikel" size="lg" variant="outline" /></p>
      </section>}

      <section id="tanya-jawab" className="bagian tj" aria-labelledby="judul-tj">
        <Judul id="judul-tj" teks="Sering ditanyakan" />
        <div className="tj__daftar">
          <TanyaJawab isi={tanyaDepan()} />
          <p className="lanjut" data-masuk="naik"><TombolTautan teks="Cari jawaban lain" href="/bantuan" size="lg" variant="outline" /></p>
        </div>
      </section>

      <section className="penutup" aria-labelledby="judul-penutup">
        <Judul id="judul-penutup" teks="Kamu jualan, | kami bantu catat" />
        <p className="penutup__aksi" data-masuk="naik"><TombolTautan {...ajakan('Coba gratis')} size="lg" /></p>
        {!DARI_SERVER && <p data-masuk="naik">Masih versi percobaan, jadi datamu cuma tersimpan di browser kamu.</p>}
        <Barisan />
      </section>
    </>
  );
}
