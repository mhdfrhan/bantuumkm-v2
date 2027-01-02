// Bentuk data sementara untuk tampilan. Diganti tipe hasil OpenAPI saat kontrak server siap.
// Uang dan jumlah desimal memakai teks supaya tidak kehilangan ketelitian (docs/blueprint-v2/docs/07-api.md).

export type Id = string; // UUID
export type Rupiah = string; // "1240000"
export type Desimal = string; // "0.250"
export type Waktu = string; // ISO 8601 dengan zona

export type KunciPeran = 'pemilik' | 'manajer' | 'kasir' | 'pemesan' | 'stok' | 'keuangan' | 'pelaksana';
export type Hak = 'kelola' | 'buat' | 'lihat' | 'sendiri';
export type TingkatGudang = 'tanpa_stok' | 'stok_di_tempat';
export type Tahap = 'P1' | 'P2' | 'P3' | 'P4';

// Peta usaha: contracts/peta-usaha.json
export interface Peran { kunci: KunciPeran; nama: string; keterangan: string; baru: boolean }
export interface Modul {
  kunci: string; nama: string; kelompok: string; tahap: Tahap; guna: string;
  /** false berarti cuma fitur di dalam halaman lain: tidak jadi menu dan tidak punya hak sendiri. */
  halaman: boolean;
  fitur: string[]; layar: string[]; butuh: string[]; catatan: string | null;
  /** Kolom tambahan di formulir kasir atau papan kerja saat fitur ini aktif. */
  isian: { label: string; contoh: string; jenis: JenisIsian; di: ('kasir' | 'papan')[] } | null;
  /** Hanya untuk papan yang alurnya bukan milik satu pola. */
  alur?: string[];
  hak: Partial<Record<KunciPeran, Hak | null>>;
}
export type JenisIsian = 'teks' | 'angka' | 'tanggal' | 'uang' | 'nomor';
export interface Pola {
  kunci: string; nama: string; tahap: Tahap;
  /** Modul yang memakai `alur` sebagai papan tahap. */
  papan: string | null; alur: string[]; modul: string[];
  /** `tahap` menyaring papan, jadi dua menu bisa menunjuk modul yang sama. */
  menu_utama: { label: string; modul: string; tahap?: string[] }[];
  tanya: { modul: string; teks: string }[];
  jabatan: { nama: string; peran: KunciPeran }[];
}
export interface Subkategori {
  kunci: string; nama: string; pola: string; tahap: Tahap; gudang: TingkatGudang;
  khas: string; harga_per: string; kemampuan: string[]; disarankan: string[];
  modul_tambahan: string[]; modul_opsional: string[]; kata_kunci: string[]; perhatian: string | null;
}
export interface Kategori { kunci: string; nama: string; keterangan: string; subkategori: Subkategori[] }
/** Add-on dari docs/blueprint-v2/data/addons.json. Harga, isi, dan batasnya bisa diganti dari admin. */
export interface FiturTambahan { kunci: string; nama: string; tagihan: 'bulan' | 'kredit' | 'sekali' | 'jasa'; harga: Rupiah; per: string; butuh: string; guna: string }
export interface PetaUsaha {
  versi: number; tanggal: string; sumber: string; peran: Peran[]; modul_inti: string[]; /** Buat semua jenis usaha, tapi mati sampai pemilik menyalakannya. */ modul_pilihan: string[]; modul: Modul[];
  pola: Pola[]; kategori: Kategori[]; tambahan: FiturTambahan[]; contoh_cerita: { cerita: string; subkategori: string | null }[];
}

// Pendaftaran
export interface IsianUsaha {
  nama_usaha: string | null; subkategori: string | null; modul_tambahan: string[];
  /** Alur usaha yang dipilih, yang pertama jadi alur utama. Daftarnya di packages/data/src/alur.ts. */ alur?: string[];
  kota: string | null; jumlah_cabang: number | null; jumlah_karyawan: number | null;
}
export interface GiliranCerita { sesi: Id | null; pesan: string; isian: IsianUsaha }
export type JawabanAi =
  | { status: 'tanya'; sesi: Id; pertanyaan: { teks: string; pilihan: string[] }; isian: IsianUsaha; kandidat: string[] }
  | { status: 'cukup'; sesi: Id; isian: IsianUsaha; kandidat: string[] }
  | { status: 'tidak_cocok'; sesi: Id; isian: IsianUsaha; kandidat: string[] };
export interface PengajuanKategori {
  id: Id; cerita: string; nama_usulan: string; pola_sementara: string;
  status: 'dikirim' | 'ditinjau' | 'perlu_info' | 'selesai' | 'ditolak'; catatan_admin: string | null; dibuat: Waktu;
}
// Kata sandi hanya lewat, tidak pernah disimpan atau dicatat oleh tampilan.
export interface KirimDaftar {
  usaha: IsianUsaha; pengajuan: Pick<PengajuanKategori, 'cerita' | 'nama_usulan' | 'pola_sementara'> | null;
  nama: string; nomor_wa: string; email: string | null; kata_sandi: string; setuju_syarat: true; /** Zona waktu di perangkat pendaftar, misalnya Asia/Makassar. */ zona_waktu?: string;
}

// Peran milik satu usaha. Tujuh peran di peta cuma titik awal (docs/project/ARAHAN_PEMILIK.md).
export type IzinKhusus = 'uang' | 'modal' | 'unduh' | 'harga';
export interface PeranUsaha { id: string; nama: string; keterangan: string; bawaan: boolean; hak: Record<string, Hak>; khusus: IzinKhusus[]; /** Persen diskon paling besar tanpa minta persetujuan. */ batas_diskon?: number }
export type IsiPeran = Pick<PeranUsaha, 'nama' | 'keterangan' | 'hak' | 'khusus' | 'batas_diskon'>;

// Akun dan ruang usaha
export interface Pengguna { id: Id; nama: string; nomor_wa: string; /** Nomornya baru bisa dipakai buat lupa sandi setelah dicek. */ nomor_dicek: boolean; email: string | null; /** Email baru bisa dipakai buat lupa sandi setelah dicek. */ email_dicek?: boolean }
export interface Cabang { /** Lagi diistirahatkan. */ istirahat?: boolean; id: Id; bisnis_id: Id; nama: string; jenis: 'cabang' | 'gudang'; zona_waktu: string; jam?: { buka: string; tutup: string } | null; perangkat?: Perangkat[] }
/** Perangkat kasir yang dicatat pemilik. `printer` adalah lebar kertasnya dalam milimeter. */
export interface Perangkat { id: Id; nama: string; printer: '58' | '80' | null; dicatat: Waktu }
/** Selain biasa butuh fitur tambahan Desain nota premium. */
export type GayaNota = 'biasa' | 'lembut' | 'tebal' | 'rapi' | 'bingkai';
export type BentukNota = 'halus' | 'gerigi';
/** Hiasan nota, ikut Desain nota premium. Akun ditulis tanpa @, web tanpa https. */
export interface HiasNota { tagline: string; instagram: string; tiktok: string; facebook: string; web: string; bentuk: BentukNota }
/** `logo` cuma sidiknya, gambarnya diambil lewat logoUsaha. Waktu menyimpan, gaya dan hias yang kosong nggak disentuh. */
export interface IsiNota { alamat: string; telepon: string; penutup: string; gaya?: GayaNota; hias?: HiasNota; logo?: string }
/** Lantai, teras, atau ruangan. Namanya boleh kosong kalau cuma satu. Satu nomor cuma ada di satu area. */
export interface AreaMeja { nama: string; meja: number[] }
export interface Bisnis { /** Alur usaha, yang pertama jadi alur utama. */ alur?: string[]; /** Cabang yang alurnya beda sendiri. */ alur_cabang?: Record<Id, string[]>; /** Toleransi telat dalam menit, dan sejak kapan absensinya nyala. */ absensi?: { toleransi: number; sejak: string; wajib_foto?: boolean }; /** Area dan nomor meja tiap cabang, untuk usaha makan di tempat. Kuncinya id cabang. */ area_meja?: Record<Id, AreaMeja[]>; id: Id; ruang_id: Id; nama: string; subkategori: string; pola: string; nota: IsiNota; cabang: Cabang[];
  /** `asal` untuk aplikasi pesan antar: harganya selalu dipakai, bukan dicari yang termurah. */
  kelompok_harga?: KelompokHarga[];
  /** Jarak antar janji dalam menit, buat beres-beres dulu. */
  jeda?: number;
  /** Selisih di atas harga toko buat siapa. Dari awal semuanya milik usaha. */
  sales?: { cara: 'usaha' | 'sales' | 'bagi'; persen: number };
  kelas?: Kelas[]; jam_ramai?: JamRamai[];
  /** Wadah yang dititip ke pelanggan, dengan jaminan per buahnya. */
  wadah?: { nama: string; jaminan: Rupiah }[];
  poin?: AturanPoin;
  /** Biaya layanan, pajak, ongkir, dan pembulatan di nota. Kosong berarti nggak ada tambahannya. */ biaya?: AturanNota }
/** Tiap `belanja` rupiah dapat `poin`, dan satu poin bernilai `nilai` rupiah. `bulan` nol berarti nggak pernah hangus. */
export interface AturanPoin { belanja: number; poin: number; nilai: number; minimal: number; bulan: number }
export interface PoinDipegang { poin: number; nilai: Rupiah }
export interface GerakPoin { id: Id; waktu: Waktu; jenis: 'dapat' | 'tarik' | 'pakai' | 'balik' | 'hangus'; poin: number; nomor: string | null }
/** Aturan komisi. Yang kosong berarti semua orang atau semua barang. `nilai` persen ditulis "2.5", rupiah dihitung tiap satuan. */
export interface AturanKomisi { id: Id; dari: 'kerjaan' | 'jualan'; karyawan_id: Id | null; karyawan: string | null; barang_id: Id | null; barang: string | null; /** Cabang barangnya. */ cabang_id: Id | null; jenis: 'persen' | 'rupiah'; nilai: string }
export type IsiAturanKomisi = Pick<AturanKomisi, 'dari' | 'karyawan_id' | 'barang_id' | 'jenis' | 'nilai'>;
/** `sisa` belum dibayar. Minus kalau komisinya telanjur dibayar lalu notanya dibalikin. */
export interface OrangKomisi { id: Id; nama: string; sisa: Rupiah; /** Masih kerja di cabang ini. */ kerja: boolean; aku: boolean; dibayar: Waktu | null; dicek: { waktu: Waktu; oleh: string; /** Salah berarti angkanya udah berubah sesudah dicek. */ cocok: boolean } | null }
export interface KomisiCabang { orang: OrangKomisi[]; /** Kerjaan beres yang belum ada orangnya. */ belum_ada: { id: Id; nomor: string; judul: string; total: Rupiah; selesai: Waktu }[]; /** Fiturnya udah mati, tinggal nyelesain sisanya. */ berhenti: boolean }
export interface GerakKomisi { id: Id; waktu: Waktu; jenis: 'dapat' | 'tarik' | 'bayar' | 'batal'; jumlah: Rupiah; nomor: string | null; judul: string | null; /** Terisi kalau dari kerjaan, jadi bisa dibagi. */ kerjaan_id: Id | null; cara: CaraBayar | null }
export interface KerjaanKomisi { id: Id; nomor: string; judul: string; total: Rupiah; versi: number; orang: { karyawan_id: Id; nama: string; persen: number; jumlah: Rupiah }[] }
/** Kelas berjadwal tetap. Satu kursi untuk satu peserta yang paketnya masih jalan. */
export interface Kelas { id: Id; cabang_id: Id; nama: string; kapasitas: number; pengajar: string | null; hari: number[]; mulai: string; selesai: string }
/** Tambahan harga di jam tertentu. Hari 0 adalah Minggu. */
export interface JamRamai { hari: number[]; mulai: string; selesai: string; jenis: Potongan['jenis']; nilai: string }
/** Satu kali tukar, pinjam, atau balik wadah. `jaminan` plus berarti uang diterima, minus berarti dikembalikan. */
export interface GerakWadah { id: Id; waktu: Waktu; oleh: string; cabang_id: Id; pelanggan_id: Id; nama: string; keluar: number; kembali: number; hilang: number; jaminan: Rupiah }
/** Stok dengan satu tanggal. Jumlah semua batch selalu sama dengan stok barangnya. */
export interface Batch { id: Id; kode: string; kedaluwarsa: string | null; jumlah: Desimal }
export interface KelompokHarga { id: Id; nama: string; asal: boolean }
export interface Penugasan { bisnis_id: Id; cabang_id: Id | null; peran: string; jabatan: string; khusus: IzinKhusus[]; batas_diskon?: number }
/** Kesepakatan Paket Khusus. Harga dan jatahnya ikut kebutuhan, jadi disimpan per usaha. */
export interface PaketKhususKu { nama: string; sewa: Rupiah; cabang: number; karyawan: number; tiket: Id }
export interface Langganan { /** Kepakai kalau paketnya Khusus. */ khusus?: PaketKhususKu | null; paket: string; status: 'coba' | 'aktif' | 'tenggang' | 'baca_saja'; berakhir: Waktu; /** Yang dibayar buat masa sekarang, dipakai menghitung sisa nilainya waktu naik paket. */ nilai?: { harga: Rupiah; mulai: Waktu }; /** Paket lain yang udah dibayar, jalan setelah yang sekarang habis. */ berikut?: { paket: string; mulai: Waktu; berakhir: Waktu; nilai?: { harga: Rupiah; mulai: Waktu } } | null }
export interface Sesi { pengguna: Pengguna; bisnis: Bisnis[]; penugasan: Penugasan[]; langganan: Langganan; /** Usaha lain yang juga dimasuki akun ini. */ usaha_lain?: { id: Id; nama: string }[]; /** Usahanya lagi ditutup, dan datanya dihapus tanggal ini. */ hapus_pada?: Waktu | null }
export interface UsahaTutup { id: Id; nama: string; /** Kosong kalau nggak lagi ditutup. */ hapus_pada: Waktu | null; kasir_buka: number; /** Saldo, pencairan, atau uang balik yang belum beres. */ ada_uang: boolean; bayar_sampai: Waktu }
export interface ModulEfektif { kunci: string; hak: Hak }

// Dashboard
export interface AngkaRingkasan { kunci: string; label: string; nilai: Rupiah | Desimal | null; satuan: 'rupiah' | 'jumlah'; pembanding: Rupiah | Desimal | null; tautan: string }
export interface PerluDicek { id: Id; modul: string; teks: string; tingkat: 'info' | 'penting'; tautan: string }
export interface Ringkasan { diperbarui: Waktu; angka: AngkaRingkasan[]; tren: { tanggal: string; nilai: Rupiah }[]; perlu_dicek: PerluDicek[] }

// Satu bentuk untuk pesanan, servis, sewa, booking, proyek, dan kiriman. Tahapnya mengikuti pola.
export interface Kerjaan {
  /** Alur waktu kerjaan ini dicatat. Tidak ikut berubah kalau pemilik mengganti alur usahanya. */ alur?: string;
  /** Tahap yang benar-benar dilewati, dari server. Kosong berarti dihitung dari alurnya. */ tahapan?: string[];
  /** Cuma di data contoh: aturan poin waktu dicatat, dan yang udah dikasih ke siapa. */ poin_aturan?: Pick<AturanPoin, 'belanja' | 'poin'> | null; poin_dapat?: { pelanggan_id: Id; poin: number } | null;
  /** Baris barang yang udah masuk rencana produksi. */ rencana?: number[];
  /** Rencana produksi ini buat baris barang di pesanan yang mana. */ dibuat_untuk?: { id: Id; baris: number };
  id: Id; cabang_id: Id; modul: string; nomor: string; judul: string; pelanggan: string | null;
  tahap: string; mulai: Waktu | null; tenggat: Waktu | null; petugas: string | null;
  barang: BarisNota[]; rincian: Record<string, string>;
  total: Rupiah; dibayar: Rupiah; status_bayar: 'belum' | 'sebagian' | 'lunas';
  /** Stok hanya boleh bergerak sekali untuk tiap arah. */
  stok_keluar: boolean; stok_masuk: boolean;
  dibuat?: Waktu;
  /** Kapan tiap tahap dimasuki. Dipakai untuk lama masak, lama menunggu, dan jatuh tempo. */
  jejak?: Record<string, Waktu>;
  /** Langkah, bagian, atau barang yang sudah dicentang. */
  centang?: string[];
  /** Kiriman bertahap, jumlahnya urut sesuai `barang`. */
  kiriman?: { waktu: Waktu; jumlah: Desimal[] }[];
  /** Sewa yang balik bertahap, urut sesuai `barang`. Yang `rawat` belum bisa disewakan lagi, yang `hilang` tidak pernah balik. */
  kembali?: { waktu: Waktu; oleh: string; jumlah: Desimal[]; rawat?: boolean; hilang?: boolean }[];
  /** Barang jadi yang diambil bertahap, misalnya dua dari tiga baju. */
  diambil?: { waktu: Waktu; oleh: string; jumlah: Desimal[] }[];
  /** Servis asalnya, kalau ini klaim garansi. */ asal_id?: Id | null;
  kelas_id?: Id | null; /** Tanggal hadir di kelas, satu kali per tanggal. */ hadir?: string[];
  /** Uang jaminan sewa. Ini titipan, bukan penjualan. */
  titipan?: { jumlah: Rupiah; cara: CaraBayar; kembali: Rupiah | null } | null;
  termin?: { nama: string; jumlah: Rupiah }[];
  /** Layanan, ongkir, dan pajak beserta persennya waktu dicatat. */ tambahan?: Tambahan[];
  /** Total selalu jumlah `barang` ditambah `biaya_lain` dan `tambahan`. */
  diskon?: Potongan | null; biaya_lain?: Rupiah; asal_harga?: Id | null;
  /** Diskon lewat batas. Selama menunggu, uangnya belum bisa diterima. */
  izin_harga?: { status: 'menunggu' | 'disetujui' | 'ditolak'; oleh: string; alasan: string; penyetuju: string | null } | null;
  revisi?: number;
  /** Bahan yang benar-benar keluar dari stok, cuma di produksi. */ bahan_keluar?: { nama: string; satuan: string; jumlah: string }[];
  /** Tagihan dari langganan bulanan. Lahir langsung di tahap terakhir. */ bulanan_id?: Id | null;
  /** Bahan milik pelanggan. Cuma catatan, jadi nggak masuk stok. */ bahan?: BahanTitipan[];
  dibatalkan: { waktu: Waktu; oleh: string; alasan: string } | null;
}
/** Yang dipakai, sisa, dan rusak diisi bersamaan. Kosong berarti belum dihitung. */
export interface BahanTitipan { nama: string; satuan: string; diterima: Desimal; dipakai?: Desimal; sisa?: Desimal; rusak?: Desimal }
/** Langganan yang tagihannya dibuat tiap bulan di `tanggal`. */
export interface Bulanan { id: Id; alur: string; judul: string; pelanggan_id: Id; pelanggan: string; petugas: string | null; /** Belum termasuk layanan dan pajak. */ harga: Rupiah; tanggal: number; status: 'jalan' | 'jeda' | 'berhenti'; berikutnya: string; /** Tagihan yang udah dibuat. */ tagihan: number; belum_bayar: Rupiah }
export type KirimBulanan = Pick<Bulanan, 'judul' | 'pelanggan_id' | 'petugas' | 'harga' | 'tanggal'>;
/** Jumlahnya dalam satuan dasar, dan harganya dikunci waktu dibawa. */
export interface BarisBawaan { barang_id: Id; nama: string; satuan: string; harga: Rupiah; jumlah: Desimal; laku: Desimal; balik: Desimal; hilang: Desimal }
/** Barang yang dibawa sales atau dititip di warung. Notanya baru ada waktu dicek. */
export interface Bawaan { id: Id; nomor: string; alur: string; /** Nama sales atau warungnya. */ pembawa: string; /** Terisi kalau dititip di warung. */ pelanggan_id: Id | null; catatan: string; oleh: string; waktu: Waktu; selesai: Waktu | null; baris: BarisBawaan[]; cek: { waktu: Waktu; oleh: string; alasan: string; nomor: string | null; total: Rupiah | null }[] }
export interface KirimBawaan { alur: string; petugas: string | null; pelanggan_id: Id | null; catatan: string; baris: { barang_id: Id; jumlah: Desimal; /** Kosong berarti harga toko. */ harga?: Rupiah }[] }
export interface CekBawaan { jatuh_tempo?: string | null; baris: { laku: Desimal; balik: Desimal; hilang: Desimal }[]; /** Wajib kalau ada yang bayar nanti dan barangnya dibawa sales. */ pelanggan_id?: Id | null; cara_bayar: CaraBayar; bayar?: BagianBayar[]; diterima: Rupiah; /** Total yang dilihat orangnya. */ tagih?: Rupiah; alasan: string }
export interface LayarDapur { id: Id; nama: string; dipasang: Waktu; /** Kapan terakhir layarnya nyambung. */ terlihat: Waktu | null }
/** Isi tablet dapur yang nggak punya akun. Harganya selalu nol, karena memang nggak pernah dikirim. */
export interface IsiLayar { /** Salah berarti kodenya belum dimasukin pemilik. */ terpasang: boolean; nama: string; usaha: string; cabang: string; zona_waktu: string; kelompok: string[]; tiket: Kerjaan[]; /** Kelompok tiap baris barangnya, urut sesuai `barang`. */ bagian: Record<Id, (string | null)[]> }
export interface BarisNota { barang_id: Id | null; nama: string; jumlah: Desimal; satuan: string; faktor: Desimal; harga: Rupiah; total: Rupiah; kembali: Desimal; /** Modal per satuannya, boleh pecahan rupiah. */ modal?: Desimal | null; /** Barang yang benar-benar keluar, cuma di data contoh. */ keluar?: { barang_id: Id; jumlah: Desimal }[]; catatan?: string; /** Jumlah yang ditagih kalau kena tarif minimum. */ ditagih?: Desimal;
  /** Harga toko saat itu, hanya ada kalau harganya ditawar. */
  harga_awal?: Rupiah; jenis_harga?: JenisHarga; diskon?: Potongan; /** Bagian dari diskon nota. */ potong_nota?: Rupiah; /** Bagian yang dibayar pakai poin. */ poin?: Rupiah; /** Dibeli seharga ini, jumlahnya mengikuti. */ senilai?: Rupiah;
  alasan?: string; versi_hpp?: number; /** Upah di dalam modal, supaya tidak dihitung dua kali dengan gaji. */ upah?: Rupiah }
/** Harga satuan kalau belinya paling sedikit sejumlah `min`. */
export type TingkatHarga = { min: Desimal; harga: Rupiah };
export type JenisHarga = 'jual' | 'grosir' | 'kelompok' | 'aplikasi' | 'promo' | 'ramai' | 'gratis';
export type JenisTambahan = 'layanan' | 'ongkir' | 'pajak' | 'bulat';
/** Baris tambahan di nota beserta persennya waktu itu. `seratus` dalam per seratus persen, jadi 1100 berarti 11%. */
export type Tambahan = { jenis: JenisTambahan; nama: string; seratus: number; jumlah: Rupiah };
/** Aturan satu usaha. Angka nol berarti nggak dipakai. Pembulatan cuma kalau seluruhnya dibayar tunai. */
export type AturanNota = { layanan: number; pajak_nama: string; pajak: number; ongkir: boolean; bulat: 0 | 100 | 500 | 1000; terdekat: boolean };
/** Beli sekian gratis sekian, buat satuan dasarnya. */
export type PromoGratis = { beli: number; gratis: number; mulai: string; selesai: string };
export interface Potongan { jenis: 'rupiah' | 'persen'; nilai: string }
export interface PilihBarang { barang_id: Id; satuan_id: Id; jumlah: Desimal; catatan?: string; diskon?: Potongan | null; /** Harga hasil tawar per satuan. Wajib ada alasannya. */ harga?: Rupiah | null; alasan?: string; senilai?: Rupiah | null }
export type CaraBayar = 'tunai' | 'qris' | 'transfer' | 'nanti';
/** Transaksi tidak pernah dihapus. Uang yang kembali dicatat sebagai transaksi baru bernilai minus. */
export interface Transaksi {
  id: Id; nomor: string; waktu: Waktu; oleh: string; ringkas: string; total: Rupiah; cara_bayar: CaraBayar;
  jenis: 'jual' | 'pelunasan' | 'retur' | 'titipan'; baris: BarisNota[]; rincian: Record<string, string>; pelanggan: string | null;
  kerjaan_id: Id | null; asal: string | null; catatan: string | null; status: 'selesai' | 'dikembalikan';
  pelanggan_id?: Id | null; /** Hanya ada kalau bayarnya lebih dari satu cara. */ bayar?: BagianBayar[]; /** Sisa yang belum dibayar dari nota ini. */ utang?: Rupiah; /** Tanggal bonnya harus dibayar, ditulis 2026-12-24. Kosong berarti nggak dijanjiin kapan. */ jatuh_tempo?: string | null;
  diskon?: Potongan | null; penyetuju?: string | null; /** Kelompok harga atau asal pesanan. */ kelompok?: string | null;
  sales?: { nama: string; selisih: Rupiah; hak: Rupiah } | null; id_kirim?: Id;
  /** Rupiah yang dibayar pakai poin, atau yang balik di nota retur. */ poin?: Rupiah; poin_dapat?: number; /** Aturan poin waktu notanya dibuat. */ poin_aturan?: Pick<AturanPoin, 'belanja' | 'poin'>; poin_nilai?: number;
  /** Layanan, ongkir, pajak, dan pembulatan. Udah termasuk di `total`, dan minus di nota retur. */ tambahan?: Tambahan[];
}
export interface BagianBayar { cara: CaraBayar; jumlah: Rupiah }
/** Keranjang yang disimpan dulu. Yang lewat batas menunggu persetujuan di sini. */
export interface Tahanan {
  id: Id; nama: string; waktu: Waktu; oleh: string; isi: PilihBarang[]; diskon: Potongan | null; pelanggan_id: Id | null; asal_harga: Id | null; rincian: Record<string, string>;
  ringkas: string; awal: Rupiah; /** Harga barangnya aja, belum termasuk ongkir, layanan, dan pajak. */ total: Rupiah; ongkir?: Rupiah;
  izin: { status: 'menunggu' | 'disetujui' | 'ditolak'; alasan: string; penyetuju: string | null; catatan: string | null } | null;
}
export type KirimTahan = Pick<Tahanan, 'nama' | 'isi' | 'diskon' | 'pelanggan_id' | 'asal_harga' | 'rincian' | 'ongkir'> & { /** Diisi kalau sekalian minta persetujuan. */ alasan?: string };
/** Semua yang menunggu kata atasan, dari kasir, papan, dan retur. */
export interface Permintaan { id: Id; jenis: 'harga' | 'kerjaan' | 'retur' | /** Nota tanpa internet yang ada bedanya. */ 'putus'; waktu: Waktu; oleh: string; judul: string; alasan: string; awal: Rupiah; total: Rupiah; persen: number; boleh: boolean }
export interface KirimJual { /** Cuma dipakai kalau ada yang bayar nanti. */ jatuh_tempo?: string | null; /** Alur pesanannya. Kosong berarti alur utama. */ alur?: string; isi: PilihBarang[]; cara_bayar: CaraBayar; diterima: Rupiah; pelanggan_id?: Id | null; rincian?: Record<string, string>;
  diskon?: Potongan | null; /** Bayar campur. `diterima` lalu berarti uang tunai yang diserahkan. */ bayar?: BagianBayar[]; tahan_id?: Id | null; /** Aplikasi pesan antar. */ asal_harga?: Id | null; sales?: string | null;
  /** Kunci sekali kirim. Dikirim ulang dengan kunci yang sama tidak pernah jadi nota kedua. */ id_kirim?: Id;
  /** Total yang sudah ditagih ke pembeli. Kalau hitungan server beda, notanya ditahan, bukan dicatat dengan angka lain. */ tagih?: Rupiah;
  /** Banyaknya poin yang dipakai. `tagih` udah dikurangi nilainya. */ poin?: Rupiah;
  /** Ongkir yang diketik kasir. `tagih` udah termasuk ini. */ ongkir?: Rupiah;
  /** Dijual waktu internet putus, dikirim belakangan. */ putus?: { waktu: Waktu; oleh: string } }
/** `baris` null berarti semuanya. `layak` berarti barangnya masuk stok lagi. */
export interface KirimRetur { baris: { urutan: number; jumlah: Desimal }[] | null; layak: boolean; alasan: string; /** Cara uangnya kembali. Yang masih utang selalu dipotong dari utangnya dulu. */ cara?: CaraBayar }
export interface KirimKerjaan {
  /** Alur kerjaan baru. Kosong berarti alur utama di papan itu. */ alur?: string;
  judul: string; pelanggan: string; /** Harga yang disepakati, belum termasuk layanan, ongkir, dan pajak. */ total: Rupiah; dibayar: Rupiah; cara_bayar?: CaraBayar; /** Nggak dikirim berarti tetap. */ ongkir?: Rupiah;
  barang?: PilihBarang[]; mulai?: Waktu | null; tenggat?: Waktu | null; petugas?: string | null; rincian?: Record<string, string>; termin?: Kerjaan['termin']; diskon?: Potongan | null; alasan?: string; kelas_id?: Id | null; /** Wajib di cara yang bahannya dari pelanggan. */ bahan?: BahanTitipan[]; /** Servis yang garansinya diklaim. */ asal_id?: Id;
}
export interface Pengeluaran { id: Id; waktu: Waktu; untuk: string; kelompok: string; jumlah: Rupiah; oleh: string; dibatalkan: string | null; /** Kosong berarti tunai dari laci. */ cara?: CaraBayar; /** Biaya nyata sebuah proyek atau servis. */ kerjaan_id?: Id | null; rutin_id?: Id | null }
export interface BiayaRutin { id: Id; untuk: string; kelompok: string; jumlah: Rupiah; tiap: 'minggu' | 'bulan'; berikutnya: string }
export interface Pemasok { id: Id; nama: string; nomor_wa: string | null; catatan: string }
export interface Belanja {
  id: Id; waktu: Waktu; dari: string; ringkas: string; total: Rupiah; status: 'dipesan' | 'sebagian' | 'diterima' | 'dibatalkan'; baris: { barang_id: Id; nama: string; satuan: string; jumlah: Desimal; total: Rupiah; datang?: Desimal; balik?: Desimal }[];
  pemasok_id?: Id | null; jatuh_tempo?: string | null; /** Tidak ada berarti catatan lama yang sudah lunas. */ bayar?: { waktu: Waktu; jumlah: Rupiah; cara: CaraBayar; oleh: string }[]; retur?: { waktu: Waktu; alasan: string; nilai: Rupiah; ringkas: string }[];
}
/** Stok antar cabang. Selama di jalan tidak dihitung di dua-duanya. */
export interface Pindahan {
  id: Id; nomor: string; waktu: Waktu; oleh: string; dari: Id; ke: Id; nama_dari: string; nama_ke: string; status: 'jalan' | 'sampai' | 'dibatalkan'; catatan: string;
  baris: { barang_id: Id; nama: string; satuan: string; jumlah: Desimal; diterima: Desimal | null; modal?: Rupiah | null; batch?: Batch[] }[]; selisih: string | null;
}
export interface GerakLaci { id: Id; waktu: Waktu; jenis: 'setor' | 'ambil'; jumlah: Rupiah; alasan: string; oleh: string }
export interface Aktivitas { id: Id; waktu: Waktu; oleh: string; teks: string }
export interface RiwayatPelanggan { pelanggan: Pelanggan; kali: number; total: Rupiah; nota: Transaksi[]; kerjaan: Kerjaan[] }
export interface KirimBelanja { dari: string; jatuh_tempo?: string | null; baris: { barang_id: Id; jumlah: Desimal; total: Rupiah }[] }
/** Riwayat stok. Sisanya selalu sama dengan jumlah semua gerakannya. */
export interface MutasiStok { id: Id; waktu: Waktu; barang_id: Id; nama: string; satuan: string; jumlah: Desimal; sisa: Desimal; sebab: string; oleh: string; rujukan: string | null; /** Nilai belanja atau produksi, cuma untuk yang boleh melihat modal. */ nilai: Rupiah | null }
export interface Pelanggan { /** Janji bayar paling dekat dari bon yang belum lunas. */ jatuh_tempo?: string | null; poin?: number; /** Kosong berarti nggak hangus. */ poin_sampai?: Waktu | null; id: Id; nama: string; nomor_wa: string | null; terakhir: Waktu; belum_bayar: Rupiah; batas: Rupiah | null; kelompok?: Id | null; alamat?: string; catatan?: string; /** Sisa bayar pesanan atau kerjaan yang belum batal, dihitung layanan. Di luar belum_bayar. */ sisa_pesanan?: Rupiah; /** Wadah yang masih dibawa dan jaminannya, dihitung layanan. */ wadah?: { nama: string; sisa: number; jaminan: number }[] }
export interface Karyawan { /** Undangan yang belum dipakai. */ undangan?: Undangan | null; /** Kosong berarti belum menerima undangan. */ gabung?: Waktu | null; id: Id; nama: string; nomor_wa: string | null; jabatan: string; peran: string; cabang: string; aktif: boolean; /** Hari 0 adalah Minggu. Kosong berarti bisa kapan aja. */ jam?: JamKerja | null }
export interface Absen {
  id: Id; karyawan_id: Id; cabang_id: Id; /** Tanggal di cabangnya, ditulis 2026-12-24. */ tanggal: string; jenis: 'hadir' | 'izin' | 'sakit'; masuk: Waktu | null; pulang: Waktu | null; /** Menit, setelah lewat toleransi. */ telat: number;
  alasan: string; status: 'sah' | 'menunggu' | 'ditolak'; /** Fotonya masih ada. Isinya diambil lewat fotoAbsen. */ foto?: { masuk: boolean; pulang: boolean }; /** Alasan kenapa absen tanpa foto. */ tanpa_foto?: { masuk: string | null; pulang: string | null }; ubahan: { waktu: Waktu; oleh: string; alasan: string; masuk: Waktu | null; pulang: Waktu | null }[];
}
export interface OrangAbsen { id: Id; nama: string; jabatan: string; cabang: string; /** Udah punya PIN absen. */ pin: boolean; jam: JamKerja | null; /** Mulai dihitung sejak tanggal ini. */ sejak: string }
export interface IsiAbsensi { hari_ini: string; toleransi: number; wajib_foto: boolean; /** Berapa hari fotonya disimpan. */ lama_foto: number; /** Yang masuk udah setuju mukanya difoto. */ setuju_foto: boolean; /** Kosong kalau yang masuk pemilik. */ aku: Id | null; orang: OrangAbsen[]; isi: Absen[] }
/** `foto` JPEG dalam base64. `tanpa_foto` diisi alasannya kalau kameranya bermasalah, jadi absennya nunggu disetujui. */
export interface KirimAbsen { aksi: 'masuk' | 'pulang'; pin: string; foto?: string; setuju_foto?: boolean; tanpa_foto?: string }
export interface JamKerja { hari: number[]; mulai: string; selesai: string }
export interface Shift { laci?: GerakLaci[]; id: Id; dibuka: Waktu; oleh: string; modal_awal: Rupiah; tunai_masuk: Rupiah; tunai_keluar: Rupiah; seharusnya: Rupiah; ditutup: { waktu: Waktu; dihitung: Rupiah; alasan: string | null } | null }
export type PeriodePanjang = Periode | 'kuartal';
export interface JumlahLaporan { jual: Rupiah; nota: number; pengeluaran: Rupiah; tanpa_modal: Rupiah; /** Kosong kalau perannya nggak boleh lihat modal. */ modal: Rupiah | null; sisa: Rupiah | null }
/** Pajak itu titipan, jadi nggak pernah ikut di `jual`. Yang lain ikut. */
export type TambahanLaporan = Pick<Tambahan, 'jenis' | 'nama' | 'jumlah'>;
export interface BagianLaporan { nama: string; jumlah: Rupiah; banyak: number }
/** Cuma dikirim ke usaha yang paketnya punya Laporan detail. */
export interface LaporanDetail {
  total: JumlahLaporan; sebelumnya: JumlahLaporan;
  hari: { tanggal: string; jual: Rupiah; nota: number; pengeluaran: Rupiah; modal: Rupiah | null }[];
  barang: { nama: string; satuan: string; kelompok: string; jumlah: Desimal; total: Rupiah; modal: Rupiah | null; /** Ada penjualannya yang modalnya kosong. */ modal_kurang: boolean }[]; barang_lebih: boolean;
  /** `nama` berisi kunci CaraBayar. */ cara: BagianLaporan[]; tambahan?: TambahanLaporan[]; /** Hari 1 itu Senin. */ jam: { hari: number; jam: number; nota: number; jual: Rupiah }[]; pengeluaran: BagianLaporan[];
  /** Stoknya masih ada tapi nggak laku sama sekali. */ diam: { nama: string; satuan: string; jumlah: Desimal; nilai: Rupiah | null }[]; /** Kosong kalau perannya nggak boleh lihat pelanggan. */ pelanggan: BagianLaporan[] | null;
}
export interface JawabanAI { /** Pertanyaannya bukan soal usaha. */ luar: boolean; jawab: string; saran: string[]; /** Angka laporan yang dipakai menjawab. */ fakta: string[]; /** Sisa pertanyaan hari ini. */ sisa: number; /** Dari mode contoh, bukan AI sungguhan. */ contoh?: boolean }
export interface Laporan {
  jual: Rupiah; modal: Rupiah | null; modal_kurang: number; /** Penjualan yang modalnya belum diisi, jadi tidak ikut dihitung untungnya. */ tanpa_modal: Rupiah; pengeluaran: Rupiah;
  /** Upah yang sudah masuk modal dan juga dicatat sebagai gaji. Dikurangi sekali saja. */ upah_ganda: Rupiah | null; diskon: Rupiah;
  /** Modal barang yang rusak, hilang, atau balik tapi nggak layak jual. */ susut: Rupiah | null;
  tambahan?: TambahanLaporan[];
  uang_masuk: Rupiah; uang_keluar: Rupiah; cabang: { id: Id; nama: string; jual: Rupiah; pengeluaran: Rupiah; /** Cuma ada kalau paketnya punya fitur Bandingin cabang. */ banding?: { nota: number; sisa: Rupiah | null } }[]; karyawan: { nama: string; nota: number; jual: Rupiah; diskon: Rupiah }[]; sales: { nama: string; selisih: Rupiah; cair: Rupiah; nunggu: Rupiah }[];
  terlaris: { nama: string; jumlah: Desimal; satuan: string; total: Rupiah }[] }
export interface Barang {
  id: Id; jenis: 'barang' | 'jasa' | 'paket' | 'bahan'; nama: string; kelompok: string | null; satuan_dasar: string;
  satuan: { id: Id; nama: string; faktor: Desimal; harga: Rupiah; kode: string | null }[];
  stok: Desimal | null; batas_menipis: Desimal | null;
  /** Urut dari jumlah paling sedikit, makin banyak makin murah. */ grosir: TingkatHarga[]; /** Tanggal terdekat dari semua batch. */ kedaluwarsa: string | null; resep: { barang_id: Id; jumlah: Desimal }[];
  batch?: Batch[];
  arsip: boolean;
  /** Jumlah paling sedikit yang ditagih, misalnya laundry minimal 3 kg. */
  minimum?: Desimal | null;
  /** Kunci `harga_kelompok` adalah id di Bisnis.kelompok_harga. */
  promo?: { harga: Rupiah; mulai: string; selesai: string } | null; gratis?: PromoGratis | null; harga_kelompok?: Record<Id, Rupiah>;
  isi_paket?: { barang_id: Id; jumlah: Desimal }[];
  /** Rincian modal. Kalau ada, `resep` dan biayanya berlaku untuk satu kali bikin sebanyak `hasil`. */
  hpp?: Hpp | null;
  /** Hasil dan susut sekali bikin, pengganti `hpp` untuk yang tidak boleh melihat modal. Tidak pernah disimpan. */
  bikin?: Pick<Hpp, 'hasil' | 'susut'>;
  modal?: Rupiah; // hanya dikirim ke peran yang boleh melihat modal
}
export interface Hpp { biaya: { jenis: 'bahan' | 'kemasan' | 'upah' | 'pihak_lain' | 'lain'; nama: string; jumlah: Desimal; satuan: string; biaya: Rupiah }[]; susut: Desimal; hasil: Desimal; versi: number; /** Modal waktu harganya terakhir ditetapkan. */ patokan: Rupiah | null }
export interface KirimBarang {
  jenis: Barang['jenis']; nama: string; satuan_dasar: string; harga: Rupiah; stok: Desimal | null;
  kelompok?: string | null; modal?: Rupiah | null; batas_menipis?: Desimal | null;
  satuan_lain?: { nama: string; faktor: Desimal; harga: Rupiah; kode?: string | null }[]; grosir?: Barang['grosir']; minimum?: Desimal | null;
  /** Kode di kemasannya, untuk dipindai. Kalau tidak dikirim, kode lamanya tetap. */
  kode?: string | null;
  kedaluwarsa?: string | null; resep?: Barang['resep']; promo?: Barang['promo']; gratis?: PromoGratis | null; harga_kelompok?: Barang['harga_kelompok']; isi_paket?: Barang['isi_paket']; hpp?: Pick<Hpp, 'biaya' | 'susut' | 'hasil'> | null;
  /** Tiap pilihan jadi barang sendiri, supaya stoknya tidak tercampur. Hanya saat menambah. */
  varian?: string[];
}

export type FormAI = 'barang' | 'belanja' | 'meja';
export interface BarisAI {
  nama: string; satuan: string; kelompok: string; harga: Rupiah | null; modal: Rupiah | null; /** Stok awal, atau jumlah yang dibeli. */ jumlah: Desimal | null; total: Rupiah | null; tingkat: TingkatHarga[];
  /** Angkanya tidak ketemu di tulisan orangnya, jadi wajib dicek lagi. */ cek: ('harga' | 'modal' | 'jumlah' | 'total' | 'tingkat')[];
}
export interface IsiAI { /** AI utamanya lagi mati, jadi dibaca cadangannya. */ cadangan: boolean; /** Yang dibuang karena tidak ada di tulisannya. */ dilewati: number; pemasok: string; baris: BarisAI[]; area: { nama: string; banyak: number; mulai: number | null }[]; /** Cuma tiruan di data contoh, bukan AI asli. */ tiruan?: boolean }

export interface Halaman<T> { isi: T[]; berikutnya: string | null }
export interface Galat { kode: string; pesan: string; request_id: string; isian: Record<string, string> }
export type Hasil<T> = { ok: true; data: T } | { ok: false; galat: Galat };

// Satu-satunya pintu data bagi halaman: layananContoh sekarang, layananServer nanti.
export type Periode = 'hari' | 'minggu' | 'bulan';
/* Beli fitur tambahan. Cuma pemilik. */
/** `punya` diisi kalau memperpanjang satu yang sudah ada. */
export interface MintaTambahan { kunci: string; cabang: Id[]; jumlah: number; perpanjang: boolean; punya?: Id | null }
/** `biaya` ditambahkan penyedia bayar di atas totalnya. `bisa_bayar` false berarti totalnya di luar batas mereka. */
export interface OngkosBayar { biaya?: Rupiah; bisa_bayar?: boolean }
export interface TawaranTambahan extends OngkosBayar { baris: { judul: string; ket: string; jumlah: Rupiah }[]; total: Rupiah; /** null berarti nggak ada batas waktunya. */ sampai: Waktu | null; berikutnya: { tanggal: Waktu; jumlah: Rupiah } | null; biaya_lain: string | null; /** Lewat dari ini harus dihitung ulang. */ berlaku: Waktu }
export interface TambahanKu { id: Id; kunci: string; cabang_id: Id | null; dibeli: Waktu; sampai: Waktu | null; perpanjang: boolean; /** Sisa jatah buat yang dibeli per kuota. */ saldo: number | null; jumlah: number; /** Isi tiap satuannya waktu dibayar. */ isi?: number }
export interface TagihanKu { id: Id; nomor: string; waktu: Waktu; baris: TawaranTambahan['baris']; total: Rupiah }
export interface TambahanUsaha { punya: TambahanKu[]; tagihan: TagihanKu[]; /** Fitur yang udah bisa dibeli. Kosong berarti semuanya. */ dijual?: string[]; /** false berarti pembayarannya belum dibuka. */ dibuka?: boolean }
export interface MintaPaket { paket: string; lama: 1 | 6 | 12; /** Naik paket hari ini juga. Sisa paket lama dipotong dari harganya. */ sekarang?: boolean }
export interface TawaranPaket extends OngkosBayar { baris: TawaranTambahan['baris']; total: Rupiah; mulai: Waktu; sampai: Waktu; /** false berarti baru jalan setelah masa yang sekarang habis. */ langsung: boolean; berlaku: Waktu; /** Bulan pertama Paket Khusus. Masanya baru dihitung waktu modulnya mulai jalan. */ titipan?: boolean }
/** Status dari sisi kita. Penyedia bayarnya punya istilah sendiri, lihat packages/data/src/pembayaran.ts. */
export type StatusBayar = 'menunggu' | 'dicek' | 'lunas' | 'gagal' | 'lewat' | 'batal' | 'dikembalikan';
export type UntukBayar = ({ jenis: 'paket' } & MintaPaket) | ({ jenis: 'tambahan' } & MintaTambahan) | { jenis: 'alat'; pesanan: Id } | { jenis: 'khusus'; tiket: Id };
/** Satu niat bayar ke BantuUMKM. Yang dibeli baru aktif setelah kabar lunas dari penyedia bayar. */
/** Uang yang dibalikin tim. Yang udah dikirim selalu ada nomor buktinya. */
export interface UangBalik { jumlah: Rupiah; status: 'proses' | 'dikirim'; cara: string; bukti: string; dibuat: Waktu; dikirim: Waktu | null }
export type AlasanBalik = 'dobel' | 'ditahan' | 'berubah' | 'batal_alat' | 'alat_rusak' | 'nggak_bisa' | 'nggak_jadi' | 'lain';
export type TujuanBalik = 'rekening' | 'saldo';
/** Satu permintaan uang balik. Yang memutuskan selalu tim, dan orang yang ngecek nggak disebut di sini. */
export interface PermintaanBalik {
  id: Id; pembayaran: Id; nomor: string; judul: string; alasan: AlasanBalik; cerita: string; tujuan: TujuanBalik; status: 'diajukan' | 'dicek' | 'disetujui' | 'dikirim' | 'ditolak' | 'dibatalin'; /** Dimulai tim. */ oleh_tim: boolean; dibuat: Waktu;
  jumlah: Rupiah | null; /** Biaya nyata dari pemasok yang dipotong. */ potongan: Rupiah; /** Yang dibeli tetap jalan. */ biarkan: boolean; jawaban: string; cara: string; bukti: string; dikirim: Waktu | null;
  /** Lagi dikirim, jadi tujuannya nggak bisa diganti. */ terkunci: boolean; /** Kiriman terakhirnya gagal. */ gagal: Waktu | null; bisa_ulang: boolean; catatan_ulang: string; versi: number;
}
/** Nomornya disimpan terkunci. Yang sampai ke layar cuma empat angka terakhir. */
export interface RekeningKu { bank: string; akhir: string; /** Baru bisa dikirimi lewat dari ini. */ siap: Waktu }
export interface GerakSaldo { jenis: 'masuk' | 'bayar' | 'cair' | 'balik'; jumlah: Rupiah; ket: string; waktu: Waktu }
export interface CairSaldo { id: Id; jumlah: Rupiah; status: 'diminta' | 'disetujui' | 'dikirim' | 'ditolak' | 'gagal' | 'dibatalin'; bank: string; akhir: string; dibuat: Waktu; dikirim: Waktu | null; cara: string; bukti: string; jawaban: string }
export interface UangBalikKu { daftar: PermintaanBalik[]; rekening: RekeningKu | null; saldo: Rupiah; gerak: GerakSaldo[]; cair: CairSaldo[] }
export interface Pembayaran extends OngkosBayar { /** Isi QRIS buat digambar di layar kita. Kosong berarti halamannya belum dibuka. */ kode_bayar?: string | null; /** Kode dan alamatnya mati lewat dari ini. Tagihannya sendiri masih bisa dibukakan yang baru. */ kode_sampai?: Waktu | null; balik?: UangBalik[]; id: Id; nomor: string; dibuat: Waktu; /** Lewat dari ini harus bikin tagihan baru. */ berlaku: Waktu; judul: string; baris: TawaranTambahan['baris']; total: Rupiah; status: StatusBayar; cara: string | null; dibayar: Waktu | null; untuk: UntukBayar; /** Halaman bayar dari penyedianya. */ alamat_bayar?: string | null; /** Masa uji: dibayar pakai tombol simulasi, nggak ada uang yang pindah. */ simulasi?: boolean }
export interface PaketKu { langganan: Langganan; dipakai: { cabang: number; karyawan: number }; jatah: { cabang: number; karyawan: number }; tagihan: TagihanKu[]; /** false berarti pembayarannya belum dibuka. */ dibuka?: boolean }
/** ditawarkan: nunggu pelanggan setuju. menunggu: tinggal bayar bulan pertama. dibuat: lagi dikerjain tim. dicoba: nunggu pelanggan bilang pas. siap: tawaran lama yang bayarnya di akhir. gagal: kami nggak bisa lanjutin. */
export type StatusKhusus = 'ditawarkan' | 'menunggu' | 'dibuat' | 'dicoba' | 'siap' | 'jalan' | 'ditolak' | 'gagal';
export interface TawaranKhusus {
  nama: string; isi: string[]; sewa: Rupiah; cabang: number; karyawan: number; status: StatusKhusus; alur: string; tidak_termasuk: string[]; tanggal_jadi: string | null; berlaku: Waktu | null; lewat: boolean; min_bulan: number; /** Bulan pertama dibayar sebelum dibikin. */ bayar_dulu: boolean;
  /** Urutan isi yang udah jadi. */ jadi: number[]; kabar: string; kabar_pada: Waktu | null; dicoba_sampai: Waktu | null; /** Tagihan bulan pertamanya. */ titipan: Id | null;
}
export interface LangkahKhusus { apa: 'pas' | 'belum_pas' | 'batal'; catatan?: string }
/** Percakapan dengan tim BantuUMKM. Bentuknya sama dengan tiket di admin, tanpa catatan antar tim. */
/** Satu sesi Bantuan atur usaha. `dibayar` salah berarti dikasih gratis. Dua kolom terakhir cuma dipakai data contoh. */
export interface SesiAtur {
  id: Id; urut: number; status: 'pilih' | 'nunggu' | 'tawaran' | 'terjadwal' | 'jalan' | 'periksa' | 'selesai' | 'batal'; pilihan: Waktu[]; mulai: Waktu | null; tim: string; beres: string[]; catatan: string;
  /** Sisa ganti jadwal gratis. */ ganti: number; dibayar: boolean; minta_balik: boolean; beres_pada?: Waktu | null; versi: number; lanjut?: number; tagihan_id?: Id;
}
export interface LangkahSesi { apa: 'usul' | 'pilih' | 'ganti' | 'jadwal_lagi' | 'minta_balik' | 'beres' | 'belum'; waktu?: Waktu[]; catatan?: string; versi: number }
export interface Bantuan { /** Cuma ada di obrolan Bantuan atur usaha. */ sesi?: SesiAtur[]; /** Cuma ada di obrolan modul khusus. */ tawaran?: TawaranKhusus | null; /** Jualannya lagi terhenti, jadi didahulukan tim. */ mendesak?: boolean; id: Id; nomor: string; judul: string; kelompok: string; status: 'baru' | 'proses' | 'tunggu' | 'selesai'; dibuat: Waktu; pesan: { id: Id; waktu: Waktu; dari: 'pelanggan' | 'tim'; oleh: string; isi: string }[] }
export type StatusAlat = 'diminta' | 'menunggu' | 'dibayar' | 'dibeli' | 'disiapkan' | 'dikirim' | 'diterima' | 'selesai' | 'batal';
export interface MintaAlat { set: Record<string, number>; barang: Record<string, number>; alamat: string; catatan: string; /** Pasangannya udah punya sendiri. */ yakin?: boolean }
/** Pesanan alat kasir ke BantuUMKM. `total` kosong sampai tim memberi harga. */
export interface LaporanAlat {
  id: Id; waktu: Waktu; alat: string; masalah: string; seri: string; seri_baru: string; /** datang: rusak waktu sampai, nggak butuh garansi. */ jenis: 'datang' | 'garansi'; rusaknya: 'rusak' | 'salah' | 'kurang';
  /** jauh: dibenerin dari jauh. kirim: barangnya dikirim balik ke kami. uang: jadi permintaan uang balik. */ status: 'dicek' | 'jauh' | 'kirim' | 'diperbaiki' | 'diganti' | 'uang' | 'ditolak' | 'selesai'; jawaban: string;
  kurir_pergi: string; resi_pergi: string; kurir_pulang: string; resi_pulang: string; bisa_ulang: boolean;
}
export interface LaporAlat { alat: string; masalah: string; seri?: string; jenis?: LaporanAlat['jenis']; rusaknya?: LaporanAlat['rusaknya'] }
export interface LangkahLapor { apa: 'kirim' | 'jalan' | 'ulang'; kurir?: string; resi?: string; catatan?: string }
export interface PesananAlat {
  id: Id; nomor: string; dibuat: Waktu; baris: { nama: string; jumlah: number; harga: Rupiah }[]; ongkir: Rupiah; /** Barangnya datang dari pemasok. */ datang: string | null; /** Perkiraan sampai di kamu. */ perkiraan: string | null; lacak: string; seri: { alat: string; nomor: string }[]; uji: { alat: string; teks: string; beres: boolean }[]; isi: Record<string, number>; alamat: string; catatan: string; total: Rupiah | null; status: StatusAlat; kurir: string; resi: string;
  garansi: { alat: string; sampai: string }[]; klaim: LaporanAlat[]; riwayat: { waktu: Waktu; status: StatusAlat }[];
}
/** `kode` kosong berarti undangannya masih hidup, tapi kodenya cuma pernah tampil sekali. */
export interface Undangan { kode: string; sampai: Waktu }
export type JenisSampah = 'karyawan' | 'peran' | 'cabang' | 'barang' | 'pelanggan' | 'pemasok' | 'rutin' | 'tahanan' | 'kerjaan' | 'kelas';
export interface Sampah { jenis: JenisSampah; id: Id; nama: string; dihapus: Waktu; oleh: string; /** Nama cabang asalnya, buat barang yang cuma ada di satu cabang. */ cabang?: string }
export interface IsiUndangan { usaha: string; cabang: string; nama: string; peran: string; keterangan: string }
/** Yang berubah kalau jenis usahanya diganti. `halangan` terisi berarti belum bisa dipindah sendiri. */
export interface PratinjauJenis { masuk: string[]; hilang: string[]; berhenti: string[]; halangan: string | null; bantuan: boolean }
/** Yang dilihat pembeli lewat tautan. Isinya satu pesanan aja, tanpa nama dan nomor siapa pun. */
export interface NotaPublik { usaha: string; tempat: string; telepon: string; penutup: string; nomor: string; waktu: Waktu; zona_waktu: string; judul: string; baris: { nama: string; ket: string; /** Harga satuannya. */ harga?: Rupiah; /** Sebelum diskon. */ nilai: Rupiah }[]; potongan?: Rupiah; /** Biaya di luar barang. */ lain?: Rupiah; tambahan?: Tambahan[]; poin?: Rupiah; /** Yang bayar nanti nggak ikut. */ bayar?: BagianBayar[]; total: Rupiah; dibayar: Rupiah; tahap: { nama: string; lewat: boolean }[]; tenggat: Waktu | null; batal: boolean; hias?: HiasNota; /** Alamat gambarnya, siap ditampilkan. */ logo?: string; gaya?: GayaNota }
export interface SaranBeli {
  barang_id: Id; nama: string; satuan: string; stok: Desimal; /** Yang sudah dipesan atau lagi di jalan ke sini. */ datang: Desimal; batas: Desimal; /** Rata-rata terpakai sehari. */ sehari: Desimal; /** Stoknya cukup buat berapa hari. */ cukup: number; lama_kirim: number;
  /** Dalam satuan dasar, sudah dibulatkan ke satuan beli. */ jumlah: Desimal; satuan_beli: string; jumlah_beli: Desimal; /** Cuma buat yang boleh lihat modal. */ perkiraan?: Rupiah; pemasok: string; /** Kelebihan di cabang lain. */ pindah?: { cabang_id: Id; nama: string; jumlah: Desimal };
}
export interface AturanBeli { barang_id: Id; satuan_id: Id; lama_kirim: number }
export interface PengajuanBeli { id: Id; status: 'menunggu' | 'disetujui' | 'ditolak'; catatan: string; oleh: string; /** Yang mengajukan orang ini sendiri. */ punyaku: boolean; waktu: Waktu; pemutus: string | null; alasan: string | null; baris: { barang_id: Id; nama: string; satuan: string; jumlah: Desimal }[] }
export interface RencanaBeli { saran: SaranBeli[]; /** Cuma yang pernah diatur. */ aturan: AturanBeli[]; pengajuan: PengajuanBeli[] }
/** Yang dilihat pembeli sesudah memindai QR mejanya. Yang habis nggak ikut. */
export interface MenuMeja { usaha: string; cabang: string; meja: number; /** Layanan dan pajak yang ditambahin di bawah harga menunya. */ biaya: AturanNota; menu: { id: Id; nama: string; kelompok: string; satuan: { id: Id; nama: string; harga: Rupiah }[] }[] }
/** `id` dibuat acak di HP pembeli, jadi kiriman ulang nggak jadi dua. */
export interface KirimMeja { kode: string; id: Id; baris: { barang_id: Id; satuan_id: Id; jumlah: number; catatan: string }[]; total: Rupiah }
export interface BarisMeja { nama: string; satuan: string; jumlah: number; total: Rupiah; catatan: string }
export interface PesananMeja { id: Id; status: 'menunggu' | 'diterima' | 'ditolak' | 'lewat'; alasan: string | null; total: Rupiah; waktu: Waktu; baris: BarisMeja[] }
export interface MintaMeja { id: Id; meja: number; area: string; status: 'menunggu' | 'diterima' | 'ditolak'; waktu: Waktu; baris: BarisMeja[]; total: Rupiah; /** Harga sekarang. Kosong kalau ada menunya yang udah nggak dijual. */ total_kini: Rupiah | null; alasan: string | null; pemutus: string | null }
export interface PermintaanMeja { buka: boolean; /** Kodenya udah pernah dibuat. */ siap: boolean; isi: MintaMeja[] }
export interface KodeMeja { meja: number; area: string; kode: string | null }
export interface LayananBooking { barang_id: Id; satuan_id: Id; nama: string; satuan: string; harga: Rupiah; menit: number }
/** Yang dilihat pelanggan dari tautan booking. `hari` isinya tanggal yang dibuka. */
export interface HalamanBooking { usaha: string; cabang: string; zona_waktu: string; aturan: string; /** Kalau ada, harganya udah termasuk pajak ini. */ pajak_nama?: string; hari: string[]; layanan: LayananBooking[] }
/** Cuma kosong atau penuh, tanpa nama siapa pun. */
export interface JamBooking { waktu: Waktu; kosong: boolean; harga: Rupiah }
/** `id` dibuat acak di HP pelanggan, jadi kiriman ulang nggak jadi dua. */
export interface KirimBooking { kode: string; id: Id; barang_id: Id; satuan_id: Id; mulai: Waktu; nama: string; nomor_wa: string; catatan: string; total: Rupiah }
export interface KeadaanBooking { id: Id; status: 'menunggu' | 'diterima' | 'ditolak' | 'lewat' | 'dibatalkan'; layanan: string; mulai: Waktu; selesai: Waktu; total: Rupiah; alasan: string | null }
export interface AturanBooking { buka: boolean; /** 0 adalah Minggu. */ hari: number[]; mulai: string; selesai: string; /** Berapa orang yang bisa dilayani bareng. */ bareng: number; /** Paling mepet berapa jam sebelumnya. */ mepet: number; /** Paling jauh berapa hari ke depan. */ jauh: number; aturan: string; layanan: { barang_id: Id; satuan_id: Id; menit: number }[]; versi: number }
export interface MintaBooking { id: Id; status: 'menunggu' | 'diterima' | 'ditolak'; layanan: string; nama: string; nomor_wa: string | null; catatan: string; mulai: Waktu; selesai: Waktu; total: Rupiah; total_kini: Rupiah | null; waktu: Waktu; alasan: string | null; pemutus: string | null; kerjaan_id: Id | null }
export interface BookingCabang { aturan: AturanBooking | null; kode: string | null; tutup: string[]; isi: MintaBooking[] }
/** Orang yang perlu dikabari waktu satu hari ditutup. Yang nggak dibatalin harus diberesin uang atau jatahnya sendiri. */
export interface KabarBooking { nama: string; nomor_wa: string | null; judul: string; mulai: Waktu; dibatalin: boolean }
export type JenisGaji = 'bulanan' | 'harian';
export interface OrangGaji { id: Id; nama: string; kerja: boolean; /** Kosong kalau belum diatur. */ gaji: { jenis: JenisGaji; jumlah: Rupiah } | null; /** Hari masuk yang sah. Kosong kalau absensinya mati. */ hari: number | null; /** Absen yang belum disetujui. */ menunggu: number; /** Komisi di cabang ini. Bisa minus. */ komisi: Rupiah }
export interface SlipGaji {
  id: Id; karyawan_id: Id; nama: string; cabang: string; /** Ditulis 2026-12. */ bulan: string; jenis: JenisGaji; tarif: Rupiah; hari: number | null; /** Yang tercatat di absensi waktu dibayar. */ hari_absen: number | null; pokok: Rupiah; komisi: Rupiah;
  /** Jumlah minus berarti potongan. */ baris: { nama: string; jumlah: Rupiah }[]; total: Rupiah; cara: CaraBayar; waktu: Waktu; batal: boolean;
}
export interface GajiCabang { bulan: string; orang: OrangGaji[]; /** Slip bulan itu di semua cabang. */ slip: SlipGaji[]; /** Paketnya udah turun, cuma bisa dibaca. */ berhenti: boolean }
/** `total` yang dilihat pemilik. Ditolak kalau beda dari hitungan server. */
export interface KirimGaji { bulan: string; hari: number | null; baris: { nama: string; jumlah: Rupiah; potong: boolean }[]; total: Rupiah; cara: CaraBayar }
export type JenisDokumen = 'penawaran' | 'surat_kerja' | 'serah_terima';
/** Disalin dari pesanannya waktu dibuat, lalu terkunci. */
export interface IsiDokumen { usaha: string; tempat: string; telepon: string; /** Nggak pernah ikut di tautan umum. */ penerima?: string; nomor_pesanan: string; judul: string; baris: NotaPublik['baris']; potongan?: Rupiah; lain?: Rupiah; tambahan?: Tambahan[]; total: Rupiah; catatan: string; syarat: string; penanda: string }
export interface Dokumen { id: Id; jenis: JenisDokumen; nomor: string; versi: number; isi: IsiDokumen; /** Tanggal terakhir berlaku, cuma di penawaran. */ berlaku: string | null; dibuat: Waktu; oleh: string; /** Tautannya lagi hidup. */ dibagikan: boolean; disetujui: Waktu | null }
export interface DokumenPublik extends Omit<Dokumen, 'id' | 'oleh' | 'dibagikan'> { /** Salah berarti udah ada versi yang lebih baru. */ terbaru: boolean; lewat: boolean; batal: boolean; zona_waktu: string; hias?: HiasNota; logo?: string }
export interface AturanDokumen { syarat: string; penanda: string; versi: number }
export interface KabarTim { id: Id; judul: string; isi: string; nada: 'biasa' | 'penting' }

/** Pesan yang dikirim sendiri sama orangnya. Isinya jangan diubah. */
export interface PesanWa { nomor: string; pesan: string; menit: number }
/** Jalan yang beneran bisa ngirim kode sekarang. `wa_berhenti` berarti biasanya ada, tapi lagi putus, dibatasi, atau jatahnya habis. */
export interface CaraPulih { wa: boolean; wa_berhenti: boolean; email: boolean }
/** `siap` kosong berarti timnya masih nunggu disetujui. `kode` berarti kodenya udah dibuat. */
export interface BantuanMasuk { diminta: Waktu; siap: Waktu | null; kode: boolean }
/** `berubah` menyebut bagiannya, misalnya dapur, meja, atau booking. Bintang berarti ambil semuanya. */
export type KabarUbah = { berubah: (bagian: string) => void; sambung: (nyambung: boolean) => void };
export interface Layanan {
  petaUsaha(): Promise<Hasil<PetaUsaha>>;
  ceritakan(giliran: GiliranCerita): Promise<Hasil<JawabanAi>>;
  daftar(isi: KirimDaftar): Promise<Hasil<Sesi>>;
  /** `ingat` nyala dari awal, jadi nggak perlu masuk berulang di perangkat sendiri. */
  masuk(nomorWa: string, kataSandi: string, ingat?: boolean): Promise<Hasil<Sesi>>;
  keluar(): Promise<Hasil<null>>;
  sesi(): Promise<Hasil<Sesi>>;
  // Jawabannya selalu sama, terdaftar atau tidak, supaya orang lain tidak bisa menebak akun.
  mintaKodeSandi(email: string): Promise<Hasil<null>>;
  /** Kodenya dicek server dulu sebelum kata sandi baru ditanya. Kodenya belum terpakai. */
  cekKode(dari: 'wa' | 'email' | 'tim', akun: string, kode: string): Promise<Hasil<null>>;
  /** Begitu berhasil langsung masuk. Semua perangkat lain keluar. Begitu juga dua cara di bawah. */
  gantiSandi(email: string, kode: string, kataSandi: string): Promise<Hasil<Sesi>>;
  /** Lewat WA cuma ada kalau nomor tim lagi nyambung. */
  caraPulih(): Promise<Hasil<CaraPulih>>;
  /** Kodenya baru dibalas sesudah orangnya ngirim pesan ini dari nomor WA akunnya, dan nomornya udah pernah dicek. */
  mintaKodeWa(nomorWa: string): Promise<Hasil<PesanWa>>;
  gantiSandiWa(nomorWa: string, kode: string, kataSandi: string): Promise<Hasil<Sesi>>;
  /** Kodenya dikasih tim, waktu WA dan email dua-duanya nggak bisa. */
  gantiSandiTim(nomorWa: string, kode: string, kataSandi: string): Promise<Hasil<Sesi>>;
  /** Ada yang lagi minta tim buat dibantu masuk ke akun ini. Null berarti nggak ada. */
  bantuanMasuk(): Promise<Hasil<BantuanMasuk | null>>;
  tolakBantuanMasuk(): Promise<Hasil<null>>;
  /** Buktikan nomor WA akun ini, sekali aja. */
  buktikanNomor(): Promise<Hasil<PesanWa>>;
  cekNomor(kode: string): Promise<Hasil<null>>;
  /** Kata sandi boleh kosong buat yang baru daftar. Kalau servernya tetap minta, salahnya ada di isian kata_sandi. */
  mintaKodeEmail(email: string, kataSandi: string): Promise<Hasil<null>>;
  cekEmail(kode: string): Promise<Hasil<null>>;
  /** Pindah ke usaha lain milik akun yang sama. */
  pilihUsaha(id: Id): Promise<Hasil<null>>;
  modul(bisnisId: Id, cabangId: Id | null): Promise<Hasil<ModulEfektif[]>>;
  ringkasan(bisnisId: Id, cabangId: Id | null, periode: Periode): Promise<Hasil<Ringkasan>>;
  laporan(bisnisId: Id, cabangId: Id | null, periode: Periode): Promise<Hasil<Laporan>>;
  laporanDetail(bisnisId: Id, cabangId: Id | null, periode: PeriodePanjang): Promise<Hasil<LaporanDetail>>;
  /** Dijawab dari laporan yang boleh dilihat penanya. Nggak bisa mengubah apa pun. `sebelumnya` paling banyak dua pertanyaan. */
  tanyaLaporan(bisnisId: Id, cabangId: Id | null, periode: PeriodePanjang, tanya: string, sebelumnya: string[]): Promise<Hasil<JawabanAI>>;
  kerjaan(cabangId: Id, modul: string, lanjut?: string): Promise<Hasil<Halaman<Kerjaan>>>;
  tambahKerjaan(cabangId: Id, modul: string, isi: KirimKerjaan): Promise<Hasil<Kerjaan>>;
  ubahKerjaan(cabangId: Id, kerjaanId: Id, isi: Omit<KirimKerjaan, 'dibayar' | 'cara_bayar'>): Promise<Hasil<Kerjaan>>;
  ubahTahap(cabangId: Id, kerjaanId: Id, tahap: string): Promise<Hasil<Kerjaan>>;
  /** Maju beberapa tahap sekaligus. Kalau satu tahap gagal, tidak ada yang berubah. */
  majukan(cabangId: Id, kerjaanId: Id, tujuan: string): Promise<Hasil<Kerjaan>>;
  catatKerjaan(cabangId: Id, kerjaanId: Id, isi: { centang?: string[]; rincian?: Record<string, string>; revisi?: number }): Promise<Hasil<Kerjaan>>;
  /** Menghitung bahan titipan pelanggan. Pesanannya belum bisa selesai selama ada yang belum dihitung. */
  catatBahan(cabangId: Id, kerjaanId: Id, bahan: BahanTitipan[]): Promise<Hasil<Kerjaan>>;
  bulanan(cabangId: Id, modul: string): Promise<Hasil<Halaman<Bulanan>>>;
  /** Tagihan bulan ini langsung dibuat. */
  tambahBulanan(cabangId: Id, modul: string, isi: KirimBulanan): Promise<Hasil<Bulanan>>;
  /** Tagihan yang udah ada nggak ikut berubah. Yang udah berhenti nggak bisa dijalanin lagi. */
  ubahBulanan(cabangId: Id, id: Id, isi: Omit<KirimBulanan, 'pelanggan_id'> & { status: Bulanan['status'] }): Promise<Hasil<Bulanan>>;
  bawaan(cabangId: Id): Promise<Hasil<Halaman<Bawaan>>>;
  bawaBarang(cabangId: Id, isi: KirimBawaan): Promise<Hasil<Bawaan>>;
  /** Yang laku jadi nota, yang balik masuk stok, yang hilang dihitung rugi. */
  cekBawaan(cabangId: Id, id: Id, isi: CekBawaan): Promise<Hasil<{ bawaan: Bawaan; nota: Transaksi | null; kembalian: Rupiah }>>;
  /** Putaran pesanan berikutnya di meja yang sama. */
  tambahPesanan(cabangId: Id, kerjaanId: Id, isi: PilihBarang[]): Promise<Hasil<Kerjaan>>;
  kirimBarang(cabangId: Id, kerjaanId: Id, jumlah: Desimal[]): Promise<Hasil<Kerjaan>>;
  /** Yang ditagih cuma yang beneran diterima tokonya. `cara` dipakai kalau bayarnya jadi lebih. */
  terimaKiriman(cabangId: Id, kerjaanId: Id, isi: { jumlah: Desimal[]; alasan: string; cara?: CaraBayar }): Promise<Hasil<Kerjaan>>;
  serahkanSewa(cabangId: Id, kerjaanId: Id, isi: { jaminan: Rupiah; cara: CaraBayar; kondisi: string; centang: string[] }): Promise<Hasil<Kerjaan>>;
  /** `denda` diambil dari jaminan. `rawat` menahan barangnya sampai siap disewa lagi. */
  terimaSewa(cabangId: Id, kerjaanId: Id, isi: { denda: Rupiah; alasan: string; cara: CaraBayar; centang: string[]; rawat: boolean; /** Kosong berarti semua sisanya balik. */ jumlah?: Desimal[]; /** Yang nggak balik dianggap hilang, jadi sewanya ditutup. */ hilang?: boolean }): Promise<Hasil<Kerjaan>>;
  /** Yang tadi dirawat udah bisa disewakan lagi. */
  siapSewa(cabangId: Id, kerjaanId: Id): Promise<Hasil<Kerjaan>>;
  ambilSebagian(cabangId: Id, kerjaanId: Id, jumlah: Desimal[]): Promise<Hasil<Kerjaan>>;
  /** Satu tanggal cuma dihitung sekali. `batal` menghapus absen yang salah tekan. */
  absen(cabangId: Id, kerjaanId: Id, tanggal: string, batal?: boolean): Promise<Hasil<Kerjaan>>;
  /** Isi pesanannya masuk rencana produksi. Sekali simpan, jadi nggak pernah dobel. */
  rencanakan(cabangId: Id, kerjaanId: Id): Promise<Hasil<Kerjaan>>;
  simpanKelas(cabangId: Id, id: Id | null, isi: Omit<Kelas, 'id' | 'cabang_id'>): Promise<Hasil<Kelas>>;
  hapusKelas(cabangId: Id, id: Id): Promise<Hasil<null>>;
  aturJamRamai(bisnisId: Id, isi: JamRamai[]): Promise<Hasil<Bisnis>>;
  aturWadah(bisnisId: Id, isi: NonNullable<Bisnis['wadah']>): Promise<Hasil<Bisnis>>;
  /** `jaminan` adalah uang yang diterima. Yang dikembalikan dihitung sendiri dari wadah yang balik. */
  catatWadah(cabangId: Id, isi: { pelanggan_id: Id; nama: string; keluar: number; kembali: number; hilang: number; jaminan: Rupiah; cara: CaraBayar }): Promise<Hasil<Pelanggan>>;
  aturPoin(bisnisId: Id, isi: AturanPoin): Promise<Hasil<Bisnis>>;
  /** Poin yang masih dipegang semua pelanggan. Cuma buat pemilik. */
  /** Biaya layanan, pajak, ongkir, dan pembulatan. Cuma pemilik, dan nota yang udah jadi nggak ikut berubah. */
  aturBiaya(bisnisId: Id, isi: AturanNota): Promise<Hasil<Bisnis>>;
  poinDipegang(bisnisId: Id): Promise<Hasil<PoinDipegang>>;
  riwayatPoin(bisnisId: Id, pelangganId: Id): Promise<Hasil<Halaman<GerakPoin>>>;
  aturanKomisi(bisnisId: Id): Promise<Hasil<AturanKomisi[]>>;
  /** Mengganti seluruh daftarnya. Cuma pemilik, dan cuma berlaku buat yang berikutnya. */
  aturKomisi(bisnisId: Id, isi: IsiAturanKomisi[]): Promise<Hasil<Bisnis>>;
  /** Karyawan biasa cuma dapat barisnya sendiri. */
  komisi(cabangId: Id): Promise<Hasil<KomisiCabang>>;
  riwayatKomisi(cabangId: Id, karyawanId: Id): Promise<Hasil<Halaman<GerakKomisi>>>;
  kerjaanKomisi(cabangId: Id, kerjaanId: Id): Promise<Hasil<KerjaanKomisi>>;
  bagiKomisi(cabangId: Id, kerjaanId: Id, isi: { orang: { karyawan_id: Id; persen: number }[]; versi: number }): Promise<Hasil<KerjaanKomisi>>;
  /** `sisa` angka yang dilihat di layar. Kalau servernya beda, ditolak. */
  cekKomisi(cabangId: Id, karyawanId: Id, sisa: Rupiah): Promise<Hasil<null>>;
  bayarKomisi(cabangId: Id, karyawanId: Id, isi: { sisa: Rupiah; cara: CaraBayar }): Promise<Hasil<null>>;
  riwayatWadah(bisnisId: Id, pelangganId: Id): Promise<Hasil<Halaman<GerakWadah>>>;
  /** Membetulkan tanggal, nomor, dan jumlah tiap batch sekaligus. */
  aturBatch(cabangId: Id, barangId: Id, isi: (Omit<Batch, 'id'> & { id: Id | null })[], alasan: string): Promise<Hasil<Barang>>;
  aturMeja(cabangId: Id, area: AreaMeja[]): Promise<Hasil<Bisnis>>;
  /** Membaca tulisan bebas jadi isian. Tidak menyimpan apa pun, jadi hasilnya selalu diperiksa orangnya dulu. */
  isiOtomatis(cabangId: Id, form: FormAI, teks: string): Promise<Hasil<IsiAI>>;
  bayarKerjaan(cabangId: Id, kerjaanId: Id, jumlah: Rupiah, cara: CaraBayar): Promise<Hasil<Kerjaan>>;
  batalkanKerjaan(cabangId: Id, kerjaanId: Id, isi: { alasan: string; uang_kembali: CaraBayar | null; /** Tetap ditagih walau batal, misalnya biaya periksa. */ biaya?: Rupiah; /** Bahannya terlanjur kepakai, jadi dihitung rugi dan stoknya nggak balik. */ terpakai?: boolean }): Promise<Hasil<Kerjaan>>;
  hapusKerjaan(cabangId: Id, kerjaanId: Id): Promise<Hasil<null>>;
  petugas(cabangId: Id): Promise<Hasil<string[]>>;
  barang(cabangId: Id, cari: string, lanjut?: string): Promise<Hasil<Halaman<Barang>>>;
  tambahBarang(cabangId: Id, isi: KirimBarang): Promise<Hasil<Barang>>;
  ubahBarang(cabangId: Id, barangId: Id, isi: Omit<KirimBarang, 'stok' | 'varian'>): Promise<Hasil<Barang>>;
  /** Barang yang sudah pernah dipakai cuma diarsipkan, supaya riwayatnya tidak putus. */
  hapusBarang(cabangId: Id, barangId: Id): Promise<Hasil<{ diarsipkan: boolean }>>;
  pulihkanBarang(cabangId: Id, barangId: Id): Promise<Hasil<Barang>>;
  /** Memberi kode ke satuan yang belum punya, dipakai waktu cetak label. Yang sudah punya nggak diganti. */
  buatKode(cabangId: Id, satuanIds: Id[]): Promise<Hasil<{ satuan_id: Id; kode: string }[]>>;
  ubahStok(cabangId: Id, barangId: Id, stok: Desimal, alasan: string): Promise<Hasil<Barang>>;
  jual(cabangId: Id, isi: KirimJual): Promise<Hasil<Transaksi & { kembalian: Rupiah }>>;
  /** Pesanan yang dibayar belakangan, misalnya makan di tempat. */
  pesan(cabangId: Id, isi: Pick<KirimJual, 'isi' | 'rincian' | 'asal_harga' | 'diskon' | 'alur' | 'ongkir'>): Promise<Hasil<Kerjaan>>;
  /** Menghitung tanpa menyimpan, dipakai layar sebelum menyimpan apa pun. */
  hitungKeranjang(cabangId: Id, isi: Pick<KirimJual, 'isi' | 'diskon' | 'pelanggan_id' | 'asal_harga'>): Promise<Hasil<{ baris: BarisNota[]; awal: Rupiah; total: Rupiah; persen: number; perlu_izin: boolean }>>;
  tahanan(cabangId: Id): Promise<Hasil<Halaman<Tahanan>>>;
  tahan(cabangId: Id, isi: KirimTahan): Promise<Hasil<Tahanan>>;
  hapusTahanan(cabangId: Id, id: Id): Promise<Hasil<null>>;
  permintaan(cabangId: Id): Promise<Hasil<Halaman<Permintaan>>>;
  putuskan(cabangId: Id, id: Id, setuju: boolean, catatan: string): Promise<Hasil<null>>;
  /** Untuk yang tidak boleh mengembalikan uang sendiri. */
  ajukanRetur(cabangId: Id, transaksiId: Id, isi: KirimRetur): Promise<Hasil<null>>;
  aturDiskon(cabangId: Id, kerjaanId: Id, isi: { diskon: Potongan | null; alasan: string }): Promise<Hasil<Kerjaan>>;
  transaksi(cabangId: Id, lanjut?: string): Promise<Hasil<Halaman<Transaksi>>>;
  kembalikan(cabangId: Id, transaksiId: Id, isi: KirimRetur): Promise<Hasil<Transaksi>>;
  riwayatStok(cabangId: Id, barangId: Id | null): Promise<Hasil<Halaman<MutasiStok>>>;
  catatRusak(cabangId: Id, barangId: Id, jumlah: Desimal, alasan: string, batchId?: Id | null): Promise<Hasil<Barang>>;
  /** Hitung fisik banyak barang sekaligus. Yang sama dengan catatan tidak dicatat. */
  hitungFisik(cabangId: Id, isi: { barang_id: Id; stok: Desimal }[]): Promise<Hasil<{ beda: number }>>;
  pindahan(cabangId: Id): Promise<Hasil<Halaman<Pindahan>>>;
  kirimStok(cabangId: Id, isi: { ke: Id; catatan: string; baris: { barang_id: Id; jumlah: Desimal }[] }): Promise<Hasil<Pindahan>>;
  terimaStok(cabangId: Id, id: Id, isi: { diterima: Desimal[]; alasan: string }): Promise<Hasil<Pindahan>>;
  batalkanPindahan(cabangId: Id, id: Id): Promise<Hasil<Pindahan>>;
  imporBarang(cabangId: Id, isi: KirimBarang[]): Promise<Hasil<{ masuk: number; ditolak: { nama: string; sebab: string }[] }>>;
  biayaRutin(cabangId: Id): Promise<Hasil<Halaman<BiayaRutin>>>;
  simpanRutin(cabangId: Id, id: Id | null, isi: Omit<BiayaRutin, 'id'>): Promise<Hasil<BiayaRutin>>;
  hapusRutin(cabangId: Id, id: Id): Promise<Hasil<null>>;
  pemasok(bisnisId: Id): Promise<Hasil<Halaman<Pemasok & { tagihan: Rupiah }>>>;
  simpanPemasok(bisnisId: Id, id: Id | null, isi: Omit<Pemasok, 'id'>): Promise<Hasil<Pemasok>>;
  hapusPemasok(bisnisId: Id, id: Id): Promise<Hasil<null>>;
  bayarBelanja(cabangId: Id, belanjaId: Id, jumlah: Rupiah, cara: CaraBayar): Promise<Hasil<Belanja>>;
  /** Uang yang kelebihan dibayar atau dari barang yang dibalikin, sudah diterima lagi dari pemasok. */
  uangBalikPemasok(cabangId: Id, belanjaId: Id, jumlah: Rupiah, cara: CaraBayar): Promise<Hasil<Belanja>>;
  returBelanja(cabangId: Id, belanjaId: Id, isi: { jumlah: Desimal[]; alasan: string }): Promise<Hasil<Belanja>>;
  riwayatPelanggan(bisnisId: Id, pelangganId: Id): Promise<Hasil<RiwayatPelanggan>>;
  aktivitas(bisnisId: Id): Promise<Hasil<Halaman<Aktivitas>>>;
  catatLaci(cabangId: Id, isi: Pick<GerakLaci, 'jenis' | 'jumlah' | 'alasan'>): Promise<Hasil<Shift>>;
  aturCabang(bisnisId: Id, cabangId: Id, isi: { zona_waktu: string; jam: Cabang['jam']; perangkat: Perangkat[] }): Promise<Hasil<Cabang>>;
  aturJeda(bisnisId: Id, menit: number): Promise<Hasil<Bisnis>>;
  /** Cabang null berarti bawaan semua cabang. `alur` null berarti cabangnya balik ikut bawaan. Yang sudah jalan tidak berubah. */
  aturAlur(bisnisId: Id, cabangId: Id | null, alur: string[] | null): Promise<Hasil<Bisnis>>;
  pengeluaran(cabangId: Id): Promise<Hasil<Halaman<Pengeluaran>>>;
  catatPengeluaran(cabangId: Id, isi: Pick<Pengeluaran, 'untuk' | 'kelompok' | 'jumlah'> & Partial<Pick<Pengeluaran, 'cara' | 'kerjaan_id' | 'rutin_id'>>): Promise<Hasil<Pengeluaran>>;
  batalkanPengeluaran(cabangId: Id, id: Id, alasan: string): Promise<Hasil<Pengeluaran>>;
  belanja(cabangId: Id): Promise<Hasil<Halaman<Belanja>>>;
  tambahBelanja(cabangId: Id, isi: KirimBelanja): Promise<Hasil<Belanja>>;
  /** Tanpa `jumlah` berarti semua sisanya datang. */
  terimaBelanja(cabangId: Id, belanjaId: Id, jumlah?: Desimal[], batch?: Pick<Batch, 'kode' | 'kedaluwarsa'>[]): Promise<Hasil<Belanja>>;
  /** Kalau sudah datang sebagian, yang batal cuma sisanya. `uang_kembali` wajib kalau sudah ada yang dibayar. */
  batalkanBelanja(cabangId: Id, belanjaId: Id, uang_kembali?: CaraBayar): Promise<Hasil<Belanja>>;
  pelanggan(bisnisId: Id): Promise<Hasil<Halaman<Pelanggan>>>;
  tambahPelanggan(bisnisId: Id, isi: Pick<Pelanggan, 'nama' | 'nomor_wa'> & Partial<Pick<Pelanggan, 'batas' | 'kelompok' | 'alamat' | 'catatan'>>): Promise<Hasil<Pelanggan>>;
  ubahPelanggan(bisnisId: Id, pelangganId: Id, isi: Pick<Pelanggan, 'nama' | 'nomor_wa' | 'batas' | 'kelompok' | 'alamat' | 'catatan'>): Promise<Hasil<Pelanggan>>;
  hapusPelanggan(bisnisId: Id, pelangganId: Id): Promise<Hasil<null>>;
  bayarUtang(cabangId: Id, pelangganId: Id, jumlah: Rupiah, cara: CaraBayar): Promise<Hasil<Pelanggan>>;
  karyawan(bisnisId: Id): Promise<Hasil<Halaman<Karyawan>>>;
  tambahKaryawan(bisnisId: Id, isi: { nama: string; nomor_wa: string; jabatan: string; peran: string; cabang_id: Id }): Promise<Hasil<Karyawan>>;
  ubahKaryawan(bisnisId: Id, karyawanId: Id, isi: { nama: string; nomor_wa: string; cabang_id: Id; aktif: boolean; jam?: JamKerja | null }): Promise<Hasil<Karyawan>>;
  hapusKaryawan(bisnisId: Id, karyawanId: Id): Promise<Hasil<null>>;
  gantiPeranKaryawan(bisnisId: Id, karyawanId: Id, peran: string): Promise<Hasil<Karyawan>>;
  daftarPeran(bisnisId: Id): Promise<Hasil<Halaman<PeranUsaha & { dipakai: number }>>>;
  // id null berarti peran baru. Cuma pemilik.
  simpanPeran(bisnisId: Id, id: string | null, isi: IsiPeran): Promise<Hasil<PeranUsaha>>;
  hapusPeran(bisnisId: Id, id: string): Promise<Hasil<null>>;
  /** null berarti kasir belum pernah dibuka di cabang ini. */
  shift(cabangId: Id): Promise<Hasil<Shift | null>>;
  riwayatShift(cabangId: Id): Promise<Hasil<Halaman<Shift>>>;
  bukaShift(cabangId: Id, modalAwal: Rupiah): Promise<Hasil<Shift>>;
  tutupShift(cabangId: Id, dihitung: Rupiah, alasan: string | null): Promise<Hasil<Shift>>;
  aturHarga(bisnisId: Id, isi: { kelompok: KelompokHarga[]; sales: NonNullable<Bisnis['sales']> }): Promise<Hasil<Bisnis>>;
  // Cuma pemilik.
  logoUsaha(bisnisId: Id): Promise<Hasil<string>>;
  /** `jpeg` dalam base64. Kosong berarti logonya dilepas. */
  aturLogo(bisnisId: Id, jpeg: string | null): Promise<Hasil<Bisnis>>;
  ubahBisnis(bisnisId: Id, isi: { nama: string; nota: IsiNota }): Promise<Hasil<Bisnis>>;
  aturFitur(bisnisId: Id, modul: string, nyala: boolean): Promise<Hasil<null>>;
  tambahanUsaha(bisnisId: Id): Promise<Hasil<TambahanUsaha>>;
  tawarTambahan(bisnisId: Id, isi: MintaTambahan): Promise<Hasil<TawaranTambahan>>;
  aturPerpanjang(bisnisId: Id, id: Id, nyala: boolean): Promise<Hasil<TambahanUsaha>>;
  paketKu(bisnisId: Id): Promise<Hasil<PaketKu>>;
  tawarPaket(bisnisId: Id, isi: MintaPaket): Promise<Hasil<TawaranPaket>>;
  pembayaran(bisnisId: Id): Promise<Hasil<Pembayaran[]>>;
  /** `tagih` total yang dilihat pemilik. Kalau beda sama hitungan server, ditolak. `id_kirim` yang sama selalu jadi satu tagihan. */
  mulaiBayar(bisnisId: Id, isi: { untuk: UntukBayar; id_kirim: Id; tagih: Rupiah }): Promise<Hasil<Pembayaran>>;
  cekBayar(bisnisId: Id, id: Id): Promise<Hasil<Pembayaran>>;
  /** Minta kode bayar buat tagihan yang masih menunggu. Yang masih hidup dipakai lagi. */
  bukaBayar(bisnisId: Id, id: Id): Promise<Hasil<Pembayaran>>;
  /** Cuma jalan di masa uji dan data contoh. */
  simulasiBayar(bisnisId: Id, id: Id, lunas: boolean): Promise<Hasil<Pembayaran>>;
  batalBayar(bisnisId: Id, id: Id): Promise<Hasil<Pembayaran>>;
  /** Satu bulan, ditulis 2026-12. Karyawan cuma dapat catatannya sendiri. */
  absensi(bisnisId: Id, bulan: string): Promise<Hasil<IsiAbsensi>>;
  absenKerja(bisnisId: Id, isi: KirimAbsen): Promise<Hasil<Absen>>;
  /** `lama` wajib kalau udah punya PIN. */
  aturPinAbsen(bisnisId: Id, isi: { pin: string; lama?: string }): Promise<Hasil<null>>;
  /** Buat yang lupa. Orangnya bikin PIN baru sendiri. */
  hapusPinAbsen(bisnisId: Id, karyawanId: Id): Promise<Hasil<null>>;
  /** Alamat gambar yang bisa langsung dipasang di layar. */
  fotoAbsen(bisnisId: Id, id: Id, saat: 'masuk' | 'pulang'): Promise<Hasil<string>>;
  ajukanIzin(bisnisId: Id, isi: { tanggal: string; jenis: 'izin' | 'sakit'; alasan: string }): Promise<Hasil<Absen>>;
  putuskanIzin(bisnisId: Id, id: Id, boleh: boolean): Promise<Hasil<Absen>>;
  /** Betulin jam yang kelupaan. Jam lamanya tetap kesimpan di `ubahan`. */
  betulinAbsen(bisnisId: Id, isi: { karyawan_id: Id; tanggal: string; masuk: string; pulang: string; alasan: string }): Promise<Hasil<Absen>>;
  aturAbsensi(bisnisId: Id, isi: { toleransi: number; wajib_foto: boolean }): Promise<Hasil<null>>;
  /** Cuma selama masa coba, dan nggak bayar. */
  cobaPaket(bisnisId: Id, paket: string): Promise<Hasil<PaketKu>>;
  bantuan(bisnisId: Id): Promise<Hasil<Bantuan[]>>;
  kirimBantuan(bisnisId: Id, isi: { kelompok: string; judul: string; isi: string; mendesak?: boolean }): Promise<Hasil<Bantuan>>;
  balasBantuan(bisnisId: Id, id: Id, isi: string): Promise<Hasil<Bantuan>>;
  tutupBantuan(bisnisId: Id, id: Id): Promise<Hasil<Bantuan>>;
  /** Setuju mengunci isi tawarannya. Bulan pertamanya dibayar lewat jalan bayar yang biasa. */
  jawabKhusus(bisnisId: Id, tiketId: Id, setuju: boolean): Promise<Hasil<Bantuan>>;
  langkahKhusus(bisnisId: Id, tiketId: Id, isi: LangkahKhusus): Promise<Hasil<Bantuan>>;
  /** Uang balik, rekening, dan Saldo. Semuanya cuma buat pemilik, dan yang memutuskan selalu tim. */
  uangBalik(bisnisId: Id): Promise<Hasil<UangBalikKu>>;
  mintaBalik(bisnisId: Id, isi: { pembayaran: Id; alasan: AlasanBalik; cerita: string; tujuan: TujuanBalik }): Promise<Hasil<UangBalikKu>>;
  langkahBalik(bisnisId: Id, id: Id, isi: { apa: 'batal' | 'ulang' | 'tujuan'; catatan?: string; tujuan?: TujuanBalik; versi: number }): Promise<Hasil<UangBalikKu>>;
  aturRekening(bisnisId: Id, isi: { bank: string; nomor: string; pemilik: string; kata_sandi: string }): Promise<Hasil<UangBalikKu>>;
  cairkan(bisnisId: Id, isi: { jumlah: Rupiah; kata_sandi: string; id_kirim: Id }): Promise<Hasil<UangBalikKu>>;
  batalCair(bisnisId: Id, id: Id): Promise<Hasil<UangBalikKu>>;
  /** Saldonya harus cukup buat seluruh tagihan. */
  bayarSaldo(bisnisId: Id, pembayaranId: Id, tagih: Rupiah): Promise<Hasil<Pembayaran>>;
  /** Langkah pelanggan di sesi Bantuan atur usaha. */
  langkahSesi(bisnisId: Id, tiketId: Id, sesiId: Id, isi: LangkahSesi): Promise<Hasil<Bantuan>>;
  tawarKhusus(bisnisId: Id, tiketId: Id): Promise<Hasil<TawaranPaket>>;
  /** Total pesanan alat ditambah biaya bayarnya. */
  tawarAlat(bisnisId: Id, pesananId: Id): Promise<Hasil<Pick<TawaranPaket, 'baris' | 'total' | 'berlaku' | 'biaya' | 'bisa_bayar'>>>;
  pesananAlat(bisnisId: Id): Promise<Hasil<PesananAlat[]>>;
  pesanAlat(bisnisId: Id, isi: MintaAlat & { id_kirim: Id }): Promise<Hasil<PesananAlat>>;
  /** Yang boleh dilakukan pemilik: batal sebelum dibayar, terima barangnya, dan nyatain tes cetaknya berhasil. */
  ubahPesananAlat(bisnisId: Id, id: Id, aksi: 'batal' | 'terima' | 'tes_cetak'): Promise<Hasil<PesananAlat>>;
  klaimAlat(bisnisId: Id, id: Id, isi: LaporAlat): Promise<Hasil<PesananAlat>>;
  langkahLapor(bisnisId: Id, id: Id, klaimId: Id, isi: LangkahLapor): Promise<Hasil<PesananAlat>>;
  /** Tautan sekali pakai, berlaku 3 hari. Yang lama langsung mati. */
  undang(bisnisId: Id, karyawanId: Id): Promise<Hasil<Undangan>>;
  lihatUndangan(kode: string): Promise<Hasil<IsiUndangan>>;
  terimaUndangan(kode: string, kataSandi: string): Promise<Hasil<Sesi>>;
  /** Bikin tautan buat pembeli. Dipanggil dua kali tetap dapat kode yang sama. */
  bagikanNota(cabangId: Id, jenis: 'transaksi' | 'kerjaan', id: Id): Promise<Hasil<{ kode: string; /** Nomor WA yang ditulis pembeli toko online. */ nomor?: string }>>;
  /** Tautan yang udah kesebar langsung mati. */
  cabutNota(cabangId: Id, jenis: 'transaksi' | 'kerjaan', id: Id): Promise<Hasil<null>>;
  /* Tanpa akun, dari QR meja. */
  menuMeja(kode: string): Promise<Hasil<MenuMeja>>;
  pesanMeja(isi: KirimMeja): Promise<Hasil<PesananMeja>>;
  pesananMeja(kode: string, id: Id): Promise<Hasil<PesananMeja>>;
  permintaanMeja(cabangId: Id): Promise<Hasil<PermintaanMeja>>;
  bukaPesanMeja(cabangId: Id, buka: boolean): Promise<Hasil<null>>;
  /** Masuk dapur, atau ke keranjang kasir kalau cabangnya bayar dulu. */
  terimaMeja(cabangId: Id, id: Id, total: Rupiah): Promise<Hasil<{ ke: 'dapur' | 'kasir' }>>;
  tolakMeja(cabangId: Id, id: Id, alasan: string): Promise<Hasil<null>>;
  kodeMeja(cabangId: Id): Promise<Hasil<KodeMeja[]>>;
  gantiKodeMeja(cabangId: Id, meja: number[]): Promise<Hasil<KodeMeja[]>>;
  /* Tanpa akun, dari tautan booking. */
  halamanBooking(kode: string): Promise<Hasil<HalamanBooking>>;
  jamBooking(kode: string, barangId: Id, satuanId: Id, hari: string): Promise<Hasil<JamBooking[]>>;
  kirimBooking(isi: KirimBooking): Promise<Hasil<KeadaanBooking>>;
  keadaanBooking(kode: string, id: Id): Promise<Hasil<KeadaanBooking>>;
  booking(cabangId: Id): Promise<Hasil<BookingCabang>>;
  aturBooking(cabangId: Id, isi: AturanBooking): Promise<Hasil<BookingCabang>>;
  gantiTautanBooking(cabangId: Id): Promise<Hasil<BookingCabang>>;
  terimaBooking(cabangId: Id, id: Id, isi: { total: Rupiah; petugas: string | null; ruangan: string }): Promise<Hasil<null>>;
  tolakBooking(cabangId: Id, id: Id, alasan: string): Promise<Hasil<null>>;
  tutupHari(cabangId: Id, isi: { hari: string; tutup: boolean; alasan: string }): Promise<Hasil<KabarBooking[]>>;
  /* Toko online. Barang, pesanan, dan chatnya milik satu cabang yang membuat tokonya. */
  toko(cabangId: Id): Promise<Hasil<TokoKu>>;
  simpanToko(cabangId: Id, versi: number, isi: IsiToko): Promise<Hasil<TokoKu>>;
  alamatToko(cabangId: Id, slug: string): Promise<Hasil<TokoKu>>;
  /** Terbit pertama dan ganti judul dicek tim dulu, sisanya langsung tampil. */
  terbitkanToko(cabangId: Id, versi: number): Promise<Hasil<TokoKu>>;
  bukaToko(cabangId: Id, buka: boolean): Promise<Hasil<TokoKu>>;
  contohToko(cabangId: Id): Promise<Hasil<HalamanToko>>;
  daftarFotoToko(cabangId: Id): Promise<Hasil<{ items: FotoToko[]; limit: number }>>;
  /** Dua-duanya JPEG base64 yang udah dikecilin di perangkat. */
  tambahFotoToko(cabangId: Id, isi: { large: string; small: string }): Promise<Hasil<FotoToko>>;
  /** Alamat gambarnya, siap dipasang. */
  gambarToko(cabangId: Id, fotoId: Id, besar: boolean): Promise<Hasil<string>>;
  hapusFotoToko(cabangId: Id, fotoId: Id): Promise<Hasil<null>>;
  barangToko(cabangId: Id, pilihan: { cari: string; lanjut?: string }): Promise<Hasil<{ items: BarangToko[]; next?: string; shown: number; limit: number }>>;
  aturBarangToko(cabangId: Id, barangId: Id, isi: AturBarangToko): Promise<Hasil<BarangToko>>;
  pesananToko(cabangId: Id, lanjut?: string): Promise<Hasil<{ items: PesananToko[]; next?: string }>>;
  /** `shipping` cuma diisi kalau ongkirnya belum pasti waktu dipesan. */
  terimaPesananToko(cabangId: Id, id: Id, isi: { total: Rupiah; shipping?: Rupiah }): Promise<Hasil<PesananToko>>;
  tolakPesananToko(cabangId: Id, id: Id, alasan: string): Promise<Hasil<PesananToko>>;
  /** Menjawab permintaan batal, atau menandai masalahnya beres. `refund_method` diisi kalau uangnya udah masuk. */
  jawabPembeliToko(cabangId: Id, id: Id, isi: { answer: 'cancel' | 'keep' | 'settled'; refund_method?: 'cash' | 'qris' | 'transfer' }): Promise<Hasil<PesananToko>>;
  /** Cuma berlaku di toko ini. */
  blokirPembeliToko(cabangId: Id, id: Id, blokir: boolean): Promise<Hasil<PesananToko>>;
  resiToko(cabangId: Id, id: Id, isi: { shipped_with: string; tracking: string }): Promise<Hasil<PesananToko>>;
  kurirToko(cabangId: Id, id: Id, gram: number): Promise<Hasil<PesananToko>>;
  chatToko(cabangId: Id, lanjut?: string): Promise<Hasil<{ items: ChatToko[]; next?: string }>>;
  isiChatToko(cabangId: Id, id: Id, lanjut?: string): Promise<Hasil<IsiChatToko>>;
  balasChatToko(cabangId: Id, id: Id, isi: { id: Id; text: string }): Promise<Hasil<PesanChatToko>>;
  bacaChatToko(cabangId: Id, id: Id): Promise<Hasil<null>>;
  blokirChatToko(cabangId: Id, id: Id, blokir: boolean): Promise<Hasil<null>>;
  sambungKurir(cabangId: Id, isi: AkunKurir): Promise<Hasil<TokoKu>>;
  lepasKurir(cabangId: Id): Promise<Hasil<null>>;
  gajiCabang(cabangId: Id, bulan: string): Promise<Hasil<GajiCabang>>;
  aturGaji(cabangId: Id, karyawanId: Id, isi: { jenis: JenisGaji; jumlah: Rupiah }): Promise<Hasil<null>>;
  bayarGaji(cabangId: Id, karyawanId: Id, isi: KirimGaji): Promise<Hasil<SlipGaji>>;
  /** Slip yang masuk sendiri. Nggak pernah punya orang lain. */
  slipku(bisnisId: Id): Promise<Hasil<SlipGaji[]>>;
  rencanaBeli(cabangId: Id): Promise<Hasil<RencanaBeli>>;
  aturBeli(cabangId: Id, barangId: Id, isi: { batas: Desimal; satuan_id: Id; lama_kirim: number }): Promise<Hasil<null>>;
  ajukanBeli(cabangId: Id, isi: { catatan: string; baris: { barang_id: Id; jumlah: Desimal }[] }): Promise<Hasil<PengajuanBeli>>;
  /** Jadi belanjaan biasa. Yang mengajukan nggak bisa menyetujui, kecuali pemilik. */
  setujuiBeli(cabangId: Id, id: Id, isi: KirimBelanja): Promise<Hasil<Belanja>>;
  tolakBeli(cabangId: Id, id: Id, alasan: string): Promise<Hasil<null>>;
  dokumen(cabangId: Id, kerjaanId: Id): Promise<Hasil<{ isi: Dokumen[]; /** Syarat bawaan buat dokumen baru. */ syarat: string }>>;
  /** Tiap simpan jadi versi baru. `versi` itu yang terakhir dilihat layar, 0 kalau belum ada. */
  buatDokumen(cabangId: Id, kerjaanId: Id, isi: { jenis: JenisDokumen; catatan: string; syarat: string; berlaku: string | null; versi: number }): Promise<Hasil<Dokumen>>;
  bagikanDokumen(cabangId: Id, kerjaanId: Id, id: Id): Promise<Hasil<{ kode: string }>>;
  cabutDokumen(cabangId: Id, kerjaanId: Id, id: Id): Promise<Hasil<null>>;
  aturanDokumen(bisnisId: Id): Promise<Hasil<AturanDokumen>>;
  aturDokumen(bisnisId: Id, isi: AturanDokumen): Promise<Hasil<AturanDokumen>>;
  /** Dua ini dibuka pembeli lewat tautan, tanpa akun. */
  dokumenPublik(kode: string): Promise<Hasil<DokumenPublik>>;
  setujuiDokumen(kode: string): Promise<Hasil<DokumenPublik>>;
  layarDapur(cabangId: Id): Promise<Hasil<LayarDapur[]>>;
  /** Kodenya tampil di tablet, jadi yang masuk ke dapur cuma tablet yang lagi dipegang. */
  pasangLayar(cabangId: Id, isi: { kode: string; nama: string }): Promise<Hasil<LayarDapur>>;
  cabutLayar(cabangId: Id, id: Id): Promise<Hasil<null>>;
  /** Tiga ini dipakai tabletnya, tanpa akun. */
  mintaKodeLayar(): Promise<Hasil<{ kode: string; sampai: Waktu }>>;
  isiLayar(): Promise<Hasil<IsiLayar>>;
  /** Dikabari begitu ada yang berubah di cabang ini, tanpa bertanya terus. Kosong berarti tablet layar dapur. Kembaliannya buat berhenti. */
  dengar(cabangId: Id | null, kabar: KabarUbah): () => void;
  geserTiket(id: Id, isi: { tahap: string } | { centang: string[] }): Promise<Hasil<null>>;
  notaPublik(kode: string): Promise<Hasil<NotaPublik>>;
  pratinjauJenis(bisnisId: Id, subkategori: string): Promise<Hasil<PratinjauJenis>>;
  gantiJenis(bisnisId: Id, subkategori: string): Promise<Hasil<Bisnis>>;
  /** Cabang yang diistirahatkan nggak bisa dipakai nyatet, tapi catatannya tetap ada. */
  istirahatkanCabang(bisnisId: Id, cabangId: Id, istirahat: boolean): Promise<Hasil<Cabang>>;
  kabarTim(bisnisId: Id): Promise<Hasil<KabarTim[]>>;
  /** `salin` menyalin daftar barang dan harganya. Stoknya selalu mulai dari nol. */
  tambahCabang(bisnisId: Id, isi: { nama: string; salin: Id | null }): Promise<Hasil<Cabang>>;
  ubahCabang(bisnisId: Id, cabangId: Id, nama: string): Promise<Hasil<Cabang>>;
  hapusCabang(bisnisId: Id, cabangId: Id): Promise<Hasil<null>>;
  /** Yang dihapus nggak langsung hilang. Peran dan cabang cuma kelihatan sama pemilik. */
  sampah(bisnisId: Id, jenis?: JenisSampah[]): Promise<Hasil<Sampah[]>>;
  pulihkan(bisnisId: Id, jenis: JenisSampah, id: Id): Promise<Hasil<null>>;
  hapusPermanen(bisnisId: Id, jenis: JenisSampah, id: Id): Promise<Hasil<null>>;
  /** Riwayat orang yang masuk saja. Yang izinnya udah dicabut ikut hilang. */
  notifikasi(bisnisId: Id, pilihan?: { belum?: boolean; lanjut?: string }): Promise<Hasil<HalNotifikasi>>;
  notifBelum(bisnisId: Id): Promise<Hasil<BelumNotif>>;
  /** Satu per satu lewat `id`, atau semua `sampai` waktu notifikasi paling atas yang kelihatan. */
  bacaNotif(bisnisId: Id, isi: { id?: Id[]; sampai?: Waktu; /** Semua kabar soal satu menu. */ menu?: string }): Promise<Hasil<BelumNotif>>;
  /** Cuma punya orangnya sendiri. Satu per satu lewat `id`, atau semua yang udah `dibaca`. */
  hapusNotif(bisnisId: Id, isi: { id?: Id[]; dibaca?: boolean }): Promise<Hasil<BelumNotif>>;
  aturanNotif(bisnisId: Id): Promise<Hasil<AturanNotif>>;
  /** `biaya_besar` cuma bisa diubah pemilik. */
  aturNotif(bisnisId: Id, isi: { mati: string[]; biaya_besar?: Rupiah }): Promise<Hasil<AturanNotif>>;
  daftarkanPerangkat(token: string, kunci?: string): Promise<Hasil<null>>;
  cabutPerangkat(): Promise<Hasil<null>>;
  /** Mencari usaha dan cabang dari notifikasi yang ditekan. */
  cariNotif(id: Id): Promise<Hasil<{ ruang_id: Id; cabang_id: Id | null; modul: string | null; jenis: string | null; /** Nomor chat atau pesanan tokonya. */ perihal?: string | null }>>;
  /** HP yang masuk ke akun ini. */
  hpMasuk(): Promise<Hasil<HpMasuk[]>>;
  keluarkanHp(id: Id): Promise<Hasil<null>>;
  /** Usaha milik sendiri dan yang harus beres sebelum ditutup. Kosong buat karyawan. */
  bacaTutup(): Promise<Hasil<UsahaTutup[]>>;
  /** `usaha_id` kosong menutup akunnya sendiri, dan itu langsung. Usaha punya 30 hari buat dibatalkan. */
  tutupAkun(isi: { usaha_id: Id | null; nama: string; kata_sandi: string }): Promise<Hasil<null>>;
  /** Tanpa nomor berarti usaha yang lagi dibuka. */
  batalTutup(usahaId?: Id): Promise<Hasil<null>>;
  /** Izin jualan tanpa internet. Satu HP, satu orang, satu laci. Cuma bisa diminta waktu masih tersambung. */
  izinPutus(cabangId: Id, perangkatId: Id): Promise<Hasil<IzinPutus>>;
  /** Paling banyak 20 nota sekali kirim, urut. Dijawab satu-satu. */
  kirimPutus(cabangId: Id, isi: { izin_id: Id; kunci: string; isi: NotaPutus[] }): Promise<Hasil<HasilPutus[]>>;
}
export type Notifikasi = {
  id: Id; jenis: string; judul: string; ringkas: string; waktu: Waktu; cabang: string | null; penting: boolean; /** Kenapa orang ini dapat. */ sebab: string; dibaca: boolean;
  rincian: { nama: string; isi: string }[];
  /** Halaman yang dibuka dari tombolnya. */
  buka: { modul: string; teks: string } | null;
};
/** Yang belum diurus. `menu` berisi angka tiap menu, dan `toko` yang benar-benar nunggu di toko online. */
export type BelumNotif = { jumlah: number; menu: Record<string, number>; toko: { pesanan: number; chat: number; /** Udah diterima, belum mulai diproses. */ proses: number; /** Ada yang perlu dicek orang. */ cek: number } };
export type HalNotifikasi = { isi: Notifikasi[]; belum: number; lanjut: string | null };
export type AturanNotif = { isi: { kunci: string; nama: string; nyala: boolean }[]; /** Perangkat ini udah terdaftar. */ perangkat_ini: boolean; /** Kiriman ke perangkat udah dipasang di server. */ kiriman: boolean; /** Null kalau bukan pemilik. */ biaya_besar: Rupiah | null };
export type IzinPutus = { id: Id; kunci: string; shift_id: Id; terbit: Waktu; habis: Waktu; maks_nota: number; maks_total: Rupiah };
/** Yang dikirim ke server cuma yang tercetak di nota: barang, jumlah, harga, dan uangnya. */
export type NotaPutus = { id: Id; urut: number; waktu: Waktu; total: Rupiah; diterima: Rupiah; tambahan?: Tambahan[]; baris: { barang_id: Id; satuan_id: Id; jumlah: Desimal; nama: string; satuan: string; harga: Rupiah; /** Yang dibayar kalau sebagiannya gratis. */ ditagih?: Desimal }[] };
/** `dicek` nunggu keputusan pemilik. `bentrok` berarti nomornya udah dipakai isi lain, jadi jangan dihapus dari HP. */
export type HasilPutus = { id: Id; status: 'masuk' | 'dicek' | 'dibatalkan' | 'bentrok'; nomor: string | null; kode: string | null; pesan: string | null };
export type HpMasuk = { id: Id; nama: string; jenis: 'android' | 'ios'; terakhir: Waktu; masuk: boolean; sidik_jari: boolean; ini: boolean };

/* Toko online. Nama isiannya sama persis dengan contracts/openapi.yaml, karena susunannya disimpan, dicek tim, dan ditampilkan apa adanya. Pilihannya di contracts/toko.json. */
export type TautanToko = { kind: string; value: string };
export type TemaToko = { template: string; primary: string; accent: string; background: string; card: string; shape: string; font: string; density: string; header: string; product_card: string };
export type BlokToko = { id: string; kind: string; style: string; /** Nada warna alasnya. */ tone: string; title: string; text: string; images: Id[]; items: { title: string; text: string }[]; products: Id[]; button: string; button_to: string };
export type TerimaToko = { pickup: boolean; courier: boolean; parcel: boolean; areas: { name: string; fee: Rupiah }[] };
export type IsiToko = {
  title: string; tagline: string; logo?: Id; theme: TemaToko; blocks: BlokToko[]; links: TautanToko[]; /** Pesanan dicatat di sini, bukan cuma pindah ke WA. */ record: boolean; chat: boolean;
  receive: TerimaToko; hours: string; address: string; /** Berapa jam biasanya siap. */ ready_hours: number; /** Uang muka buat pesanan yang harga barangnya mulai `from`. Kosong berarti nggak diminta. */ deposit?: { from: Rupiah; percent: number };
};
export type BarangTampil = { id: Id; name: string; category: string; story: string; images: Id[]; featured: boolean; links: TautanToko[]; units: { id: Id; name: string; price: Rupiah; available: boolean }[] };
/** Yang dilihat pembeli. Jumlah stok, modal, dan nama orang nggak pernah ada di sini. */
export type HalamanToko = { slug: string; business: string; content: IsiToko; open: boolean; orders: boolean; chat: boolean; pay_online: boolean; courier_rates: boolean; items: BarangTampil[] };
export type TokoKu = {
  /** Diurus dari cabang yang lagi dibuka. */ here: boolean; outlet: string; slug: string; url: string; status: 'unmade' | 'draft' | 'waiting' | 'live' | 'blocked'; open: boolean; /** Pesan dari tim. */ note: string; draft: IsiToko; live?: IsiToko;
  /** Ada yang belum diterbitkan. */ changed: boolean; version: number; addon: boolean; /** Kapan fitur tambahannya habis. Kosong kalau masih jalan atau belum pernah punya. */ addon_ended?: Waktu; /** Pesanannya bisa dicatat buat jenis usaha ini. */ recordable: boolean; pay_online: boolean; courier_ready: boolean; courier_connected: boolean; courier_hook?: string;
  shown: number; shown_limit: number; images: number; images_limit: number; waiting_orders: number; /** Udah diterima, tapi ada yang perlu dicek orang. */ checking_orders: number; unread_chats: number; slug_free_at?: Waktu; clicks: { way: string; clicks: number }[];
};
export type FotoToko = { id: Id; width: number; height: number; used: boolean; at: Waktu };
export type BarangToko = { product_id: Id; name: string; category: string; price: Rupiah; shown: boolean; featured: boolean; story: string; images: Id[]; links: TautanToko[]; /** Gram. */ weight?: number };
export type AturBarangToko = Pick<BarangToko, 'shown' | 'featured' | 'story' | 'images' | 'links' | 'weight'>;
export type BarisToko = { product_id: Id; unit_id: Id; name: string; unit: string; quantity: number; price: Rupiah; total: Rupiah; note: string };
export type BayarToko = { status: 'waiting' | 'paid' | 'expired' | 'check'; amount: Rupiah; qr?: string; until: Waktu };
type StatusPesananToko = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
export type UangTokoIsi = { lines: BarisToko[]; goods: Rupiah; extra: Rupiah; extra_name: string; /** Kosong berarti ongkirnya belum pasti. */ shipping?: Rupiah; total: Rupiah; /** Uang muka yang diminta tokonya. */ deposit?: Rupiah };
export type PerluCekToko = 'cancel' | 'trouble' | 'arrived' | 'unpaid' | 'waiting';
export type PesananToko = UangTokoIsi & {
  id: Id; number: string; status: StatusPesananToko; name?: string; phone?: string; address?: string; note: string; receive: string; area: string; pay: string; current_total?: Rupiah; at: Waktu; reason?: string; decider?: string;
  /** Uang yang udah tercatat masuk. */ received: Rupiah; need?: PerluCekToko; since?: Waktu; /** Cerita pembelinya. */ trouble?: string; cancel_reason?: string; /** Cuma dari catatan toko ini, dan cuma buat yang menjawab pesanan. */ earlier?: number; dropped?: number; blocked?: boolean;
  order_id?: Id; order_number?: string; stage?: string; paid: boolean; shipped_with?: string; tracking?: string; payment?: BayarToko; shipment?: { status: 'asking' | 'booked' | 'picked' | 'moving' | 'done' | 'trouble' | 'failed'; service: string; cost?: Rupiah };
};
export type ChatToko = { id: Id; name: string; last: string; mine: boolean; at: Waktu; unread: number; blocked: boolean };
export type PesanChatToko = { id: Id; from: 'buyer' | 'shop'; sender: string; text: string; at: Waktu };
export type IsiChatToko = { name: string; blocked: boolean; /** Pembelinya udah baca semuanya. */ seen: boolean; items: PesanChatToko[]; next?: string };
export type AkunKurir = { key: string; contact: string; phone: string; address: string; postal_code: string };

/** Yang dipakai pembeli di halaman toko, tanpa akun. `Kunci` cuma ada di HP-nya. */
export type Kunci = { id: Id; key: string };
export type PilihKurir = { company: string; service: string };
export type HitungToko = { lines: { product_id: Id; unit_id: Id; quantity: number; note: string }[]; receive: 'pickup' | 'courier' | 'parcel'; area: string; postal_code?: string; courier?: PilihKurir };
export type HasilHitung = UangTokoIsi & { rates?: (PilihKurir & { name: string; time: string; fee: Rupiah })[] };
export type KirimPesananToko = HitungToko & Kunci & { name: string; phone: string; address: string; note: string; pay: 'whatsapp' | 'online'; total: Rupiah };
export type KeadaanPesananToko = UangTokoIsi & { id: Id; number: string; status: StatusPesananToko; reason?: string; cancelled_by?: 'buyer' | 'shop'; stage?: string; stages?: string[]; receive: string; area: string; pay: string; at: Waktu; paid: boolean; shipped_with?: string; tracking?: string; payment?: BayarToko; received: Rupiah; trouble: boolean; cancel?: 'asked' | 'refused'; /** Yang boleh ditekan pembelinya sekarang. */ can: KabarPembeli[]; /** Kapan dianggap sampai sendiri. */ done_at?: Waktu };
export type KabarPembeli = 'received' | 'trouble' | 'cancel';
export type ObrolanToko = { messages: { id: Id; from: 'buyer' | 'shop'; text: string; at: Waktu }[]; blocked: boolean };
export interface LayananPembeli {
  halaman(): Promise<Hasil<HalamanToko>>;
  gambar(fotoId: Id, besar?: boolean): string;
  hitung(isi: HitungToko): Promise<Hasil<HasilHitung>>;
  pesan(isi: KirimPesananToko): Promise<Hasil<KeadaanPesananToko>>;
  lihat(kunci: Kunci): Promise<Hasil<KeadaanPesananToko>>;
  batal(kunci: Kunci): Promise<Hasil<KeadaanPesananToko>>;
  /** Barangnya sampai, ada masalah, atau minta batal. */
  kabari(isi: Kunci & { kind: KabarPembeli; text: string }): Promise<Hasil<KeadaanPesananToko>>;
  tekan(tujuan: string): void;
  lapor(isi: { reason: 'fraud' | 'fake' | 'forbidden' | 'other'; note: string; contact?: string }): Promise<Hasil<null>>;
  kirimChat(isi: Kunci & { name: string; message_id: Id; text: string }): Promise<Hasil<ObrolanToko>>;
  bacaChat(kunci: Kunci): Promise<Hasil<ObrolanToko>>;
  dengarChat(kunci: Kunci, kabar: KabarUbah): () => void;
  dengarPesanan(kunci: Kunci, kabar: KabarUbah): () => void;
}
