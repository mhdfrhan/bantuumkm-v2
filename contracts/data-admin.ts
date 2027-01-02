/**
 * Bentuk data aplikasi admin. Terpisah dari data pedagang: akun, sesi, dan izinnya tidak dipakai bersama.
 * Semua yang bisa diatur tim disimpan sebagai koleksi, supaya bisa diubah, dicatat, dan dibalikin tanpa coding.
 */
import type { AlasanBalik, BarangTampil, Hasil, Id, IsiToko, Layanan, SesiAtur, StatusKhusus, Modul, Pola, Rupiah, Subkategori, Waktu } from './data-tampilan';

export type MenuAdmin = 'usaha' | 'tiket' | 'jenis' | 'paket' | 'tagihan' | 'perangkat' | 'tulisan' | 'artikel' | 'sistem' | 'tim' | 'catatan' | 'kesehatan';
/** ubah: menambah dan mengubah. atur: juga menghapus dan memakai pengaturan yang berdampak besar. */
export type HakAdmin = 'lihat' | 'ubah' | 'atur';
export type IzinAdmin = 'data_usaha' | 'unduh';
export type Siklus = '1' | '6' | '12';

export interface PeranTim { id: string; nama: string; keterangan: string; bawaan: boolean; hak: Partial<Record<MenuAdmin, HakAdmin>>; khusus: IzinAdmin[] }
export interface Anggota { id: Id; nama: string; email: string; peran: string; aktif: boolean; terakhir: Waktu | null }

/** Catatan langganan satu usaha. Nama dan pemiliknya dibaca dari data usahanya sendiri supaya tidak ada dua versi. */
export interface UsahaAdmin {
  id: Id; paket: string; siklus: Siklus;
  /** Harga saat dibayar. Perubahan harga paket tidak mengubah yang sudah dibayar. */
  harga: Rupiah;
  coba: boolean; berakhir: Waktu; henti: { waktu: Waktu; alasan: string } | null;
  /** Jatah khusus di luar paketnya. */
  batas: { cabang: number; karyawan: number } | null; dibuat: Waktu; catatan: string; terhapus: Waktu | null; /** Ditutup pemiliknya sendiri, datanya dihapus tanggal ini. */ tutup_pada?: Waktu | null; sesi_dicabut: Waktu | null;
}
export interface ProfilUsaha { id: Id; nama: string; pemilik: string; nomor_wa: string; email: string; jenis: string }
export type StatusUsaha = 'coba' | 'aktif' | 'tenggang' | 'baca_saja' | 'berhenti' | 'terhapus';
export interface BarisUsaha extends UsahaAdmin { profil: ProfilUsaha; status: StatusUsaha; cabang: number; karyawan: number; jatah: { cabang: number; karyawan: number }; nama_jenis: string; nama_paket: string; belum_dibayar: Rupiah; /** Paketnya dapat bantuan lebih dulu. */ didahulukan: boolean; /** Id fitur tambahan yang sekarang bisa dipakai. */ tambahan: string[]; daftar_cabang: { id: Id; nama: string }[] }

export interface PesanTiket { id: Id; waktu: Waktu; dari: 'pelanggan' | 'tim'; oleh: string; isi: string; /** Catatan antar tim, tidak terlihat pelanggan. */ dalam?: boolean }
export interface Tiket { id: Id; nomor: string; usaha_id: Id | null; judul: string; kelompok: string; tingkat: 'biasa' | 'penting'; status: 'baru' | 'proses' | 'tunggu' | 'selesai'; petugas: Id | null; dibuat: Waktu; pesan: PesanTiket[]; /** Cuma diubah lewat aturSesi. */ sesi?: SesiAtur[] }
export interface AturSesi { apa: 'ambil' | 'tawar' | 'mulai' | 'centang' | 'beres' | 'ulang' | 'tutup'; waktu?: Waktu[]; beres?: string[]; catatan?: string; karena?: 'pelanggan' | 'tim' | 'lain'; versi: number }
export interface Pengajuan { id: Id; waktu: Waktu; nama_usaha: string; cerita: string; sementara: string; status: 'baru' | 'dibuat' | 'ditolak'; jawaban: string }

export interface KategoriAdmin { id: string; nama: string; keterangan: string; tampil: boolean }
export interface JenisAdmin extends Omit<Subkategori, 'kunci'> { id: string; kategori: string; tampil: boolean }
export interface PolaAdmin extends Omit<Pola, 'kunci'> { id: string }
export interface ModulAdmin extends Omit<Modul, 'kunci'> { id: string; nyala: boolean; /** Kosong berarti untuk semua usaha. */ hanya: Id[]; buatan: boolean }

export interface PaketAdmin { id: string; nama: string; harga: Record<Siklus, Rupiah>; cabang: number; karyawan: number; dijual: boolean }
/** Fitur yang dibuka mulai dari satu paket. `paket` kosong berarti ada di semua paket. Daftarnya tetap, karena tiap fitur perlu dibuat dulu. */
export interface FiturPaketAdmin { id: string; nama: string; guna: string; paket: string }
/** Permintaan modul khusus, dari cerita pelanggan sampai jalan. Harga dan jatahnya disepakati per usaha, jadi terkunci setelah disetujui. */
export interface ModulKhusus { id: Id; usaha_id: Id; /** Obrolan asalnya. */ tiket: Id | null; nama: string; isi: string[]; sewa: Rupiah; cabang: number; karyawan: number; /** selesai: diganti kesepakatan baru. */ status: 'baru' | StatusKhusus | 'selesai'; dibuat: Waktu; catatan: string;
  /** Alur kerjanya. */ alur: string; tidak_termasuk: string[]; tanggal_jadi: string | null;
  /** Sisanya diisi server. */
  berlaku: Waktu | null; lewat: boolean; min_bulan: number; /** Bulan pertama dibayar waktu setuju. */ bayar_dulu: boolean; /** Nomor urut isi yang udah jadi. */ jadi: number[]; kabar: string; kabar_pada: Waktu | null; dicoba_sampai: Waktu | null; /** Tagihan yang uangnya masih dititip. */ titipan: Id | null; bulan_jalan: number }
export interface KemajuanKhusus { jadi: number[]; kabar: string; tanggal_jadi: string; alasan?: string }
/** draf: belum bisa dipakai siapa pun. uji: cuma usaha peserta. umum: semua yang cocok. henti: nggak bisa dibeli lagi, yang punya tetap jalan. */
export type RilisTambahan = 'draf' | 'uji' | 'umum' | 'henti';
export interface TambahanAdmin {
  id: string; nama: string; guna: string; tagihan: 'bulan' | 'kredit' | 'sekali' | 'jasa'; harga: Rupiah; per: string;
  /** Rilis menentukan bisa dipakai atau belum, dijual menentukan muncul di tempat beli. Keduanya terpisah. */
  rilis: RilisTambahan; dijual: boolean; peserta: Id[];
  /** cabang: dipasang per cabang yang dibeli, cabang baru tidak ikut otomatis. */
  lingkup: 'usaha' | 'cabang' | 'ruang';
  /** Yang didapat tiap beli satu: jumlah kredit, karyawan, atau baris. */
  isi: number;
  /** Menambah jatah paket selama aktif. Boleh dibeli lebih dari satu, dan cuma bisa dipilih waktu bikin. */
  jatah: 'karyawan' | 'cabang' | null;
  /** Paling banyak dipunyai satu pemilik. Buat kuota dan jasa: paling banyak sekali beli. */
  maks: number;
  /** Batas berubah pikiran, dalam hari. Kosong berarti ikut aturan umum, 0 berarti nggak bisa. */
  balik_hari: number | null;
  /** Kemampuan jenis usaha atau id fitur tambahan lain. */
  butuh: string[]; paket: string[]; jenis: string[]; peran: string[]; letak: string; hasil: string; berhenti: string;
}
/** Satu fitur yang dipunyai satu usaha atau satu cabang. Kredit tidak di sini, tapi di buku kuota. */
export interface PunyaTambahan {
  id: Id; usaha_id: Id; tambahan: string; cabang_id: Id | null; sejak: Waktu;
  /** Kosong berarti nggak ada habisnya. */
  sampai: Waktu | null;
  /** Tanggal beli pertama. 31 Jan jadi akhir Feb, lalu balik ke 31 Mar. */
  jangkar: number; gratis: boolean;
  /** Harga satuan saat didapat. */
  harga: Rupiah; tahan: { waktu: Waktu; alasan: string } | null; lepas: { waktu: Waktu; alasan: string } | null; tagihan: Id[];
}
/** beku: paket dasarnya mati, jadi berhenti dulu. */
export type StatusPunya = 'aktif' | 'habis' | 'tahan' | 'beku' | 'lepas';
export interface BarisPunya extends PunyaTambahan { nama_usaha: string; nama_cabang: string | null; status: StatusPunya }
/** Buku kuota. Hanya ditambah, saldonya selalu jumlah semua baris. */
export interface BukuKuota { id: Id; usaha_id: Id; tambahan: string; waktu: Waktu; jenis: 'masuk' | 'pakai' | 'koreksi' | 'balik'; jumlah: number; oleh: string; ket: string; tagihan: Id | null }
export interface Dompet { usaha_id: Id; nama_usaha: string; tambahan: string; saldo: number; beku: boolean; buku: BukuKuota[] }
export interface PantauTambahan { punya: BarisPunya[]; dompet: Dompet[]; /** Kosong kalau perannya nggak boleh lihat uang. */ uang: Record<string, Rupiah>; harga: Record<string, { waktu: Waktu; oleh: string; dari: Rupiah; ke: Rupiah }[]> }

export interface PerangkatAdmin { id: string; nama: string; guna: string; harga: Rupiah | null; stok: number | null; dijual: boolean; /** Cuma jalan bareng salah satu dari ini. Kosong berarti bebas. */ cocok: string[]; garansi_bulan: number; /** Tiap barang punya nomor seri. */ berseri: boolean; pemasok: string; /** Nomor sertifikat Komdigi, buat yang punya Bluetooth, WiFi, atau kartu SIM. */ sertifikat: string; /** Yang dicentang sebelum dikirim. */ uji: string[]; /** Langkah pasang buat pelanggan. */ panduan: string[]; /** Yang dicoba kalau nggak jalan. */ macet: string[]; /** Boleh ditanyain harganya walau belum ada harga. */ minta: boolean }
/** Set komplit. Harganya kosong berarti dijumlah dari isinya. */
export interface SetPerangkat { id: string; nama: string; untuk: string; isi: Record<string, number>; harga: Rupiah | null; pola: string[]; dijual: boolean; minta: boolean }
/** diminta: pesanan dari pelanggan, belum ada harga dan ongkirnya. */
export type StatusPesanan = 'diminta' | 'menunggu' | 'dibayar' | 'dibeli' | 'disiapkan' | 'dikirim' | 'diterima' | 'selesai' | 'batal';
export interface KlaimGaransi { id: Id; waktu: Waktu; perangkat: string; seri: string; masalah: string; /** jauh: dibenerin dari jauh. kirim: barangnya dikirim balik ke kami. uang: jadi pengajuan uang balik. */ status: 'dicek' | 'jauh' | 'kirim' | 'diperbaiki' | 'diganti' | 'uang' | 'ditolak' | 'selesai'; jawaban: string; seri_baru: string; /** datang: rusak waktu sampai, nggak butuh garansi. */ jenis: 'datang' | 'garansi'; rusaknya: 'rusak' | 'salah' | 'kurang'; kurir_pergi: string; resi_pergi: string; kurir_pulang: string; resi_pulang: string; /** Pelanggannya minta dicek ulang. */ ulang: boolean; catatan_ulang: string }
/** Nomor seri di sini milik barang jualan BantuUMKM, terpisah dari stok pedagang. */
export interface PesananPerangkat {
  /** Isi permintaannya. Kosong kalau pesanannya dibikin tim. */
  minta?: { barang: Record<string, number>; set: Record<string, number> };
  id: Id; nomor: string; usaha_id: Id; tagihan_id: Id; dibuat: Waktu; baris: { nama: string; jumlah: number; harga: Rupiah; isi: Record<string, number> }[]; alamat: string; ongkir: Rupiah; total: Rupiah;
  status: StatusPesanan; kurir: string; resi: string; seri: { perangkat: string; nomor: string }[]; garansi: { perangkat: string; sampai: string }[]; klaim: KlaimGaransi[]; riwayat: { waktu: Waktu; oleh: string; status: StatusPesanan; ket: string }[];
  /** Kosong kalau barangnya dari stok sendiri. */
  pemasok: string; /** Modal asli dari pemasok. */ modal: Rupiah | null; /** Tanggal barangnya datang dari pemasok. */ datang: string | null; /** Perkiraan sampai di pelanggan. */ perkiraan: string | null; lacak: string;
  /** `perangkat` kosong berarti berlaku buat seluruh pesanan. */
  uji: { perangkat: string; teks: string; beres: boolean }[];
}
export interface BeliAlat { pemasok: string; modal: Rupiah; datang: string; perkiraan?: string }
export interface KirimPesanan { usaha_id: Id; barang: Record<string, number>; set: Record<string, number>; alamat: string; ongkir: Rupiah; jatuh_tempo: string; perkiraan: string; /** Pasangannya nggak ikut dibeli karena pelanggan udah punya. */ yakin?: boolean }
export interface Promo { id: string; nama: string; jenis: 'persen' | 'rupiah'; nilai: string; paket: string[]; mulai: string; selesai: string; jatah: number | null; nyala: boolean }
/** Kabar dari penyedia bayar. ditinjau: ditahan karena dicurigai, jadi perlu dilihat orang. `biaya`: ongkos QRIS yang dibayar pelanggan di luar tagihannya, cuma ada di tagihan lama. `ditanggung`: ongkos yang dipotong dari uang kita. */
export interface BayarOnline { /** Penyedianya. */ nama: string; status: 'menunggu' | 'ditinjau' | 'berhasil' | 'gagal'; cara: string; nomor: string; waktu: Waktu; biaya: Rupiah; ditanggung?: Rupiah; /** Angkanya dari tarif, bukan dari penyedianya. */ perkiraan?: boolean; /** Penyedianya bisa ditanya langsung dari admin. */ bisa_dicek?: boolean }
/** Satu pilihan penyedia bayar. Kuncinya dipasang di server dan nggak pernah dikirim ke layar. */
export interface CaraBayar { id: string; nama: string; terpasang: boolean; uji: boolean; dipakai: boolean; /** Yang kabarnya hilang ditanyain sendiri sama server. */ cek_sendiri: boolean; webhook: string; kabar_terakhir: Waktu | null; menunggu: number }
/** proses: udah diputusin, uangnya belum dikirim. dikirim: udah ada nomor buktinya. */
export interface BalikAdmin { id: Id; status: 'proses' | 'dikirim'; /** Semuanya dibalikin, bukan sebagian. */ semua: boolean; cara: string; bukti: string; oleh: string; waktu: Waktu | null }
export interface TagihanAdmin {
  /** Kosong kalau belum pernah dibayar online. */
  bayar?: BayarOnline | null;
  /** Uangnya udah masuk tapi belum bisa dipasang sendiri. Isinya alasannya. */
  ditahan?: string | null;
  id: Id; nomor: string; usaha_id: Id; terbit: Waktu; jatuh_tempo: string; baris: { nama: string; jumlah: Rupiah }[]; total: Rupiah; promo: string | null;
  /** Yang didapat setelah lunas. */
  dapat: { jenis: 'paket'; paket: string; siklus: Siklus; /** Nilai sisa paket lama yang jadi potongan. */ potong?: Rupiah } | { jenis: 'khusus'; khusus: Id; potong?: Rupiah } | { jenis: 'tambahan'; tambahan: string; cabang: Id[]; jumlah: number; isi: number; /** Terisi kalau ini memperpanjang yang sudah ada. */ punya: Id | null } | { jenis: 'perangkat'; pesanan: Id } | { jenis: 'lain' };
  status: 'belum' | 'lunas' | 'batal'; dibayar: { waktu: Waktu; cara: string; oleh: string } | null; batal: { waktu: Waktu; alasan: string; oleh: string } | null;
  /** Terisi kalau ini catatan lawan dari tagihan yang sudah dibayar. */
  lawan: Id | null;
  /** Terisi di catatan lawan: uang baliknya udah sampai mana. */
  balik?: BalikAdmin | null;
  /** Uang yang kebayar dobel dan belum dibalikin. */
  lebih?: Rupiah;
  /** Paling banyak yang masih bisa dibalikin. */
  sisa?: Rupiah;
  /** Pengajuan uang balik yang lagi jalan di tagihan ini. */
  ajuan?: { id: Id; status: StatusBalik } | null;
  /** Uang Paket Khusus yang modulnya belum jalan, jadi belum dihitung pemasukan. */
  titipan?: boolean;
}
/** kedua: jumlahnya besar, jadi nunggu orang kedua ikut setuju. disetujui: uangnya belum dikirim. */
export type StatusBalik = 'diajukan' | 'dicek' | 'kedua' | 'disetujui' | 'dikirim' | 'ditolak' | 'dibatalin';
export interface PengajuanBalik {
  id: Id; usaha_id: Id; usaha: string; tagihan_id: Id; nomor: string; judul: string; total: Rupiah; alasan: AlasanBalik; cerita: string; tujuan: 'rekening' | 'saldo'; status: StatusBalik; /** Dimulai tim, bukan pelanggan. */ oleh_tim: boolean;
  dibuat: Waktu; /** Janji ke pelanggan. */ batas: Waktu; telat: boolean; /** Siapa yang lagi ngecek. */ pegang: string | null; jumlah: Rupiah | null; /** Biaya nyata dari pemasok yang dipotong. */ potongan: Rupiah; /** Yang dibeli tetap jalan. */ biarkan: boolean; jawaban: string;
  diputus: { waktu: Waktu; oleh: string } | null; kedua: string | null; /** Aku yang menyetujui. */ olehku: boolean; /** Disetujui sendirian karena nggak ada orang lain. */ sendiri: boolean;
  balik_id: Id | null; cara: string; bukti: string; dikirim: Waktu | null; /** Rekening yang nomornya udah dibuka buat dikirimi. Kosong berarti belum. */ dibuka_ke: string; gagal: Waktu | null; /** Minta dicek ulang. */ ulang: boolean; catatan_ulang: string;
  rekening: { bank: string; akhir: string; siap: boolean; siap_pada: Waktu } | null; versi: number;
}
export type HasilUsulan = 'layak' | 'cek' | 'tidak';
export interface BukaBalik {
  pengajuan: PengajuanBalik; /** `jumlah` nol berarti tim yang menentukan. */ usulan: { hasil: HasilUsulan; jumlah: Rupiah; paling_banyak: Rupiah };
  /** `cocok` kosong berarti cuma keterangan. */
  fakta: { nama: string; isi: string; cocok: boolean | null }[]; ada_orang_lain: boolean; batas_dua_orang: Rupiah;
  ringkasan: RingkasanBalik | null; /** Tombolnya ada gunanya ditekan. */ bisa_ringkas: boolean;
}
/** Ringkasan AI. Cuma bantuan baca, yang memutuskan tetap orang. `basi`: faktanya udah berubah sesudah diringkas. */
export interface RingkasanBalik { ringkas: string; mendukung: string[]; perlu_dicek: string[]; tanya: string[]; saran: HasilUsulan; dibuat: Waktu; basi: boolean }
export interface PutusanBalik { apa: 'setuju' | 'tolak' | 'kembali'; jumlah?: Rupiah; potongan?: Rupiah; alasan: string; /** Yang dibeli ikut ditarik. */ cabut?: boolean; versi: number }
export interface RekeningTerbuka { bank: string; nomor: string; pemilik: string; jumlah: Rupiah }
export interface Pencairan {
  id: Id; usaha_id: Id; usaha: string; jumlah: Rupiah; status: 'diminta' | 'disetujui' | 'dikirim' | 'ditolak' | 'gagal' | 'dibatalin'; bank: string; akhir: string; dibuat: Waktu; diputus: { waktu: Waktu; oleh: string } | null; dikirim: { waktu: Waktu; oleh: string } | null; cara: string; bukti: string; jawaban: string; sendiri: boolean; olehku: boolean; versi: number;
}
export interface DaftarPencairan { daftar: Pencairan[]; /** Uang pelanggan yang masih di kami. Ini utang, bukan untung. */ total_saldo: Rupiah; /** Diperingatkan kalau totalnya lewat ini. */ awas: Rupiah; nyala: boolean }

export interface Tulisan { id: string; halaman: string; nama: string; nilai: string; maks: number }
/** Bahan jawaban AI yang ditulis tim. `kata`: cara lain orang nanyain, dipisah koma. `apa_adanya`: dikirim persis, nggak ditulis ulang AI. */
export interface BahanAdmin { id: string; kelompok: string; judul: string; kata: string; isi: string; apa_adanya: boolean }
/** Semua yang dibaca AI, termasuk yang diambil sendiri dari menu lain. `ubah_di`: tempat ngubahnya. */
export interface BahanDipakai { kode: string; kelompok: string; judul: string; isi: string; apa_adanya: boolean; ubah_di: string }
export interface KeadaanBahan { siap: boolean; bahan: BahanDipakai[] }
/** jawab: dari bahan. tim: nggak ada bahannya, jadi diterusin ke orang. */
export interface JawabanAi { hasil: 'jawab' | 'sapa' | 'luar' | 'tim'; teks: string; /** Kosong kalau nggak dari bahan. */ bahan: BahanDipakai[]; apa_adanya: boolean; ms: number }
export interface TanyaAdmin { id: string; halaman: string; kelompok: string; tanya: string; jawab: string }
/** Gambar yang muncul di depan situs atau dashboard. `selesai` kosong berarti tampil sampai dimatikan. */
export interface PosterAdmin { id: string; nama: string; gambar: Id; /** Isi gambarnya, buat pembaca layar. */ teks: string; tampil: 'situs' | 'dashboard' | 'dua'; tautan: string; mulai: string; selesai: string; nyala: boolean }
export interface Pengumuman { id: Id; judul: string; isi: string; nada: 'biasa' | 'penting'; untuk: string[]; mulai: string; selesai: string; nyala: boolean }
export interface PesanOtomatis { id: string; nama: string; lewat: 'email' | 'wa'; subjek: string; isi: string; wajib: string[]; nyala: boolean }

export interface Setelan { id: string; kelompok: string; nama: string; keterangan: string; jenis: 'saklar' | 'angka' | 'teks' | 'pilih'; nilai: string; awal: string; min?: number; maks?: number; akhiran?: string; opsi?: { nilai: string; teks: string }[]; sensitif?: boolean }
export interface Sambungan { id: string; nama: string; guna: string; calon: string[]; cadangan: string; penyedia: string; status: 'mati' | 'uji' | 'nyala'; /** Kuncinya sendiri tidak pernah dikirim ke layar. */ kunci_diganti: Waktu | null }
export interface Insiden { id: Id; judul: string; tingkat: 'ringan' | 'sedang' | 'berat'; status: 'dicek' | 'diperbaiki' | 'selesai'; mulai: Waktu; selesai: Waktu | null; kabar: { waktu: Waktu; oleh: string; isi: string }[] }

export interface IsiKoleksi {
  usaha: UsahaAdmin; khusus: ModulKhusus; fitur_paket: FiturPaketAdmin; profil: ProfilUsaha; tiket: Tiket; pengajuan: Pengajuan; kategori: KategoriAdmin; jenis: JenisAdmin; pola: PolaAdmin; modul: ModulAdmin;
  paket: PaketAdmin; tambahan: TambahanAdmin; punya: PunyaTambahan; kuota: BukuKuota; perangkat: PerangkatAdmin; set: SetPerangkat; pesanan: PesananPerangkat; promo: Promo; tagihan: TagihanAdmin; tulisan: Tulisan; tanya: TanyaAdmin; bahan: BahanAdmin; poster: PosterAdmin; pengumuman: Pengumuman; pesan: PesanOtomatis;
  sistem: Setelan; sambungan: Sambungan; insiden: Insiden; peran: PeranTim; anggota: Anggota;
}
export type Koleksi = keyof IsiKoleksi;

/** Cuma bisa ditambah. Tidak ada fungsi untuk mengubah atau menghapusnya. */
export interface Catatan { id: Id; waktu: Waktu; oleh: string; menu: MenuAdmin; koleksi: Koleksi | null; item: string | null; aksi: 'tambah' | 'ubah' | 'hapus' | 'balik' | 'buka' | 'masuk'; teks: string; alasan: string; sebelum: unknown; sesudah: unknown; bisa_balik: boolean }
export interface Antrean { id: Id; koleksi: Koleksi; item: string; isi: unknown; teks: string; oleh: string; oleh_id: Id; dibuat: Waktu; mulai: Waktu | null; menunggu: 'waktu' | 'setuju'; /** Harga naik yang udah diumumkan ke pemakainya. */ diumumkan?: Waktu }
export interface SesiAdmin { anggota: Anggota; peran: PeranTim; terkunci: boolean; kunci_menit: number }
export interface OpsiSimpan { alasan?: string; /** Baru berlaku pada waktu ini. */ mulai?: string | null }
export interface HasilSimpan<T> { item: T; catatan: Id | null; antre: 'waktu' | 'setuju' | null }
export type KirimTagihan = { usaha_id: Id; jatuh_tempo: string; promo: string } & ({ jenis: 'paket'; paket: string; siklus: Siklus } | { jenis: 'khusus'; khusus: Id } | { jenis: 'tambahan'; tambahan: string; cabang?: Id[]; jumlah?: number; punya?: Id | null } | { jenis: 'lain'; nama: string; jumlah: string });
export interface BerandaAdmin { hitung: Record<StatusUsaha, number>; langganan_bulan_ini: Rupiah; belum_dibayar: Rupiah; perlu: { id: string; teks: string; ket: string; penting: boolean; tautan: string }[]; terbaru: Catatan[] }

export type JenisUang = 'paket' | 'khusus' | 'tambahan' | 'perangkat' | 'lain';
export interface Pendapatan {
  /** Dari pelanggan aktif yang bayar. Paket 6 dan 12 bulan dibagi per bulan. */
  berulang: { paket: Rupiah; tambahan: Rupiah }; bulan: { bulan: string; uang: Record<JenisUang, Rupiah> }[]; per_paket: { nama: string; usaha: number; berulang: Rupiah }[];
  pelanggan_bayar: number; mau_habis: number; lewat: number; belum_dibayar: Rupiah; kuota_sisa: { nama: string; saldo: number }[]; tiket_30_hari: number; cabang: number; /** Uang pelanggan yang masih di Saldo. */ saldo?: Rupiah; /** Uang Paket Khusus yang modulnya belum jalan. */ titipan?: Rupiah;
}

export type SumberUang = 'paket' | 'khusus' | 'bulan' | 'kredit' | 'sekali' | 'jasa' | 'perangkat' | 'lain';
/** `tanpa_modal`: omset yang modalnya belum diisi. Nggak ikut dihitung di untung dan persennya. */
export interface HitungUntung { omset: Rupiah; tanpa_modal: Rupiah; modal: Rupiah; untung: Rupiah; persen: number | null }
export interface HargaUntung { nama: string; /** Berapa kali modalnya kepakai, misalnya 6 buat paket 6 bulan. */ kali: number; jual: Rupiah; modal: Rupiah | null; untung: Rupiah | null; persen: number | null }
export interface BarangUntung {
  sumber: SumberUang; jenis: JenisUang | 'set'; id: string; nama: string; per: string; usaha_id: Id | null; dijual: boolean;
  /** Modal yang berlaku sekarang. Kosong berarti belum diisi. */
  modal: Rupiah | null; /** Modalnya jumlah isi setnya, jadi nggak diisi sendiri. */ dihitung: boolean; sejak: Waktu | null; oleh: string; catatan: string;
  /** Modalnya masih angka bawaan, belum diisi tim. */ perkiraan: boolean; /** Harga paling murah supaya nggak rugi. */ aman: Rupiah | null;
  /** Untung sekali jual, dari harga yang berlaku sekarang. */
  harga: HargaUntung[]; terjual: number; hasil: HitungUntung;
}
export interface Untung {
  lama: number; total: HitungUntung; /** Untung sesudah dikurangi biaya QRIS yang kita tanggung dan pengeluaran. */ bersih: Rupiah; /** Bagian modal yang masih angka bawaan. */ modal_perkiraan: Rupiah; pengeluaran: { total: Rupiah; kelompok: { jenis: KelompokPengeluaran; jumlah: Rupiah }[] }; sumber: ({ jenis: SumberUang; terjual: number } & HitungUntung)[]; bulan: ({ bulan: string; /** Yang kita tanggung. */ biaya: Rupiah; pengeluaran: Rupiah; bersih: Rupiah } & HitungUntung)[];
  /** Titipan buat kurir, jadi nggak masuk omset. */
  ongkir: Rupiah; /** Potongan penyedia bayar. `ditanggung` bagian yang kita bayar, sisanya dibayar pelanggan di tagihan lama. `perkiraan` bagian `ditanggung` yang dihitung dari tarif. */ biaya: { total: Rupiah; ditanggung: Rupiah; perkiraan: Rupiah; transaksi: number; /** `masuk` ditambah `total` adalah yang dibayar pelanggan. */ per: { nama: string; masuk: Rupiah; total: Rupiah; transaksi: number }[] | null }; barang: BarangUntung[];
}
export interface KirimModal { jenis: string; id: string; modal: Rupiah; catatan: string; /** Modal lama salah ketik, jadi penjualan yang udah lewat ikut dibetulin. */ dari_awal: boolean }

export type KelompokPengeluaran = 'server' | 'gaji' | 'layanan' | 'promosi' | 'pajak' | 'lain';
/** Pengeluaran yang bukan modal satu barang. `kali` dan `total` dihitung sampai hari ini. */
export interface Pengeluaran {
  id: Id; tanggal: string; kelompok: KelompokPengeluaran; nama: string; jumlah: Rupiah; catatan: string; tiap_bulan: boolean; sampai: string | null;
  oleh: string; dicatat: Waktu; dibatalkan: Waktu | null; dibatalkan_oleh: string | null; alasan: string | null; kali: number; total: Rupiah;
}
export type KirimPengeluaran = Pick<Pengeluaran, 'id' | 'tanggal' | 'kelompok' | 'nama' | 'jumlah' | 'catatan' | 'tiap_bulan'>;

/* Artikel di situs. Isinya susunan bagian, bukan HTML, jadi nggak ada kode yang bisa ikut tersimpan. */
export interface TandaTulisan { type: 'bold' | 'italic' | 'underline' | 'strike' | 'link'; attrs?: { href: string } }
export interface BagianArtikel {
  type: 'doc' | 'paragraph' | 'heading' | 'bulletList' | 'orderedList' | 'listItem' | 'blockquote' | 'image' | 'horizontalRule' | 'hardBreak' | 'text';
  /** level buat judul, src berisi id gambar di server. */
  attrs?: { level?: 2 | 3; src?: Id; alt?: string; width?: number; height?: number }; content?: BagianArtikel[]; text?: string; marks?: TandaTulisan[];
}
export type StatusArtikel = 'draf' | 'dicek' | 'terbit';
export interface ArtikelAdmin { id: Id; alamat: string; judul: string; ringkas: string; topik: string; sampul: Id | null; sampul_teks: string; menit: number; status: StatusArtikel; penulis_id: Id; penulis: string; terbit: Waktu | null; dibuat: Waktu; diubah: Waktu; versi: number; terhapus: Waktu | null }
export interface ArtikelLengkap extends ArtikelAdmin { isi: BagianArtikel }
export type KirimArtikel = Pick<ArtikelLengkap, 'alamat' | 'judul' | 'ringkas' | 'topik' | 'sampul' | 'sampul_teks' | 'isi'> & { versi: number };

/* Server, cadangan, dan perawatan. Ukuran dalam byte. */
export interface TitikServer { waktu: Waktu; cpu: number; ram: number; disk: number; permintaan: number; gagal: number; lambat: number }
export interface KeadaanServer {
  waktu: Waktu; nyala_sejak: Waktu; sistem: string; inti: number; cpu: number | null; ram: { pakai: number; total: number } | null; disk: { pakai: number; total: number } | null;
  database: { versi: string; ukuran: number; sambungan: number; batas: number; terbesar: { nama: string; ukuran: number; baris: number }[] };
  program: { nama: string; waktu: Waktu; ram: number; permintaan: number; gagal: number; lambat: number; sambungan: number }[]; riwayat: TitikServer[];
  surat_antre: number; surat_tertua: Waktu | null; cadangan_terakhir: Waktu | null; /** null berarti tempat di luar servernya belum dipasang. `terakhir` itu umur isinya, bukan waktu kirimnya. */ cadangan_luar: { terakhir: Waktu | null; masalah: string } | null;
  /** null berarti foto masih disimpan di database. `macet` itu berkas yang harusnya sudah dihapus di R2. `masalah` cuma diisi kalau sudah lebih dari sejam. */ foto_luar: { menunggu: number; macet: number; masalah: string } | null;
  /** null berarti pengirimnya belum dipasang, jadi kabar cuma ada di dalam aplikasi. */ kabar_hp: { menunggu: number; macet: number; terkirim: number } | null;
  /** Admin Utama dikabari lewat email kalau servernya bermasalah. */ kabar_tim: boolean;
}
export interface Cadangan { id: Id; mulai: Waktu; selesai: Waktu | null; status: 'jalan' | 'jadi' | 'gagal' | 'dihapus'; ukuran: number; baris: number; tabel: number; sidik: string; dicek: Waktu | null; otomatis: boolean; oleh: string; masalah: string; /** Diisi sesudah isinya dibaca lagi dari luar server dan terbukti sama. */ luar: Waktu | null; luar_masalah: string }
export interface Perawatan { id: Id; waktu: Waktu; otomatis: boolean; oleh: string; ms: number; hasil: { nama: string; jumlah: number }[] }
/** Nomor WA buat kode lupa kata sandi. `sampai` diisi kalau WhatsApp bilang kapan batasnya habis. */
export interface KeadaanWa {
  terpasang: boolean; nyala: boolean; sambungan: 'kosong' | 'jalan' | 'putus'; nomor: string | null; sejak: Waktu; berhenti: { sebab: 'diblokir' | 'dibatasi' | 'keluar' | 'berganti' | 'ditolak'; waktu: Waktu; sampai: Waktu | null } | null;
  terpakai: number; jatah: number; balasan_terakhir: Waktu | null; tes_terakhir: Waktu | null; akun_dicek: number; akun_semua: number;
  /** Cadangan waktu WA berhenti. Kalau belum siap, pelanggan cuma bisa diarahkan ke halaman Kontak. */
  email_siap: boolean;
}
/** Nomor WA buat obrolan. AI yang menjawab, dan nomornya selalu beda dari nomor kode. */
export interface KeadaanObrolan extends Omit<KeadaanWa, 'akun_dicek' | 'akun_semua' | 'email_siap'> {
  ai_siap: boolean; belum_terjawab: number; nunggu_tim: number; jam: JamObrolan;
  /** Sekarang masuk jam menjawabnya. */
  jam_jawab: boolean;
}
/** Kapan AI menjawab, jam WIB 0 sampai 23. Mulai sama dengan sampai berarti terus. Di hari libur tim, AI menjawab seharian. */
export interface JamObrolan { mulai: number; sampai: number; libur: 'tidak' | 'minggu' | 'akhir_pekan' }
/** Pertanyaan yang belum terjawab AI, udah disamarkan. `nomor` cuma ada kalau orangnya minta dibalas tim. */
export interface TanyaWa { id: Id; tanya: string; sebab: 'minta_tim' | 'belum_tahu' | 'ai_mati'; nomor: string | null; waktu: Waktu }
export interface SambungWa { gambar: string | null; kode: string | null; detik: number }
export interface CobaWa { nomor: string; pesan: string }
/** Yang dihapus tim. Baru benar-benar hilang kalau Admin Utama membuangnya. */
export interface SampahAdmin { koleksi: Koleksi; id: string; nama: string; waktu: Waktu; oleh: string; bisa_buang: boolean }

export interface TokoTim {
  id: Id; usaha_id: Id; nama_usaha: string; alamat: string; status: 'menunggu' | 'tampil' | 'ditutup'; catatan: string; dikirim: Waktu | null; tampil_sejak: Waktu | null;
  /** Bentuknya sama dengan yang dibuat pemilik: IsiToko di data-tampilan.ts. */
  diajukan: IsiToko | null; tampil: IsiToko | null; laporan: { id: Id; alasan: 'fraud' | 'fake' | 'forbidden' | 'other'; catatan: string; waktu: Waktu; kontak: string | null }[]; versi: number;
}
export interface PutusanToko { putusan: 'setuju' | 'tolak' | 'tutup' | 'buka'; alasan: string; versi: number }
export interface SuratSitus { id: Id; topik: 'umum' | 'modul'; nama: string; balas: string; usaha: string | null; pesan: string; waktu: Waktu; selesai: { waktu: Waktu; oleh: string } | null }
/** `menunggu` orang kedua, `jeda` 24 jam karena timnya sendirian, `siap` berarti kodenya boleh dibuat. Sisanya udah selesai. */
export type KeadaanBantuan = 'menunggu' | 'jeda' | 'siap' | 'lewat' | 'dipakai' | 'ditolak' | 'nggak_disetujui' | 'batal' | 'ganti_nomor' | 'udah_masuk';
export interface BantuanMasuk { keadaan: KeadaanBantuan; alasan: string; oleh: string; punyaku: boolean; diminta: Waktu; siap: Waktu | null; sampai: Waktu; disetujui: string | null; kode_sampai: Waktu | null; selesai: Waktu | null }
export interface KodeBantuan { kode: string; sampai: Waktu }
export interface LayananAdmin {
  /** Jawaban gagalnya selalu sama, supaya orang luar tidak tahu email mana yang terdaftar. */
  masuk(email: string, kataSandi: string): Promise<Hasil<null>>;
  kodeMasuk(kode: string): Promise<Hasil<SesiAdmin>>;
  /** Kode autentikator baru, berlaku beberapa menit untuk semua tindakan sensitif. */
  kodeBaru(kode: string): Promise<Hasil<SesiAdmin>>;
  sesi(): Promise<Hasil<SesiAdmin>>;
  /** Dipanggil saat ada gerakan di layar, supaya tidak terkunci waktu masih dipakai. */
  sentuh(): Promise<Hasil<null>>;
  keluar(): Promise<Hasil<null>>;
  /** Tautan sekali pakai buat menyiapkan sandi dan autentikator. Berlaku tiga hari, dan yang lama langsung mati. */
  undang(anggotaId: Id): Promise<Hasil<{ kode: string }>>;
  bukaUndangan(kode: string): Promise<Hasil<{ nama: string; email: string; kunci: string; alamat: string }>>;
  siapkanAkun(kode: string, kataSandi: string, angka: string): Promise<Hasil<{ cadangan: string[] }>>;
  beranda(): Promise<Hasil<BerandaAdmin>>;
  semua<K extends Koleksi>(koleksi: K): Promise<Hasil<IsiKoleksi[K][]>>;
  simpan<K extends Koleksi>(koleksi: K, id: string | null, isi: Partial<IsiKoleksi[K]>, opsi?: OpsiSimpan): Promise<Hasil<HasilSimpan<IsiKoleksi[K]>>>;
  hapus(koleksi: Koleksi, id: string, alasan?: string): Promise<Hasil<{ catatan: Id }>>;
  kembalikan(catatanId: Id, paksa?: boolean): Promise<Hasil<null>>;
  catatan(): Promise<Hasil<Catatan[]>>;
  antrean(): Promise<Hasil<Antrean[]>>;
  putuskan(antreanId: Id, setuju: boolean): Promise<Hasil<null>>;
  sampah(): Promise<Hasil<SampahAdmin[]>>;
  pulihkan(koleksi: Koleksi, id: string): Promise<Hasil<null>>;
  buang(koleksi: Koleksi, id: string): Promise<Hasil<null>>;
  daftarUsaha(): Promise<Hasil<BarisUsaha[]>>;
  buatUsaha(isi: Omit<ProfilUsaha, 'id'> & { paket: string }): Promise<Hasil<BarisUsaha>>;
  /** Tanpa menunggu pembayaran. Yang lewat jatah ditolak supaya tidak ada cabang atau karyawan yang mendadak mati. */
  pindahPaket(usahaId: Id, paket: string, siklus: Siklus, alasan: string): Promise<Hasil<BarisUsaha>>;
  perpanjang(usahaId: Id, hari: number, alasan: string): Promise<Hasil<BarisUsaha>>;
  hentikan(usahaId: Id, alasan: string): Promise<Hasil<BarisUsaha>>;
  lanjutkan(usahaId: Id): Promise<Hasil<BarisUsaha>>;
  hapusUsaha(usahaId: Id, alasan: string): Promise<Hasil<BarisUsaha>>;
  pulihkanUsaha(usahaId: Id): Promise<Hasil<BarisUsaha>>;
  bantuAkun(usahaId: Id, apa: 'keluarkan'): Promise<Hasil<null>>;
  /** Pemilik lupa kata sandi dan nggak bisa lewat WA atau email. Timnya nggak pernah lihat kata sandinya. */
  bantuanMasuk(usahaId: Id): Promise<Hasil<BantuanMasuk | null>>;
  mintaBantuanMasuk(usahaId: Id, alasan: string): Promise<Hasil<BantuanMasuk>>;
  /** Setujui, tolak, atau batalin punya sendiri. */
  putuskanBantuanMasuk(usahaId: Id, setuju: boolean): Promise<Hasil<BantuanMasuk>>;
  /** Cuma tampil sekali. Bikin baru berarti yang lama mati. */
  kodeBantuanMasuk(usahaId: Id): Promise<Hasil<KodeBantuan>>;
  terbitkan(isi: KirimTagihan): Promise<Hasil<TagihanAdmin>>;
  lunasi(tagihanId: Id, cara: string): Promise<Hasil<TagihanAdmin>>;
  /** Tanya status terakhirnya ke penyedia bayar, buat yang kabarnya nggak sampai atau ditahan. */
  cekBayar(tagihanId: Id): Promise<Hasil<TagihanAdmin>>;
  /** Buat uang yang udah masuk tapi ditahan. Dihitung ulang, lalu dipasang kalau udah cocok. */
  pasangUlang(tagihanId: Id): Promise<Hasil<TagihanAdmin>>;
  /** Pindahin modul khusus ke langkah berikutnya. `jalan` cuma lewat pembayaran. */
  majukanKhusus(khususId: Id, ke: 'ditawarkan' | 'menunggu' | 'dibuat' | 'dicoba' | 'siap' | 'ditolak' | 'gagal', alasan?: string): Promise<Hasil<ModulKhusus>>;
  kerjakanKhusus(khususId: Id, isi: KemajuanKhusus): Promise<Hasil<ModulKhusus>>;
  /** `cabut`: yang didapat dari tagihan ini ikut ditarik. `jumlah` kosong berarti balikin semua sisanya. */
  batalkanTagihan(tagihanId: Id, alasan: string, cabut?: boolean, jumlah?: Rupiah): Promise<Hasil<TagihanAdmin>>;
  /** Uangnya udah beneran dikirim. Nomor buktinya ikut dilihat pelanggan. */
  kirimUangBalik(balikId: Id, cara: string, bukti: string): Promise<Hasil<TagihanAdmin>>;
  /** Kirimannya gagal atau salah rekening, jadi harus dikirim lagi. */
  ulangUangBalik(balikId: Id): Promise<Hasil<TagihanAdmin>>;
  batalUangBalik(balikId: Id): Promise<Hasil<TagihanAdmin>>;
  daftarUangBalik(): Promise<Hasil<PengajuanBalik[]>>;
  bukaUangBalik(pengajuanId: Id): Promise<Hasil<BukaBalik>>;
  ambilUangBalik(pengajuanId: Id, versi: number): Promise<Hasil<PengajuanBalik>>;
  ringkasUangBalik(pengajuanId: Id): Promise<Hasil<BukaBalik>>;
  putuskanUangBalik(pengajuanId: Id, isi: PutusanBalik): Promise<Hasil<PengajuanBalik>>;
  /** Nomor lengkapnya cuma dibuka buat mengirim, dan tercatat siapa yang buka. Bisa id pengajuan atau pencairan. */
  bukaRekening(id: Id): Promise<Hasil<RekeningTerbuka>>;
  /** Pesan dari formulir situs. Isinya ditulis orang luar, jadi cuma ditampilkan sebagai teks. */
  daftarSurat(): Promise<Hasil<SuratSitus[]>>;
  tandaiSurat(suratId: Id, selesai: boolean): Promise<Hasil<SuratSitus>>;
  /** Toko online yang nunggu dicek, lagi tampil, atau ditutup tim. */
  daftarToko(): Promise<Hasil<TokoTim[]>>;
  /** Barang yang dipajang, seperti yang dilihat pembeli. */
  barangToko(tokoId: Id): Promise<Hasil<BarangTampil[]>>;
  fotoToko(tokoId: Id, fotoId: Id): Promise<Hasil<{ jpeg: string }>>;
  putuskanToko(tokoId: Id, isi: PutusanToko): Promise<Hasil<TokoTim | null>>;
  cekLaporanToko(tokoId: Id): Promise<Hasil<null>>;
  daftarPencairan(): Promise<Hasil<DaftarPencairan>>;
  putuskanPencairan(pencairanId: Id, isi: { setuju: boolean; alasan: string; versi: number }): Promise<Hasil<Pencairan>>;
  kirimPencairan(pencairanId: Id, isi: { cara: string; bukti: string; versi: number }): Promise<Hasil<Pencairan>>;
  gagalPencairan(pencairanId: Id, alasan: string, versi: number): Promise<Hasil<Pencairan>>;
  pantauTambahan(): Promise<Hasil<PantauTambahan>>;
  /** Kasih gratis tanpa tagihan. `hari` kosong buat yang nggak ada habisnya. */
  pasangTambahan(usahaId: Id, isi: { tambahan: string; cabang: Id[]; jumlah: number; hari: number | null; alasan: string }): Promise<Hasil<null>>;
  aturPunya(punyaId: Id, apa: 'tahan' | 'lanjut' | 'lepas' | 'tambah_hari', isi: { alasan: string; hari?: number }): Promise<Hasil<PunyaTambahan>>;
  /** Jumlah minus buat mengurangi. Saldonya nggak bisa kurang dari nol. */
  koreksiKuota(usahaId: Id, tambahan: string, jumlah: number, alasan: string): Promise<Hasil<null>>;
  /** Jenis usaha yang ditawari fitur ini. Tiap jenis paling banyak tiga tawaran. */
  aturSaran(tambahan: string, jenis: string[]): Promise<Hasil<null>>;
  /** Kasih ongkir buat pesanan pelanggan. Tagihannya langsung jadi. */
  /** Langkah tim di sesi Bantuan atur usaha. */
  aturSesi(sesiId: Id, isi: AturSesi): Promise<Hasil<Tiket>>;
  hargaiPesanan(pesananId: Id, isi: { ongkir: Rupiah; jatuh_tempo: string; perkiraan: string; yakin?: boolean }): Promise<Hasil<PesananPerangkat>>;
  tolakPesanan(pesananId: Id, alasan: string): Promise<Hasil<PesananPerangkat>>;
  bikinPesanan(isi: KirimPesanan): Promise<Hasil<PesananPerangkat>>;
  /** Pindah satu langkah. Sesudah dibayar pilih `ke`: dibeli ke pemasok, atau disiapkan kalau barangnya udah ada. Nomor seri diisi saat disiapkan, kurir dan resi saat dikirim. */
  majukanPesanan(pesananId: Id, isi: Partial<BeliAlat> & { ke?: 'dibeli' | 'disiapkan'; lacak?: string; seri?: { perangkat: string; nomor: string }[]; kurir?: string; resi?: string; ket?: string }): Promise<Hasil<PesananPerangkat>>;
  betulinBeli(pesananId: Id, isi: BeliAlat): Promise<Hasil<PesananPerangkat>>;
  centangUji(pesananId: Id, urutan: number, beres: boolean): Promise<Hasil<PesananPerangkat>>;
  klaimGaransi(pesananId: Id, isi: { jenis?: KlaimGaransi['jenis']; rusaknya?: KlaimGaransi['rusaknya']; perangkat: string; seri: string; masalah: string }): Promise<Hasil<PesananPerangkat>>;
  jawabKlaim(pesananId: Id, klaimId: Id, isi: { status: KlaimGaransi['status']; jawaban: string; seri_baru: string; kurir_pulang?: string; resi_pulang?: string }): Promise<Hasil<PesananPerangkat>>;
  pendapatan(): Promise<Hasil<Pendapatan>>;
  /** Omset, modal, dan untung per sumber. `lama` dalam bulan: 1, 3, 6, atau 12. */
  untung(lama: number): Promise<Hasil<Untung>>;
  aturModal(isi: KirimModal): Promise<Hasil<null>>;
  daftarPengeluaran(): Promise<Hasil<Pengeluaran[]>>;
  /** `id` dibuat layar, jadi tombol yang kepencet dua kali cuma mencatat satu. */
  catatPengeluaran(isi: KirimPengeluaran): Promise<Hasil<null>>;
  hentikanPengeluaran(pengeluaranId: Id): Promise<Hasil<null>>;
  /** Buat yang salah catat. */
  batalkanPengeluaran(pengeluaranId: Id, alasan: string): Promise<Hasil<null>>;
  /** Pindahnya lewat simpan pengaturan `bayar_lewat`. */
  caraBayar(): Promise<Hasil<CaraBayar[]>>;
  daftarArtikel(): Promise<Hasil<ArtikelAdmin[]>>;
  bukaArtikel(artikelId: Id): Promise<Hasil<ArtikelLengkap>>;
  simpanArtikel(artikelId: Id | null, isi: KirimArtikel): Promise<Hasil<ArtikelLengkap>>;
  /** kirim: minta dicek. tarik: balik jadi draf dan hilang dari situs. */
  aturArtikel(artikelId: Id, apa: 'kirim' | 'terbit' | 'tarik' | 'hapus' | 'pulihkan' | 'buang'): Promise<Hasil<null>>;
  unggahPoster(jpeg: string): Promise<Hasil<{ id: Id; lebar: number; tinggi: number }>>;
  unggahGambar(jpeg: string): Promise<Hasil<{ id: Id; lebar: number; tinggi: number }>>;
  keadaanServer(): Promise<Hasil<KeadaanServer>>;
  daftarCadangan(): Promise<Hasil<Cadangan[]>>;
  buatCadangan(): Promise<Hasil<Cadangan>>;
  /** Dibuka dan dibaca ulang seluruhnya, supaya ketahuan bisa dipakai. */
  cekCadangan(cadanganId: Id): Promise<Hasil<Cadangan>>;
  daftarPerawatan(): Promise<Hasil<Perawatan[]>>;
  rawatSekarang(): Promise<Hasil<Perawatan>>;
  keadaanWa(): Promise<Hasil<KeadaanWa>>;
  /** Kosong berarti lewat QR. Diisi berarti minta kode buat diketik di HP nomor itu. */
  sambungkanWa(nomor: string): Promise<Hasil<SambungWa>>;
  lepasWa(): Promise<Hasil<null>>;
  nyalakanWa(ya: boolean): Promise<Hasil<null>>;
  cobaWa(): Promise<Hasil<CobaWa>>;
  /** Lima yang ini sama dengan nomor kode, tapi buat nomor obrolan. */
  keadaanObrolan(): Promise<Hasil<KeadaanObrolan>>;
  sambungkanObrolan(nomor: string): Promise<Hasil<SambungWa>>;
  lepasObrolan(): Promise<Hasil<null>>;
  nyalakanObrolan(ya: boolean): Promise<Hasil<null>>;
  cobaObrolan(): Promise<Hasil<CobaWa>>;
  /** `terus` mengabaikan jamnya. */
  aturJamObrolan(terus: boolean, jam: JamObrolan): Promise<Hasil<null>>;
  daftarTanyaWa(): Promise<Hasil<TanyaWa[]>>;
  /** Nomornya langsung dibuang begitu diberesin. */
  beresTanyaWa(tanyaId: Id): Promise<Hasil<null>>;
  bahanAi(): Promise<Hasil<KeadaanBahan>>;
  /** Mencoba jawaban AI tanpa mengirim WA. Pertanyaannya nggak disimpan. */
  cobaAi(pertanyaan: string): Promise<Hasil<JawabanAi>>;
  catatUnduh(apa: string): Promise<Hasil<null>>;
  /** Data satu usaha, langsung tanpa persetujuan pelanggan. Perlu izin khusus dan kode, dan semuanya tercatat. */
  data(usahaId: Id): Layanan;
}
