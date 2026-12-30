import type { Metadata } from 'next';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Kebijakan privasi', description: 'Rancangan kebijakan privasi BantuUMKM dalam bahasa sederhana.' };

export default function Privasi() {
  return (
    <Naskah judul="Kebijakan privasi" ringkas="Data apa yang kami pakai, buat apa, dan apa aja hak kamu." versi="30 Desember 2026" bab={[
      ['Data yang kami minta', 'Nama, nomor WA, email kalau kamu isi, dan data usaha kamu. Nomor HP pembeli nggak wajib diisi buat jualan biasa.'],
      ['Buat apa', 'Biar akun kamu bisa dipakai, catatan usahanya tersimpan, dan kami bisa bantu kalau ada masalah.'],
      ['Kalau kamu cerita ke AI', 'Waktu daftar, kamu bisa ceritain usahamu ke AI. Ceritanya nanti diproses layanan AI dari pihak lain, jadi jangan tulis nomor atau hal rahasia di sana. Nggak mau? Isi sendiri juga bisa.'],
      ['Kalau kamu pakai AI di aplikasi', 'Yang kamu tulis atau omongin waktu ngisi barang, belanjaan, atau meja dikirim ke layanan AI dari pihak lain buat dibaca. Nomor HP dan email di tulisan itu kami buang dulu. Kalau kamu nanya soal laporan, yang dikirim pertanyaanmu dan angka laporannya, tanpa nama pelanggan dan karyawan. Kalau kamu minta uang balik, alasannya bisa diringkas AI buat tim kami. Jawaban AI bisa salah, jadi selalu dicek dulu.'],
      ['Kalau kamu nanya lewat WA', 'Pertanyaan yang masuk ke nomor obrolan kami bisa dijawab otomatis sama layanan AI dari pihak lain. Nomor HP, email, dan nomor rekening di tulisanmu kami samarkan dulu, dan nomor WA-mu nggak ikut dikirim ke sana. Server kami nggak nyimpan isi chatnya, tapi chatnya tetap ada di WhatsApp. Pertanyaan yang belum bisa dijawab kami catat tanpa nomormu, paling lama 30 hari. Mau dibalas orang? Tulis "tim". Nomormu kami catat sampai urusannya selesai. Jangan kirim kata sandi, PIN, atau kode lewat chat, ya.'],
      ['Kalau kami kirim email', 'Email cuma dipakai buat kode dan kabar penting soal akunmu, bukan promo. Kirimannya lewat Resend, layanan pengirim email dari pihak lain. Alamat email dan isi suratnya tersimpan di sana sampai 30 hari, dan servernya di Amerika Serikat. Kodenya sendiri udah mati dalam hitungan menit. Email nggak wajib, kamu tetap bisa pakai semuanya tanpa isi email.'],
      ['Foto dan suara', 'Foto waktu absen cuma bisa dilihat yang ngatur absensi, dan dihapus sendiri sesudah 30 hari. Kalau kamu ngomong ke AI, suaranya diubah jadi tulisan sama browser atau HP kamu, kami nggak nyimpan rekamannya.'],
      ['Siapa yang bisa lihat', 'Kamu, dan karyawan yang kamu kasih izin. Pemilik usaha lain nggak bisa lihat catatan kamu.'],
      ['Kalau tim kami bantu kamu', 'Tim kami cuma lihat data yang perlu buat bantu kamu, dan setiap akses dicatat.'],
      ['Hak kamu', 'Kamu bisa minta salinan data, benerin yang salah, atau minta datanya dihapus. Akun bisa kamu tutup sendiri dari Akunku, dan datanya dihapus sesudah 30 hari. Beberapa catatan mungkin perlu disimpan lebih lama karena aturan hukum.'],
      ['Disimpan berapa lama', 'Catatan usahamu disimpan selama akunnya ada. Riwayat coba masuk dibuang sesudah 30 hari, dan pesan dari formulir situs dibuang 180 hari sesudah selesai dibalas.'],
      ['Salinan cadangan', 'Tiap hari catatan di server kami disalin, supaya nggak hilang kalau servernya rusak. Salinannya dikunci dulu sebelum disimpan, dan dibuang sendiri paling lama sesudah 90 hari. Jadi data yang udah dihapus masih bisa ada di salinan lama sampai waktunya dibuang. Kalau salinannya kami titip juga di Cloudflare, perusahaan penyimpanan dari luar negeri, yang dititip tetap yang terkunci dan mereka nggak bisa bukanya.'],
      ['Halaman ini', 'Halaman yang lagi kamu buka ini nggak nyimpan data pribadi kamu.'],
    ]} />
  );
}
