/** Aturan isi tiap koleksi. Yang salah dijelaskan per kolom, yang masih dipakai tidak bisa dihapus. */
import { bolehMemberiTim, UTAMA } from './admin-izin';
import type { Isi } from './admin-awal';
import { KEMAMPUAN, melingkar } from './admin-tambahan';
import { angkaBenar, emailBenar, rapikanWa } from './hitung';
import type { IsiKoleksi, Koleksi, PeranTim } from './tipe-admin';

/** Langkah yang dipakai sistem buat mengatur stok, uang, dan papan. Boleh dikelilingi langkah lain, tidak boleh diganti. */
export const LANGKAH_TETAP = new Set(['Ajukan biaya', 'Alokasikan stok', 'Bayar', 'Catat pesanan', 'Cek hasil', 'Cek ketersediaan', 'Dikemas', 'Dikembalikan', 'Dipakai', 'Disepakati', 'Disetujui', 'Hadir', 'Hitung bahan', 'Keluarkan bahan', 'Kerjakan', 'Kirim', 'Konfirmasi', 'Lunas', 'Masukkan stok jadi', 'Penawaran', 'Perbaiki', 'Periksa', 'Periksa batas kredit', 'Periksa hasil', 'Permintaan', 'Pesan', 'Proses', 'Rencana', 'Reservasi', 'Selesai', 'Serah keluar', 'Serahkan', 'Siap diambil', 'Siap disajikan', 'Siapkan', 'Tagih', 'Tagih sisa', 'Terima', 'Tinjau', 'Tutup', 'Tutup pesanan', 'Uji']);
/** Yang masih memegang fitur atau punya sisa kuotanya. */
const jumlahPemakai = (isi: Isi, id: string) => new Set([...isi.punya.filter((p) => p.tambahan === id && !p.lepas).map((p) => p.usaha_id), ...isi.kuota.filter((b) => b.tambahan === id).map((b) => b.usaha_id)]).size;
export type Konteks = { isi: Isi; saya: { id: string; peran: PeranTim }; lama: unknown; /** Kerjaan yang belum selesai, per cara kerja dan langkah. */ kerjaan: (pola: string, langkah: string) => number };
type Salah = Record<string, string>;
const wajib = (s: Salah, o: object, nama: string[], teks = 'Isi dulu ya.') => nama.forEach((n) => { if (!String((o as Record<string, unknown>)[n] ?? '').trim()) s[n] = teks; });
const kembar = (daftar: { id: string; nama: string }[], x: { id: string; nama: string }) => daftar.some((y) => y.id !== x.id && y.nama.trim().toLowerCase() === x.nama.trim().toLowerCase());
const uang = (s: Salah, o: object, nama: string) => { if (!angkaBenar(String((o as Record<string, unknown>)[nama] ?? ''))) s[nama] = 'Isi pakai angka.'; };
const tanggal = (s: Salah, x: { mulai: string; selesai: string }) => { if (!/^\d{4}-\d\d-\d\d$/.test(x.mulai)) s.mulai = 'Pilih tanggalnya.'; if (!/^\d{4}-\d\d-\d\d$/.test(x.selesai)) s.selesai = 'Pilih tanggalnya.'; else if (x.selesai < x.mulai) s.selesai = 'Harus setelah tanggal mulai.'; };
const bulat = (n: unknown, min: number, maks: number) => Number.isInteger(n) && Number(n) >= min && Number(n) <= maks;

const ATURAN: { [K in Koleksi]?: (x: IsiKoleksi[K], k: Konteks, s: Salah) => void } = {
  profil(x, { isi }, s) {
    wajib(s, x, ['nama', 'pemilik']);
    if (!rapikanWa(x.nomor_wa)) s.nomor_wa = 'Nomornya belum benar.';
    if (x.email && !emailBenar(x.email)) s.email = 'Emailnya belum benar.';
    if (!isi.jenis.some((j) => j.id === x.jenis)) s.jenis = 'Pilih jenis usahanya.';
  },
  usaha(x, _k, s) { if (x.batas && (!bulat(x.batas.cabang, 1, 500) || !bulat(x.batas.karyawan, 0, 5000))) s.batas = 'Jatahnya belum benar.'; },
  tiket(x, { isi }, s) { wajib(s, x, ['judul', 'kelompok']); if (x.petugas && !isi.anggota.some((a) => a.id === x.petugas && a.aktif)) s.petugas = 'Orangnya udah nggak aktif.'; },
  kategori(x, { isi }, s) { wajib(s, x, ['nama', 'keterangan']); if (kembar(isi.kategori, x)) s.nama = 'Nama ini udah ada.'; },
  jenis(x, { isi }, s) {
    wajib(s, x, ['nama', 'harga_per']);
    if (x.disarankan.length > 3) s.disarankan = 'Paling banyak tiga, biar pelanggan nggak bingung.';
    else if (x.disarankan.some((d) => !isi.tambahan.some((t) => t.id === d))) s.disarankan = 'Ada fitur tambahan yang udah dihapus.';
    if (kembar(isi.jenis, x)) s.nama = 'Nama ini udah ada.';
    if (!isi.kategori.some((k) => k.id === x.kategori)) s.kategori = 'Pilih kelompoknya.';
    if (!isi.pola.some((p) => p.id === x.pola)) s.pola = 'Pilih cara kerjanya.';
    const ada = new Set(isi.modul.map((m) => m.id));
    if ([...x.modul_tambahan, ...x.modul_opsional].some((m) => !ada.has(m))) s.modul_tambahan = 'Ada fitur yang udah dihapus.';
  },
  pola(x, { isi, lama, kerjaan }, s) {
    const dulu = lama as IsiKoleksi['pola'] | null;
    wajib(s, x, ['nama']);
    if (kembar(isi.pola, x)) s.nama = 'Nama ini udah ada.';
    if (x.alur.length < 2 || x.alur.some((a) => !a.trim())) s.alur = 'Isi minimal dua langkah, nggak boleh kosong.';
    else if (new Set(x.alur.map((a) => a.toLowerCase())).size !== x.alur.length) s.alur = 'Ada langkah yang namanya sama.';
    else if (dulu) {
      const hilang = dulu.alur.filter((a) => !x.alur.includes(a));
      const tetap = (alur: string[]) => alur.filter((a) => LANGKAH_TETAP.has(a) && dulu.alur.includes(a)).join('|');
      const kunci = hilang.find((a) => LANGKAH_TETAP.has(a));
      const ramai = hilang.find((a) => kerjaan(x.id, a));
      if (kunci) s.alur = `Langkah ${kunci} dipakai sistem, jadi nggak bisa dihapus atau diganti namanya.`;
      else if (tetap(x.alur) !== tetap(dulu.alur)) s.alur = 'Urutan langkah yang dikunci nggak bisa ditukar.';
      else if (ramai) s.alur = `Masih ada ${kerjaan(x.id, ramai)} kerjaan di langkah ${ramai}. Beresin dulu.`;
    }
    const ada = new Map(isi.modul.map((m) => [m.id, m]));
    if (!x.menu_utama.length || x.menu_utama.some((m) => !m.label.trim() || !ada.get(m.modul)?.halaman)) s.menu_utama = 'Tiap menu perlu nama dan halaman.';
    else if (x.menu_utama.some((m) => m.tahap?.some((t) => !x.alur.includes(t)))) s.menu_utama = 'Ada menu yang memakai langkah yang udah nggak ada.';
    if (x.modul.some((m) => !ada.has(m))) s.modul = 'Ada fitur yang udah dihapus.';
    if (x.tanya.some((t) => !t.teks.trim() || !ada.has(t.modul))) s.tanya = 'Tiap pertanyaan perlu tulisan dan fitur.';
    if (x.jabatan.some((j) => !j.nama.trim())) s.jabatan = 'Nama jabatannya jangan kosong.';
  },
  modul(x, { isi }, s) {
    wajib(s, x, ['nama', 'guna']);
    if (kembar(isi.modul, x)) s.nama = 'Nama ini udah ada.';
    if (x.isian && !x.isian.label.trim()) s.label = 'Isi nama kolomnya.';
    if (x.isian && !x.isian.di.length) s.di = 'Pilih minimal satu tempat.';
    if (x.buatan && !x.isian) s.label = 'Isi nama kolomnya.';
    if (x.butuh.includes(x.id) || x.butuh.some((b) => !isi.modul.some((m) => m.id === b))) s.butuh = 'Fitur yang dibutuhkan nggak ada.';
    if (!x.nyala && ['ringkasan', 'pengaturan', 'fitur'].includes(x.id)) s.nyala = 'Yang ini wajib nyala.';
  },
  paket(x, { isi }, s) {
    wajib(s, x, ['nama']);
    if (kembar(isi.paket, x)) s.nama = 'Nama ini udah ada.';
    for (const n of ['1', '6', '12'] as const) if (!angkaBenar(x.harga[n] ?? '') || Number(x.harga[n]) === 0) s[`harga_${n}`] = 'Isi harganya pakai angka.';
    if (!bulat(x.cabang, 1, 500)) s.cabang = 'Isi 1 sampai 500.';
    if (!bulat(x.karyawan, 0, 5000)) s.karyawan = 'Isi 0 sampai 5000.';
    if (!x.dijual && !isi.paket.some((p) => p.id !== x.id && p.dijual)) s.dijual = 'Sisain minimal satu paket yang dijual.';
  },
  fitur_paket(x, { isi }, s) { wajib(s, x, ['nama', 'guna']); if (x.paket && !isi.paket.some((p) => p.id === x.paket)) s.paket = 'Pilih paketnya.'; },
  khusus(x, { isi, lama }, s) {
    const dulu = lama as IsiKoleksi['khusus'] | null;
    wajib(s, x, ['nama']); uang(s, x, 'sewa');
    if (!isi.usaha.some((u) => u.id === x.usaha_id && !u.terhapus)) s.usaha_id = 'Pilih usahanya.';
    if (!s.sewa && Number(x.sewa) === 0 && x.status !== 'baru') s.sewa = 'Isi harga sewanya.';
    if (!x.isi.length) s.isi = 'Tulis minimal satu isinya.';
    if (!bulat(x.cabang, 1, 500)) s.cabang = 'Isi 1 sampai 500.';
    if (!bulat(x.karyawan, 0, 5000)) s.karyawan = 'Isi 0 sampai 5000.';
    if (dulu && dulu.usaha_id !== x.usaha_id) s.usaha_id = 'Usahanya nggak bisa diganti.';
    if (dulu && !['baru', 'ditolak'].includes(dulu.status) && (['nama', 'sewa', 'cabang', 'karyawan', 'isi', 'alur', 'tidak_termasuk', 'tanggal_jadi'] as const).some((n) => JSON.stringify(dulu[n]) !== JSON.stringify(x[n]))) s.umum = 'Tawarannya udah dikirim, jadi isinya dikunci. Bikin tawaran baru kalau ada yang berubah.';
  },
  tambahan(x, { isi, lama }, s) {
    const dulu = lama as IsiKoleksi['tambahan'] | null;
    wajib(s, x, ['nama', 'guna', 'per']); uang(s, x, 'harga');
    if (kembar(isi.tambahan, x)) s.nama = 'Nama ini udah ada.';
    if (!bulat(x.isi, 1, 1000000)) s.isi = 'Isi minimal 1.';
    if (x.dijual && !Number(x.harga)) s.harga = 'Isi harganya dulu sebelum dijual.';
    if (x.dijual && (x.rilis === 'draf' || x.rilis === 'henti')) s.dijual = x.rilis === 'draf' ? 'Masih draf, jadi belum bisa dijual.' : 'Udah berhenti, jadi nggak bisa dijual.';
    if (x.rilis === 'uji' && !x.peserta.length) s.peserta = 'Pilih minimal satu usaha peserta.';
    if ((x.tagihan === 'kredit' || x.tagihan === 'jasa') && x.lingkup === 'cabang') s.lingkup = 'Kredit dan jasa dipakai satu usaha, bukan per cabang.';
    if (x.jatah && (x.tagihan !== 'bulan' || x.lingkup !== 'ruang')) s.jatah = 'Tambahan jatah dibayar tiap bulan dan berlaku buat semua usaha pemiliknya.';
    else if (x.jatah && x.isi > 1000) s.isi = 'Isi 1 sampai 1.000.';
    if (!bulat(x.maks, 1, 100)) s.maks = 'Isi 1 sampai 100.';
    if (x.balik_hari !== null && !bulat(x.balik_hari, 0, 60)) s.balik_hari = 'Isi 0 sampai 60 hari, atau kosongin.';
    if (dulu && dulu.jatah !== x.jatah) s.jatah = 'Jatahnya cuma bisa dipilih waktu bikin baru.';
    if (x.butuh.includes(x.id) || x.butuh.some((b) => !KEMAMPUAN[b] && !isi.tambahan.some((t) => t.id === b))) s.butuh = 'Ada syarat yang nggak ada.';
    else if (melingkar(isi.tambahan, x)) s.butuh = 'Syaratnya muter: fitur itu juga butuh fitur ini.';
    if (x.paket.some((p) => !isi.paket.some((y) => y.id === p))) s.paket = 'Ada paket yang udah dihapus.';
    if (x.jenis.some((j) => !isi.jenis.some((y) => y.id === j))) s.jenis = 'Ada jenis usaha yang udah dihapus.';
    const dipakai = jumlahPemakai(isi, x.id);
    if (dulu && dipakai) {
      if (x.rilis === 'draf' && dulu.rilis !== 'draf') s.rilis = `Masih dipakai ${dipakai} usaha. Pilih Berhenti aja.`;
      if (dulu.tagihan !== x.tagihan) s.tagihan = 'Udah ada yang punya, jadi cara bayarnya nggak bisa diganti. Bikin fitur baru aja.';
      if (dulu.lingkup !== x.lingkup) s.lingkup = 'Udah ada yang punya, jadi berlakunya nggak bisa diganti.';
    }
  },
  punya(x, { isi }, s) { if (!x.lepas && !isi.tambahan.find((t) => t.id === x.tambahan)?.jatah && isi.punya.some((p) => p.id !== x.id && !p.lepas && p.usaha_id === x.usaha_id && p.tambahan === x.tambahan && p.cabang_id === x.cabang_id)) s.umum = 'Usaha ini udah dapat lagi setelahnya, jadi nggak perlu dibalikin.'; },
  set(x, { isi }, s) {
    wajib(s, x, ['nama', 'untuk']);
    if (kembar(isi.set, x)) s.nama = 'Nama ini udah ada.';
    const isinya = Object.entries(x.isi);
    if (!isinya.length || isinya.some(([p, n]) => !isi.perangkat.some((y) => y.id === p) || !bulat(n, 1, 1000))) s.isi = 'Pilih isinya, minimal satu barang.';
    if (x.harga !== null) uang(s, x, 'harga');
    if (x.dijual && x.harga === null && isinya.some(([p]) => !Number(isi.perangkat.find((y) => y.id === p)?.harga))) s.harga = 'Isi harga setnya, atau lengkapi dulu harga tiap barangnya.';
    else if (x.dijual && x.harga !== null && !Number(x.harga)) s.harga = 'Isi harganya dulu sebelum dijual.';
  },
  perangkat(x, { isi }, s) { wajib(s, x, ['nama', 'guna']); if (kembar(isi.perangkat, x)) s.nama = 'Nama ini udah ada.'; if (x.harga !== null) uang(s, x, 'harga'); if (x.dijual && !Number(x.harga)) s.harga = 'Isi harganya dulu sebelum dijual.'; if (x.stok !== null && !bulat(x.stok, 0, 1000000)) s.stok = 'Isi pakai angka.'; if (!bulat(x.garansi_bulan, 0, 120)) s.garansi_bulan = 'Isi 0 sampai 120 bulan.'; if (x.cocok.includes(x.id) || x.cocok.some((c) => !isi.perangkat.some((p) => p.id === c))) s.cocok = 'Ada pasangan yang nggak ada.'; if (!x.harga && isi.set.some((y) => y.dijual && y.harga === null && y.isi[x.id])) s.harga = 'Masih dipakai set yang lagi dijual, jadi harganya nggak boleh kosong.'; },
  promo(x, { isi, lama }, s) {
    if (!/^[A-Z0-9]{3,20}$/.test(x.id)) s.id = 'Pakai 3 sampai 20 huruf besar atau angka.';
    else if (!lama && isi.promo.some((p) => p.id === x.id)) s.id = 'Kode ini udah ada.';
    wajib(s, x, ['nama']); uang(s, x, 'nilai');
    if (x.jenis === 'persen' && (Number(x.nilai) < 1 || Number(x.nilai) > 100)) s.nilai = 'Isi 1 sampai 100.';
    if (x.jatah !== null && !bulat(x.jatah, 1, 1000000)) s.jatah = 'Isi pakai angka.';
    tanggal(s, x);
  },
  tulisan(x, _k, s) { wajib(s, x, ['nilai']); if (x.nilai.length > x.maks) s.nilai = `Kepanjangan, maksimal ${x.maks} huruf.`; },
  tanya(x, _k, s) { wajib(s, x, ['halaman', 'kelompok', 'tanya', 'jawab']); },
  bahan(x, _k, s) {
    wajib(s, x, ['kelompok', 'judul', 'isi']);
    for (const [k, n] of [['kelompok', 40], ['judul', 80], ['kata', 400], ['isi', 600]] as const) if (x[k].length > n) s[k] = `Kepanjangan, maksimal ${n} huruf.`;
  },
  poster(x, _k, s) {
    wajib(s, x, ['nama', 'teks']);
    if (!x.gambar) s.gambar = 'Pilih gambarnya dulu.';
    if (!['situs', 'dashboard', 'dua'].includes(x.tampil)) s.tampil = 'Pilih salah satu.';
    let u: URL | null = null;
    try { u = x.tautan ? new URL(x.tautan) : null; } catch { /* Ditolak di bawah. */ }
    if (x.tautan && (u?.protocol !== 'https:' || u.username || u.password || x.tautan.length > 500)) s.tautan = 'Alamatnya harus diawali https://, atau kosongin aja.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.mulai)) s.mulai = 'Pilih tanggalnya.';
    else if (x.selesai && x.selesai < x.mulai) s.selesai = 'Harus setelah tanggal mulai.';
  },
  pengumuman(x, _k, s) { wajib(s, x, ['judul', 'isi']); tanggal(s, x); },
  pesan(x, _k, s) {
    wajib(s, x, x.lewat === 'email' ? ['subjek', 'isi'] : ['isi']);
    const hilang = x.wajib.filter((w) => !x.isi.includes(w));
    if (hilang.length) s.isi = `Harus tetap ada ${hilang.join(' dan ')}.`;
  },
  sistem(x, _k, s) {
    if (x.jenis === 'angka' && (!/^\d{1,9}$/.test(x.nilai) || Number(x.nilai) < (x.min ?? 0) || Number(x.nilai) > (x.maks ?? 1e9))) s.nilai = `Isi ${x.min ?? 0} sampai ${x.maks}.`;
    if (x.jenis === 'saklar' && !['ya', 'tidak'].includes(x.nilai)) s.nilai = 'Pilih nyala atau mati.';
    if (x.jenis === 'pilih' && !x.opsi?.some((o) => o.nilai === x.nilai)) s.nilai = 'Pilih salah satu.';
    if (x.jenis === 'teks' && x.nilai.length > (x.maks ?? 200)) s.nilai = `Maksimal ${x.maks} huruf.`;
    if (x.id === 'syarat_versi' && !/^\d{4}-\d{2}-\d{2}$/.test(x.nilai)) s.nilai = 'Tulis seperti 2026-12-27.';
    if (x.id === 'aplikasi_min' && !/^\d+\.\d+\.\d+$/.test(x.nilai)) s.nilai = 'Tulis seperti 1.0.0.';
  },
  sambungan(x, _k, s) { if (x.status !== 'mati' && !x.penyedia.trim()) s.penyedia = 'Pilih penyedianya dulu.'; if (x.status !== 'mati' && !x.kunci_diganti) s.status = 'Pasang kuncinya dulu.'; },
  insiden(x, _k, s) { wajib(s, x, ['judul']); },
  peran(x, { isi, saya, lama }, s) {
    wajib(s, x, ['nama']);
    if (kembar(isi.peran, x)) s.nama = 'Nama ini udah ada.';
    if (x.id === UTAMA) s.nama = 'Admin Utama nggak bisa diubah.';
    else if (x.id === saya.peran.id) s.nama = 'Kamu nggak bisa mengubah peranmu sendiri.';
    else if (!bolehMemberiTim(saya.peran, x) || (lama && !bolehMemberiTim(saya.peran, lama as PeranTim))) s.hak = 'Nggak bisa memberi akses yang lebih tinggi dari punyamu.';
  },
  anggota(x, { isi, saya, lama }, s) {
    const dulu = lama as IsiKoleksi['anggota'] | null;
    wajib(s, x, ['nama']);
    if (!emailBenar(x.email)) s.email = 'Emailnya belum benar.';
    else if (isi.anggota.some((a) => a.id !== x.id && a.email.toLowerCase() === x.email.toLowerCase())) s.email = 'Email ini udah dipakai.';
    const peran = isi.peran.find((p) => p.id === x.peran);
    const peranLama = isi.peran.find((p) => p.id === dulu?.peran);
    if (!peran) s.peran = 'Pilih perannya.';
    else if (x.id === saya.id && (dulu?.peran !== x.peran || !x.aktif)) s.peran = 'Kamu nggak bisa mengubah peran atau mematikan akunmu sendiri.';
    else if (!bolehMemberiTim(saya.peran, peran) || (peranLama && !bolehMemberiTim(saya.peran, peranLama))) s.peran = 'Peran ini lebih tinggi dari punyamu.';
    else if (dulu?.peran === UTAMA && (x.peran !== UTAMA || !x.aktif) && !isi.anggota.some((a) => a.id !== x.id && a.aktif && a.peran === UTAMA)) s.peran = 'Harus ada minimal satu Admin Utama yang aktif.';
  },
};
export function periksaIsi<K extends Koleksi>(k: K, x: IsiKoleksi[K], konteks: Konteks): Salah {
  const s: Salah = {};
  ATURAN[k]?.(x, konteks, s);
  return s;
}

/** Koleksi yang isinya memang boleh ditambah dan dihapus. Setelan dan tulisan tetap jumlahnya, isinya saja yang berubah. */
export const BISA_TAMBAH = new Set<Koleksi>(['khusus', 'tiket', 'pengajuan', 'kategori', 'jenis', 'pola', 'modul', 'paket', 'tambahan', 'perangkat', 'set', 'promo', 'tanya', 'bahan', 'poster', 'pengumuman', 'insiden', 'peran', 'anggota']);
/** null berarti boleh dihapus. */
export function alasanTetap(k: Koleksi, id: string, isi: Isi, jenisUsaha: string[], saya: { id: string; peran: PeranTim }): string | null {
  const n = (jumlah: number, teks: string) => (jumlah ? `Masih dipakai ${jumlah} ${teks}.` : null);
  if (!BISA_TAMBAH.has(k) || k === 'tiket' || k === 'pengajuan' || k === 'khusus') return 'Yang ini nggak bisa dihapus.';
  if (k === 'kategori') return n(isi.jenis.filter((j) => j.kategori === id).length, 'jenis usaha');
  if (k === 'jenis') return n(jenisUsaha.filter((j) => j === id).length, 'usaha, jadi cuma bisa disembunyiin');
  if (k === 'pola') return n(isi.jenis.filter((j) => j.pola === id).length, 'jenis usaha');
  if (k === 'modul') return !isi.modul.find((m) => m.id === id)?.buatan ? 'Fitur bawaan cuma bisa dimatiin.' : n(isi.jenis.filter((j) => [...j.modul_tambahan, ...j.modul_opsional].includes(id)).length + isi.pola.filter((p) => p.modul.includes(id) || p.tanya.some((t) => t.modul === id)).length, 'jenis usaha atau cara kerja');
  if (k === 'paket') return n(isi.usaha.filter((u) => u.paket === id).length, 'usaha, jadi cuma bisa berhenti dijual') ?? n(isi.tambahan.filter((t) => t.paket.includes(id)).length, 'fitur tambahan sebagai syarat') ?? n(isi.fitur_paket.filter((f) => f.paket === id).length, 'fitur di Isi paket') ?? (isi.paket.filter((p) => p.dijual && p.id !== id).length ? null : 'Sisain minimal satu paket yang dijual.');
  if (k === 'tambahan') return n(new Set([...isi.punya, ...isi.kuota].filter((p) => p.tambahan === id).map((p) => p.usaha_id)).size, 'usaha. Ganti rilisnya jadi Berhenti')
    ?? n(isi.tagihan.filter((t) => t.dapat.jenis === 'tambahan' && t.dapat.tambahan === id).length, 'tagihan. Ganti rilisnya jadi Berhenti') ?? n(isi.tambahan.filter((t) => t.butuh.includes(id)).length, 'fitur lain sebagai syarat') ?? n(isi.jenis.filter((j) => j.disarankan.includes(id)).length, 'jenis usaha sebagai tawaran. Kosongin dulu di rincian fiturnya');
  if (k === 'perangkat') return n(isi.set.filter((x) => x.isi[id]).length, 'set komplit') ?? n(isi.pesanan.filter((p) => p.baris.some((b) => b.isi[id])).length, 'pesanan, jadi cuma bisa berhenti dijual') ?? n(isi.perangkat.filter((p) => p.cocok.includes(id)).length, 'barang lain sebagai pasangannya');
  if (k === 'promo') return n(isi.tagihan.filter((t) => t.promo === id).length, 'tagihan, jadi cuma bisa dimatiin');
  if (k === 'peran') return isi.peran.find((p) => p.id === id)?.bawaan ? 'Peran bawaan nggak bisa dihapus.' : n(isi.anggota.filter((a) => a.peran === id).length, 'orang');
  if (k === 'anggota') {
    const a = isi.anggota.find((x) => x.id === id);
    if (id === saya.id) return 'Kamu nggak bisa menghapus akunmu sendiri.';
    const p = isi.peran.find((x) => x.id === a?.peran);
    if (p && !bolehMemberiTim(saya.peran, p)) return 'Perannya lebih tinggi dari punyamu.';
    return a?.peran === UTAMA && !isi.anggota.some((x) => x.id !== id && x.aktif && x.peran === UTAMA) ? 'Harus ada minimal satu Admin Utama yang aktif.' : null;
  }
  return null;
}
