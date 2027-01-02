import { PENGATURAN } from './pengaturan';
import { formatPanjang } from './waktu';

/** Syarat dan aturan privasi. Dibaca di situs, dan di panel waktu daftar lewat web maupun aplikasi, jadi isinya nggak bisa beda. */
export type Aturan = { judul: string; ringkas: string; bab: [string, string][]; versi: string };

/** Angka harinya dari pengaturan, jadi nggak bisa beda sama yang dijalankan server. */
function babSyarat(): Aturan['bab'] {
  const { balik, alat, khusus, saldo } = PENGATURAN;
  return [
    ['Akun kamu', 'Satu orang satu akun. Jangan pinjamin kata sandi atau kode masuk ke orang lain, ya.'],
    ['Catatan usaha', 'Catatan usaha tetap punya kamu. Pastiin harga dan jumlah yang kamu masukin udah benar.'],
    ['Siapa yang jual', 'Paket, fitur tambahan, dan alat kasir dijual oleh BantuUMKM. Hubungi kami lewat halaman Kontak atau menu Bantuan.'],
    ['Paket dan fitur tambahan', 'Sebelum bayar kamu lihat dulu apa yang didapat, sampai kapan, dan totalnya. Nggak ada yang diperpanjang otomatis. Masanya habis? Catatanmu tetap bisa dilihat dan diunduh.'],
    ['Uang balik', `${balik.hari ? `Berubah pikiran? Ajukan paling lama ${balik.hari} hari sesudah bayar, selama belum dipakai. ` : ''}Kebayar dua kali, udah bayar tapi belum aktif, atau kami yang nggak jadi ngerjain, uangnya balik penuh. Kami cek paling lama ${balik.cekHari} hari, terus dikirim ke rekeningmu.${saldo.nyala ? ' Boleh juga ke Saldo, buat bayar tagihan BantuUMKM. Saldo bisa dicairkan kapan aja.' : ''}`],
    ['Nggak ada potongan diam-diam', 'Uang balik nggak kami potong otomatis. Satu-satunya potongan adalah biaya yang beneran ditagih pemasok, kalau alatnya udah terlanjur dibeli. Angkanya kami kasih lihat. Ditolak? Kami tulis alasannya, dan kamu boleh minta cek ulang.'],
    ['Alat kasir', `Sebelum kami beli ke pemasok, pesanan boleh batal dan uangnya balik penuh. Datang rusak, salah, atau kurang? Lapor paling lama ${alat.laporHari} hari sejak sampai. Sesudah itu berlaku garansi tiap alat, lamanya ditulis di pesananmu. Rusak karena jatuh, kena air, atau dibongkar sendiri nggak ditanggung.`],
    ['Paket Khusus', `Modulnya dibikin sesuai tawaran yang kamu setujui dan disewa per bulan${khusus.minBulan > 1 ? `, paling sebentar ${khusus.minBulan} bulan` : ''}. Bulan pertama dibayar waktu setuju, tapi masanya baru dihitung waktu modulnya udah pas. Kalau kami gagal atau lewat dari tanggal jadinya, uangmu balik penuh. Modulnya punya BantuUMKM, datanya punya kamu. Minta tambahan di luar tawaran dihitung terpisah.`],
    ['Toko online', 'Barang di toko online dijual sama usaha yang punya tokonya, bukan sama BantuUMKM. Harga, kiriman, dan uang balik ke pembeli diurus usaha itu. Foto dan tulisan di toko jadi tanggung jawab yang masang. Nemu yang nggak beres? Tekan Laporkan toko ini di bagian bawah tokonya. Kami cek, dan toko yang melanggar bisa kami tutup.'],
    ['Kalau kami bantu kamu', 'Tim kami bisa membuka data usahamu waktu perlu bantu atau benerin masalah. Setiap kali dibuka, tercatat siapa dan kapan.'],
    ['Layanan luar', 'Akun WA, kurir, dan pembayaran dari pihak lain tetap punya usahamu. BantuUMKM cuma nyambungin, jadi biaya dan aturannya ikut layanan itu.'],
    ['Harga atau aturan berubah', 'Kami kabarin dulu. Yang udah kamu bayar tetap pakai harga dan aturan lama.'],
    ['Yang nggak boleh', 'Jangan pakai layanan ini buat menipu, jual barang terlarang, atau buka data orang lain tanpa izin. Judi online dalam bentuk apa pun juga dilarang, termasuk promosinya, tautannya, dan jual chip atau koinnya.'],
    ['Kalau layanannya lagi gangguan', 'Kami kabarin kamu dan benerin secepat yang kami bisa.'],
    ['Kalau nggak sepakat', 'Kabarin kami dulu lewat Bantuan, biar dicari jalan tengahnya. Kalau belum ketemu juga, kamu berhak lapor ke Badan Penyelesaian Sengketa Konsumen di daerahmu.'],
    ['Mau berhenti', 'Boleh kapan aja. Unduh dulu catatan yang masih kamu perluin.'],
  ];
}

const PRIVASI: Aturan['bab'] = [
  ['Siapa kami', 'BantuUMKM, layanan buat nyatet jualan dan ngurus usaha di bantuumkm.id dan aplikasi HP. Ada yang mau ditanyain soal datamu? Tulis lewat halaman Kontak atau menu Bantuan.'],
  ['Data yang kami simpan', 'Nama, nomor WA, email kalau kamu isi, dan data usahamu, misalnya barang, jualan, uang keluar, catatan utang, pelanggan, dan karyawan. Kalau kamu minta uang balik, nomor rekeningmu juga. Nomor HP pembeli nggak wajib diisi buat jualan biasa.'],
  ['Data yang kecatat sendiri', 'Waktu ada yang coba masuk, kami catat jam dan alamat internetnya, supaya ketahuan kalau ada yang nebak-nebak sandi. Kalau kamu pakai aplikasi HP, nama HP-nya juga kecatat, buat jaga akunmu. Kuki cuma dipakai supaya kamu tetap masuk dan perangkatmu dikenali. Nggak ada iklan, dan datamu nggak kami jual.'],
  ['Buat apa', 'Biar akunmu bisa dipakai, catatan usahanya tersimpan, akunmu aman, dan kami bisa bantu kalau ada masalah.'],
  ['Kalau kamu karyawan', 'Usaha tempatmu kerja bisa lihat namamu, nomormu, jam masuk dan pulang, izin, dan jualan yang kamu catat. Kalau absennya pakai foto, wajahnya dicari di HP kamu sendiri. Yang dikirim cuma satu foto kecil, bukan videonya.'],
  ['Kalau kamu belanja di toko online', 'Nama, nomor HP, dan alamat yang kamu isi dikirim ke usaha yang punya tokonya, buat ngurus pesananmu. Data di permintaan pesananmu dihapus 30 hari sesudah urusannya selesai, dan chatnya 90 hari sesudah pesan terakhir. Usaha itu bisa tetap punya catatan pesanannya sendiri. Kalau kamu laporin toko dan ninggalin nomor WA atau email, yang bisa lihat cuma tim kami, buat ngabarin hasilnya. Kontakmu dihapus sesudah laporannya selesai.'],
  ['Kalau kamu cerita ke AI', 'Waktu daftar, kamu bisa ceritain usahamu ke AI. Ceritanya diproses layanan AI dari pihak lain, jadi jangan tulis nomor atau hal rahasia di sana. Nggak mau? Isi sendiri juga bisa.'],
  ['Kalau kamu pakai AI di aplikasi', 'Yang kamu tulis atau omongin waktu ngisi barang, belanjaan, atau meja dikirim ke layanan AI dari pihak lain buat dibaca. Nomor HP dan email di tulisan itu kami buang dulu. Kalau kamu nanya soal laporan, yang dikirim pertanyaanmu dan angka laporannya, tanpa nama pelanggan dan karyawan. Kalau kamu minta uang balik, alasannya bisa diringkas AI buat tim kami. Jawaban AI bisa salah, jadi selalu dicek dulu.'],
  ['Kalau kamu nanya lewat WA', 'Pertanyaan yang masuk ke nomor obrolan kami bisa dijawab otomatis sama layanan AI dari pihak lain. Nomor HP, email, dan nomor rekening di tulisanmu kami samarkan dulu, dan nomor WA-mu nggak ikut dikirim ke sana. Server kami nggak nyimpan isi chatnya, tapi chatnya tetap ada di WhatsApp. Pertanyaan yang belum bisa dijawab kami catat tanpa nomormu, paling lama 30 hari. Mau dibalas orang? Tulis "tim". Nomormu kami catat sampai urusannya selesai. Jangan kirim kata sandi, PIN, atau kode lewat chat, ya.'],
  ['Kalau kami kirim email', 'Email cuma dipakai buat kode dan kabar penting soal akunmu, bukan promo. Kirimannya lewat Resend, layanan pengirim email dari pihak lain. Alamat email dan isi suratnya tersimpan di sana sampai 30 hari, dan servernya di Amerika Serikat. Kodenya sendiri udah mati dalam hitungan menit. Email nggak wajib, kamu tetap bisa pakai semuanya tanpa isi email.'],
  ['Kalau notifikasinya kamu nyalain', 'Kabar ke layar HP diantar lewat Firebase, layanan dari Google. Yang bisa dibaca Google cuma kalimat umum kayak ada pesanan baru, jenis kabarnya, nomor acak, HP mana yang nerima, dan kapan. Isi sebenarnya, kayak nama pembeli dan chatnya, kami kunci dulu dan cuma bisa dibuka di HP kamu, terus langsung tampil di layarnya. Nggak mau kebaca orang waktu HP-nya terkunci? Atur dari setelan notifikasi HP. Mau berhenti? Matiin aja dari pengaturan HP.'],
  ['Kalau kamu bayar ke kami', 'Pembayarannya diproses penyedia pembayaran dari pihak lain. Yang kami simpan nomor tagihan, jumlah, dan statusnya. PIN dan data kartumu nggak pernah kami simpan.'],
  ['Foto dan suara', 'Foto waktu absen cuma bisa dilihat yang ngatur absensi, dan dihapus sendiri sesudah 30 hari. Foto toko online yang kamu hapus bisa masih kami tahan paling lama 30 hari lagi. Foto absen dan foto toko bisa kami titip di Cloudflare, perusahaan penyimpanan dari luar negeri. Yang dititip udah dikunci dulu dan mereka nggak bisa bukanya. Kalau kamu ngomong ke AI, suaranya diubah jadi tulisan sama browser atau HP kamu, kami nggak nyimpan rekamannya.'],
  ['Siapa yang bisa lihat', 'Kamu, dan karyawan yang kamu kasih izin. Pemilik usaha lain nggak bisa lihat catatan kamu.'],
  ['Kalau tim kami bantu kamu', 'Tim kami cuma buka data yang perlu buat bantu kamu. Setiap kali data usahamu dibuka, tercatat siapa dan kapan.'],
  ['Gimana kami jaga', 'Data dikirim lewat sambungan yang terkunci. Kata sandi nggak bisa kami baca. Nomor pelanggan, foto absen, dan nomor rekening dikunci lagi waktu disimpan. Kalau sampai ada data yang bocor, kami kabarin kamu dan bilang apa yang kena.'],
  ['Hak kamu', 'Kamu bisa minta salinan data, benerin yang salah, atau minta datanya dihapus. Kamu juga boleh berhenti pakai fitur yang butuh izinmu, kayak foto absen, AI, dan notifikasi.'],
  ['Kalau akunnya ditutup', 'Akun bisa kamu tutup sendiri dari Akunku. Ada waktu 30 hari buat berubah pikiran. Sesudah itu nama, nomor, alamat, foto, dan logo dihapus. Yang tersisa catatan angka tanpa nama, karena catatan uang perlu disimpan. Caranya ada di bantuumkm.id/tutup-akun.'],
  ['Disimpan di mana', 'Server utama kami ada di Singapura, jadi datamu disimpan dan diproses di luar Indonesia. Layanan pihak lain yang kami sebut di halaman ini juga bisa memprosesnya di negara lain.'],
  ['Disimpan berapa lama', 'Catatan usahamu disimpan selama akunnya ada. Riwayat coba masuk dibuang sesudah 30 hari, dan pesan dari formulir situs dibuang 180 hari sesudah selesai dibalas.'],
  ['Salinan cadangan', 'Tiap hari catatan di server kami disalin, supaya nggak hilang kalau servernya rusak. Salinannya dikunci dulu sebelum disimpan, dan dibuang sendiri paling lama sesudah 90 hari. Jadi data yang udah dihapus masih bisa ada di salinan lama sampai waktunya dibuang. Kalau salinannya kami titip juga di Cloudflare, perusahaan penyimpanan dari luar negeri, yang dititip tetap yang terkunci dan mereka nggak bisa bukanya.'],
  ['Bukan buat anak-anak', 'BantuUMKM dibuat buat pemilik usaha dan karyawannya. Kami nggak sengaja ngumpulin data anak-anak.'],
  ['Kalau aturan ini berubah', 'Tanggal di bawah ikut berubah. Kalau perubahannya penting, kami kabarin dulu di aplikasi.'],
];

export const aturan = (yang: 'syarat' | 'privasi'): Aturan => yang === 'syarat'
  ? { judul: 'Syarat pemakaian', ringkas: 'Aturan mainnya, kami tulis sependek mungkin.', bab: babSyarat(), versi: formatPanjang(PENGATURAN.syaratVersi) }
  : { judul: 'Kebijakan privasi', ringkas: 'Data apa yang kami pakai, buat apa, dan apa aja hak kamu.', bab: PRIVASI, versi: '2 Januari 2027' };
/** Ditulis di bawah isinya, di mana pun dibaca. */
export const catatanAturan = (versi: string) => `Berlaku sejak ${versi}.`;
