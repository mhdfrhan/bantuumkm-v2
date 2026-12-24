import type { Metadata } from 'next';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Kebijakan privasi', description: 'Rancangan kebijakan privasi BantuUMKM dalam bahasa sederhana.' };

export default function Privasi() {
  return (
    <Naskah judul="Kebijakan privasi" ringkas="Data apa yang kami pakai, buat apa, dan apa aja hak kamu." bab={[
      ['Data yang kami minta', 'Nama, nomor WA, email kalau kamu isi, dan data usaha kamu. Nomor HP pembeli nggak wajib diisi buat jualan biasa.'],
      ['Buat apa', 'Biar akun kamu bisa dipakai, catatan usahanya tersimpan, dan kami bisa bantu kalau ada masalah.'],
      ['Kalau kamu cerita ke AI', 'Waktu daftar, kamu bisa ceritain usahamu ke AI. Ceritanya nanti diproses layanan AI dari pihak lain, jadi jangan tulis nomor atau hal rahasia di sana. Nggak mau? Isi sendiri juga bisa.'],
      ['Siapa yang bisa lihat', 'Kamu, dan karyawan yang kamu kasih izin. Pemilik usaha lain nggak bisa lihat catatan kamu.'],
      ['Kalau tim kami bantu kamu', 'Tim kami cuma lihat data yang perlu buat bantu kamu, dan setiap akses dicatat.'],
      ['Hak kamu', 'Kamu bisa minta salinan data, benerin yang salah, atau minta datanya dihapus. Beberapa catatan mungkin perlu disimpan lebih lama karena aturan hukum.'],
      ['Halaman ini', 'Halaman yang lagi kamu buka ini nggak nyimpan data pribadi kamu.'],
    ]} />
  );
}
