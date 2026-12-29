import type { Metadata } from 'next';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Tutup akun', description: 'Cara menutup akun BantuUMKM dan apa yang terjadi sama datamu.' };

export default function TutupAkun() {
  return (
    <Naskah judul="Tutup akun" ringkas="Kamu bisa tutup sendiri kapan aja, nggak perlu minta izin kami." bab={[
      ['Caranya', 'Masuk ke BantuUMKM di browser atau aplikasi, buka Pengaturan, cari Akunku, lalu tekan Tutup akun. Kamu perlu ngetik kata sandimu, supaya pasti yang nutup memang kamu.'],
      ['Kalau kamu karyawan', 'Akunmu langsung ditutup dan nomormu dilepas. Catatan kerjamu di usaha itu tetap ada, karena itu milik usahanya.'],
      ['Kalau kamu pemilik usaha', 'Tutup dulu semua kasir yang masih buka, dan beresin saldo atau uang balik yang masih jalan. Sesudah itu ketik nama usahamu dan kata sandi. Usahanya langsung berhenti: karyawan keluar, dan tautan nota, menu meja, booking, sama layar dapur mati semua.'],
      ['Ada 30 hari buat berubah pikiran', 'Selama 30 hari kamu masih bisa masuk, lihat, dan unduh catatanmu. Tinggal tekan Batal tutup kalau berubah pikiran, dan semuanya jalan lagi.'],
      ['Sesudah 30 hari', 'Nama, nomor, alamat, foto, dan logo dihapus. Yang tersisa cuma angka transaksi tanpa nama, karena catatan uang nggak boleh dihapus. Ini nggak bisa dibalikin lagi. Salinan cadangan yang terkunci ikut hilang sendiri paling lama beberapa minggu sesudahnya.'],
      ['Sisa paketmu', 'Sisa masa paket nggak otomatis dibalikin. Aturan uang baliknya sama kayak biasa, ada di halaman Syarat pemakaian.'],
      ['Nggak bisa masuk?', 'Pakai Lupa kata sandi dulu. Kalau tetap nggak bisa, tulis ke kami lewat halaman Kontak.'],
    ]} />
  );
}
