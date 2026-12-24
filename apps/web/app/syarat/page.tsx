import type { Metadata } from 'next';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Syarat pemakaian', description: 'Rancangan syarat pemakaian BantuUMKM dalam bahasa sederhana.' };

export default function Syarat() {
  return (
    <Naskah judul="Syarat pemakaian" ringkas="Aturan mainnya, kami tulis sependek mungkin." bab={[
      ['Akun kamu', 'Satu orang satu akun. Jangan pinjamin kata sandi atau kode masuk ke orang lain, ya.'],
      ['Catatan usaha', 'Catatan usaha tetap punya kamu. Pastiin harga dan jumlah yang kamu masukin udah benar.'],
      ['Langganan', 'Langganan berlaku sesuai masa yang kamu pilih. Kami ingetin sebelum masanya habis.'],
      ['Yang nggak boleh', 'Jangan pakai layanan ini buat menipu, jual barang terlarang, atau buka data orang lain tanpa izin.'],
      ['Kalau layanannya lagi gangguan', 'Kami kabarin kamu dan benerin secepat yang kami bisa.'],
      ['Mau berhenti', 'Boleh kapan aja. Unduh dulu catatan yang masih kamu perluin.'],
    ]} />
  );
}
