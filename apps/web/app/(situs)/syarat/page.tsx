import type { Metadata } from 'next';
import { PENGATURAN } from '@bantu/data/pengaturan';
import { formatPanjang } from '@bantu/data/waktu';
import { siapkan } from '@/isi/setelan';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Syarat pemakaian', description: 'Rancangan syarat pemakaian BantuUMKM dalam bahasa sederhana.' };

/** Angka harinya dari pengaturan, jadi nggak bisa beda sama yang dijalankan server. */
function bab(): [string, string][] {
  const { balik, alat, khusus, saldo } = PENGATURAN;
  return [
    ['Akun kamu', 'Satu orang satu akun. Jangan pinjamin kata sandi atau kode masuk ke orang lain, ya.'],
    ['Catatan usaha', 'Catatan usaha tetap punya kamu. Pastiin harga dan jumlah yang kamu masukin udah benar.'],
    ['Siapa yang jual', 'Paket, fitur tambahan, dan alat kasir dijual oleh BantuUMKM. Hubungi kami lewat halaman Kontak atau menu Bantuan. Alamat usaha kami ditulis di sini sebelum layanan dibuka.'],
    ['Paket dan fitur tambahan', 'Sebelum bayar kamu lihat dulu apa yang didapat, sampai kapan, dan totalnya. Nggak ada yang diperpanjang otomatis. Masanya habis? Catatanmu tetap bisa dilihat dan diunduh.'],
    ['Uang balik', `${balik.hari ? `Berubah pikiran? Ajukan paling lama ${balik.hari} hari sesudah bayar, selama belum dipakai. ` : ''}Kebayar dua kali, udah bayar tapi belum aktif, atau kami yang nggak jadi ngerjain, uangnya balik penuh. Kami cek paling lama ${balik.cekHari} hari, terus dikirim ke rekeningmu.${saldo.nyala ? ' Boleh juga ke Saldo, buat bayar tagihan BantuUMKM. Saldo bisa dicairkan kapan aja.' : ''}`],
    ['Nggak ada potongan diam-diam', 'Uang balik nggak kami potong otomatis. Satu-satunya potongan adalah biaya yang beneran ditagih pemasok, kalau alatnya udah terlanjur dibeli. Angkanya kami kasih lihat. Ditolak? Kami tulis alasannya, dan kamu boleh minta cek ulang.'],
    ['Alat kasir', `Sebelum kami beli ke pemasok, pesanan boleh batal dan uangnya balik penuh. Datang rusak, salah, atau kurang? Lapor paling lama ${alat.laporHari} hari sejak sampai. Sesudah itu berlaku garansi tiap alat, lamanya ditulis di pesananmu. Rusak karena jatuh, kena air, atau dibongkar sendiri nggak ditanggung.`],
    ['Paket Khusus', `Modulnya dibikin sesuai tawaran yang kamu setujui dan disewa per bulan${khusus.minBulan > 1 ? `, paling sebentar ${khusus.minBulan} bulan` : ''}. Bulan pertama dibayar waktu setuju, tapi masanya baru dihitung waktu modulnya udah pas. Kalau kami gagal atau lewat dari tanggal jadinya, uangmu balik penuh. Modulnya punya BantuUMKM, datanya punya kamu. Minta tambahan di luar tawaran dihitung terpisah.`],
    ['Layanan luar', 'Akun WA, kurir, dan pembayaran dari pihak lain tetap punya usahamu. BantuUMKM cuma nyambungin, jadi biaya dan aturannya ikut layanan itu.'],
    ['Harga atau aturan berubah', 'Kami kabarin dulu. Yang udah kamu bayar tetap pakai harga dan aturan lama.'],
    ['Yang nggak boleh', 'Jangan pakai layanan ini buat menipu, jual barang terlarang, atau buka data orang lain tanpa izin.'],
    ['Kalau layanannya lagi gangguan', 'Kami kabarin kamu dan benerin secepat yang kami bisa.'],
    ['Kalau nggak sepakat', 'Kabarin kami dulu lewat Bantuan, biar dicari jalan tengahnya. Kalau belum ketemu juga, kamu berhak lapor ke Badan Penyelesaian Sengketa Konsumen di daerahmu.'],
    ['Mau berhenti', 'Boleh kapan aja. Unduh dulu catatan yang masih kamu perluin.'],
  ];
}

export default async function Syarat() {
  await siapkan();
  return <Naskah judul="Syarat pemakaian" ringkas="Aturan mainnya, kami tulis sependek mungkin." bab={bab()} versi={formatPanjang(PENGATURAN.syaratVersi)} />;
}
