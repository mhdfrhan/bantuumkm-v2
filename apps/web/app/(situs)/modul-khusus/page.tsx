import type { Metadata } from 'next';
import { Gambar } from '@bantu/ui/components/gambar';
import { FormKontak } from '@/komponen/form-kontak';
import { PaketKhusus } from '@/komponen/paket-khusus';
import { Sampul } from '@/komponen/sampul';
import { TanyaJawab } from '@/komponen/tanya-jawab';
import { ALUR_CONTOH, ISIAN_MODUL, LANGKAH_SEWA, TANYA_MODUL } from '@/isi/modul-khusus';

export const metadata: Metadata = { title: 'Modul khusus', description: 'Modul yang dibuat mengikuti alur usahamu, disewa per bulan tanpa beli putus.' };

export default function ModulKhusus() {
  return (
    <>
      <Sampul judul="Alurmu beda? Kami buatin" gambar="servis" warna="biru">Modulnya mengikuti cara kerja usahamu. Kamu tinggal sewa per bulan, nggak perlu beli putus.</Sampul>
      <section className="isi" aria-labelledby="judul-contoh">
        <h2 id="judul-contoh" data-masuk="naik">Misalnya, sama-sama kafe</h2>
        <div className="alur">
          {[ALUR_CONTOH.biasa, ALUR_CONTOH.khusus].map((a) => (
            <div key={a.nama} data-masuk="naik"><h3>{a.nama}</h3><ol>{a.isi.map((x) => <li key={x}>{x}</li>)}</ol></div>
          ))}
        </div>
        <p className="catatan">Yang kedua cuma contoh. Alur kayak gini yang dibuatin modul khusus.</p>
      </section>
      <section className="isi" aria-labelledby="judul-sewa">
        <h2 id="judul-sewa" data-masuk="naik">Sewanya berapa?</h2>
        <div className="mt-8"><PaketKhusus /></div>
        <p className="pesan"><Gambar nama="koin" kecil />Ini paket sendiri, jadi nggak perlu beli paket lain. Harga pastinya kamu tahu sebelum modulnya dibuat.</p>
      </section>
      <section className="isi" aria-labelledby="judul-langkah">
        <h2 id="judul-langkah" className="mb-9!" data-masuk="naik">Dari cerita sampai kepakai</h2>
        <ol className="urutan">{LANGKAH_SEWA.map(([a, b]) => <li key={a} data-masuk="samping"><h3>{a}</h3><p>{b}</p></li>)}</ol>
      </section>
      <section className="isi" aria-labelledby="judul-tj">
        <h2 id="judul-tj" className="mb-7!" data-masuk="naik">Yang sering bikin penasaran</h2>
        <div className="tj__daftar"><TanyaJawab isi={TANYA_MODUL} /></div>
      </section>
      <section id="cerita" className="isi dua" aria-labelledby="judul-cerita">
        <div>
          <h2 id="judul-cerita" className="mb-8!" data-masuk="naik">Ceritain alur usahamu</h2>
          <FormKontak topik="modul" isian={ISIAN_MODUL} tombol="Kirim cerita" />
          <noscript><p>Nyalain JavaScript dulu ya, biar formulirnya bisa dipakai.</p></noscript>
        </div>
        <aside className="samping" aria-labelledby="judul-tulis" data-masuk="naik">
          <h2 id="judul-tulis">Enaknya cerita apa?</h2>
          <ul><li>Mulainya dari mana</li><li>Siapa aja yang ngerjain</li><li>Kapan pelanggan bayar</li><li>Bagian yang paling ribet sekarang</li></ul>
        </aside>
      </section>
    </>
  );
}
