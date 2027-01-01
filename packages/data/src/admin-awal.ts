/** Isi awal aplikasi admin. Katalognya diambil dari sumber yang sama dengan dashboard, sisanya data karangan. */
import { bisaDipesan, GARANSI_BULAN, HABIS_PAKAI } from './alat';
import { ISI_ALAT, SET_BISA_DIPESAN } from './alat-isi';
import tambahanIsi from '../../../contracts/tambahan.json' with { type: 'json' };
import { PERAN_TIM, UTAMA } from './admin-izin';
import { contohTambahan, lengkapi } from './admin-tambahan';
import { idBaru } from './hitung';
import { PENGATURAN } from './pengaturan';
import { peta } from './peta';
import { BAHAN_AWAL } from './bahan-ai';
import { HARI, type Ruang } from './simpanan';
import { TANYA_AWAL, TULISAN } from './tulisan';
import type { Anggota, IsiKoleksi, KlaimGaransi, Koleksi, ModulKhusus, PaketAdmin, PerangkatAdmin, PesananPerangkat, PesanOtomatis, Setelan, SetPerangkat, Siklus, TagihanAdmin, Tiket, UsahaAdmin } from './tipe-admin';

const ANGGOTA_CONTOH: Anggota[] = [
  ['11', 'Raka', 'raka', UTAMA], ['12', 'Dewi', 'dewi', 'operasional'], ['13', 'Bimo', 'bimo', 'dukungan'], ['14', 'Tari', 'tari', 'keuangan'], ['15', 'Gilang', 'gilang', 'konten'], ['16', 'Sinta', 'sinta', 'penulis'],
].map(([n, nama, e, peran]) => ({ id: `00000000-0000-4000-9000-0000000000${n}`, nama: nama!, email: `${e}@contoh.test`, peran: peran!, aktif: true, terakhir: null }));

/** `profil` tidak disimpan di sini karena dibaca langsung dari data usahanya. */
/** Kolom yang diisi belakangan. Dipakai juga buat data lama di browser. */
export const KHUSUS_POLOS = { alur: '', tidak_termasuk: [], tanggal_jadi: null, berlaku: null, lewat: false, min_bulan: 0, bayar_dulu: false, jadi: [], kabar: '', kabar_pada: null, dicoba_sampai: null, titipan: null, bulan_jalan: 0 } satisfies Partial<ModulKhusus>;
export const PESANAN_POLOS = { pemasok: '', modal: null, datang: null, perkiraan: null, lacak: '', uji: [] } satisfies Partial<PesananPerangkat>;
export const KLAIM_POLOS = { jenis: 'garansi', rusaknya: 'rusak', kurir_pergi: '', resi_pergi: '', kurir_pulang: '', resi_pulang: '', ulang: false, catatan_ulang: '' } satisfies Partial<KlaimGaransi>;
export type Isi = { [K in Exclude<Koleksi, 'profil'>]: IsiKoleksi[K][] };
const lalu = (hari: number) => new Date(Date.now() - hari * HARI).toISOString();
const tgl = (hari: number) => new Date(Date.now() + hari * HARI).toLocaleDateString('sv');

const S = (id: string, kelompok: string, nama: string, keterangan: string, jenis: Setelan['jenis'], awal: string, lebih: Partial<Setelan> = {}): Setelan => ({ id, kelompok, nama, keterangan, jenis, awal, nilai: awal, ...lebih });
const setelan = (): Setelan[] => [
  S('daftar_buka', 'Pendaftaran', 'Pendaftaran dibuka', 'Kalau mati, orang baru nggak bisa daftar dan tombol di situs jadi Hubungi kami. Pelanggan lama dan undangan karyawan tetap jalan.', 'saklar', 'tidak'),
  S('trial_hari', 'Pendaftaran', 'Lama masa coba', 'Berlaku buat yang daftar setelah ini.', 'angka', String(PENGATURAN.trialHari), { min: 1, maks: 90, akhiran: 'hari' }),
  S('coba_cepat', 'Pendaftaran', 'Tombol coba cepat', 'Orang bisa lihat usaha contoh tanpa daftar. Matikan sebelum rilis.', 'saklar', 'ya'),
  S('ajukan_jenis', 'Pendaftaran', 'Boleh ajukan jenis usaha', 'Pendaftar bisa minta jenis usaha yang belum ada.', 'saklar', 'ya'),
  S('kode_kirim', 'Akun pelanggan', 'Kirim kode lewat WA dan email', 'Selama testing dimatikan. Kalau mati, lupa kata sandi cuma lewat bantuan tim. Nyalain sebelum rilis.', 'saklar', 'tidak', { sensitif: true }),
  S('wa_hari', 'Akun pelanggan', 'Jatah kode WA sehari', 'Makin sedikit makin aman dari pembatasan WhatsApp. Kalau habis, orangnya diarahkan ke email.', 'angka', '50', { min: 10, maks: 200, akhiran: 'kode', sensitif: true }),
  S('obrolan_hari', 'WA obrolan', 'Jatah balasan AI sehari', 'Mulai dari sedikit dulu. Makin sedikit makin aman dari pembatasan WhatsApp.', 'angka', '40', { min: 5, maks: 200, akhiran: 'balasan', sensitif: true }),
  S('obrolan_orang', 'WA obrolan', 'Paling banyak balasan per orang', 'Dihitung tiap jam. Lewat dari ini, AI diam dulu buat orang itu.', 'angka', '8', { min: 2, maks: 20, akhiran: 'balasan', sensitif: true }),
  S('obrolan_mulai', 'WA obrolan', 'AI mulai menjawab', 'Jam WIB, 0 sampai 23. Kalau sama dengan jam berhentinya, AI menjawab seharian.', 'angka', '0', { min: 0, maks: 23, akhiran: 'WIB' }),
  S('obrolan_sampai', 'WA obrolan', 'AI berhenti menjawab', 'Jam WIB, 0 sampai 23. Misalnya mulai 17 berhenti 8, berarti cuma di luar jam kerja.', 'angka', '0', { min: 0, maks: 23, akhiran: 'WIB' }),
  S('obrolan_libur', 'WA obrolan', 'Hari libur tim', 'Di hari libur, AI menjawab seharian. Nggak ngaruh kalau AI-nya memang menjawab terus.', 'pilih', 'tidak', { opsi: [{ nilai: 'tidak', teks: 'Nggak ada' }, { nilai: 'minggu', teks: 'Minggu' }, { nilai: 'akhir_pekan', teks: 'Sabtu dan Minggu' }] }),
  S('kode_menit', 'Akun pelanggan', 'Umur kode', 'Setelah itu kodenya hangus.', 'angka', '15', { min: 5, maks: 30, akhiran: 'menit', sensitif: true }),
  S('coba_masuk', 'Akun pelanggan', 'Batas salah sandi', 'Lebih dari ini akunnya dikunci 15 menit.', 'angka', '10', { min: 5, maks: 20, akhiran: 'kali', sensitif: true }),
  S('sesi_hari', 'Akun pelanggan', 'Tetap masuk selama', 'Buat yang masuk lewat browser. Aplikasi HP tetap masuk selama masih dipakai.', 'angka', '30', { min: 1, maks: 90, akhiran: 'hari', sensitif: true }),
  S('diskon_kasir', 'Aturan awal usaha baru', 'Batas diskon kasir', 'Pemilik usaha tetap bisa menggantinya sendiri.', 'angka', '5', { min: 0, maks: 100, akhiran: '%' }),
  S('diskon_manajer', 'Aturan awal usaha baru', 'Batas diskon manajer', 'Pemilik usaha tetap bisa menggantinya sendiri.', 'angka', '20', { min: 0, maks: 100, akhiran: '%' }),
  S('penutup_nota', 'Aturan awal usaha baru', 'Kalimat penutup nota', 'Muncul di bagian bawah struk.', 'teks', 'Makasih, datang lagi ya', { maks: 60 }),
  S('ingat_hari', 'Langganan', 'Ingatkan sebelum habis', 'Pengingat dikirim sebelum masa aktifnya selesai.', 'angka', '7', { min: 1, maks: 30, akhiran: 'hari' }),
  S('tenggang_hari', 'Langganan', 'Masa tenggang', 'Setelah lewat, usahanya cuma bisa lihat dan unduh data.', 'angka', '3', { min: 0, maks: 30, akhiran: 'hari' }),
  S('khusus_dari', 'Langganan', 'Harga mulai Paket Khusus', 'Muncul di situs dan halaman paket. Harga akhirnya bisa lebih, sesuai fiturnya.', 'angka', String(PENGATURAN.khusus.dari), { min: 1000, maks: 100000000, akhiran: 'rupiah' }),
  S('bayar_lewat', 'Langganan', 'Pembayaran lewat', 'Berlaku buat kode bayar yang baru dibuka. Yang udah terbuka tetap diselesaikan di penyedia asalnya.', 'pilih', 'sumopod', { opsi: [{ nilai: 'sumopod', teks: 'SumoPod' }, { nilai: 'midtrans', teks: 'Midtrans' }], sensitif: true }),
  S('syarat_versi', 'Langganan', 'Versi syarat', 'Tanggal naskah Syarat yang berlaku. Disimpan di tiap tagihan baru.', 'teks', PENGATURAN.syaratVersi, { maks: 10, sensitif: true }),
  S('balik_hari', 'Uang balik', 'Batas berubah pikiran', 'Berlaku kalau fiturnya nggak punya batas sendiri. 0 berarti nggak bisa.', 'angka', String(PENGATURAN.balik.hari), { min: 0, maks: 30, akhiran: 'hari' }),
  S('balik_cek_hari', 'Uang balik', 'Pengajuan dicek paling lama', 'Ini yang dijanjiin ke pelanggan. Yang lewat ditandai di daftar.', 'angka', String(PENGATURAN.balik.cekHari), { min: 1, maks: 14, akhiran: 'hari' }),
  S('balik_dua_orang', 'Uang balik', 'Butuh orang kedua mulai dari', 'Sebesar ini atau lebih, disetujui dua orang dan yang mengirim beda orang.', 'angka', '500000', { min: 0, maks: 100000000, akhiran: 'rupiah', sensitif: true }),
  S('saldo_nyala', 'Saldo', 'Saldo dibuka', 'Pelanggan bisa memilih uang baliknya masuk ke Saldo. Nyalain sesudah dicek orang hukum.', 'saklar', 'tidak', { sensitif: true }),
  S('saldo_cair_min', 'Saldo', 'Paling sedikit sekali cair', 'Kalau sisanya kurang dari ini, tetap bisa dicairin semua.', 'angka', String(PENGATURAN.saldo.cairMin), { min: 1000, maks: 1000000, akhiran: 'rupiah' }),
  S('saldo_rekening_jam', 'Saldo', 'Nunggu sesudah ganti rekening', 'Selama ini uang belum bisa dikirim ke rekening barunya.', 'angka', String(PENGATURAN.saldo.rekeningJam), { min: 0, maks: 168, akhiran: 'jam', sensitif: true }),
  S('saldo_awas', 'Saldo', 'Ingatkan kalau total saldo lewat', 'Jumlah saldo semua usaha. Lewat Rp1 miliar aturannya beda.', 'angka', '500000000', { min: 1000000, maks: 900000000, akhiran: 'rupiah' }),
  S('alat_lapor_hari', 'Alat kasir', 'Lapor rusak waktu datang', 'Dihitung sejak alatnya sampai. Paling sedikit 2 hari karena aturan.', 'angka', String(PENGATURAN.alat.laporHari), { min: 2, maks: 30, akhiran: 'hari' }),
  S('alat_sampai_hari', 'Alat kasir', 'Dianggap sampai kalau diam', 'Dihitung sejak dikirim.', 'angka', String(PENGATURAN.alat.sampaiHari), { min: 3, maks: 30, akhiran: 'hari' }),
  S('alat_garansi_hari', 'Alat kasir', 'Garansi mulai sendiri', 'Dihitung sejak sampai, kalau pelanggan belum nandain siap dipakai.', 'angka', String(PENGATURAN.alat.garansiHari), { min: 1, maks: 30, akhiran: 'hari' }),
  S('alat_ingat_hari', 'Alat kasir', 'Diingetin mulai', 'Kalau sesudah dikirim pelanggan belum ngasih kabar.', 'angka', '3', { min: 1, maks: 14, akhiran: 'hari' }),
  S('alat_uji_umum', 'Alat kasir', 'Yang dicek di semua pesanan', 'Pisahkan pakai koma. Pesanan yang lagi disetel nggak ikut berubah.', 'teks', 'Nomor seri cocok, Foto isi kotak, Kabel lengkap, Kartu garansi, Kertas panduan', { maks: 300 }),
  S('khusus_tawar_hari', 'Paket Khusus', 'Tawaran berlaku', 'Lewat ini tawarannya hangus, dan tim bisa ngirim lagi.', 'angka', String(PENGATURAN.khusus.tawarHari), { min: 3, maks: 60, akhiran: 'hari' }),
  S('khusus_coba_hari', 'Paket Khusus', 'Lama nyoba', 'Kalau nggak ada kabar sampai habis, modulnya dianggap pas dan sewanya mulai.', 'angka', String(PENGATURAN.khusus.cobaHari), { min: 3, maks: 30, akhiran: 'hari' }),
  S('khusus_min_bulan', 'Paket Khusus', 'Paling sedikit sewa', 'Ditulis di tawaran dan disetujui pelanggan.', 'angka', String(PENGATURAN.khusus.minBulan), { min: 1, maks: 24, akhiran: 'bulan' }),
  S('ai_nyala', 'AI', 'Isi otomatis pakai AI', 'Kalau mati, orang tetap bisa isi sendiri.', 'saklar', 'ya'),
  S('ai_model', 'AI', 'Nama model', 'Dipakai duluan. Kosong berarti pakai pilihan bawaan.', 'teks', '', { maks: 80, sensitif: true }),
  S('ai_tanya_batas', 'AI', 'Batas tanya laporan sehari', 'Tiap usaha di paket Maju. Terpisah dari isi otomatis.', 'angka', '20', { min: 0, maks: 200, akhiran: 'kali' }),
  S('ai_daftar_batas', 'AI', 'Batas cerita daftar sehari', 'Semua pendaftar dijumlah. Kalau habis, jenis usahanya dicari dari kata kunci.', 'angka', '1000', { min: 0, maks: 20000, akhiran: 'kali' }),
  S('balik_ai', 'AI', 'Ringkasan pengajuan uang balik', 'AI cuma meringkas. Yang memutuskan tetap orang.', 'saklar', 'ya'),
  S('balik_ai_batas', 'AI', 'Batas ringkasan uang balik sehari', 'Semua anggota tim dijumlah.', 'angka', '50', { min: 0, maks: 500, akhiran: 'kali' }),
  S('ai_batas', 'AI', 'Batas pakai sehari', 'Tiap usaha, supaya tagihannya nggak kebobolan.', 'angka', '100', { min: 0, maks: 1000, akhiran: 'kali' }),
  S('kontak_wa', 'Kontak', 'Nomor WA', 'Tampil di halaman Kontak situs. Kalau kosong, nggak ditampilkan.', 'teks', '', { maks: 20 }),
  S('kontak_email', 'Kontak', 'Email', 'Tampil di halaman Kontak situs. Kalau kosong, nggak ditampilkan.', 'teks', '', { maks: 80 }),
  S('kontak_jam', 'Kontak', 'Jam balas', 'Misalnya: Senin sampai Sabtu, 08.00 sampai 17.00.', 'teks', '', { maks: 80 }),
  S('kontak_alamat', 'Kontak', 'Alamat usaha', 'Alamat resmi BantuUMKM. Kalau kosong, nggak ditampilkan.', 'teks', '', { maks: 160 }),
  S('rawat', 'Perawatan', 'Mode perawatan', 'Semua dashboard pelanggan ditutup sementara dengan kabar di bawah ini.', 'saklar', 'tidak', { sensitif: true }),
  S('rawat_kabar', 'Perawatan', 'Kabar saat perawatan', 'Tulis perkiraan selesainya juga.', 'teks', 'Kami lagi beres-beres sebentar. Datamu aman.', { maks: 160 }),
  S('aplikasi_min', 'Perawatan', 'Versi aplikasi paling lama', 'Aplikasi yang lebih tua diminta memperbarui.', 'teks', '1.0.0', { maks: 12, sensitif: true }),
  S('rawat_auto', 'Perawatan', 'Perawatan otomatis', 'Bersihin sesi lama, kode hangus, dan sisa berkas yang udah nggak dipakai.', 'saklar', 'ya'),
  S('rawat_hari', 'Perawatan', 'Hari perawatan', 'Pilih hari yang paling sepi.', 'pilih', 'senin', { opsi: ['setiap hari', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'].map((h) => ({ nilai: h, teks: h[0]!.toUpperCase() + h.slice(1) })) }),
  S('rawat_jam', 'Perawatan', 'Jam perawatan', 'Waktu Jakarta, dari 0 sampai 23.', 'angka', '3', { min: 0, maks: 23, akhiran: 'WIB' }),
  S('rawat_tutup', 'Perawatan', 'Tutup layanan selama perawatan', 'Pelanggan lihat kabar perawatan sampai selesai. Biasanya nggak perlu.', 'saklar', 'tidak', { sensitif: true }),
  S('cadangan_auto', 'Cadangan data', 'Cadangan otomatis', 'Semua data disalin sekali sehari dan langsung dikunci.', 'saklar', 'ya', { sensitif: true }),
  S('cadangan_jam', 'Cadangan data', 'Jam cadangan', 'Waktu Jakarta, dari 0 sampai 23.', 'angka', '2', { min: 0, maks: 23, akhiran: 'WIB' }),
  S('cadangan_simpan', 'Cadangan data', 'Simpan selama', 'Yang lebih lama dihapus sendiri. Tiga yang terakhir selalu disisain. Paling lama 90 hari, sesuai janji di halaman Privasi.', 'angka', '14', { min: 3, maks: 90, akhiran: 'hari', sensitif: true }),
  S('alarm_lambat', 'Batas pantauan', 'Jawaban server paling lama', 'Lebih dari ini ditandai di halaman Server.', 'angka', '250', { min: 50, maks: 5000, akhiran: 'milidetik' }),
  S('alarm_antrean', 'Batas pantauan', 'Antrean paling tua', 'Lebih dari ini berarti ada yang macet.', 'angka', '15', { min: 1, maks: 240, akhiran: 'menit' }),
  S('alarm_cadangan', 'Batas pantauan', 'Umur cadangan data', 'Lebih tua dari ini, Beranda langsung ngasih tahu.', 'angka', '26', { min: 1, maks: 168, akhiran: 'jam' }),
  S('alarm_pulih', 'Batas pantauan', 'Waktu pulih', 'Dari gangguan sampai jalan lagi.', 'angka', '120', { min: 15, maks: 1440, akhiran: 'menit' }),
  S('kuota_tipis', 'Batas pantauan', 'Kuota dibilang tipis', 'Sisa kredit di bawah ini muncul di Beranda.', 'angka', '20', { min: 1, maks: 1000, akhiran: 'kredit' }),
  S('sesi_admin', 'Keamanan admin', 'Kunci layar admin', 'Terkunci sendiri kalau nggak dipakai selama ini.', 'angka', '15', { min: 5, maks: 60, akhiran: 'menit', sensitif: true }),
  S('kode_admin', 'Keamanan admin', 'Kode berlaku selama', 'Sekali isi kode, tindakan penting berikutnya nggak ditanya lagi selama ini.', 'angka', '10', { min: 1, maks: 30, akhiran: 'menit', sensitif: true }),
  S('dua_orang', 'Keamanan admin', 'Harga disetujui dua orang', 'Perubahan harga dan paket menunggu anggota tim lain. Cocok dinyalakan saat timmu udah lebih dari satu.', 'saklar', 'tidak', { sensitif: true }),
];
const pesan = (): PesanOtomatis[] => [
  { id: 'kode_sandi', nama: 'Kode lupa sandi', lewat: 'email', subjek: 'Kode ganti kata sandi', isi: 'Kode kamu {kode}. Berlaku {menit} menit. Jangan kasih ke siapa pun, termasuk ke tim BantuUMKM.', wajib: ['{kode}', '{menit}'], nyala: true },
  { id: 'coba_habis', nama: 'Masa coba hampir habis', lewat: 'email', subjek: 'Masa cobamu tinggal {hari} hari', isi: 'Halo {nama}, masa coba {usaha} selesai {tanggal}. Pilih paket supaya bisa lanjut jualan.', wajib: ['{tanggal}'], nyala: true },
  { id: 'tagihan', nama: 'Tagihan baru', lewat: 'email', subjek: 'Tagihan {nomor}', isi: 'Halo {nama}, tagihan {nomor} sebesar {jumlah} jatuh tempo {tanggal}.', wajib: ['{nomor}', '{jumlah}'], nyala: true },
  { id: 'lunas', nama: 'Pembayaran diterima', lewat: 'email', subjek: 'Pembayaran {nomor} udah masuk', isi: 'Makasih {nama}. {usaha} aktif sampai {tanggal}.', wajib: ['{tanggal}'], nyala: true },
  { id: 'perangkat_baru', nama: 'Masuk dari perangkat baru', lewat: 'email', subjek: 'Ada yang masuk ke akunmu', isi: 'Akunmu dipakai masuk dari {perangkat} jam {jam}. Kalau bukan kamu, ganti kata sandi sekarang.', wajib: ['{perangkat}'], nyala: true },
  { id: 'tambahan_habis', nama: 'Fitur tambahan hampir habis', lewat: 'email', subjek: '{fitur} tinggal {hari} hari', isi: 'Halo {nama}, {fitur} di {usaha} selesai {tanggal}. Perpanjang kalau masih mau dipakai. Kalau nggak, datanya tetap aman.', wajib: ['{fitur}', '{tanggal}'], nyala: true },
  { id: 'kuota_tipis', nama: 'Kuota tinggal sedikit', lewat: 'email', subjek: 'Kuota {fitur} tinggal {sisa}', isi: 'Halo {nama}, kuota {fitur} di {usaha} tinggal {sisa}. Isi lagi supaya nggak berhenti di tengah jalan.', wajib: ['{fitur}', '{sisa}'], nyala: true },
  { id: 'perangkat_dikirim', nama: 'Perangkat dikirim', lewat: 'email', subjek: 'Pesanan {nomor} lagi di jalan', isi: 'Halo {nama}, pesanan {nomor} dikirim lewat {kurir}. Nomor resinya {resi}.', wajib: ['{nomor}', '{resi}'], nyala: true },
];

/** Keadaan langganan tiap usaha contoh, urut seperti usahanya. Angka negatif berarti sudah lewat. */
const LANGGANAN: [paket: string, siklus: Siklus, coba: boolean, sisaHari: number][] = [
  ['tumbuh', '12', false, 212], ['mulai', '1', true, 9], ['mulai', '1', false, 4], ['tumbuh', '6', false, 96], ['mulai', '1', true, 2], ['mulai', '1', false, -2], ['maju', '12', false, 301], ['tumbuh', '1', false, 18], ['mulai', '6', false, -21], ['mulai', '1', true, 13],
];
type IsianPerangkat = 'cocok' | 'garansi_bulan' | 'berseri' | 'pemasok' | 'sertifikat' | 'uji' | 'panduan' | 'macet' | 'minta';
export const lengkapiPerangkat = (p: Omit<PerangkatAdmin, IsianPerangkat>): PerangkatAdmin => ({ pemasok: '', sertifikat: '', ...(ISI_ALAT[p.id] ?? { uji: [], panduan: [], macet: [] }), minta: bisaDipesan(p.id), ...p, cocok: tambahanIsi.perangkat.find((x) => x.kunci === p.id)?.cocok ?? [], garansi_bulan: HABIS_PAKAI.test(p.id) ? 0 : GARANSI_BULAN, berseri: !HABIS_PAKAI.test(p.id) });
export const setAwal = (): SetPerangkat[] => tambahanIsi.set.map((s) => ({ id: s.kunci, nama: s.nama, untuk: s.untuk, isi: Object.fromEntries(Object.entries(s.isi).filter((x): x is [string, number] => typeof x[1] === 'number')), harga: null, pola: Object.entries(tambahanIsi.kategori).filter(([, x]) => (x as string[]).includes(s.kunci)).map(([k]) => k), dijual: false, minta: SET_BISA_DIPESAN.includes(s.kunci) }));
export const hargaPaket = (p: PaketAdmin, s: Siklus) => p.harga[s];

export function isiAwal(ruang: Ruang[]): Isi {
  const paket: PaketAdmin[] = PENGATURAN.paket.map((p, n) => ({ id: p.kunci, nama: p.nama, harga: { 1: String(p.harga[1]), 6: String(p.harga[6]), 12: String(p.harga[12]) }, cabang: [1, 3, 8][n]!, karyawan: [3, 15, 40][n]!, dijual: true }));
  const cariPaket = (id: string) => paket.find((p) => p.id === id)!;
  const usaha = ruang.map((r, n): UsahaAdmin => {
    const [pk, siklus, coba, sisa] = LANGGANAN[n % LANGGANAN.length]!;
    const b = r.sesi.bisnis[0]!;
    const p = cariPaket(pk);
    const lewat = b.cabang.length > p.cabang || r.karyawan.length > p.karyawan;
    return { id: b.id, paket: pk, siklus, harga: coba ? '0' : hargaPaket(p, siklus), coba, berakhir: new Date(Date.now() + sisa * HARI).toISOString(), henti: null, batas: lewat ? { cabang: Math.max(b.cabang.length, p.cabang), karyawan: Math.max(r.karyawan.length, p.karyawan) } : null, dibuat: lalu(coba ? PENGATURAN.trialHari - sisa : 380 - n * 20), catatan: '', terhapus: null, sesi_dicabut: null };
  });
  let nomor = 0;
  const tagihan: TagihanAdmin[] = [];
  const buat = (u: UsahaAdmin, hari: number, tempo: number, dibayar: number | null) => {
    const p = cariPaket(u.paket);
    const total = hargaPaket(p, u.siklus);
    tagihan.unshift({ id: idBaru(), nomor: `BU-${String(++nomor).padStart(4, '0')}`, usaha_id: u.id, terbit: lalu(hari), jatuh_tempo: tgl(tempo), baris: [{ nama: `Paket ${p.nama}, ${u.siklus} bulan`, jumlah: total }], total, promo: null, dapat: { jenis: 'paket', paket: u.paket, siklus: u.siklus }, status: dibayar === null ? 'belum' : 'lunas', dibayar: dibayar === null ? null : { waktu: lalu(dibayar), cara: 'Transfer bank', oleh: 'Tari' }, batal: null, lawan: null });
  };
  usaha.filter((u) => !u.coba).forEach((u) => { const sisa = Math.round((+new Date(u.berakhir) - Date.now()) / HARI); const mulai = Number(u.siklus) * 30 - sisa; buat(u, mulai + 3, -mulai, mulai); });
  usaha.filter((u) => !u.coba && +new Date(u.berakhir) - Date.now() < 7 * HARI).forEach((u) => { const sisa = Math.round((+new Date(u.berakhir) - Date.now()) / HARI); buat(u, 7 - Math.min(sisa, 7), sisa, null); });
  const cariUsaha = (nama: string) => ruang.find((r) => r.sesi.bisnis[0]!.nama === nama)?.sesi;
  const tiket = ([
    ['Toko Bu Sari', 'Harga telur kepencet, jadinya salah', 'Data usaha', 'penting', 'baru', 0.1, ['Kak, harga telur per peti kepencet jadi salah. Bisa tolong dibenerin?']],
    ['Kopi Pojok', 'Bisa nambah meja nggak?', 'Cara pakai', 'biasa', 'baru', 0.4, ['Aku mau nambah meja di teras. Caranya gimana ya?']],
    ['Lensa Sewa', 'Udah transfer tapi masih ditagih', 'Tagihan', 'penting', 'proses', 1.2, ['Aku udah transfer kemarin sore, tapi masih muncul tagihannya.', '>Makasih kabarnya. Kami cek dulu ke bagian keuangan ya.']],
    ['Laundry Bersih', 'Printer struk hurufnya kepotong', 'Perangkat', 'biasa', 'tunggu', 2.6, ['Struknya kepotong di kanan.', '>Coba cek di menu Cabang, ukuran printernya 58 atau 80 mm?']],
    ['Laundry Bersih', 'Antar jemput buat langganan bulanan', 'Modul khusus', 'biasa', 'baru', 0.3, ['Pelangganku bayar bulanan, dijemput tiap Senin sama Kamis. Bisa dibikinin jadwal jemputnya sekalian sisa jatah kilonya?']],
    ['Grosir Sumber Jaya', 'Minta faktur tahun lalu', 'Tagihan', 'biasa', 'selesai', 6, ['Bisa minta faktur langganan tahun lalu?', '>Bisa, udah kami siapin di menu Paket dan tagihan.']],
  ] as const).map(([nama, judul, kelompok, tingkat, status, hari, isi], n): Tiket => {
    const s = cariUsaha(nama);
    return { id: idBaru(), nomor: `T-${String(n + 1).padStart(4, '0')}`, usaha_id: s?.bisnis[0]!.id ?? null, judul, kelompok, tingkat, status, petugas: status === 'baru' ? null : ANGGOTA_CONTOH[2]!.id, dibuat: lalu(hari), pesan: isi.map((x, i) => ({ id: idBaru(), waktu: lalu(hari - i * 0.05), dari: x.startsWith('>') ? 'tim' : 'pelanggan', oleh: x.startsWith('>') ? 'Bimo' : s?.pengguna.nama ?? 'Pelanggan', isi: x.replace('>', '') })) };
  });
  /* Satu yang ditahan penyedia bayar dan satu yang masih ditunggu, supaya alurnya kelihatan. */
  tagihan.filter((t) => t.status === 'belum').slice(0, 2).forEach((t, n) => { t.bayar = { nama: 'Simulasi', biaya: '0', status: n ? 'menunggu' : 'ditinjau', cara: n ? 'Virtual account' : 'Kartu', nomor: t.nomor, waktu: lalu(0.2) }; });
  const khusus = ([
    ['Laundry Bersih', 'Antar jemput langganan', ['Jadwal jemput per hari', 'Sisa jatah kilo tiap pelanggan'], '0', 'baru'],
    ['Lensa Sewa', 'Cek kondisi alat pakai foto', ['Foto sebelum dan sesudah', 'Hitungan ganti rugi'], '275000', 'dibuat'],
  ] as const).flatMap(([nama, judul, rinci, sewa, status]): ModulKhusus[] => {
    const u = usaha.find((x) => x.id === cariUsaha(nama)?.bisnis[0]!.id);
    const r = ruang.find((x) => x.sesi.bisnis[0]!.id === u?.id);
    return u && r ? [{ ...structuredClone(KHUSUS_POLOS), id: idBaru(), usaha_id: u.id, tiket: tiket.find((t) => t.usaha_id === u.id && t.kelompok === 'Modul khusus')?.id ?? null, nama: judul, isi: [...rinci], sewa, cabang: Math.max(1, r.sesi.bisnis[0]!.cabang.length), karyawan: Math.max(3, r.karyawan.length), status, dibuat: lalu(status === 'baru' ? 0.3 : 5), catatan: '' }] : [];
  });
  const kopi = cariUsaha('Kopi Pojok')?.bisnis[0];
  const minta = { barang: { printer58: 1, kertas58: 2 }, set: {} };
  const pesanan: PesananPerangkat[] = kopi ? [{ ...structuredClone(PESANAN_POLOS), id: idBaru(), nomor: 'P-0001', usaha_id: kopi.id, tagihan_id: '', dibuat: lalu(0.2), minta, baris: Object.entries(minta.barang).map(([id, jumlah]) => ({ nama: tambahanIsi.perangkat.find((p) => p.kunci === id)?.nama ?? id, jumlah, harga: '0', isi: { [id]: 1 } })), alamat: 'Jalan Contoh nomor 8, sebelah pos ronda', ongkir: '0', total: '0', status: 'diminta', kurir: '', resi: '', seri: [], garansi: [], klaim: [], riwayat: [{ waktu: lalu(0.2), oleh: cariUsaha('Kopi Pojok')!.pengguna.nama, status: 'diminta', ket: '' }] }] : [];
  const isi: Isi = {
    khusus, fitur_paket: PENGATURAN.fiturPaket.map((f) => ({ id: f.kunci, nama: f.nama, guna: f.guna, paket: PENGATURAN.paket.find((p) => p.nama === f.paket)!.kunci })), usaha, tagihan, tiket, paket, punya: [], kuota: [], pesanan,
    pengajuan: [
      { id: idBaru(), waktu: lalu(0.7), nama_usaha: 'Depot Ikan Hias Biru', cerita: 'Aku jual ikan hias, akuarium, sama pakan. Kadang ada yang minta akuariumnya dikurasin.', sementara: 'petshop', status: 'baru', jawaban: '' },
      { id: idBaru(), waktu: lalu(3), nama_usaha: 'Tukang Kunci Pak Amin', cerita: 'Duplikat kunci sama panggilan buka pintu rumah.', sementara: 'laundry_item', status: 'baru', jawaban: '' },
    ],
    kategori: peta.kategori.map((k) => ({ id: k.kunci, nama: k.nama, keterangan: k.keterangan, tampil: true })),
    jenis: peta.kategori.flatMap((k) => k.subkategori.map(({ kunci, ...s }) => ({ ...structuredClone(s), id: kunci, kategori: k.kunci, tampil: true }))),
    pola: peta.pola.map(({ kunci, ...p }) => ({ ...structuredClone(p), id: kunci })),
    modul: peta.modul.map(({ kunci, ...m }) => ({ ...structuredClone(m), id: kunci, nyala: true, hanya: [], buatan: false })),
    tambahan: peta.tambahan.map((t) => lengkapi({ id: t.kunci, nama: t.nama, guna: t.guna, tagihan: t.tagihan, harga: t.harga, per: t.per, butuh: t.butuh, dijual: false })),
    perangkat: tambahanIsi.perangkat.map((p) => lengkapiPerangkat({ id: p.kunci, nama: p.nama, guna: p.guna, harga: null, stok: null, dijual: false })),
    set: setAwal(),
    promo: [],
    tulisan: structuredClone(TULISAN),
    tanya: structuredClone(TANYA_AWAL), bahan: structuredClone(BAHAN_AWAL),
    poster: [], pengumuman: [], pesan: pesan(), sistem: setelan(),
    sambungan: tambahanIsi.layanan.map((l) => ({ id: l.kunci, nama: l.nama, guna: l.guna, calon: l.calon, cadangan: l.cadangan, penyedia: '', status: 'mati', kunci_diganti: null })),
    insiden: [], peran: structuredClone(PERAN_TIM), anggota: structuredClone(ANGGOTA_CONTOH),
  };
  contohTambahan(isi, (nama) => { const b = cariUsaha(nama)?.bisnis[0]; const u = usaha.find((x) => x.id === b?.id); return b && u && { u, cabang: b.cabang[0]!.id }; });
  return isi;
}
