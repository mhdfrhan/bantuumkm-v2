/**
 * Pengganti server untuk aplikasi admin selama tampilan dibuat. Isinya di localStorage alamat admin, terpisah dari dashboard,
 * jadi yang diubah di sini belum sampai ke dashboard orang lain. Kata sandi, kode, dan kunci layanan tidak pernah disimpan.
 * Penjaga aslinya nanti server. Yang di sini supaya alur, izin, dan catatannya bisa dicoba.
 */
import { halamanContoh } from './toko-contoh';
import { kabarTerlaluCepat, naikHarga, palingCepat } from './harga-naik';
import { ARTIKEL_CONTOH } from './artikel-contoh';
import { hargaPaket, isiAwal, KHUSUS_POLOS, KLAIM_POLOS, lengkapiPerangkat, PESANAN_POLOS, type Isi } from './admin-awal';
import { cukup, MENU_KOLEKSI, UTAMA } from './admin-izin';
import { alasanTetap, BISA_TAMBAH, periksaIsi } from './admin-periksa';
import { isiPesanan, kurangStok, LANJUT, linkAman, salahSeri, susunPesanan, tanggalDepan, ubahStok } from './admin-perangkat';
import { alasanTolak, banyaknya, beriHak, bisaBanyak, bisaPakai, jatahTambahan, lengkapi, saldoKuota, statusPunya, tarikHak, yangKurang, type Keadaan, type Minta } from './admin-tambahan';
import { alamatArtikel, jumlahKata, lamaBaca, tautanAman } from './artikel';
import { angkaBenar, idBaru, rapikanWa } from './hitung';
import { contoh, KODE_CONTOH, layananContoh } from './layanan-contoh';
import { PENGATURAN } from './pengaturan';
import { cariSub, modulAktif, pasangPeta, peta } from './peta';
import { baca as bacaUsaha, HARI, ruangBaru, sekarang, susunBisnis, tulis as tulisUsaha, type Ruang } from './simpanan';
import type { Bisnis, Galat, Hasil, Layanan } from './tipe';
import { formatPanjang } from './waktu';
import type { SuratSitus, TokoTim, BukaBalik, PengajuanBalik, Anggota, Antrean, ArtikelLengkap, BarisUsaha, Catatan, Dompet, HakAdmin, HasilSimpan, IsiKoleksi, JenisUang, Koleksi, LayananAdmin, MenuAdmin, ModulKhusus, OpsiSimpan, Pendapatan, PeranTim, PesananPerangkat, ProfilUsaha, SampahAdmin, SesiAdmin, StatusUsaha, TagihanAdmin, UsahaAdmin } from './tipe-admin';
import { langkahTim, sesiBaru, sesiKini, tiketSesudah } from './atur-usaha';

const KUNCI = 'bantuumkm-admin';
/** Isian satu baris satu hal. Baris kosongnya dibuang. */
const perBaris = (b: string[] | undefined, maks: number, banyak: number) => (b ?? []).map((y) => rapi(y, maks)).filter(Boolean).slice(0, banyak);
const KUNCI_SESI = 'bantuumkm-admin-sesi';
export { KODE_CONTOH };
type Simpan = { versi: 3; /** Isi paket 26 Des 2026 udah dipasang. */ paket26?: true; /** Uang balik dan kolom 27 Des 2026 udah dipasang. */ uang27?: true; balik?: PengajuanBalik[]; surat?: SuratSitus[]; toko?: TokoTim[]; isi: Isi; catatan: Catatan[]; antrean: Antrean[]; salah: { kali: number; sampai: number }; nomor: number; sampah?: (Omit<SampahAdmin, 'bisa_buang'> & { isi: unknown })[]; artikel?: ArtikelLengkap[]; gambar?: Record<string, string> };
/** `langkah` kode berarti sandinya sudah benar tapi kodenya belum. */
type Sesi = { anggota: string; langkah: 'kode' | 'masuk'; mulai: number; terakhir: number; kode: number };

let kaliTunggu = 1;
/** 0 berarti langsung dijawab. Dipakai halaman admin selama datanya masih di browser. */
export const aturJedaAdmin = (kali: number) => { kaliTunggu = kali; };
const tunggu = (lama = 180) => new Promise((r) => setTimeout(r, lama * kaliTunggu));
const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data: structuredClone(data) });
type Gagal = { ok: false; galat: Galat };
const gagal = (kode: string, pesan: string, isian: Record<string, string> = {}): Gagal => ({ ok: false, galat: { kode, pesan, isian, request_id: idBaru() } });
const TANPA_IZIN = () => gagal('tidak_diizinkan', 'Peranmu belum boleh ngelakuin ini.');
const TIDAK_ADA = () => gagal('tidak_ada', 'Datanya udah nggak ada. Muat ulang halamannya ya.');
const MASUK_SALAH = () => gagal('masuk_salah', 'Email atau kata sandinya belum cocok.');
const salahIsi = (isian: Record<string, string>) => gagal('isian_salah', Object.values(isian)[0] ?? 'Ada isian yang perlu dibetulin.', isian);
const rapi = (t: string | null | undefined, maks: number) => (t ?? '').trim().slice(0, maks);

/* Penyimpanan */
function siapkanUsaha() {
  const s = bacaUsaha();
  if (contoh.usaha.every((u) => Object.values(s.ruang).some((r) => r.contoh === u.kunci))) return;
  contoh.usaha.forEach((u) => contoh.buka(u.kunci));
}
let katalogTerpasang = '';
const KATALOG_ASLI = structuredClone(peta);
/** Katalog hasil suntingan langsung dipakai data usaha di admin, jadi pratinjau dan isinya selalu sama. */
function pasangKatalog(isi: Isi) {
  const teks = JSON.stringify([isi.kategori, isi.jenis, isi.pola, isi.modul]);
  if (teks === katalogTerpasang) return;
  katalogTerpasang = teks;
  pasangPeta({
    modul: isi.modul.map(({ id, nyala: _n, hanya: _h, buatan: _b, ...m }) => ({ ...m, kunci: id })), pola: isi.pola.map(({ id, ...p }) => ({ ...p, kunci: id })),
    kategori: isi.kategori.map((k) => ({ kunci: k.id, nama: k.nama, keterangan: k.keterangan, subkategori: isi.jenis.filter((j) => j.kategori === k.id).map(({ id, kategori: _k, tampil: _t, ...j }) => ({ ...j, kunci: id })) })),
  });
}
const ruangContoh = () => Object.values(bacaUsaha().ruang).filter((r) => r.contoh);
/** Isi lama dilengkapi, bukan dibuang. Catatannya tetap ada, tapi yang bentuknya sudah beda tidak bisa dibalikin lagi. */
function naikVersi(s: Simpan): Simpan {
  const awal = isiAwal(ruangContoh());
  const i = s.isi;
  const lama = i.usaha as (UsahaAdmin & { tambahan?: string[] })[];
  i.tambahan = i.tambahan.map((t) => lengkapi(t));
  i.perangkat = i.perangkat.map((p) => lengkapiPerangkat(p));
  Object.assign(i, { set: awal.set, pesanan: [], kuota: [], punya: lama.flatMap((u) => (u.tambahan ?? []).map((t) => ({ id: idBaru(), usaha_id: u.id, tambahan: t, cabang_id: null, sejak: sekarang(), sampai: null, jangkar: new Date().getDate(), gratis: true, harga: '0', tahan: null, lepas: null, tagihan: [] }))) });
  lama.forEach((u) => { delete u.tambahan; });
  for (const t of i.tagihan) if (t.dapat.jenis === 'tambahan') { const d = t.dapat; Object.assign(d, { cabang: [], jumlah: 1, isi: i.tambahan.find((x) => x.id === d.tambahan)?.isi ?? 1, punya: null }); }
  for (const k of ['sistem', 'pesan'] as const) (i[k] as { id: string }[]).push(...(awal[k] as { id: string }[]).filter((x) => !(i[k] as { id: string }[]).some((y) => y.id === x.id)));
  for (const p of i.peran) { const h = awal.peran.find((x) => x.id === p.id)?.hak.perangkat ?? p.hak.paket; if (h) p.hak.perangkat = h; }
  const beda = new Set<Koleksi | null>(['usaha', 'tambahan', 'perangkat', 'peran']);
  return { ...s, versi: 3, antrean: s.antrean.filter((q) => !beda.has(q.koleksi)), catatan: s.catatan.map((c) => (beda.has(c.koleksi) ? { ...c, bisa_balik: false } : c)) };
}
/** Data dari sebelum ada modul khusus dan isi paket. Yang belum ada diisi dari awal. */
function lengkapiIsi(s: Simpan): Simpan {
  const awal = isiAwal(ruangContoh()) as Record<string, { id: string }[]>;
  const i = s.isi as unknown as Record<string, { id: string }[]>;
  for (const k of Object.keys(awal)) i[k] ??= awal[k]!;
  i.sistem!.push(...awal.sistem!.filter((x) => !i.sistem!.some((y) => y.id === x.id)));
  return { ...s, versi: 3 };
}
/** Harga awal Paket Khusus pernah 120000. Yang sudah diganti sendiri oleh admin nggak disentuh. */
function hargaKhususBaru(s: Simpan) {
  const x = s.isi.sistem.find((y) => y.id === 'khusus_dari');
  if (x?.awal !== '120000') return;
  const baru = isiAwal(ruangContoh()).sistem.find((y) => y.id === 'khusus_dari')!;
  Object.assign(x, baru, { nilai: x.nilai === x.awal ? baru.nilai : x.nilai });
  for (const k of s.isi.khusus) if (k.nama === 'Cek kondisi alat pakai foto' && k.sewa === '180000' && k.status === 'dibuat') k.sewa = '275000';
}
/** Isi paket dan setelan yang berubah 26 Des 2026. Sekali aja, jadi yang diatur admin sesudahnya nggak ketimpa. */
function isiPaketBaru(s: Simpan) {
  if (s.paket26) return;
  const awal = isiAwal(ruangContoh());
  s.isi.fitur_paket = awal.fitur_paket.map((f) => { const x = s.isi.fitur_paket.find((y) => y.id === f.id); return x && !(f.id === 'banding_cabang' && x.paket === 'maju') ? x : x ? { ...x, paket: f.paket } : f; });
  s.isi.sistem.push(...awal.sistem.filter((x) => !s.isi.sistem.some((y) => y.id === x.id)));
  s.paket26 = true;
}
/** Pengajuan uang balik contoh, plus kolom baru di pesanan dan modul khusus. Sekali aja. */
function uangBaru(s: Simpan) {
  s.isi.bahan ??= isiAwal(ruangContoh()).bahan;
  if (s.uang27) return;
  const awal = isiAwal(ruangContoh());
  s.isi.sistem.push(...awal.sistem.filter((x) => !s.isi.sistem.some((y) => y.id === x.id)));
  s.isi.tambahan = s.isi.tambahan.map((t) => lengkapi(t));
  s.isi.tambahan.push(...awal.tambahan.filter((x) => !s.isi.tambahan.some((y) => y.id === x.id)));
  s.isi.perangkat = s.isi.perangkat.map((p) => lengkapiPerangkat(p));
  s.isi.khusus = s.isi.khusus.map((k) => ({ ...structuredClone(KHUSUS_POLOS), ...k }));
  s.isi.pesanan = s.isi.pesanan.map((p) => ({ ...structuredClone(PESANAN_POLOS), ...p, klaim: p.klaim.map((k) => ({ ...KLAIM_POLOS, ...k })) }));
  const lunas = s.isi.tagihan.filter((t) => t.dibayar && !t.lawan && Number(t.total) > 0 && t.dapat.jenis === 'paket').slice(0, 2);
  s.balik = lunas.map((t, n) => ({
    id: idBaru(), usaha_id: t.usaha_id, usaha: '', tagihan_id: t.id, nomor: t.nomor, judul: t.baris[0]!.nama, total: t.total, alasan: n ? 'nggak_bisa' : 'berubah', cerita: n ? 'Laporannya nggak kebuka dua hari, jadi aku nyatet di buku lagi.' : 'Ternyata tokoku belum jadi buka bulan ini.', tujuan: 'rekening', status: 'diajukan', oleh_tim: false,
    dibuat: new Date(Date.now() - (n ? 4 : 0.5) * HARI).toISOString(), batas: '', telat: false, pegang: null, jumlah: null, potongan: '0', biarkan: false, jawaban: '', diputus: null, kedua: null, olehku: false, sendiri: false, balik_id: null, cara: '', bukti: '', dikirim: null, dibuka_ke: '', gagal: null, ulang: false, catatan_ulang: '',
    rekening: { bank: 'BCA', akhir: n ? '4410' : '0021', siap: true, siap_pada: sekarang() }, versi: 1,
  }));
  s.uang27 = true;
}
function bacaAdmin(): Simpan {
  siapkanUsaha();
  let s: Simpan | null = null;
  try { s = JSON.parse(localStorage.getItem(KUNCI) ?? 'null') as Simpan | null; } catch { /* Isinya rusak, mulai lagi dari awal. */ }
  if ((s?.versi as number | undefined) === 1) s = naikVersi(s!);
  if (s && [2, 3].includes(s.versi) && !s.isi.khusus) s = lengkapiIsi(s);
  if (s?.versi !== 3) {
    pasangPeta(structuredClone(KATALOG_ASLI));
    s = { versi: 3, isi: isiAwal(ruangContoh()), catatan: [], antrean: [], salah: { kali: 0, sampai: 0 }, nomor: 100 };
  }
  hargaKhususBaru(s);
  isiPaketBaru(s);
  uangBaru(s);
  s.artikel ??= structuredClone(ARTIKEL_CONTOH);
  pasangKatalog(s.isi);
  return s;
}
const SURAT_CONTOH = (): SuratSitus[] => [
  { id: 'surat-1', topik: 'modul', nama: 'Bu Sri', balas: '0812-0000-0003', usaha: 'Rental kursi roda', pesan: 'Penyewa datang, dicek ukurannya, terus titip KTP. Tiap minggu kami telepon nanya kondisinya. Bisa dibuatin?', waktu: new Date(Date.now() - 3 * 3600000).toISOString(), selesai: null },
  { id: 'surat-2', topik: 'umum', nama: 'Pak Darto', balas: 'darto@contoh.test', usaha: null, pesan: 'Kalau internet di pasar lagi mati, jualannya tetap kecatat nggak?', waktu: new Date(Date.now() - 26 * 3600000).toISOString(), selesai: null },
];
const tulisAdmin = (s: Simpan): boolean => { try { localStorage.setItem(KUNCI, JSON.stringify(s)); pasangKatalog(s.isi); return true; } catch { return false; } };
const PENUH = () => gagal('penuh', 'Penyimpanan browsermu penuh, jadi yang barusan belum kesimpan.');
const bacaSesi = (): Sesi | null => { try { return JSON.parse(sessionStorage.getItem(KUNCI_SESI) ?? 'null') as Sesi | null; } catch { return null; } };
const tulisSesi = (s: Sesi | null) => { try { if (s) sessionStorage.setItem(KUNCI_SESI, JSON.stringify(s)); else sessionStorage.removeItem(KUNCI_SESI); } catch { /* Tanpa penyimpanan, sesinya berakhir saat halaman dimuat ulang. */ } };
const setel = (s: Simpan, id: string) => s.isi.sistem.find((x) => x.id === id)?.nilai ?? '';
const setelAngka = (s: Simpan, id: string) => Number(setel(s, id));

/* Izin */
type Saya = { s: Simpan; a: Anggota; p: PeranTim };
function siapa(sentuh = true): Saya | Gagal {
  const sesi = bacaSesi();
  if (sesi?.langkah !== 'masuk') return gagal('belum_masuk', 'Masuk dulu ya.');
  const s = bacaAdmin();
  const a = s.isi.anggota.find((x) => x.id === sesi.anggota && x.aktif);
  const p = s.isi.peran.find((x) => x.id === a?.peran);
  if (!a || !p) { tulisSesi(null); return gagal('belum_masuk', 'Akunmu udah nggak aktif.'); }
  const kini = Date.now();
  if (kini - sesi.mulai > 12 * 3600000) { tulisSesi(null); return gagal('belum_masuk', 'Udah lama banget, masuk lagi ya.'); }
  if (kini - sesi.terakhir > setelAngka(s, 'sesi_admin') * 60000) return gagal('terkunci', 'Layarnya kekunci. Isi kodemu buat lanjut.');
  if (sentuh) tulisSesi({ ...sesi, terakhir: kini });
  return { s, a, p };
}
const punyaKode = (s: Simpan) => Date.now() - (bacaSesi()?.kode ?? 0) < setelAngka(s, 'kode_admin') * 60000;
const PERLU_KODE = () => gagal('perlu_kode', 'Isi kode dari aplikasi autentikatormu.');
function izin(menu: MenuAdmin, perlu: HakAdmin, sensitif = false): Saya | Gagal {
  const saya = siapa();
  if ('ok' in saya) return saya;
  if (!cukup(saya.p.hak[menu], perlu)) return TANPA_IZIN();
  return sensitif && !punyaKode(saya.s) ? PERLU_KODE() : saya;
}

/* Catatan. Hanya ditambah. */
type IsiCatatan = Pick<Catatan, 'menu' | 'aksi' | 'teks'> & Partial<Pick<Catatan, 'koleksi' | 'item' | 'alasan' | 'sebelum' | 'sesudah' | 'bisa_balik'>>;
function catat(s: Simpan, oleh: string, c: IsiCatatan): string {
  const id = idBaru();
  s.catatan = [{ koleksi: null, item: null, sebelum: null, sesudah: null, bisa_balik: false, ...c, alasan: rapi(c.alasan, 200), id, waktu: sekarang(), oleh }, ...s.catatan].slice(0, 600);
  return id;
}

/* Data usaha */
const ruangUsaha = (id: string): Ruang | undefined => bacaUsaha().ruang[id];
function profil(id: string): ProfilUsaha | null {
  const r = ruangUsaha(id);
  const b = r?.sesi.bisnis[0];
  return r && b ? { id, nama: b.nama, pemilik: r.sesi.pengguna.nama, nomor_wa: r.sesi.pengguna.nomor_wa, email: r.sesi.pengguna.email ?? '', jenis: b.subkategori } : null;
}
/** Ganti jenis usaha menahan fitur yang masih ada isinya, supaya catatan lama tetap bisa dibuka. */
function pasangProfil(x: ProfilUsaha): boolean {
  const s = bacaUsaha();
  const r = s.ruang[x.id];
  const b = r?.sesi.bisnis[0];
  const j = cariSub(x.jenis);
  if (!r || !b || !j) return false;
  if (b.subkategori !== x.jenis) {
    const lama = modulAktif({ pola: b.pola, modul_tambahan: [] }, r.tambahan);
    const berisi = new Set(Object.values(r.cabang).flatMap((d) => d.kerjaan.map((k) => k.modul)));
    r.tambahan = [...new Set([...j.modul_tambahan, ...r.tambahan.filter((m) => j.modul_opsional.includes(m)), ...lama.filter((m) => berisi.has(m))])];
    b.subkategori = x.jenis; b.pola = j.pola;
  }
  b.nama = rapi(x.nama, 80);
  Object.assign(r.sesi.pengguna, { nama: rapi(x.pemilik, 60), nomor_wa: rapikanWa(x.nomor_wa) ?? x.nomor_wa, email: rapi(x.email, 120).toLowerCase() || null });
  return tulisUsaha(s);
}
export function statusUsaha(u: UsahaAdmin, tenggang: number): StatusUsaha {
  if (u.terhapus) return 'terhapus';
  if (u.henti) return 'berhenti';
  const lewat = Date.now() - +new Date(u.berakhir);
  if (lewat <= 0) return u.coba ? 'coba' : 'aktif';
  return !u.coba && lewat <= tenggang * HARI ? 'tenggang' : 'baca_saja';
}
/** Tanggal 31 jadi hari terakhir bulan tujuan, bukan lompat ke bulan berikutnya. */
export function tambahBulan(dari: Date, bulan: number): Date {
  const d = new Date(dari);
  const hari = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + bulan);
  d.setDate(Math.min(hari, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
}
/** Jatah khusus cuma menambah. Naik ke paket yang lebih besar tidak boleh tertahan jatah lama. */
const jatahPakai = (s: Simpan, u: UsahaAdmin, p?: { cabang: number; karyawan: number }) => { const t = jatahTambahan(keadaan(s, u)); return { cabang: Math.max(u.batas?.cabang ?? 0, p?.cabang ?? 0) + t.cabang, karyawan: Math.max(u.batas?.karyawan ?? 0, p?.karyawan ?? 0) + t.karyawan }; };
function keadaan(s: Simpan, u: UsahaAdmin): Keadaan {
  const b = ruangUsaha(u.id)?.sesi.bisnis[0];
  return { isi: s.isi, u, status: statusUsaha(u, setelAngka(s, 'tenggang_hari')), jenis: b?.subkategori ?? '', kemampuan: s.isi.jenis.find((j) => j.id === b?.subkategori)?.kemampuan ?? [], cabang: b?.cabang.map((c) => ({ id: c.id, nama: c.nama })) ?? [] };
}
const ID_KHUSUS = PENGATURAN.khusus.kunci;
/** Paket Khusus tidak punya jatah tetap, jadi dibaca dari kesepakatannya. */
function paketUsaha(s: Simpan, u: UsahaAdmin): { nama: string; cabang: number; karyawan: number } | undefined {
  if (u.paket !== ID_KHUSUS) return s.isi.paket.find((x) => x.id === u.paket);
  const k = s.isi.khusus.find((x) => x.usaha_id === u.id && x.status === 'jalan');
  return { nama: PENGATURAN.khusus.nama, cabang: k?.cabang ?? 1, karyawan: k?.karyawan ?? 0 };
}
function didahulukan(s: Simpan, u: UsahaAdmin): boolean {
  const mulai = s.isi.fitur_paket.find((f) => f.id === 'dukungan')?.paket;
  return u.paket === ID_KHUSUS || (!!mulai && s.isi.paket.findIndex((p) => p.id === u.paket) >= s.isi.paket.findIndex((p) => p.id === mulai));
}
function baris(s: Simpan, u: UsahaAdmin): BarisUsaha {
  const r = ruangUsaha(u.id);
  const p = profil(u.id) ?? { id: u.id, nama: 'Datanya nggak ada', pemilik: '', nomor_wa: '', email: '', jenis: '' };
  const paket = paketUsaha(s, u);
  return {
    ...u, didahulukan: didahulukan(s, u), profil: p, status: statusUsaha(u, setelAngka(s, 'tenggang_hari')), cabang: r?.sesi.bisnis[0]!.cabang.length ?? 0, karyawan: r?.karyawan.filter((k) => k.aktif).length ?? 0,
    jatah: jatahPakai(s, u, paket), daftar_cabang: keadaan(s, u).cabang, tambahan: s.isi.tambahan.filter((t) => bisaPakai(keadaan(s, u), t.id)).map((t) => t.id), nama_jenis: s.isi.jenis.find((j) => j.id === p.jenis)?.nama ?? p.jenis, nama_paket: paket?.nama ?? u.paket,
    belum_dibayar: String(s.isi.tagihan.filter((t) => t.usaha_id === u.id && t.status === 'belum').reduce((n, t) => n + Number(t.total), 0)),
  };
}
const kerjaanDi = (pola: string, langkah: string) => Object.values(bacaUsaha().ruang).filter((r) => r.sesi.bisnis[0]!.pola === pola).flatMap((r) => Object.values(r.cabang).flatMap((d) => d.kerjaan)).filter((k) => !k.dibatalkan && k.tahap === langkah).length;

/* Mesin koleksi */
const HARGA = new Set<Koleksi>(['paket', 'fitur_paket', 'tambahan', 'promo']);
const SELALU_KODE = new Set<Koleksi>(['paket', 'fitur_paket', 'tambahan', 'set', 'promo', 'peran', 'anggota', 'sambungan', 'profil']);
const perluKode = (k: Koleksi, lama: unknown) => SELALU_KODE.has(k) || (k === 'sistem' && !!(lama as IsiKoleksi['sistem'] | null)?.sensitif);
/** Yang isinya diubah lewat fungsi khusus, karena menyangkut uang atau lebih dari satu data. */
const LEWAT_KHUSUS = new Set<Koleksi>(['tagihan', 'punya', 'kuota', 'pesanan']);
const USAHA_BOLEH = new Set(['catatan', 'batas']);
const namaItem = (x: unknown): string => { const o = x as Record<string, unknown>; return String(o.judul ?? o.nama ?? o.tanya ?? o.nama_usaha ?? o.id ?? ''); };
const SEBUTAN: Record<Koleksi, string> = { khusus: 'modul khusus', fitur_paket: 'isi paket', usaha: 'langganan', profil: 'data usaha', tiket: 'tiket', pengajuan: 'pengajuan', kategori: 'kelompok usaha', jenis: 'jenis usaha', pola: 'cara kerja', modul: 'fitur', paket: 'paket', tambahan: 'fitur tambahan', punya: 'fitur tambahan usaha', kuota: 'kuota', perangkat: 'perangkat', set: 'set perangkat', pesanan: 'pesanan perangkat', promo: 'kode promo', tagihan: 'tagihan', tulisan: 'tulisan', tanya: 'tanya jawab', bahan: 'bahan jawaban AI', poster: 'poster', pengumuman: 'pengumuman', pesan: 'pesan otomatis', sistem: 'pengaturan', sambungan: 'sambungan', insiden: 'gangguan', peran: 'peran', anggota: 'anggota' };
const daftar = (s: Simpan, k: Koleksi) => s.isi[k as Exclude<Koleksi, 'profil'>] as { id: string }[];
const ambil = (s: Simpan, k: Koleksi, id: string): unknown => (k === 'profil' ? profil(id) : daftar(s, k).find((x) => x.id === id) ?? null);
function taruh(s: Simpan, k: Koleksi, id: string, isi: unknown): boolean {
  if (k === 'profil') return !!isi && pasangProfil(isi as ProfilUsaha);
  const d = daftar(s, k);
  const n = d.findIndex((x) => x.id === id);
  if (!isi) { if (n >= 0) d.splice(n, 1); } else if (n >= 0) d[n] = isi as { id: string }; else if (k === 'tiket' || k === 'khusus' || k === 'insiden' || k === 'pengumuman' || k === 'poster') d.unshift(isi as { id: string }); else d.push(isi as { id: string });
  return true;
}
const periksa = (s: Simpan, saya: Saya, k: Koleksi, x: unknown, lama: unknown) => periksaIsi(k, x as never, { isi: s.isi, saya: { id: saya.a.id, peran: saya.p }, lama, kerjaan: kerjaanDi });
const sama = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Yang dijadwalkan dan sudah waktunya dipasang begitu ada yang membuka admin. Yang ternyata sudah tidak cocok dibuang dan dicatat. */
function jalankanJadwal(s: Simpan) {
  const kini = sekarang();
  const siap = s.antrean.filter((q) => q.menunggu === 'waktu' && q.mulai! <= kini).sort((a, b) => a.mulai!.localeCompare(b.mulai!));
  if (!siap.length) return;
  for (const q of siap) pasangAntrean(s, q);
  s.antrean = s.antrean.filter((q) => !siap.includes(q));
  tulisAdmin(s);
}
/** Sudah dijual atau masih ada yang memakai. */
const dipakai = (s: Simpan, k: Koleksi, id: string, x: unknown) => { const t = x as { dijual?: boolean; rilis?: string }; return (!!t.dijual && (k === 'paket' || t.rilis === 'umum')) || (k === 'paket' ? s.isi.usaha.some((u) => u.paket === id && +new Date(u.berakhir) > Date.now()) : s.isi.punya.some((p) => p.tambahan === id && (!p.sampai || +new Date(p.sampai) > Date.now()))); };
const perluKabar = (s: Simpan, k: Koleksi, id: string, lama: unknown, baru: unknown) => naikHarga(k, lama, baru) && dipakai(s, k, id, lama);
function pasangAntrean(s: Simpan, q: Antrean): Record<string, string> | null {
  const lama = ambil(s, q.koleksi, q.item);
  const pembuat = s.isi.anggota.find((a) => a.id === q.oleh_id);
  const peran = s.isi.peran.find((p) => p.id === pembuat?.peran);
  const salah: Record<string, string> = !pembuat?.aktif || !peran || !cukup(peran.hak[MENU_KOLEKSI[q.koleksi]], 'ubah') ? { umum: 'Yang membuat perubahan ini udah nggak punya izin.' } : periksa(s, { s, a: pembuat, p: peran }, q.koleksi, q.isi, lama);
  if (perluKabar(s, q.koleksi, q.item, lama, q.isi) && !(q.diumumkan && palingCepat(q.diumumkan) <= Date.now())) salah.umum = 'Harganya naik, tapi belum diumumkan 30 hari.';
  const gugur = Object.keys(salah).length > 0;
  if (!gugur) taruh(s, q.koleksi, q.item, q.isi);
  catat(s, q.oleh, { menu: MENU_KOLEKSI[q.koleksi], aksi: 'ubah', koleksi: q.koleksi, item: q.item, teks: gugur ? `${q.teks}, tapi batal dipasang: ${Object.values(salah)[0]}` : `${q.teks}, sekarang berlaku`, sebelum: lama, sesudah: gugur ? lama : q.isi, bisa_balik: !gugur });
  return gugur ? salah : null;
}

const terlihat = (saya: Saya, k: Koleksi): boolean => cukup(saya.p.hak[MENU_KOLEKSI[k]], 'lihat')
  /* Nama paket, jenis, dan anggota dibutuhkan menu lain buat ditampilkan. */
  || (['jenis', 'paket', 'tambahan', 'modul', 'pola', 'kategori'].includes(k) && cukup(saya.p.hak.usaha, 'lihat')) || (['paket', 'tambahan', 'promo'].includes(k) && cukup(saya.p.hak.tagihan, 'lihat')) || (k === 'tambahan' && cukup(saya.p.hak.jenis, 'lihat')) || (k === 'kategori' && cukup(saya.p.hak.tulisan, 'lihat')) || (k === 'anggota' && cukup(saya.p.hak.tiket, 'lihat')) || (k === 'tagihan' && cukup(saya.p.hak.usaha, 'lihat')) || (k === 'pola' && cukup(saya.p.hak.perangkat, 'lihat')) || (k === 'usaha' && cukup(saya.p.hak.paket, 'lihat')) || (['perangkat', 'pesanan'].includes(k) && cukup(saya.p.hak.tagihan, 'lihat'));

async function simpanKoleksi<K extends Koleksi>(k: K, id: string | null, isi: Partial<IsiKoleksi[K]>, opsi: OpsiSimpan = {}): Promise<Hasil<HasilSimpan<IsiKoleksi[K]>>> {
  await tunggu();
  const awal = siapa();
  if ('ok' in awal) return awal;
  if (!cukup(awal.p.hak[MENU_KOLEKSI[k]], 'ubah')) return TANPA_IZIN();
  if (LEWAT_KHUSUS.has(k)) return gagal('dilarang', 'Yang ini cuma bisa diubah lewat tombolnya sendiri.');
  const lama = id === null ? null : ambil(awal.s, k, id);
  if (id !== null && !lama) return TIDAK_ADA();
  if (id === null && !BISA_TAMBAH.has(k)) return gagal('dilarang', 'Yang ini nggak bisa ditambah.');
  if (perluKode(k, lama) && !punyaKode(awal.s)) return PERLU_KODE();
  const { s, a } = awal;
  /* Kolom yang menentukan akses atau asalnya data tidak diambil dari layar. */
  const kiriman = { ...(isi as Record<string, unknown>) };
  if (k === 'usaha' && Object.keys(kiriman).some((x) => !USAHA_BOLEH.has(x))) return gagal('dilarang', 'Masa aktif dan paket diubah lewat tombolnya sendiri.');
  if (id !== null) for (const x of ['id', 'bawaan', 'buatan', 'nomor', 'dibuat', 'awal', 'sensitif', 'wajib', 'terakhir', 'halaman_asal']) delete kiriman[x];
  if (k === 'modul') { delete kiriman.buatan; if (id !== null && !(lama as IsiKoleksi['modul']).buatan) for (const x of ['kunci', 'halaman', 'hak', 'butuh', 'alur', 'layar']) delete kiriman[x]; }
  if (k === 'sambungan') { const pasang = kiriman.kunci_diganti; delete kiriman.kunci_diganti; if (pasang) kiriman.kunci_diganti = sekarang(); }
  const idItem = id ?? (k === 'promo' ? String(kiriman.id ?? '') : idBaru());
  /* Obrolan dan kabar cuma bisa ditambah. Nama dan waktunya dari sini, bukan dari layar. */
  if (k === 'tiket') {
    delete kiriman.sesi;
    if (kiriman.status === 'selesai' && sesiKini((lama as IsiKoleksi['tiket'] | null)?.sesi)) return salahIsi({ status: 'Sesi bantuannya belum selesai.' });
  }
  if (k === 'tiket' && kiriman.pesan) {
    const dulu = (lama as IsiKoleksi['tiket'] | null)?.pesan ?? [];
    kiriman.pesan = [...dulu, ...(kiriman.pesan as IsiKoleksi['tiket']['pesan']).slice(dulu.length).map((x) => ({ id: idBaru(), waktu: sekarang(), dari: 'tim' as const, oleh: a.nama, isi: rapi(x.isi, 2000), ...(x.dalam && { dalam: true }) })).filter((x) => x.isi)];
  }
  if (k === 'insiden' && kiriman.kabar) {
    const dulu = (lama as IsiKoleksi['insiden'] | null)?.kabar ?? [];
    kiriman.kabar = [...dulu, ...(kiriman.kabar as IsiKoleksi['insiden']['kabar']).slice(dulu.length).map((x) => ({ waktu: sekarang(), oleh: a.nama, isi: rapi(x.isi, 500) })).filter((x) => x.isi)];
  }
  const baru = { ...(lama as object | null), ...kiriman, id: idItem } as unknown as IsiKoleksi[K];
  if (id === null && k === 'peran') Object.assign(baru, { bawaan: false });
  if (id === null && k === 'modul') Object.assign(baru, { buatan: true, halaman: false, hak: {}, butuh: [], layar: [], fitur: [], kelompok: 'Inti', tahap: 'P1', catatan: null });
  if (k === 'insiden') { const x = baru as unknown as IsiKoleksi['insiden']; x.mulai = (lama as typeof x | null)?.mulai ?? sekarang(); x.selesai = x.status === 'selesai' ? (lama as typeof x | null)?.selesai ?? sekarang() : null; }
  if (k === 'khusus') { const x = baru as unknown as ModulKhusus; const dulu = lama as ModulKhusus | null; Object.assign(x, { status: dulu?.status ?? 'baru', dibuat: dulu?.dibuat ?? sekarang(), tiket: dulu ? dulu.tiket : x.tiket ?? null, nama: rapi(x.nama, 60), isi: perBaris(x.isi, 80, 8), tidak_termasuk: perBaris(x.tidak_termasuk, 200, 20), alur: rapi(x.alur ?? '', 2000) }); }
  if (k === 'perangkat') { const x = baru as unknown as IsiKoleksi['perangkat']; Object.assign(x, { uji: perBaris(x.uji, 200, 15), panduan: perBaris(x.panduan, 200, 15), macet: perBaris(x.macet, 200, 15) }); }
  if (id === null && k === 'anggota') Object.assign(baru, { terakhir: null });
  if (id === null && k === 'tiket') Object.assign(baru, { nomor: `T-${String(++s.nomor).padStart(4, '0')}`, dibuat: sekarang() });
  if (k === 'profil') { const x = baru as ProfilUsaha; x.nomor_wa = rapikanWa(x.nomor_wa) ?? x.nomor_wa; }
  const salah = periksa(s, awal, k, baru, lama);
  if (Object.keys(salah).length) return salahIsi(salah);
  if (lama && sama(lama, baru)) return ok({ item: baru, catatan: null, antre: null });
  const teks = `${lama ? 'Ubah' : 'Tambah'} ${SEBUTAN[k]} ${namaItem(k === 'usaha' ? profil(idItem) : baru)}`.slice(0, 160);
  const nanti = opsi.mulai && new Date(opsi.mulai) > new Date() ? new Date(opsi.mulai).toISOString() : null;
  const lain = s.isi.anggota.some((x) => x.id !== a.id && x.aktif && cukup(s.isi.peran.find((p) => p.id === x.peran)?.hak.paket, 'atur'));
  const antre = HARGA.has(k) && setel(s, 'dua_orang') === 'ya' && lain ? 'setuju' as const : nanti ? 'waktu' as const : null;
  const kabar = perluKabar(s, k, idItem, lama, baru);
  if (kabar && !(nanti && +new Date(nanti) >= palingCepat())) return gagal('dilarang', kabarTerlaluCepat());
  if (antre) {
    s.antrean = [...s.antrean.filter((q) => !(q.koleksi === k && q.item === idItem)), { id: idBaru(), koleksi: k, item: idItem, isi: baru, teks, oleh: a.nama, oleh_id: a.id, dibuat: sekarang(), mulai: nanti, menunggu: antre, ...(kabar && antre === 'waktu' && { diumumkan: sekarang() }) }];
    const c = catat(s, a.nama, { menu: MENU_KOLEKSI[k], aksi: 'ubah', koleksi: k, item: idItem, teks: `${teks}, ${antre === 'setuju' ? 'menunggu persetujuan' : 'dijadwalkan'}`, alasan: opsi.alasan });
    return tulisAdmin(s) ? ok({ item: baru, catatan: c, antre }) : PENUH();
  }
  if (!taruh(s, k, idItem, baru)) return PENUH();
  const c = catat(s, a.nama, { menu: MENU_KOLEKSI[k], aksi: lama ? 'ubah' : 'tambah', koleksi: k, item: idItem, teks, alasan: opsi.alasan, sebelum: lama, sesudah: k === 'profil' ? profil(idItem) : baru, bisa_balik: k !== 'tiket' && k !== 'insiden' && k !== 'khusus' });
  return tulisAdmin(s) ? ok({ item: baru, catatan: c, antre: null }) : PENUH();
}

/* Langganan */
async function ubahUsaha(id: string, perlu: HakAdmin, alasan: string | null, teks: (nama: string) => string, langkah: (u: UsahaAdmin, saya: Saya) => Gagal | void, sensitif = true): Promise<Hasil<BarisUsaha>> {
  await tunggu();
  const saya = izin('usaha', perlu, sensitif);
  if ('ok' in saya) return saya;
  const u = saya.s.isi.usaha.find((x) => x.id === id);
  if (!u) return TIDAK_ADA();
  if (alasan !== null && !rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
  const lama = structuredClone(u);
  const g = langkah(u, saya);
  if (g) return g;
  catat(saya.s, saya.a.nama, { menu: 'usaha', aksi: 'ubah', koleksi: 'usaha', item: id, teks: teks(profil(id)?.nama ?? ''), alasan: alasan ?? '', sebelum: lama, sesudah: structuredClone(u), bisa_balik: true });
  return tulisAdmin(saya.s) ? ok(baris(saya.s, u)) : PENUH();
}
/** Nilai hari yang sudah dibayar tapi belum kepakai. Hari gratis dari tim tidak ikut dihitung uangnya. */
function sisaPaket(s: Simpan, u: UsahaAdmin): number {
  let sisa = u.coba ? 0 : +new Date(u.berakhir) - Date.now();
  let nilai = 0;
  const lunas = s.isi.tagihan.filter((t) => t.usaha_id === u.id && t.dibayar && !t.lawan && !s.isi.tagihan.some((x) => x.lawan === t.id)).sort((a, b) => b.dibayar!.waktu.localeCompare(a.dibayar!.waktu));
  for (const t of lunas) {
    const d = t.dapat;
    if (sisa <= 0 || (d.jenis !== 'paket' && d.jenis !== 'khusus')) { if (sisa <= 0) break; continue; }
    if (d.jenis === 'paket' ? d.paket !== u.paket : u.paket !== ID_KHUSUS) break;
    const lama = 30 * HARI * (d.jenis === 'paket' ? Number(d.siklus) : 1);
    nilai += (Number(t.total) + Number(d.potong ?? 0)) * Math.min(sisa, lama) / lama;
    sisa -= lama;
  }
  return Math.floor(nilai);
}
/** Pindah ke paket yang lebih kecil ditolak kalau cabang atau karyawannya sudah lebih banyak. */
function lewatJatah(s: Simpan, u: UsahaAdmin, paket: string): Gagal | null {
  const p = s.isi.paket.find((x) => x.id === paket);
  if (!p) return salahIsi({ paket: 'Pilih paketnya.' });
  return cekJatah(s, u, p);
}
function cekJatah(s: Simpan, u: UsahaAdmin, p: { nama: string; cabang: number; karyawan: number }): Gagal | null {
  const b = baris(s, u);
  const j = jatahPakai(s, u, p);
  return b.cabang > j.cabang || b.karyawan > j.karyawan ? salahIsi({ paket: `Paket ${p.nama} cuma buat ${p.cabang} cabang dan ${p.karyawan} karyawan. Usaha ini punya ${b.cabang} cabang dan ${b.karyawan} karyawan.` }) : null;
}
function potongPromo(s: Simpan, kode: string, paket: string | null, total: number): { potongan: number } | Gagal {
  const p = s.isi.promo.find((x) => x.id === kode.toUpperCase());
  const kini = new Date().toLocaleDateString('sv');
  const dipakai = s.isi.tagihan.filter((t) => t.promo === p?.id && t.status !== 'batal').length;
  if (!p || !p.nyala || kini < p.mulai || kini > p.selesai) return salahIsi({ promo: 'Kodenya nggak berlaku.' });
  if (p.paket.length && (!paket || !p.paket.includes(paket))) return salahIsi({ promo: 'Kodenya bukan buat pilihan ini.' });
  if (p.jatah !== null && dipakai >= p.jatah) return salahIsi({ promo: 'Jatah kodenya udah habis.' });
  return { potongan: Math.min(total, p.jenis === 'persen' ? Math.round(total * Number(p.nilai) / 100) : Number(p.nilai)) };
}

/* Data usaha langsung dari admin */
const BACA_DATA = new Set<keyof Layanan>(['riwayatPoin', 'poinDipegang', 'aturanKomisi', 'komisi', 'riwayatKomisi', 'kerjaanKomisi', 'layarDapur', 'rencanaBeli', 'gajiCabang', 'permintaanMeja', 'kodeMeja', 'booking', 'dokumen', 'aturanDokumen', 'modul', 'ringkasan', 'laporan', 'kerjaan', 'petugas', 'barang', 'transaksi', 'riwayatStok', 'pindahan', 'pemasok', 'riwayatPelanggan', 'aktivitas', 'pengeluaran', 'belanja', 'pelanggan', 'karyawan', 'daftarPeran', 'shift', 'riwayatShift', 'riwayatWadah', 'biayaRutin', 'sampah', 'absensi']);
/** Yang boleh diperbaiki. Berjualan, buka tutup kasir, dan menerima uang tetap dilakukan pedagangnya sendiri. */
const TULIS_DATA: Partial<Record<keyof Layanan, string>> = {
  tambahBarang: 'nambah barang', ubahBarang: 'ngubah barang', hapusBarang: 'hapus barang', pulihkanBarang: 'balikin barang', ubahStok: 'betulin stok', kembalikan: 'balikin nota', batalkanKerjaan: 'batalin kerjaan', ubahKerjaan: 'ngubah kerjaan', batalkanPengeluaran: 'batalin pengeluaran', batalkanBelanja: 'batalin belanja',
  tambahPelanggan: 'nambah pelanggan', ubahPelanggan: 'ngubah pelanggan', hapusPelanggan: 'hapus pelanggan', tambahKaryawan: 'nambah karyawan', ubahKaryawan: 'ngubah karyawan', hapusKaryawan: 'hapus karyawan', hapusPinAbsen: 'hapus PIN absen karyawan', pulihkan: 'balikin dari Sampah', gantiPeranKaryawan: 'ganti peran karyawan', simpanPeran: 'ngatur peran', hapusPeran: 'hapus peran',
  ubahBisnis: 'ngubah nota usaha', aturFitur: 'ngatur fitur', aturMeja: 'ngatur meja', aturPoin: 'ngatur poin pelanggan', aturBiaya: 'ngatur biaya di nota', aturJeda: 'ngatur jeda janji', aturHarga: 'ngatur kelompok harga', tambahCabang: 'nambah cabang', aturJamRamai: 'ngatur jam ramai', aturWadah: 'ngatur wadah', aturBatch: 'betulin tanggal barang', simpanKelas: 'ngatur kelas', hapusKelas: 'hapus kelas', simpanPemasok: 'ngatur pemasok', hapusPemasok: 'hapus pemasok', simpanRutin: 'ngatur biaya rutin', hapusRutin: 'hapus biaya rutin', batalkanPindahan: 'batalin pindah stok', aturDiskon: 'ngatur diskon kerjaan', ubahCabang: 'ngubah cabang', aturCabang: 'ngatur cabang', hapusCabang: 'hapus cabang', imporBarang: 'masukin banyak barang',
};
const PERLU_JATAH: Partial<Record<keyof Layanan, 'cabang' | 'karyawan'>> = { tambahCabang: 'cabang', tambahKaryawan: 'karyawan' };
function dataUsaha(usahaId: string): Layanan {
  return new Proxy({} as Layanan, {
    get: (_t, nama: string) => async (...isi: unknown[]) => {
      const f = nama as keyof Layanan;
      const saya = siapa();
      if ('ok' in saya) return saya;
      const u = saya.s.isi.usaha.find((x) => x.id === usahaId);
      if (!saya.p.khusus.includes('data_usaha') || !cukup(saya.p.hak.usaha, 'lihat')) return TANPA_IZIN();
      if (!BACA_DATA.has(f) && !TULIS_DATA[f]) return gagal('dilarang', 'Yang ini cuma bisa dilakukan pemilik usahanya.');
      if (!u || !ruangUsaha(usahaId)) return TIDAK_ADA();
      if (!punyaKode(saya.s)) return PERLU_KODE();
      const jatah = PERLU_JATAH[f];
      if (jatah) { const b = baris(saya.s, u); if (b[jatah] >= b.jatah[jatah]) return gagal('jatah_habis', `Jatah ${jatah} paketnya udah habis (${b.jatah[jatah]}). Tambah jatahnya dulu di bagian Langganan.`); }
      /* Dibaca ulang tepat sebelum dipakai, jadi tidak menimpa perubahan yang baru saja tersimpan. */
      const pasang = () => { const p = bacaUsaha(); p.aktif = usahaId; p.peran = 'pemilik'; p.bantuan = `${saya.a.nama}, tim BantuUMKM`; tulisUsaha(p); };
      pasang();
      const hasil = await (layananContoh[f] as (...x: unknown[]) => Promise<Hasil<unknown>>)(...isi);
      if (hasil.ok && TULIS_DATA[f]) {
        const s = bacaAdmin();
        const nama = [isi[1], isi[2], hasil.data].find((x): x is { nama: string } => typeof (x as { nama?: unknown } | null)?.nama === 'string')?.nama;
        catat(s, saya.a.nama, { menu: 'usaha', aksi: 'ubah', koleksi: null, item: usahaId, teks: `${profil(usahaId)?.nama}: ${TULIS_DATA[f]}${nama ? ` ${nama}` : ''}`.slice(0, 160) });
        tulisAdmin(s);
      }
      return hasil;
    },
  });
}
/** Dicatat di dua tempat: catatan admin dan aktivitas milik usahanya, jadi pemiliknya bisa melihat siapa yang masuk. */
export async function bukaDataUsaha(usahaId: string): Promise<Hasil<{ bisnis: Bisnis; modul: string[] }>> {
  await tunggu();
  const saya = siapa();
  if ('ok' in saya) return saya;
  if (!saya.p.khusus.includes('data_usaha') || !cukup(saya.p.hak.usaha, 'lihat')) return TANPA_IZIN();
  const r = ruangUsaha(usahaId);
  if (!r) return TIDAK_ADA();
  if (!punyaKode(saya.s)) return PERLU_KODE();
  const terakhir = saya.s.catatan.find((c) => c.aksi === 'buka' && c.item === usahaId && c.oleh === saya.a.nama);
  if (!terakhir || Date.now() - +new Date(terakhir.waktu) > 3600000) {
    catat(saya.s, saya.a.nama, { menu: 'usaha', aksi: 'buka', item: usahaId, teks: `Buka data ${r.sesi.bisnis[0]!.nama}` });
    const p = bacaUsaha();
    p.ruang[usahaId]!.aktivitas = [{ id: idBaru(), waktu: sekarang(), oleh: `${saya.a.nama}, tim BantuUMKM`, teks: 'Buka data usaha buat bantu' }, ...(p.ruang[usahaId]!.aktivitas ?? [])].slice(0, 300);
    if (!tulisUsaha(p) || !tulisAdmin(saya.s)) return PENUH();
  }
  const b = r.sesi.bisnis[0]!;
  return ok({ bisnis: b, modul: modulAktif({ pola: b.pola, modul_tambahan: [] }, r.tambahan) });
}

/* Masuk */
const MAKS_SALAH = 5;
function catatSalah(s: Simpan) { s.salah.kali += 1; if (s.salah.kali >= MAKS_SALAH) s.salah = { kali: 0, sampai: Date.now() + 5 * 60000 }; tulisAdmin(s); }
const dikunci = (s: Simpan) => (s.salah.sampai > Date.now() ? gagal('terlalu_sering', `Kebanyakan salah. Coba lagi ${Math.ceil((s.salah.sampai - Date.now()) / 60000)} menit lagi.`) : null);
function kodeCocok(s: Simpan, kode: string): Gagal | null {
  const kunci = dikunci(s);
  if (kunci) return kunci;
  if (rapi(kode, 10) === KODE_CONTOH) { s.salah = { kali: 0, sampai: 0 }; return null; }
  catatSalah(s);
  return dikunci(s) ?? salahIsi({ kode: 'Kodenya belum cocok.' });
}
const susunSesi = ({ s, a, p }: Saya, terkunci = false): SesiAdmin => ({ anggota: a, peran: p, terkunci, kunci_menit: setelAngka(s, 'sesi_admin') });

/* Fitur tambahan, perangkat, dan pendapatan */
const jejak = (p: PesananPerangkat, status: PesananPerangkat['status'], oleh: string, ket: string) => { p.status = status; p.riwayat.push({ waktu: sekarang(), oleh, status, ket }); };
/** Jasa bukan hak permanen, jadi jadinya satu tiket buat dikerjakan. */
function bikinTiketJasa(s: Simpan, a: Anggota, usahaId: string, t: IsiKoleksi['tambahan'], jumlah: number, dari: string, tagihanId?: string) {
  s.isi.tiket.unshift({ id: idBaru(), nomor: `T-${String(++s.nomor).padStart(4, '0')}`, usaha_id: usahaId, judul: `${t.nama} buat ${profil(usahaId)?.nama}`, kelompok: 'Jasa', tingkat: 'biasa', status: 'baru', petugas: null, dibuat: sekarang(), pesan: [{ id: idBaru(), waktu: sekarang(), dari: 'tim', oleh: a.nama, isi: `${t.guna} Jumlah ${(jumlah * t.isi).toLocaleString('id-ID')}. ${dari}.`, dalam: true }], ...(t.id === 'setup' && { sesi: sesiBaru(idBaru, jumlah, !!tagihanId, tagihanId) }) });
}
/** Harga dan ongkirnya udah pasti, jadi tagihannya dibikin. */
function tagihPesanan(s: Simpan, p: PesananPerangkat, h: { baris: PesananPerangkat['baris']; total: number }, { ongkir, jatuh_tempo, perkiraan }: { ongkir: string; jatuh_tempo: string; perkiraan: string }, oleh: string) {
  const id = idBaru();
  Object.assign(p, { tagihan_id: id, baris: h.baris, ongkir, total: String(h.total) });
  s.isi.tagihan.unshift({ id, nomor: `BU-${String(++s.nomor).padStart(4, '0')}`, usaha_id: p.usaha_id, terbit: sekarang(), jatuh_tempo, baris: [...h.baris.map((b) => ({ nama: b.jumlah > 1 ? `${b.nama} x ${b.jumlah}` : b.nama, jumlah: String(Number(b.harga) * b.jumlah) })), ...(Number(ongkir) ? [{ nama: 'Ongkir', jumlah: ongkir }] : [])], total: p.total, promo: null, dapat: { jenis: 'perangkat', pesanan: p.id }, status: 'belum', dibayar: null, batal: null, lawan: null });
  p.perkiraan = perkiraan;
  jejak(p, 'menunggu', oleh, '');
}
function dompet(s: Simpan): Dompet[] {
  const d = new Map<string, Dompet>();
  for (const b of s.isi.kuota) {
    const kunci = `${b.usaha_id}|${b.tambahan}`;
    if (!d.has(kunci)) {
      const u = s.isi.usaha.find((x) => x.id === b.usaha_id);
      const t = s.isi.tambahan.find((x) => x.id === b.tambahan);
      if (!u || !t) continue;
      const k = keadaan(s, u);
      d.set(kunci, { usaha_id: u.id, nama_usaha: profil(u.id)?.nama ?? '', tambahan: t.id, saldo: 0, beku: !['coba', 'aktif', 'tenggang'].includes(k.status) || yangKurang(k, t).length > 0, buku: [] });
    }
    const x = d.get(kunci)!;
    x.saldo += b.jumlah; x.buku.push(b);
  }
  return [...d.values()];
}
function salahBeli(isi: { pemasok?: string; modal?: string; datang?: string; perkiraan?: string }, dulu: string | null = null): Gagal | null {
  if (!rapi(isi.pemasok, 80)) return salahIsi({ pemasok: 'Isi beli di mana.' });
  if (!angkaBenar(isi.modal ?? '') || Number(isi.modal) < 1) return salahIsi({ modal: 'Isi total yang kamu bayar ke pemasoknya.' });
  if (isi.datang !== dulu && !tanggalDepan(isi.datang)) return salahIsi({ datang: 'Pilih tanggal hari ini atau setelahnya.' });
  return isi.perkiraan && !tanggalDepan(isi.perkiraan) ? salahIsi({ perkiraan: 'Pilih tanggal hari ini atau setelahnya.' }) : null;
}
async function ubahPesanan(id: string, langkah: (p: PesananPerangkat, s: Simpan, oleh: string) => string | Gagal): Promise<Hasil<PesananPerangkat>> {
  await tunggu();
  const saya = izin('perangkat', 'ubah');
  if ('ok' in saya) return saya;
  const { s, a } = saya;
  const p = s.isi.pesanan.find((x) => x.id === id);
  if (!p) return TIDAK_ADA();
  const lama = structuredClone(p);
  const h = langkah(p, s, a.nama);
  if (typeof h !== 'string') return h;
  catat(s, a.nama, { menu: 'perangkat', aksi: 'ubah', koleksi: 'pesanan', item: id, teks: h, sebelum: lama, sesudah: structuredClone(p) });
  return tulisAdmin(s) ? ok(p) : PENUH();
}
/** Uang balik dihitung ke jenis yang sama dengan tagihan aslinya. */
const asalTagihan = (s: Simpan, t: TagihanAdmin) => (t.lawan ? s.isi.tagihan.find((x) => x.id === t.lawan) ?? t : t);
function hitungPendapatan(s: Simpan): Pendapatan {
  const jumlah = (x: number[]) => String(Math.round(x.reduce((a, b) => a + b, 0)));
  const semua = s.isi.usaha.map((u) => ({ u, k: keadaan(s, u) }));
  const bayar = semua.filter(({ k, u }) => !u.coba && (k.status === 'aktif' || k.status === 'tenggang'));
  const sebulan = (u: UsahaAdmin) => Number(u.harga) / Number(u.siklus);
  const bulan = Array.from({ length: 6 }, (_, n) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + n); return { bulan: d.toLocaleDateString('sv').slice(0, 7), uang: { paket: '0', khusus: '0', tambahan: '0', perangkat: '0', lain: '0' } as Record<JenisUang, string> }; });
  for (const t of s.isi.tagihan) { const b = t.dibayar && bulan.find((x) => x.bulan === new Date(t.dibayar!.waktu).toLocaleDateString('sv').slice(0, 7)); if (b) { const j = asalTagihan(s, t).dapat.jenis; b.uang[j] = String(Number(b.uang[j]) + Number(t.total)); } }
  const sisa = new Map<string, number>();
  for (const d of dompet(s)) sisa.set(d.tambahan, (sisa.get(d.tambahan) ?? 0) + d.saldo);
  return {
    berulang: { paket: jumlah(bayar.map(({ u }) => sebulan(u))), tambahan: jumlah(s.isi.punya.flatMap((p) => { const x = semua.find((y) => y.u.id === p.usaha_id); return x && !p.gratis && p.sampai && statusPunya(x.k, p) === 'aktif' ? [Number(p.harga)] : []; })) },
    bulan, per_paket: [...s.isi.paket, ...(semua.some(({ u }) => u.paket === ID_KHUSUS) ? [{ id: ID_KHUSUS, nama: PENGATURAN.khusus.nama }] : [])].map((p) => { const x = bayar.filter(({ u }) => u.paket === p.id); return { nama: p.nama, usaha: x.length, berulang: jumlah(x.map(({ u }) => sebulan(u))) }; }),
    pelanggan_bayar: bayar.length, mau_habis: bayar.filter(({ u }) => +new Date(u.berakhir) - Date.now() < setelAngka(s, 'ingat_hari') * HARI).length, lewat: semua.filter(({ u, k }) => !u.coba && k.status === 'baca_saja').length,
    belum_dibayar: jumlah(s.isi.tagihan.filter((t) => t.status === 'belum').map((t) => Number(t.total))), kuota_sisa: [...sisa].map(([id, saldo]) => ({ nama: s.isi.tambahan.find((t) => t.id === id)?.nama ?? id, saldo })),
    tiket_30_hari: s.isi.tiket.filter((t) => Date.now() - +new Date(t.dibuat) < 30 * HARI).length, cabang: semua.filter(({ k }) => ['aktif', 'coba', 'tenggang'].includes(k.status)).reduce((n, { k }) => n + k.cabang.length, 0),
  };
}

/** Satu-satunya tempat tagihan jadi lunas, baik ditandai tim maupun kabar dari penyedia bayar. */
function lunaskan({ s, a }: Saya, id: string, cara: string): Hasil<TagihanAdmin> {
  const t = s.isi.tagihan.find((x) => x.id === id);
  const u = s.isi.usaha.find((x) => x.id === t?.usaha_id);
  if (!t || !u) return TIDAK_ADA();
  if (t.status !== 'belum') return gagal('dilarang', t.status === 'lunas' ? 'Tagihannya udah lunas.' : 'Tagihannya udah dibatalin.');
  if (!rapi(cara, 40)) return salahIsi({ cara: 'Isi uangnya masuk lewat apa.' });
  if (t.dapat.jenis === 'paket') { const g = lewatJatah(s, u, t.dapat.paket); if (g) return g; }
  const d = t.dapat;
  const khusus = d.jenis === 'khusus' ? s.isi.khusus.find((x) => x.id === d.khusus) : undefined;
  if (d.jenis === 'khusus') { const g = khusus ? cekJatah(s, u, { nama: PENGATURAN.khusus.nama, cabang: khusus.cabang, karyawan: khusus.karyawan }) : gagal('dilarang', 'Modulnya udah nggak ada. Batalin tagihannya.'); if (g) return g; }
  const fitur = d.jenis === 'tambahan' ? s.isi.tambahan.find((x) => x.id === d.tambahan) : undefined;
  if (d.jenis === 'tambahan') { const tolak = fitur ? alasanTolak(keadaan(s, u), fitur, d, 'lunas') : { umum: 'Fiturnya udah dihapus. Batalin tagihannya.' }; if (tolak) return gagal('dilarang', Object.values(tolak)[0]!); }
  const pesanan = d.jenis === 'perangkat' ? s.isi.pesanan.find((x) => x.id === d.pesanan) : undefined;
  if (d.jenis === 'perangkat' && !pesanan) return gagal('dilarang', 'Pesanannya nggak ada.');
  const lama = structuredClone(t);
  const usahaLama = structuredClone(u);
  Object.assign(t, { status: 'lunas', dibayar: { waktu: sekarang(), cara: rapi(cara, 40), oleh: a.nama } });
  if (t.dapat.jenis === 'paket') {
    const { paket, siklus } = t.dapat;
    /* Sisa coba dan paket yang sama disambung. Pindah paket mulai sekarang, karena sisanya udah jadi potongan. */
    const dari = u.coba || u.paket === paket ? Math.max(Date.now(), +new Date(u.berakhir)) : Date.now();
    Object.assign(u, { paket, siklus, coba: false, harga: String(Number(t.baris[0]!.jumlah)), berakhir: tambahBulan(new Date(dari), Number(siklus)).toISOString() });
  }
  if (khusus?.status === 'menunggu') Object.assign(khusus, { status: 'dibuat', titipan: t.id });
  else if (khusus) {
    const lanjut = u.coba || (u.paket === ID_KHUSUS && khusus.status === 'jalan');
    s.isi.khusus.forEach((x) => { if (x.usaha_id === u.id && x.id !== khusus.id && x.status === 'jalan') x.status = 'selesai'; });
    khusus.status = 'jalan';
    Object.assign(u, { paket: ID_KHUSUS, siklus: '1', coba: false, harga: khusus.sewa, berakhir: tambahBulan(new Date(lanjut ? Math.max(Date.now(), +new Date(u.berakhir)) : Date.now()), 1).toISOString() });
  }
  if (d.jenis === 'tambahan' && fitur) {
    beriHak(keadaan(s, u), fitur, d, { oleh: a.nama, tagihan: t.id, ket: t.nomor, isi: d.isi, harga: fitur.tagihan === 'jasa' ? '0' : String(Math.round(Number(t.baris[0]!.jumlah) / banyaknya(fitur, d))) });
    if (fitur.tagihan === 'jasa') bikinTiketJasa(s, a, u.id, fitur, d.jumlah, t.nomor, t.id);
  }
  if (pesanan) { jejak(pesanan, 'dibayar', a.nama, t.nomor); }
  catat(s, a.nama, { menu: 'tagihan', aksi: 'ubah', koleksi: 'tagihan', item: id, teks: `Tandai lunas ${t.nomor}`, sebelum: lama, sesudah: structuredClone(t) });
  if (!sama(usahaLama, u)) catat(s, a.nama, { menu: 'usaha', aksi: 'ubah', koleksi: 'usaha', item: u.id, teks: `Langganan ${profil(u.id)?.nama} ikut diperbarui dari ${t.nomor}`, sebelum: usahaLama, sesudah: structuredClone(u) });
  return tulisAdmin(s) ? ok(t) : PENUH();
}

const MASIH_JALAN = new Set<PengajuanBalik['status']>(['diajukan', 'dicek', 'kedua', 'disetujui']);
/** Pengajuan yang dimulai dari tim. */
const ajuanTim = (t: TagihanAdmin, alasan: PengajuanBalik['alasan'], cerita: string): PengajuanBalik => ({ id: idBaru(), usaha_id: t.usaha_id, usaha: '', tagihan_id: t.id, nomor: t.nomor, judul: t.baris[0]!.nama, total: t.total, alasan, cerita, tujuan: 'rekening', status: 'diajukan', oleh_tim: true, dibuat: sekarang(), batas: '', telat: false, pegang: null, jumlah: null, potongan: '0', biarkan: false, jawaban: '', diputus: null, kedua: null, olehku: false, sendiri: false, balik_id: null, cara: '', bukti: '', dikirim: null, dibuka_ke: '', gagal: null, ulang: false, catatan_ulang: '', rekening: null, versi: 1 });
const sisaBalik = (s: Simpan, t: TagihanAdmin) => Number(t.total) + s.isi.tagihan.filter((x) => x.lawan === t.id).reduce((n, x) => n + Number(x.total), 0);
/** Uang yang sudah masuk tidak dihapus. Dibuat catatan lawannya, dan yang dibeli ditarik kalau diminta. */
function balikkan(s: Simpan, a: Anggota, t: TagihanAdmin, jumlah: string, alasan: string, cabut: boolean): { lawan: TagihanAdmin } | Gagal {
  const sisa = sisaBalik(s, t);
  if (sisa <= 0) return gagal('dilarang', 'Uangnya udah dibalikin semua.');
  if (!angkaBenar(jumlah) || Number(jumlah) < 1 || Number(jumlah) > sisa) return salahIsi({ jumlah: `Paling banyak Rp${sisa.toLocaleString('id-ID')}.` });
  const d = t.dapat, semua = Number(jumlah) === Number(t.total);
  const p = d.jenis === 'perangkat' ? s.isi.pesanan.find((x) => x.id === d.pesanan) : null;
  if (p && ['dikirim', 'diterima', 'selesai'].includes(p.status) && semua && !cabut) return salahIsi({ cabut: 'Barangnya udah dikirim. Tandai dulu kalau udah balik ke kamu.' });
  const id = idBaru();
  const lawan: TagihanAdmin = { ...structuredClone(t), id, nomor: `BU-${String(++s.nomor).padStart(4, '0')}`, terbit: sekarang(), jatuh_tempo: new Date().toLocaleDateString('sv'), baris: semua ? t.baris.map((b) => ({ nama: `Dibalikin: ${b.nama}`, jumlah: String(-Number(b.jumlah)) })) : [{ nama: `Dibalikin sebagian: ${t.baris[0]!.nama}`, jumlah: `-${jumlah}` }], total: `-${jumlah}`, promo: null, dapat: { jenis: 'lain' }, dibayar: { waktu: sekarang(), cara: t.dibayar!.cara, oleh: a.nama }, batal: { waktu: sekarang(), alasan, oleh: a.nama }, lawan: t.id, bayar: null, balik: { id, status: 'proses', semua, cara: '', bukti: '', oleh: '', waktu: null } };
  s.isi.tagihan.unshift(lawan);
  if (cabut) s.isi.tiket.forEach((x) => x.sesi?.forEach((y) => { if (y.tagihan_id === t.id && y.status !== 'selesai') Object.assign(y, { status: 'batal', pilihan: [], versi: y.versi + 1 }); }));
  const ditarik = cabut && d.jenis === 'tambahan' ? tarikHak(s.isi, t, a.nama) : [];
  /* Yang diambil dari stok sendiri baru kepotong waktu disetel. */
  if (p && semua) { if (!p.pemasok && !['menunggu', 'dibayar'].includes(p.status)) ubahStok(s.isi, isiPesanan(p.baris), 1); jejak(p, 'batal', a.nama, alasan); }
  catat(s, a.nama, { menu: 'tagihan', aksi: 'tambah', koleksi: 'tagihan', item: id, teks: `Catat uang balik ${t.nomor} jadi ${lawan.nomor}${ditarik.length ? `, ${ditarik.join(', ')}` : ''}`, alasan, sesudah: lawan });
  return { lawan };
}
function susunBalik(s: Simpan, a: Anggota, b: PengajuanBalik): PengajuanBalik {
  const batas = new Date(+new Date(b.dibuat) + setelAngka(s, 'balik_cek_hari') * HARI);
  return { ...b, usaha: profil(b.usaha_id)?.nama ?? '', batas: batas.toISOString(), telat: ['diajukan', 'dicek', 'kedua'].includes(b.status) && +batas < Date.now(), olehku: b.diputus?.oleh === a.nama };
}
/** Fakta dan usulannya dari catatan, bukan dari cerita. Versi server jauh lebih lengkap. */
function periksaBalik(s: Simpan, b: PengajuanBalik): Pick<BukaBalik, 'usulan' | 'fakta'> {
  const t = s.isi.tagihan.find((x) => x.id === b.tagihan_id)!, sisa = sisaBalik(s, t), hari = setelAngka(s, 'balik_hari');
  const ke = Math.floor((+new Date(b.dibuat) - +new Date(t.dibayar!.waktu)) / HARI) + 1;
  const pertama = !s.isi.tagihan.some((x) => x.usaha_id === t.usaha_id && x.id !== t.id && x.dibayar && !x.lawan && x.dapat.jenis === 'paket' && x.dibayar.waktu < t.dibayar!.waktu);
  const fakta: BukaBalik['fakta'] = [{ nama: 'Dibayar', isi: `${formatPanjang(t.dibayar!.waktu)}, Rp${Number(t.total).toLocaleString('id-ID')}`, cocok: null }];
  const jawab = (hasil: BukaBalik['usulan']['hasil'], jumlah: number) => ({ fakta, usulan: { hasil, jumlah: String(jumlah), paling_banyak: String(sisa) } });
  if (b.alasan === 'nggak_jadi') return jawab('layak', sisa);
  if (b.alasan !== 'berubah') return jawab('cek', 0);
  fakta.push({ nama: 'Batas berubah pikiran', isi: `${hari} hari, diajukan hari ke-${ke}`, cocok: ke <= hari }, { nama: 'Bayar paket pertama kali', isi: pertama ? 'Ya' : 'Bukan, ini perpanjangan', cocok: pertama });
  return ke <= hari && pertama ? jawab('layak', sisa) : jawab('tidak', 0);
}
async function ubahBalik(id: string, versi: number, perlu: HakAdmin, langkah: (b: PengajuanBalik, saya: Saya) => string | Gagal): Promise<Hasil<PengajuanBalik>> {
  await tunggu();
  const saya = izin('tagihan', perlu, perlu === 'atur');
  if ('ok' in saya) return saya;
  const b = saya.s.balik!.find((x) => x.id === id);
  if (!b) return TIDAK_ADA();
  if (b.versi !== versi) return gagal('sudah_berubah', 'Pengajuannya baru diubah orang lain. Muat ulang dulu.');
  const h = langkah(b, saya);
  if (typeof h !== 'string') return h;
  b.versi += 1;
  catat(saya.s, saya.a.nama, { menu: 'tagihan', aksi: 'ubah', item: id, teks: `${h} ${b.nomor}`, alasan: b.jawaban });
  return tulisAdmin(saya.s) ? ok(susunBalik(saya.s, saya.a, b)) : PENUH();
}
const bisaLain = (s: Simpan, a: Anggota) => s.isi.anggota.some((x) => x.id !== a.id && x.aktif && cukup(s.isi.peran.find((p) => p.id === x.peran)?.hak.tagihan, 'atur'));

const BUTUH_SERVER = async () => gagal('belum_siap', 'Ini baru jalan kalau adminnya udah nyambung ke server.');
/** Tulisan orang lain cuma bisa dipegang yang boleh menerbitkan, begitu juga yang sudah terbit. */
const bolehTulis = (saya: Saya, x: ArtikelLengkap): Gagal | null => cukup(saya.p.hak.artikel, 'atur') ? null
  : x.penulis_id !== saya.a.id ? gagal('dilarang', 'Ini tulisan orang lain. Minta yang nulis atau editornya buat ngubah.') : x.status === 'terbit' ? gagal('dilarang', 'Tulisannya udah terbit. Minta editornya buat narik dulu.') : null;
function siapTerbit(x: ArtikelLengkap): Gagal | null {
  const salah = { ...(!x.ringkas && { ringkas: 'Isi ringkasannya. Ini yang muncul di daftar artikel dan Google.' }), ...(jumlahKata(x.isi) < 20 && { isi: 'Isinya masih kosong atau kependekan.' }), ...(x.sampul && !x.sampul_teks && { sampul_teks: 'Tulis gambarnya tentang apa.' }) };
  return Object.keys(salah).length ? salahIsi(salah) : null;
}
const tautanSalah = (b: ArtikelLengkap['isi']): boolean => !!b.marks?.some((m) => m.type === 'link' && !tautanAman(m.attrs?.href ?? '')) || !!b.content?.some(tautanSalah);
/** Yang hidupnya memang di server dijawab apa adanya, bukan dengan angka karangan. */
/** Dua toko karangan: satu nunggu dicek, satu lagi tampil dan pernah dilaporin. */
function tokoContoh(s: Simpan): TokoTim[] {
  if (s.toko) return s.toko;
  const isi = halamanContoh().content, usaha = s.isi.usaha.slice(0, 2);
  s.toko = usaha.map((u, n): TokoTim => ({
    id: `toko-${u.id}`, usaha_id: u.id, nama_usaha: profil(u.id)?.nama ?? 'Usaha contoh', alamat: ['dapur-rani', 'warung-rasa'][n]!, catatan: '', dikirim: n ? null : sekarang(), tampil_sejak: n ? sekarang() : null, versi: 1,
    status: n ? 'tampil' : 'menunggu', diajukan: n ? null : isi, tampil: n ? { ...isi, title: profil(u.id)?.nama ?? 'Usaha contoh' } : null,
    laporan: n ? [{ id: 'lapor-1', alasan: 'fake', catatan: 'Fotonya beda sama yang datang.', waktu: sekarang(), kontak: 'pelapor@contoh.id' }] : [],
  }));
  return s.toko;
}
const lain: Pick<LayananAdmin, 'untung' | 'aturModal' | 'daftarPengeluaran' | 'catatPengeluaran' | 'hentikanPengeluaran' | 'batalkanPengeluaran' | 'caraBayar' | 'daftarUangBalik' | 'bukaUangBalik' | 'ringkasUangBalik' | 'ambilUangBalik' | 'putuskanUangBalik' | 'bukaRekening' | 'daftarSurat' | 'tandaiSurat' | 'daftarToko' | 'barangToko' | 'fotoToko' | 'putuskanToko' | 'cekLaporanToko' | 'daftarPencairan' | 'putuskanPencairan' | 'kirimPencairan' | 'gagalPencairan' | 'kirimUangBalik' | 'ulangUangBalik' | 'batalUangBalik' | 'undang' | 'bukaUndangan' | 'siapkanAkun' | 'sampah' | 'pulihkan' | 'buang' | 'pasangUlang' | 'daftarArtikel' | 'bukaArtikel' | 'simpanArtikel' | 'aturArtikel' | 'unggahPoster' | 'unggahGambar' | 'keadaanServer' | 'daftarCadangan' | 'buatCadangan' | 'cekCadangan' | 'daftarPerawatan' | 'rawatSekarang' | 'keadaanWa' | 'sambungkanWa' | 'lepasWa' | 'nyalakanWa' | 'cobaWa' | 'keadaanObrolan' | 'sambungkanObrolan' | 'lepasObrolan' | 'nyalakanObrolan' | 'cobaObrolan' | 'aturJamObrolan' | 'daftarTanyaWa' | 'beresTanyaWa' | 'bantuanMasuk' | 'mintaBantuanMasuk' | 'putuskanBantuanMasuk' | 'kodeBantuanMasuk' | 'bahanAi' | 'cobaAi'> = {
  untung: BUTUH_SERVER, aturModal: BUTUH_SERVER, daftarPengeluaran: BUTUH_SERVER, catatPengeluaran: BUTUH_SERVER, hentikanPengeluaran: BUTUH_SERVER, batalkanPengeluaran: BUTUH_SERVER, caraBayar: BUTUH_SERVER, ulangUangBalik: BUTUH_SERVER, batalUangBalik: BUTUH_SERVER,
  async kirimUangBalik(id, cara, bukti) {
    await tunggu();
    const saya = izin('tagihan', 'atur', true);
    if ('ok' in saya) return saya;
    const t = saya.s.isi.tagihan.find((x) => x.balik?.id === id);
    if (!t) return TIDAK_ADA();
    if (t.balik!.status !== 'proses') return gagal('dilarang', 'Yang ini udah dikirim.');
    if (!rapi(cara, 40) || !rapi(bukti, 60)) return salahIsi({ ...(!rapi(cara, 40) && { cara: 'Isi uangnya dikirim lewat apa.' }), ...(!rapi(bukti, 60) && { bukti: 'Isi nomor bukti transfernya.' }) });
    Object.assign(t.balik!, { status: 'dikirim', cara: rapi(cara, 40), bukti: rapi(bukti, 60), oleh: saya.a.nama, waktu: sekarang() });
    const b = saya.s.balik!.find((x) => x.balik_id === id);
    if (b?.tujuan === 'rekening' && !b.dibuka_ke) return gagal('dilarang', 'Buka dulu nomor rekeningnya, biar kirimnya ke yang bener.');
    if (b) Object.assign(b, { status: 'dikirim', cara: rapi(cara, 40), bukti: rapi(bukti, 60), dikirim: sekarang(), versi: b.versi + 1 });
    catat(saya.s, saya.a.nama, { menu: 'tagihan', aksi: 'ubah', koleksi: 'tagihan', item: t.id, teks: `Kirim uang balik ${t.nomor}` });
    return tulisAdmin(saya.s) ? ok(t) : PENUH();
  },
  undang: BUTUH_SERVER, bukaUndangan: BUTUH_SERVER, siapkanAkun: BUTUH_SERVER, keadaanServer: BUTUH_SERVER, buatCadangan: BUTUH_SERVER, cekCadangan: BUTUH_SERVER, rawatSekarang: BUTUH_SERVER, keadaanWa: BUTUH_SERVER, sambungkanWa: BUTUH_SERVER, lepasWa: BUTUH_SERVER, nyalakanWa: BUTUH_SERVER, cobaWa: BUTUH_SERVER, keadaanObrolan: BUTUH_SERVER, sambungkanObrolan: BUTUH_SERVER, lepasObrolan: BUTUH_SERVER, nyalakanObrolan: BUTUH_SERVER, cobaObrolan: BUTUH_SERVER, aturJamObrolan: BUTUH_SERVER, beresTanyaWa: BUTUH_SERVER, bahanAi: BUTUH_SERVER, cobaAi: BUTUH_SERVER, bantuanMasuk: async () => ok(null), mintaBantuanMasuk: BUTUH_SERVER, putuskanBantuanMasuk: BUTUH_SERVER, kodeBantuanMasuk: BUTUH_SERVER,
  async daftarCadangan() { const saya = izin('kesehatan', 'lihat'); return 'ok' in saya ? saya : ok([]); },
  async daftarTanyaWa() { const saya = izin('tiket', 'lihat'); return 'ok' in saya ? saya : ok([]); },
  async daftarPerawatan() { const saya = izin('kesehatan', 'lihat'); return 'ok' in saya ? saya : ok([]); },
  async daftarUangBalik() {
    await tunggu();
    const saya = izin('tagihan', 'lihat');
    return 'ok' in saya ? saya : ok(saya.s.balik!.map((b) => susunBalik(saya.s, saya.a, b)).toSorted((x, y) => x.dibuat.localeCompare(y.dibuat)));
  },
  async bukaUangBalik(id) {
    await tunggu();
    const saya = izin('tagihan', 'lihat');
    if ('ok' in saya) return saya;
    const b = saya.s.balik!.find((x) => x.id === id);
    return b ? ok({ pengajuan: susunBalik(saya.s, saya.a, b), ...periksaBalik(saya.s, b), ada_orang_lain: bisaLain(saya.s, saya.a), batas_dua_orang: setel(saya.s, 'balik_dua_orang'), ringkasan: null, bisa_ringkas: false }) : TIDAK_ADA();
  },
  ringkasUangBalik: BUTUH_SERVER,
  ambilUangBalik: (id, versi) => ubahBalik(id, versi, 'ubah', (b, { a }) => {
    if (b.status !== 'diajukan' && b.status !== 'dicek') return gagal('dilarang', 'Pengajuannya udah diputuskan.');
    Object.assign(b, { status: 'dicek', pegang: a.nama });
    return 'Cek uang balik';
  }),
  putuskanUangBalik: (id, isi) => ubahBalik(id, isi.versi, 'atur', (b, { s, a }) => {
    const alasan = rapi(isi.alasan, 200), besar = setelAngka(s, 'balik_dua_orang');
    if (isi.apa === 'kembali') { if (b.status !== 'kedua') return gagal('dilarang', 'Yang bisa dibalikin cuma yang nunggu orang kedua.'); if (!alasan) return salahIsi({ alasan: 'Tulis alasannya.' }); Object.assign(b, { status: 'dicek', pegang: a.nama, diputus: null, jumlah: null }); return 'Minta dicek lagi uang balik'; }
    if (b.status !== 'dicek' && b.status !== 'kedua') return gagal('dilarang', 'Ambil dulu pengajuannya, baru diputuskan.');
    if (isi.apa === 'tolak') { if (!alasan) return salahIsi({ alasan: 'Tulis alasannya.' }); Object.assign(b, { status: 'ditolak', jawaban: alasan, jumlah: null, diputus: { waktu: sekarang(), oleh: a.nama } }); return 'Tolak uang balik'; }
    if (b.status === 'kedua') { if (b.diputus?.oleh === a.nama) return gagal('dilarang', 'Kamu yang pertama menyetujui, jadi yang kedua harus orang lain.'); b.kedua = a.nama; }
    else {
      if (!alasan) return salahIsi({ alasan: 'Tulis alasannya.' });
      const sisa = sisaBalik(s, s.isi.tagihan.find((x) => x.id === b.tagihan_id)!);
      if (!angkaBenar(isi.jumlah ?? '') || Number(isi.jumlah) < 1 || Number(isi.jumlah) > sisa) return salahIsi({ jumlah: `Isi 1 sampai Rp${sisa.toLocaleString('id-ID')}.` });
      Object.assign(b, { jumlah: isi.jumlah, potongan: isi.potongan || '0', biarkan: !isi.cabut, jawaban: alasan, diputus: { waktu: sekarang(), oleh: a.nama } });
      if (Number(isi.jumlah) >= besar && bisaLain(s, a)) { b.status = 'kedua'; return 'Setujui uang balik, nunggu orang kedua,'; }
      b.sendiri = Number(isi.jumlah) >= besar;
    }
    const h = balikkan(s, a, s.isi.tagihan.find((x) => x.id === b.tagihan_id)!, b.jumlah!, b.jawaban, !b.biarkan);
    if ('ok' in h) return h;
    Object.assign(b, { status: 'disetujui', balik_id: h.lawan.id });
    return 'Setujui uang balik';
  }),
  async bukaRekening(id) {
    await tunggu();
    const saya = izin('tagihan', 'atur', true);
    if ('ok' in saya) return saya;
    const b = saya.s.balik!.find((x) => x.id === id);
    if (!b) return TIDAK_ADA();
    if (b.status !== 'disetujui') return gagal('dilarang', 'Pengajuannya belum disetujui.');
    if (!b.rekening) return gagal('dilarang', 'Pelanggannya belum ngisi rekening.');
    b.dibuka_ke = `${b.rekening.bank} ${b.rekening.akhir}`;
    catat(saya.s, saya.a.nama, { menu: 'tagihan', aksi: 'buka', item: id, teks: `Buka nomor rekening ${profil(b.usaha_id)?.nama} buat uang balik ${b.nomor}` });
    return tulisAdmin(saya.s) ? ok({ bank: b.rekening.bank, nomor: `000000${b.rekening.akhir}`, pemilik: profil(b.usaha_id)?.pemilik ?? '', jumlah: b.jumlah! }) : PENUH();
  },
  async daftarToko() {
    await tunggu();
    const saya = izin('usaha', 'lihat');
    return 'ok' in saya ? saya : ok(tokoContoh(saya.s));
  },
  async barangToko(id) { const saya = izin('usaha', 'lihat'); return 'ok' in saya ? saya : ok(tokoContoh(saya.s).some((t) => t.id === id) ? halamanContoh().items : []); },
  fotoToko: async () => gagal('tidak_ada', 'Fotonya cuma ada di server.'),
  async putuskanToko(id, { putusan, alasan, versi }) {
    await tunggu();
    const saya = izin('usaha', 'ubah', true);
    if ('ok' in saya) return saya;
    const x = tokoContoh(saya.s).find((t) => t.id === id);
    if (!x) return TIDAK_ADA();
    const sebab = rapi(alasan, 300);
    if (['tolak', 'tutup'].includes(putusan) && sebab.length < 5) return salahIsi({ alasan: 'Tulis alasannya, 5 sampai 300 huruf. Pemiliknya bakal baca.' });
    if (x.versi !== versi || (putusan === 'setuju' && !x.diajukan)) return gagal('sudah_berubah', 'Tokonya barusan berubah. Muat ulang, terus lihat lagi isinya.');
    if (putusan === 'setuju') Object.assign(x, { tampil: x.diajukan, diajukan: null, status: 'tampil', tampil_sejak: sekarang(), catatan: '' });
    if (putusan === 'tolak') Object.assign(x, { diajukan: null, status: 'tampil', catatan: sebab });
    if (putusan === 'tutup') Object.assign(x, { status: 'ditutup', catatan: sebab });
    if (putusan === 'buka') Object.assign(x, { status: x.diajukan ? 'menunggu' : 'tampil', catatan: '' });
    x.versi += 1; x.laporan = x.laporan.filter((l) => l.kontak);
    if (!x.tampil && !x.diajukan) saya.s.toko = saya.s.toko!.filter((t) => t.id !== id);
    catat(saya.s, saya.a.nama, { menu: 'usaha', aksi: 'ubah', item: x.usaha_id, teks: `${{ setuju: 'Setujui', tolak: 'Minta perbaikan', tutup: 'Tutup', buka: 'Buka lagi' }[putusan]} toko online ${x.nama_usaha}` });
    return tulisAdmin(saya.s) ? ok(saya.s.toko!.find((t) => t.id === id) ?? null) : PENUH();
  },
  async cekLaporanToko(id) {
    await tunggu();
    const saya = izin('usaha', 'ubah', true);
    if ('ok' in saya) return saya;
    const x = tokoContoh(saya.s).find((t) => t.id === id);
    if (!x) return TIDAK_ADA();
    x.laporan = [];
    catat(saya.s, saya.a.nama, { menu: 'usaha', aksi: 'ubah', item: x.usaha_id, teks: `Tandai laporan toko online ${x.nama_usaha} sudah dicek` });
    return tulisAdmin(saya.s) ? ok(null) : PENUH();
  },
  async daftarSurat() {
    await tunggu();
    const saya = izin('tiket', 'lihat');
    return 'ok' in saya ? saya : ok(saya.s.surat ?? SURAT_CONTOH());
  },
  async tandaiSurat(id, selesai) {
    const saya = izin('tiket', 'ubah');
    if ('ok' in saya) return saya;
    const { s } = saya;
    s.surat ??= SURAT_CONTOH();
    const x = s.surat.find((y) => y.id === id && !y.selesai === selesai);
    if (!x) return gagal('tidak_ada', 'Datanya nggak ketemu. Mungkin udah dihapus.');
    x.selesai = selesai ? { waktu: sekarang(), oleh: saya.a.nama } : null;
    catat(s, saya.a.nama, { menu: 'tiket', aksi: 'ubah', teks: selesai ? 'Tandai pesan dari situs selesai' : 'Buka lagi pesan dari situs' });
    return tulisAdmin(s) ? ok(x) : PENUH();
  },
  async daftarPencairan() {
    await tunggu();
    const saya = izin('tagihan', 'lihat');
    return 'ok' in saya ? saya : ok({ daftar: [], total_saldo: '0', awas: setel(saya.s, 'saldo_awas'), nyala: setel(saya.s, 'saldo_nyala') === 'ya' });
  },
  putuskanPencairan: BUTUH_SERVER, kirimPencairan: BUTUH_SERVER, gagalPencairan: BUTUH_SERVER,
  async pasangUlang() { const saya = izin('tagihan', 'ubah', true); return 'ok' in saya ? saya : gagal('dilarang', 'Tagihan ini nggak lagi ditahan.'); },
  async sampah() {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    return ok((saya.s.sampah ?? []).filter((x) => terlihat(saya, x.koleksi)).map(({ isi: _i, ...x }) => ({ ...x, bisa_buang: saya.p.id === UTAMA })));
  },
  async pulihkan(k, id) {
    await tunggu();
    const saya = izin(MENU_KOLEKSI[k], 'ubah');
    if ('ok' in saya) return saya;
    const x = saya.s.sampah?.find((y) => y.koleksi === k && y.id === id);
    if (!x) return TIDAK_ADA();
    if (perluKode(k, x.isi) && !punyaKode(saya.s)) return PERLU_KODE();
    const salah = periksa(saya.s, saya, k, x.isi, null);
    if (Object.keys(salah).length) return salahIsi(salah);
    taruh(saya.s, k, id, x.isi);
    saya.s.sampah = saya.s.sampah!.filter((y) => y !== x);
    catat(saya.s, saya.a.nama, { menu: MENU_KOLEKSI[k], aksi: 'balik', koleksi: k, item: id, teks: `Balikin dari Sampah: ${x.nama}` });
    return tulisAdmin(saya.s) ? ok(null) : PENUH();
  },
  async buang(k, id) {
    await tunggu();
    const saya = izin(MENU_KOLEKSI[k], 'atur', true);
    if ('ok' in saya) return saya;
    if (saya.p.id !== UTAMA) return gagal('dilarang', 'Yang bisa buang selamanya cuma Admin Utama.');
    const x = saya.s.sampah?.find((y) => y.koleksi === k && y.id === id);
    if (!x) return TIDAK_ADA();
    saya.s.sampah = saya.s.sampah!.filter((y) => y !== x);
    saya.s.catatan = saya.s.catatan.map((c) => (c.koleksi === k && c.item === id ? { ...c, bisa_balik: false } : c));
    catat(saya.s, saya.a.nama, { menu: MENU_KOLEKSI[k], aksi: 'hapus', teks: `Buang selamanya: ${x.nama}` });
    return tulisAdmin(saya.s) ? ok(null) : PENUH();
  },
  async daftarArtikel() {
    await tunggu();
    const saya = izin('artikel', 'lihat');
    return 'ok' in saya ? saya : ok((saya.s.artikel ?? []).map(({ isi: _i, ...x }) => x));
  },
  async bukaArtikel(id) {
    await tunggu();
    const saya = izin('artikel', 'lihat');
    if ('ok' in saya) return saya;
    const x = saya.s.artikel?.find((y) => y.id === id);
    return x ? ok(x) : TIDAK_ADA();
  },
  async simpanArtikel(id, isi) {
    await tunggu();
    const saya = izin('artikel', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const lama = id ? s.artikel?.find((y) => y.id === id && !y.terhapus) : undefined;
    if (id && !lama) return TIDAK_ADA();
    const tolak = lama && bolehTulis(saya, lama);
    if (tolak) return tolak;
    if (lama && lama.versi !== isi.versi) return gagal('sudah_berubah', 'Tulisannya baru diubah di tempat lain. Muat ulang dulu, tapi salin tulisanmu biar nggak hilang.');
    if (!rapi(isi.judul, 120)) return salahIsi({ judul: 'Isi dulu ya.' });
    if (tautanSalah(isi.isi)) return salahIsi({ isi: 'Ada tautan yang alamatnya nggak benar. Cek lagi ya.' });
    const dasar = lama?.terbit ? lama.alamat : alamatArtikel(isi.alamat) || alamatArtikel(isi.judul) || 'artikel';
    let alamat = dasar;
    for (let n = 2; s.artikel?.some((y) => y.alamat === alamat && y.id !== id); n += 1) alamat = `${dasar}-${n}`;
    const x: ArtikelLengkap = {
      id: lama?.id ?? idBaru(), alamat, judul: rapi(isi.judul, 120), ringkas: rapi(isi.ringkas, 220), topik: rapi(isi.topik, 40), sampul: isi.sampul, sampul_teks: rapi(isi.sampul_teks, 160), menit: lamaBaca(isi.isi), isi: structuredClone(isi.isi),
      status: lama?.status ?? 'draf', penulis_id: lama?.penulis_id ?? a.id, penulis: lama?.penulis ?? a.nama, terbit: lama?.terbit ?? null, dibuat: lama?.dibuat ?? sekarang(), diubah: sekarang(), versi: (lama?.versi ?? 0) + 1, terhapus: null,
    };
    const kurang = x.status === 'terbit' && siapTerbit(x);
    if (kurang) return kurang;
    s.artikel = [x, ...(s.artikel ?? []).filter((y) => y.id !== x.id)];
    if (!lama || x.status === 'terbit') catat(s, a.nama, { menu: 'artikel', aksi: lama ? 'ubah' : 'tambah', item: x.id, teks: `${lama ? 'Ubah artikel yang udah terbit: ' : 'Mulai nulis '}${x.judul}` });
    return tulisAdmin(s) ? ok(x) : PENUH();
  },
  async aturArtikel(id, apa) {
    await tunggu();
    const saya = izin('artikel', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a, p } = saya;
    const x = s.artikel?.find((y) => y.id === id);
    if (!x || (apa === 'pulihkan' || apa === 'buang') !== !!x.terhapus) return TIDAK_ADA();
    if (apa === 'terbit' ? !cukup(p.hak.artikel, 'atur') : false) return TANPA_IZIN();
    const tolak = apa !== 'terbit' && apa !== 'buang' && bolehTulis(saya, x);
    if (tolak) return tolak;
    if (apa === 'buang') { if (p.id !== UTAMA) return gagal('dilarang', 'Yang bisa buang selamanya cuma Admin Utama.'); if (!punyaKode(s)) return PERLU_KODE(); }
    if (apa === 'kirim' || apa === 'terbit') { const kurang = siapTerbit(x); if (kurang) return kurang; }
    if (apa === 'buang') s.artikel = s.artikel!.filter((y) => y !== x);
    else if (apa === 'kirim') x.status = 'dicek';
    else if (apa === 'terbit') { x.status = 'terbit'; x.terbit ??= sekarang(); } else { x.status = 'draf'; x.terhapus = apa === 'hapus' ? sekarang() : null; }
    catat(s, a.nama, { menu: 'artikel', aksi: apa === 'hapus' || apa === 'buang' ? 'hapus' : 'ubah', item: id, teks: `${{ kirim: 'Minta dicek: ', terbit: 'Terbitkan artikel ', tarik: 'Balikin ke draf: ', hapus: 'Buang ke Sampah: ', pulihkan: 'Balikin dari Sampah: ', buang: 'Buang artikel selamanya: ' }[apa]}${x.judul}` });
    return tulisAdmin(s) ? ok(null) : PENUH();
  },
  async unggahPoster(jpeg) { return simpanGambar('tulisan', jpeg); },
  async unggahGambar(jpeg) { return simpanGambar('artikel', jpeg); },
};
async function simpanGambar(menu: 'tulisan' | 'artikel', jpeg: string): Promise<Hasil<{ id: string; lebar: number; tinggi: number }>> {
  const saya = izin(menu, 'ubah');
  if ('ok' in saya) return saya;
  const id = idBaru();
  saya.s.gambar = { ...saya.s.gambar, [id]: jpeg };
  return tulisAdmin(saya.s) ? ok({ id, lebar: 0, tinggi: 0 }) : PENUH();
}
/** Alamat gambar yang diunggah di versi percobaan. */
export const gambarContoh = (id: string) => { const g = bacaAdmin().gambar?.[id]; return g ? `data:image/jpeg;base64,${g}` : ''; };

export const layananAdminContoh: LayananAdmin = {
  async masuk(email, kataSandi) {
    await tunggu(400);
    const s = bacaAdmin();
    const kunci = dikunci(s);
    if (kunci) return kunci;
    const a = s.isi.anggota.find((x) => x.aktif && x.email === email.trim().toLowerCase());
    /* Tidak ada kata sandi asli di versi percobaan, jadi cukup diperiksa panjangnya. */
    if (!a || kataSandi.length < 8) { catatSalah(s); return dikunci(s) ?? MASUK_SALAH(); }
    tulisSesi({ anggota: a.id, langkah: 'kode', mulai: Date.now(), terakhir: Date.now(), kode: 0 });
    return ok(null);
  },
  async kodeMasuk(kode) {
    await tunggu();
    const sesi = bacaSesi();
    const s = bacaAdmin();
    if (!sesi || Date.now() - sesi.mulai > 10 * 60000 && sesi.langkah === 'kode') { tulisSesi(null); return gagal('belum_masuk', 'Kelamaan. Isi email dan kata sandi lagi ya.'); }
    const salah = kodeCocok(s, kode);
    if (salah) return salah;
    const a = s.isi.anggota.find((x) => x.id === sesi.anggota && x.aktif);
    if (!a) { tulisSesi(null); return MASUK_SALAH(); }
    a.terakhir = sekarang();
    catat(s, a.nama, { menu: 'tim', aksi: 'masuk', item: a.id, teks: `${a.nama} masuk ke admin` });
    tulisSesi({ anggota: a.id, langkah: 'masuk', mulai: Date.now(), terakhir: Date.now(), kode: Date.now() });
    if (!tulisAdmin(s)) return PENUH();
    const saya = siapa();
    return 'ok' in saya ? saya : ok(susunSesi(saya));
  },
  async kodeBaru(kode) {
    await tunggu();
    const sesi = bacaSesi();
    if (sesi?.langkah !== 'masuk') return gagal('belum_masuk', 'Masuk dulu ya.');
    const s = bacaAdmin();
    const salah = kodeCocok(s, kode);
    if (salah) return salah;
    tulisAdmin(s);
    tulisSesi({ ...sesi, terakhir: Date.now(), kode: Date.now() });
    const saya = siapa();
    return 'ok' in saya ? saya : ok(susunSesi(saya));
  },
  async sesi() {
    const saya = siapa(false);
    if (!('ok' in saya)) { jalankanJadwal(saya.s); return ok(susunSesi(saya)); }
    if (saya.galat.kode !== 'terkunci') return saya;
    const s = bacaAdmin();
    const a = s.isi.anggota.find((x) => x.id === bacaSesi()!.anggota)!;
    return ok(susunSesi({ s, a, p: s.isi.peran.find((p) => p.id === a.peran)! }, true));
  },
  async sentuh() { const saya = siapa(); return 'ok' in saya ? saya : ok(null); },
  async keluar() { tulisSesi(null); return ok(null); },
  async beranda() {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    const { s, p } = saya;
    const lihat = (m: MenuAdmin) => cukup(p.hak[m], 'lihat');
    const semua = lihat('usaha') ? s.isi.usaha.map((u) => baris(s, u)) : [];
    const hitung = { coba: 0, aktif: 0, tenggang: 0, baca_saja: 0, berhenti: 0, terhapus: 0 };
    semua.forEach((u) => { hitung[u.status] += 1; });
    const bulan = new Date(); bulan.setDate(1); bulan.setHours(0, 0, 0, 0);
    const jumlah = (t: TagihanAdmin[]) => String(t.reduce((n, x) => n + Number(x.total), 0));
    const uang = lihat('tagihan');
    const kini = new Date().toLocaleDateString('sv');
    const buka = s.isi.tiket.filter((t) => t.status === 'baru' || t.status === 'proses');
    const telat = s.isi.tagihan.filter((t) => t.status === 'belum' && t.jatuh_tempo < kini && t.bayar?.status !== 'ditinjau');
    const mauHabis = semua.filter((u) => u.status === 'coba' && +new Date(u.berakhir) - Date.now() < 3 * HARI);
    const perlu = [
      ...(lihat('kesehatan') ? s.isi.insiden.filter((x) => x.status !== 'selesai').map((x) => ({ id: x.id, teks: x.judul, ket: 'Gangguan belum selesai', penting: true, tautan: '/kesehatan' })) : []),
      ...(lihat('tiket') ? buka.sort((a, b) => Number(b.tingkat === 'penting') - Number(a.tingkat === 'penting')).map((t) => ({ id: t.id, teks: t.judul, ket: `${profil(t.usaha_id ?? '')?.nama ?? 'Belum terhubung ke usaha'}, ${t.status === 'baru' ? 'belum dibalas' : 'lagi ditangani'}`, penting: t.tingkat === 'penting', tautan: `/tiket?buka=${t.id}` })) : []),
      ...(uang ? telat.map((t) => ({ id: t.id, teks: `Tagihan ${profil(t.usaha_id)?.nama} lewat jatuh tempo`, ket: t.nomor, penting: false, tautan: `/tagihan?buka=${t.id}` })) : []),
      ...(uang ? s.isi.tagihan.filter((t) => t.status === 'belum' && t.bayar?.status === 'ditinjau').map((t) => ({ id: `m${t.id}`, teks: `Pembayaran ${profil(t.usaha_id)?.nama} ditahan ${t.bayar?.nama}`, ket: t.nomor, penting: true, tautan: `/tagihan?buka=${t.id}` })) : []),
      ...(lihat('paket') ? s.isi.khusus.filter((x) => x.status === 'baru' || x.status === 'dibuat').map((x) => ({ id: x.id, teks: x.status === 'baru' ? `${profil(x.usaha_id)?.nama} minta modul khusus` : `Modul ${x.nama} lagi dibikin`, ket: x.status === 'baru' ? 'Nunggu tawaran' : profil(x.usaha_id)?.nama ?? '', penting: x.status === 'baru', tautan: `/paket?bagian=khusus&buka=${x.id}` })) : []),
      ...(lihat('jenis') ? s.isi.pengajuan.filter((x) => x.status === 'baru').map((x) => ({ id: x.id, teks: `${x.nama_usaha} minta jenis usaha baru`, ket: 'Pengajuan', penting: false, tautan: '/jenis?bagian=pengajuan' })) : []),
      ...(lihat('perangkat') ? s.isi.pesanan.flatMap((x) => [...(x.status === 'diminta' ? [{ id: x.id, teks: `${profil(x.usaha_id)?.nama} pesan perangkat`, ket: 'Nunggu harga dan ongkir', penting: true, tautan: `/perangkat?buka=${x.id}` }] : []), ...(x.status === 'dibayar' || x.status === 'disiapkan' ? [{ id: x.id, teks: `Pesanan ${x.nomor} nunggu ${x.status === 'dibayar' ? 'disiapin' : 'dikirim'}`, ket: profil(x.usaha_id)?.nama ?? '', penting: x.status === 'dibayar', tautan: `/perangkat?buka=${x.id}` }] : []), ...x.klaim.filter((k) => k.status === 'dicek').map((k) => ({ id: k.id, teks: `Klaim garansi ${x.nomor}`, ket: k.masalah, penting: true, tautan: `/perangkat?buka=${x.id}` }))]) : []),
      ...semua.filter((u) => u.status !== 'terhapus' && (u.karyawan > u.jatah.karyawan || u.cabang > u.jatah.cabang)).map((u) => ({ id: `j${u.id}`, teks: `${u.profil.nama} lewat jatah`, ket: u.karyawan > u.jatah.karyawan ? `${u.karyawan} karyawan aktif, jatahnya ${u.jatah.karyawan}` : `${u.cabang} cabang, jatahnya ${u.jatah.cabang}`, penting: false, tautan: `/usaha/${u.id}` })),
      ...(lihat('usaha') ? s.isi.punya.flatMap((x) => { const u = s.isi.usaha.find((y) => y.id === x.usaha_id); const t = s.isi.tambahan.find((y) => y.id === x.tambahan); return u && t && x.sampai && statusPunya(keadaan(s, u), x) === 'aktif' && +new Date(x.sampai) - Date.now() < setelAngka(s, 'ingat_hari') * HARI ? [{ id: x.id, teks: `${t.nama} di ${profil(u.id)?.nama} hampir habis`, ket: 'Fitur tambahan', penting: false, tautan: `/usaha/${u.id}?bagian=tambahan` }] : []; }) : []),
      ...(lihat('usaha') ? tokoContoh(s).flatMap((x) => (x.status === 'menunggu' || x.laporan.length ? [{ id: x.id, teks: `Toko online ${x.nama_usaha} ${x.status === 'menunggu' ? 'nunggu dicek' : 'dilaporin'}`, ket: x.status === 'menunggu' ? 'Belum tampil ke pembeli' : 'Laporan pembeli', penting: true, tautan: `/usaha?bagian=toko&buka=${x.id}` }] : [])) : []),
      ...(lihat('usaha') ? dompet(s).filter((d) => !d.beku && d.saldo < setelAngka(s, 'kuota_tipis')).map((d) => ({ id: `${d.usaha_id}${d.tambahan}`, teks: `Kuota ${s.isi.tambahan.find((t) => t.id === d.tambahan)?.nama} ${d.nama_usaha} tinggal ${d.saldo}`, ket: 'Kuota tipis', penting: false, tautan: `/usaha/${d.usaha_id}?bagian=tambahan` })) : []),
      ...mauHabis.map((u) => ({ id: u.id, teks: `Masa coba ${u.profil.nama} hampir habis`, ket: u.profil.pemilik, penting: false, tautan: `/usaha/${u.id}` })),
      ...(s.antrean.some((q) => q.menunggu === 'setuju' && q.oleh_id !== saya.a.id) && lihat('paket') ? [{ id: 'antre', teks: 'Ada perubahan harga nunggu kamu setujui', ket: 'Persetujuan', penting: true, tautan: '/catatan?bagian=menunggu' }] : []),
    ];
    return ok({ hitung, langganan_bulan_ini: uang ? jumlah(s.isi.tagihan.filter((t) => t.dibayar && +new Date(t.dibayar.waktu) >= +bulan)) : '0', belum_dibayar: uang ? jumlah(s.isi.tagihan.filter((t) => t.status === 'belum')) : '0', perlu: perlu.sort((x, y) => Number(y.penting) - Number(x.penting)), terbaru: lihat('catatan') ? s.catatan.slice(0, 6) : [] });
  },
  async semua(k) {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    if (!terlihat(saya, k)) return TANPA_IZIN();
    if (k === 'profil') return ok(saya.s.isi.usaha.flatMap((u) => profil(u.id) ?? []) as never);
    return ok(daftar(saya.s, k) as never);
  },
  simpan: simpanKoleksi,
  async hapus(k, id, alasan = '') {
    await tunggu();
    const awal = siapa();
    if ('ok' in awal) return awal;
    if (!cukup(awal.p.hak[MENU_KOLEKSI[k]], 'atur')) return TANPA_IZIN();
    const lama = ambil(awal.s, k, id);
    if (!lama) return TIDAK_ADA();
    if (perluKode(k, lama) && !punyaKode(awal.s)) return PERLU_KODE();
    const { s, a, p } = awal;
    const tetap = alasanTetap(k, id, s.isi, s.isi.usaha.flatMap((u) => profil(u.id)?.jenis ?? []), { id: a.id, peran: p });
    if (tetap) return gagal('masih_dipakai', tetap);
    taruh(s, k, id, null);
    s.sampah = [{ koleksi: k, id, nama: namaItem(lama), waktu: sekarang(), oleh: a.nama, isi: lama }, ...(s.sampah ?? []).filter((x) => x.koleksi !== k || x.id !== id)];
    s.antrean = s.antrean.filter((q) => !(q.koleksi === k && q.item === id));
    const c = catat(s, a.nama, { menu: MENU_KOLEKSI[k], aksi: 'hapus', koleksi: k, item: id, teks: `Hapus ${SEBUTAN[k]} ${namaItem(lama)}`, alasan, sebelum: lama, bisa_balik: true });
    return tulisAdmin(s) ? ok({ catatan: c }) : PENUH();
  },
  async kembalikan(catatanId, paksa = false) {
    await tunggu();
    const awal = siapa();
    if ('ok' in awal) return awal;
    const { s, a } = awal;
    const c = s.catatan.find((x) => x.id === catatanId);
    if (!c || !c.bisa_balik || !c.koleksi || !c.item) return gagal('dilarang', 'Yang ini nggak bisa dibalikin dari sini.');
    const k = c.koleksi;
    /* Membalikkan yang baru ditambah sama dengan menghapus, dan langganan hanya boleh diatur yang berhak penuh. */
    if (!cukup(awal.p.hak[c.menu], c.sebelum === null || k === 'usaha' || k === 'punya' ? 'atur' : 'ubah')) return TANPA_IZIN();
    if ((perluKode(k, c.sebelum ?? c.sesudah) || k === 'usaha' || k === 'punya') && !punyaKode(s)) return PERLU_KODE();
    const kini = ambil(s, k, c.item);
    if (!sama(kini, c.sesudah) && !paksa) return gagal('sudah_berubah', 'Udah ada perubahan lain sesudahnya. Kalau dibalikin, perubahan itu ikut hilang.');
    if (c.sebelum === null) {
      const tetap = alasanTetap(k, c.item, s.isi, s.isi.usaha.flatMap((u) => profil(u.id)?.jenis ?? []), { id: a.id, peran: awal.p });
      if (tetap) return gagal('masih_dipakai', tetap);
    } else {
      const salah = periksa(s, awal, k, c.sebelum, kini);
      if (Object.keys(salah).length) return salahIsi(salah);
    }
    /* Harga tidak boleh lolos dari persetujuan dua orang lewat tombol balikin. */
    if (HARGA.has(k) && setel(s, 'dua_orang') === 'ya' && c.sebelum !== null) { const h = await simpanKoleksi(k, c.item, c.sebelum as never); return h.ok ? ok(null) : h; }
    if (Date.now() - +new Date(c.waktu) > 86400000 && perluKabar(s, k, c.item, kini, c.sebelum)) return gagal('dilarang', kabarTerlaluCepat());
    if (!taruh(s, k, c.item, structuredClone(c.sebelum))) return PENUH();
    s.sampah = (s.sampah ?? []).filter((x) => x.koleksi !== k || x.id !== c.item);
    catat(s, a.nama, { menu: c.menu, aksi: 'balik', koleksi: k, item: c.item, teks: `Balikin: ${c.teks}`.slice(0, 160), sebelum: kini, sesudah: c.sebelum, bisa_balik: true });
    return tulisAdmin(s) ? ok(null) : PENUH();
  },
  async catatan() {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    if (!cukup(saya.p.hak.catatan, 'lihat')) return TANPA_IZIN();
    return ok(saya.s.catatan);
  },
  async antrean() {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    return ok(saya.s.antrean.filter((q) => cukup(saya.p.hak[MENU_KOLEKSI[q.koleksi]], 'lihat')));
  },
  async putuskan(id, setuju) {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    const { s, a, p } = saya;
    const q = s.antrean.find((x) => x.id === id);
    if (!q) return TIDAK_ADA();
    const punyaku = q.oleh_id === a.id;
    if (!cukup(p.hak[MENU_KOLEKSI[q.koleksi]], punyaku && !setuju ? 'ubah' : 'atur')) return TANPA_IZIN();
    if (setuju && q.menunggu === 'setuju' && punyaku) return gagal('dilarang', 'Yang kamu bikin sendiri harus disetujui orang lain.');
    if (setuju && !punyaKode(s)) return PERLU_KODE();
    s.antrean = s.antrean.filter((x) => x.id !== id);
    let salah: Record<string, string> | null = null;
    if (!setuju) catat(s, a.nama, { menu: MENU_KOLEKSI[q.koleksi], aksi: 'ubah', koleksi: q.koleksi, item: q.item, teks: `${punyaku ? 'Batalin' : 'Tolak'}: ${q.teks}`.slice(0, 160) });
    else {
      catat(s, a.nama, { menu: MENU_KOLEKSI[q.koleksi], aksi: 'ubah', koleksi: q.koleksi, item: q.item, teks: `Setujui: ${q.teks}`.slice(0, 160) });
      const kabar = q.menunggu === 'setuju' && perluKabar(s, q.koleksi, q.item, ambil(s, q.koleksi, q.item), q.isi);
      const mulai = kabar ? new Date(Math.max(+new Date(q.mulai ?? 0), palingCepat())).toISOString() : q.mulai;
      if (mulai && mulai > sekarang() && q.menunggu === 'setuju') s.antrean.push({ ...q, mulai, menunggu: 'waktu', ...(kabar && { diumumkan: sekarang() }) }); else salah = pasangAntrean(s, q);
    }
    if (!tulisAdmin(s)) return PENUH();
    return salah ? gagal('isian_salah', Object.values(salah)[0]!) : ok(null);
  },
  async daftarUsaha() {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    if (!cukup(saya.p.hak.usaha, 'lihat') && !cukup(saya.p.hak.tagihan, 'lihat') && !cukup(saya.p.hak.tiket, 'lihat') && !cukup(saya.p.hak.paket, 'lihat') && !cukup(saya.p.hak.perangkat, 'lihat')) return TANPA_IZIN();
    return ok(saya.s.isi.usaha.map((u) => baris(saya.s, u)));
  },
  async buatUsaha(isi) {
    await tunggu();
    const saya = izin('usaha', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const salah = periksa(s, saya, 'profil', { ...isi, id: '' }, null);
    const paket = s.isi.paket.find((p) => p.id === isi.paket && p.dijual);
    if (!paket) salah.paket = 'Pilih paketnya.';
    if (Object.keys(salah).length) return salahIsi(salah);
    const semua = bacaUsaha();
    const wa = rapikanWa(isi.nomor_wa)!;
    if (Object.values(semua.ruang).some((r) => r.sesi.pengguna.nomor_wa === wa)) return salahIsi({ nomor_wa: 'Nomor ini udah dipakai usaha lain.' });
    const j = cariSub(isi.jenis)!;
    const b = susunBisnis(0, rapi(isi.nama, 80), isi.jenis, ['Pusat']);
    semua.ruang[b.id] = ruangBaru(rapi(isi.pemilik, 60), wa, isi.email.trim().toLowerCase() || null, b, j.modul_tambahan);
    if (!tulisUsaha(semua)) return PENUH();
    const u: UsahaAdmin = { id: b.id, paket: isi.paket, siklus: '1', harga: '0', coba: true, berakhir: new Date(Date.now() + (setelAngka(s, 'trial_hari') || PENGATURAN.trialHari) * HARI).toISOString(), henti: null, batas: null, dibuat: sekarang(), catatan: '', terhapus: null, sesi_dicabut: null };
    s.isi.usaha.unshift(u);
    catat(s, a.nama, { menu: 'usaha', aksi: 'tambah', koleksi: 'usaha', item: u.id, teks: `Daftarin usaha ${b.nama}`, sesudah: u });
    return tulisAdmin(s) ? ok(baris(s, u)) : PENUH();
  },
  pindahPaket: (id, paket, siklus, alasan) => ubahUsaha(id, 'ubah', alasan, (n) => `Pindahin paket ${n}`, (u, { s }) => {
    const g = lewatJatah(s, u, paket);
    if (g) return g;
    const p = s.isi.paket.find((x) => x.id === paket)!;
    if (u.paket === paket && u.siklus === siklus) return salahIsi({ paket: 'Paketnya memang udah ini.' });
    Object.assign(u, { paket, siklus, harga: u.coba ? '0' : hargaPaket(p, siklus) });
  }),
  perpanjang: (id, hari, alasan) => ubahUsaha(id, 'ubah', alasan, (n) => `Tambah ${hari} hari buat ${n}`, (u) => {
    if (!Number.isInteger(hari) || hari < 1 || hari > 365) return salahIsi({ hari: 'Isi 1 sampai 365 hari.' });
    u.berakhir = new Date(Math.max(+new Date(u.berakhir), Date.now()) + hari * HARI).toISOString();
  }, false),
  hentikan: (id, alasan) => ubahUsaha(id, 'atur', alasan, (n) => `Hentikan sementara ${n}`, (u) => { if (u.henti) return gagal('dilarang', 'Usahanya memang lagi dihentikan.'); u.henti = { waktu: sekarang(), alasan: rapi(alasan, 200) }; }),
  lanjutkan: (id) => ubahUsaha(id, 'atur', null, (n) => `Aktifin lagi ${n}`, (u) => { u.henti = null; }),
  hapusUsaha: (id, alasan) => ubahUsaha(id, 'atur', alasan, (n) => `Hapus usaha ${n}`, (u) => { u.terhapus = sekarang(); }),
  pulihkanUsaha: (id) => ubahUsaha(id, 'atur', null, (n) => `Pulihin usaha ${n}`, (u) => { u.terhapus = null; }),
  async bantuAkun(id) {
    await tunggu();
    const saya = izin('usaha', 'lihat', true);
    if ('ok' in saya) return saya;
    if (!saya.p.khusus.includes('data_usaha')) return TANPA_IZIN();
    const u = saya.s.isi.usaha.find((x) => x.id === id);
    const semua = bacaUsaha();
    const r = semua.ruang[id];
    if (!u || !r) return TIDAK_ADA();
    u.sesi_dicabut = sekarang();
    catat(saya.s, saya.a.nama, { menu: 'usaha', aksi: 'ubah', item: id, teks: `${r.sesi.bisnis[0]!.nama}: keluarin pemilik dari semua perangkat` });
    return tulisAdmin(saya.s) ? ok(null) : PENUH();
  },
  async terbitkan(isi) {
    await tunggu();
    const saya = izin('tagihan', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const u = s.isi.usaha.find((x) => x.id === isi.usaha_id && !x.terhapus);
    if (!u) return salahIsi({ usaha_id: 'Pilih usahanya.' });
    if (!/^\d{4}-\d\d-\d\d$/.test(isi.jatuh_tempo) || isi.jatuh_tempo < new Date().toLocaleDateString('sv')) return salahIsi({ jatuh_tempo: 'Pilih hari ini atau setelahnya.' });
    let rinci: { nama: string; jumlah: number };
    let dapat: TagihanAdmin['dapat'] = { jenis: 'lain' };
    let potong = 0;
    if ((isi.jenis === 'paket' || isi.jenis === 'khusus') && s.isi.tagihan.some((t) => t.usaha_id === u.id && t.status === 'belum' && (t.dapat.jenis === 'paket' || t.dapat.jenis === 'khusus'))) return salahIsi({ usaha_id: 'Masih ada tagihan paket yang belum dibayar. Batalin dulu yang lama.' });
    if (isi.jenis === 'khusus') {
      const k = s.isi.khusus.find((x) => x.id === isi.khusus && x.usaha_id === u.id && ['menunggu', 'siap', 'jalan'].includes(x.status));
      if (!k) return salahIsi({ khusus: 'Usaha ini belum punya modul khusus yang siap.' });
      const g = cekJatah(s, u, { nama: PENGATURAN.khusus.nama, cabang: k.cabang, karyawan: k.karyawan });
      if (g) return g;
      /* Bulan pertama dititip dulu, jadi sisa paket lamanya nanti jadi tambahan hari. */
      potong = k.status === 'menunggu' || (k.status === 'jalan' && u.paket === ID_KHUSUS) ? 0 : sisaPaket(s, u);
      rinci = { nama: `Paket ${PENGATURAN.khusus.nama}, 1 bulan: ${k.nama}`, jumlah: Number(k.sewa) };
      dapat = { jenis: 'khusus', khusus: k.id, potong: String(potong) };
    } else if (isi.jenis === 'paket') {
      const g = lewatJatah(s, u, isi.paket);
      if (g) return g;
      const p = s.isi.paket.find((x) => x.id === isi.paket)!;
      potong = u.paket === isi.paket ? 0 : sisaPaket(s, u);
      rinci = { nama: `Paket ${p.nama}, ${isi.siklus} bulan`, jumlah: Number(hargaPaket(p, isi.siklus)) };
      dapat = { jenis: 'paket', paket: isi.paket, siklus: isi.siklus, potong: String(potong) };
    } else if (isi.jenis === 'tambahan') {
      const t = s.isi.tambahan.find((x) => x.id === isi.tambahan);
      if (!t) return salahIsi({ tambahan: 'Pilih fiturnya.' });
      const m: Minta = { cabang: isi.cabang ?? [], jumlah: isi.jumlah ?? 1, punya: isi.punya ?? null };
      const tolak = alasanTolak(keadaan(s, u), t, m, 'bayar');
      if (tolak) return salahIsi(tolak);
      const samaTujuan = (d: TagihanAdmin['dapat']) => d.jenis === 'tambahan' && d.tambahan === t.id && (d.punya ?? '') === (m.punya ?? '') && (t.lingkup !== 'cabang' || d.cabang.some((c) => m.cabang.includes(c)));
      if ((!bisaBanyak(t) || m.punya) && s.isi.tagihan.some((x) => x.usaha_id === u.id && x.status === 'belum' && samaTujuan(x.dapat))) return salahIsi({ tambahan: 'Masih ada tagihan fitur ini yang belum dibayar.' });
      const n = banyaknya(t, m);
      rinci = { nama: `${t.nama}, ${t.tagihan === 'bulan' ? 'sebulan' : `per ${t.per}`}${n > 1 ? ` x ${n}` : ''}`, jumlah: Number(t.harga) * n };
      dapat = { jenis: 'tambahan', tambahan: t.id, cabang: t.lingkup === 'cabang' && !m.punya ? m.cabang : [], jumlah: m.jumlah, isi: t.isi, punya: m.punya };
    } else {
      if (!rapi(isi.nama, 80)) return salahIsi({ nama: 'Tulis buat apa.' });
      if (!angkaBenar(isi.jumlah) || Number(isi.jumlah) === 0) return salahIsi({ jumlah: 'Isi pakai angka.' });
      rinci = { nama: rapi(isi.nama, 80), jumlah: Number(isi.jumlah) };
    }
    if (potong >= rinci.jumlah) return salahIsi({ paket: `Sisa paketnya yang sekarang masih Rp${potong.toLocaleString('id-ID')}, lebih besar dari harganya. Tunggu habis dulu, atau pilih yang lebih lama.` });
    const daftarBaris = [{ nama: rinci.nama, jumlah: String(rinci.jumlah) }, ...(potong ? [{ nama: 'Sisa paket yang lama', jumlah: String(-potong) }] : [])];
    const kode = rapi(isi.promo, 20).toUpperCase();
    let total = rinci.jumlah - potong;
    if (kode) {
      const h = potongPromo(s, kode, isi.jenis === 'paket' ? isi.paket : null, total);
      if ('ok' in h) return h;
      total -= h.potongan;
      daftarBaris.push({ nama: `Potongan ${kode}`, jumlah: String(-h.potongan) });
    }
    const t: TagihanAdmin = { id: idBaru(), nomor: `BU-${String(++s.nomor).padStart(4, '0')}`, usaha_id: u.id, terbit: sekarang(), jatuh_tempo: isi.jatuh_tempo, baris: daftarBaris, total: String(total), promo: kode || null, dapat, status: 'belum', dibayar: null, batal: null, lawan: null };
    s.isi.tagihan.unshift(t);
    catat(s, a.nama, { menu: 'tagihan', aksi: 'tambah', koleksi: 'tagihan', item: t.id, teks: `Bikin tagihan ${t.nomor} buat ${profil(u.id)?.nama}`, sesudah: t });
    return tulisAdmin(s) ? ok(t) : PENUH();
  },
  async lunasi(id, cara) {
    await tunggu();
    const saya = izin('tagihan', 'ubah', true);
    if ('ok' in saya) return saya;
    return lunaskan(saya, id, cara);
  },
  async cekBayar(id) {
    await tunggu(600);
    const saya = izin('tagihan', 'ubah', true);
    if ('ok' in saya) return saya;
    const t = saya.s.isi.tagihan.find((x) => x.id === id);
    if (!t) return TIDAK_ADA();
    if (t.status !== 'belum' || !t.bayar || t.bayar.status === 'gagal') return gagal('dilarang', 'Nggak ada pembayaran yang lagi ditunggu.');
    /* Di versi jadi, jawabannya dari penyedia bayarnya. Selama simulasi selalu dianggap udah masuk. */
    t.bayar = { ...t.bayar, status: 'berhasil', waktu: sekarang() };
    return lunaskan(saya, id, `${t.bayar.nama}, ${t.bayar.cara}`);
  },
  async kerjakanKhusus(id, { jadi, kabar, tanggal_jadi, alasan = '' }) {
    await tunggu();
    const saya = izin('paket', 'ubah', true);
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const k = s.isi.khusus.find((x) => x.id === id);
    if (!k) return TIDAK_ADA();
    if (k.status !== 'dibuat' || !k.bayar_dulu) return gagal('dilarang', 'Kemajuannya cuma bisa dicatat waktu modulnya lagi dibikin.');
    if (jadi.some((n) => !k.isi[n])) return salahIsi({ jadi: 'Pilih dari daftar isinya.' });
    const geser = tanggal_jadi !== k.tanggal_jadi;
    if (geser && !tanggalDepan(tanggal_jadi)) return salahIsi({ tanggal_jadi: 'Pilih tanggal hari ini atau setelahnya.' });
    if (geser && !rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    const lama = structuredClone(k), baru = rapi(kabar, 500);
    const teks = [...(geser ? [`Tanggal jadinya geser ke ${tanggal_jadi}. ${rapi(alasan, 200)}`] : []), ...(baru && baru !== k.kabar ? [baru] : [])];
    Object.assign(k, { jadi: [...new Set(jadi)].sort((x, y) => x - y), tanggal_jadi, ...(baru !== k.kabar && { kabar: baru, kabar_pada: sekarang() }) });
    if (teks.length) s.isi.tiket.find((x) => x.id === k.tiket)?.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'tim', oleh: a.nama, isi: teks.join('\n') });
    catat(s, a.nama, { menu: 'paket', aksi: 'ubah', koleksi: 'khusus', item: id, teks: `Catat kemajuan ${k.nama}, ${k.jadi.length} dari ${k.isi.length} jadi`, sebelum: lama, sesudah: structuredClone(k) });
    return tulisAdmin(s) ? ok(k) : PENUH();
  },
  async majukanKhusus(id, ke, alasan = '') {
    await tunggu();
    const saya = izin('paket', 'ubah', true);
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const k = s.isi.khusus.find((x) => x.id === id);
    if (!k) return TIDAK_ADA();
    const DARI: Record<typeof ke, ModulKhusus['status'][]> = { ditawarkan: ['baru', 'ditolak'], menunggu: ['ditawarkan'], dibuat: ['ditawarkan'], dicoba: ['dibuat'], ditolak: ['baru', 'ditawarkan', 'menunggu'], siap: ['dibuat'], gagal: ['dibuat', 'dicoba', 'siap'] };
    if (!DARI[ke]?.includes(k.status) || (['dibuat', 'siap'].includes(ke) && k.bayar_dulu) || (['menunggu', 'dicoba'].includes(ke) && !k.bayar_dulu)) return gagal('dilarang', 'Langkahnya udah lewat. Muat ulang halamannya ya.');
    if (ke === 'ditawarkan') {
      const salah = periksa(s, saya, 'khusus', { ...k, status: ke }, k);
      if (!k.alur.trim()) salah.alur = 'Tulis alur kerjanya.';
      if (!k.tidak_termasuk.length) salah.tidak_termasuk = 'Tulis minimal satu yang nggak termasuk.';
      if (!tanggalDepan(k.tanggal_jadi)) salah.tanggal_jadi = 'Pilih tanggal hari ini atau setelahnya.';
      if (Object.keys(salah).length) return salahIsi(salah);
    }
    if (ke === 'dicoba' && k.jadi.length < k.isi.length) return gagal('dilarang', `Masih ada ${k.isi.length - k.jadi.length} isi yang belum jadi. Centang semuanya dulu.`);
    if (ke === 'gagal' && !rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    const lama = structuredClone(k);
    k.status = ke;
    if (ke === 'ditawarkan') Object.assign(k, { bayar_dulu: true, min_bulan: setelAngka(s, 'khusus_min_bulan'), berlaku: new Date(Date.now() + setelAngka(s, 'khusus_tawar_hari') * HARI).toISOString() });
    if (ke === 'dicoba') k.dicoba_sampai = new Date(Date.now() + setelAngka(s, 'khusus_coba_hari') * HARI).toISOString();
    const titip = ke === 'gagal' && k.titipan ? s.isi.tagihan.find((x) => x.id === k.titipan) : null;
    if (titip && !s.balik!.some((x) => x.tagihan_id === titip.id && MASIH_JALAN.has(x.status))) s.balik!.unshift(ajuanTim(titip, 'nggak_jadi', `Modul ${k.nama} nggak bisa dilanjutin. ${rapi(alasan, 200)}`));
    const t = s.isi.tiket.find((x) => x.id === k.tiket);
    const bilang = { ditawarkan: `Udah kami pelajari. Tawarannya ${k.nama}, sewanya Rp${Number(k.sewa).toLocaleString('id-ID')} per bulan. Cek dan setujui dari obrolan ini ya.`, siap: 'Modulnya udah siap. Tinggal bayar bulan pertama buat mulai pakai.', menunggu: 'Udah kami catat setujunya. Tinggal bayar bulan pertama, terus langsung kami bikin.', dicoba: `${k.nama} udah bisa dicoba. Kalau udah pas, tekan Udah pas. Kalau belum, ceritain yang kurang.`, gagal: `Maaf, modul ini nggak bisa kami lanjutin. ${rapi(alasan, 200)}${titip ? ' Uangmu kami balikin penuh.' : ''}` }[ke as 'siap'];
    if (t && bilang) { t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'tim', oleh: a.nama, isi: bilang }); Object.assign(t, { status: 'tunggu', petugas: t.petugas ?? a.id }); }
    const kata = { ditawarkan: 'Kirim tawaran', dibuat: 'Catat setuju', ditolak: 'Tutup tawaran', siap: 'Siapin', menunggu: 'Catat setuju', dicoba: 'Minta dicoba', gagal: 'Nggak jadi lanjutin' }[ke];
    catat(s, a.nama, { menu: 'paket', aksi: 'ubah', koleksi: 'khusus', item: id, teks: `${kata} modul khusus ${k.nama} buat ${profil(k.usaha_id)?.nama}`.slice(0, 160), sebelum: lama, sesudah: structuredClone(k) });
    return tulisAdmin(s) ? ok(k) : PENUH();
  },
  async batalkanTagihan(id, alasan, cabut = false, jumlah = '') {
    await tunggu();
    const saya = izin('tagihan', 'ubah', true);
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const t = s.isi.tagihan.find((x) => x.id === id);
    if (!t) return TIDAK_ADA();
    if (!rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    if (t.status === 'batal' || t.lawan) return gagal('dilarang', 'Yang ini udah nggak bisa dibatalin.');
    const batal = { waktu: sekarang(), alasan: rapi(alasan, 200), oleh: a.nama };
    if (t.status === 'belum') {
      const lama = structuredClone(t);
      Object.assign(t, { status: 'batal', batal });
      /* Ditutup juga di penyedia bayar, supaya nggak ada uang masuk ke tagihan yang udah batal. */
      if (t.bayar && t.bayar.status !== 'berhasil') t.bayar = { ...t.bayar, status: 'gagal', waktu: sekarang() };
      const p = t.dapat.jenis === 'perangkat' ? s.isi.pesanan.find((x) => t.dapat.jenis === 'perangkat' && x.id === t.dapat.pesanan) : null;
      if (p) jejak(p, 'batal', a.nama, batal.alasan);
      catat(s, a.nama, { menu: 'tagihan', aksi: 'ubah', koleksi: 'tagihan', item: id, teks: `Batalin tagihan ${t.nomor}`, alasan, sebelum: lama, sesudah: structuredClone(t) });
      return tulisAdmin(s) ? ok(t) : PENUH();
    }
    if (!cukup(saya.p.hak.tagihan, 'atur')) return TANPA_IZIN();
    if (s.balik!.some((x) => x.tagihan_id === id && MASIH_JALAN.has(x.status))) return gagal('dilarang', 'Tagihan ini masih punya pengajuan uang balik yang jalan. Beresin dari tab Uang balik.');
    const h = balikkan(s, a, t, jumlah || t.total, batal.alasan, cabut);
    if ('ok' in h) return h;
    return tulisAdmin(s) ? ok(h.lawan) : PENUH();
  },
  async pantauTambahan() {
    await tunggu();
    const saya = siapa();
    if ('ok' in saya) return saya;
    if (!cukup(saya.p.hak.paket, 'lihat') && !cukup(saya.p.hak.usaha, 'lihat')) return TANPA_IZIN();
    const { s } = saya;
    const semua = new Map(s.isi.usaha.map((u) => [u.id, { k: keadaan(s, u), nama: profil(u.id)?.nama ?? '' }]));
    const punya = s.isi.punya.flatMap((p) => { const x = semua.get(p.usaha_id); return x ? [{ ...p, nama_usaha: x.nama, nama_cabang: p.cabang_id && (x.k.cabang.find((c) => c.id === p.cabang_id)?.nama ?? 'Cabang yang udah dihapus'), status: statusPunya(x.k, p) }] : []; });
    const uang: Record<string, string> = {};
    if (cukup(saya.p.hak.tagihan, 'lihat')) for (const t of s.isi.tagihan) { const d = asalTagihan(s, t).dapat; if (t.dibayar && d.jenis === 'tambahan') uang[d.tambahan] = String(Number(uang[d.tambahan] ?? 0) + Number(t.total)); }
    const harga: Record<string, { waktu: string; oleh: string; dari: string; ke: string }[]> = {};
    for (const c of s.catatan) { const [x, y] = [c.sebelum, c.sesudah] as ({ harga?: string } | null)[]; if (c.koleksi === 'tambahan' && c.item && x?.harga && y?.harga && x.harga !== y.harga) (harga[c.item] ??= []).push({ waktu: c.waktu, oleh: c.oleh, dari: x.harga, ke: y.harga }); }
    return ok({ punya, dompet: dompet(s), uang, harga });
  },
  async pasangTambahan(id, isi) {
    await tunggu();
    const saya = izin('usaha', 'ubah', true);
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const u = s.isi.usaha.find((x) => x.id === id && !x.terhapus);
    const t = s.isi.tambahan.find((x) => x.id === isi.tambahan);
    if (!u) return TIDAK_ADA();
    if (!t) return salahIsi({ tambahan: 'Pilih fiturnya.' });
    if (!rapi(isi.alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    if (isi.hari !== null && (!Number.isInteger(isi.hari) || isi.hari < 1 || isi.hari > 365)) return salahIsi({ hari: 'Isi 1 sampai 365 hari.' });
    const m: Minta = { cabang: isi.cabang, jumlah: isi.jumlah, punya: null };
    const k = keadaan(s, u);
    const tolak = alasanTolak(k, t, m, 'gratis');
    if (tolak) return salahIsi(tolak);
    beriHak(k, t, m, { oleh: a.nama, tagihan: null, ket: rapi(isi.alasan, 200), isi: t.isi, hari: isi.hari, harga: '0' });
    if (t.tagihan === 'jasa') bikinTiketJasa(s, a, u.id, t, isi.jumlah, 'Gratis');
    const n = banyaknya(t, m);
    catat(s, a.nama, { menu: 'usaha', aksi: 'tambah', item: id, teks: `Kasih ${t.nama}${n > 1 ? ` x ${n}` : ''} gratis ke ${profil(id)?.nama}`, alasan: isi.alasan });
    return tulisAdmin(s) ? ok(null) : PENUH();
  },
  async aturPunya(id, apa, { alasan, hari }) {
    await tunggu();
    const saya = izin('usaha', apa === 'lepas' ? 'atur' : 'ubah', true);
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const p = s.isi.punya.find((x) => x.id === id);
    const t = s.isi.tambahan.find((x) => x.id === p?.tambahan);
    if (!p || !t) return TIDAK_ADA();
    if (!rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    if (p.lepas) return gagal('dilarang', 'Fiturnya udah dilepas. Kasih lagi kalau masih perlu.');
    const lama = structuredClone(p);
    const cap = { waktu: sekarang(), alasan: rapi(alasan, 200) };
    if (apa === 'tahan') { if (p.tahan) return gagal('dilarang', 'Fiturnya memang lagi ditahan.'); p.tahan = cap; }
    else if (apa === 'lanjut') { if (!p.tahan) return gagal('dilarang', 'Fiturnya nggak lagi ditahan.'); p.tahan = null; }
    else if (apa === 'lepas') p.lepas = cap;
    else {
      if (!Number.isInteger(hari) || hari! < 1 || hari! > 365) return salahIsi({ hari: 'Isi 1 sampai 365 hari.' });
      if (p.sampai === null) return gagal('dilarang', 'Yang ini nggak ada habisnya.');
      const akhir = new Date(Math.max(+new Date(p.sampai), Date.now()) + hari! * HARI);
      Object.assign(p, { sampai: akhir.toISOString(), jangkar: akhir.getDate() });
    }
    const kata = { tahan: 'Tahan', lanjut: 'Lanjutin', lepas: 'Lepas', tambah_hari: `Tambah ${hari} hari` }[apa];
    catat(s, a.nama, { menu: 'usaha', aksi: 'ubah', koleksi: 'punya', item: id, teks: `${kata} ${t.nama} di ${profil(p.usaha_id)?.nama}`, alasan, sebelum: lama, sesudah: structuredClone(p), bisa_balik: true });
    return tulisAdmin(s) ? ok(p) : PENUH();
  },
  async koreksiKuota(id, tambahan, jumlah, alasan) {
    await tunggu();
    const saya = izin('usaha', 'ubah', true);
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const t = s.isi.tambahan.find((x) => x.id === tambahan && x.tagihan === 'kredit');
    if (!t || !s.isi.usaha.some((x) => x.id === id)) return TIDAK_ADA();
    if (!Number.isInteger(jumlah) || jumlah === 0 || Math.abs(jumlah) > 100000) return salahIsi({ jumlah: 'Isi angkanya, bukan nol.' });
    if (!rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    const saldo = saldoKuota(s.isi, id, tambahan);
    if (saldo + jumlah < 0) return salahIsi({ jumlah: `Sisanya cuma ${saldo}.` });
    s.isi.kuota.unshift({ id: idBaru(), usaha_id: id, tambahan, waktu: sekarang(), jenis: 'koreksi', jumlah, oleh: a.nama, ket: rapi(alasan, 200), tagihan: null });
    catat(s, a.nama, { menu: 'usaha', aksi: 'ubah', item: id, teks: `Kuota ${t.nama} ${profil(id)?.nama} ${jumlah > 0 ? 'ditambah' : 'dikurangi'} ${Math.abs(jumlah)}, sisa ${saldo + jumlah}`, alasan });
    return tulisAdmin(s) ? ok(null) : PENUH();
  },
  async aturSaran(tambahan, jenis) {
    await tunggu();
    const saya = izin('jenis', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const t = s.isi.tambahan.find((x) => x.id === tambahan);
    if (!t) return TIDAK_ADA();
    const pilih = new Set(jenis);
    const penuh = s.isi.jenis.filter((j) => pilih.has(j.id) && !j.disarankan.includes(tambahan) && j.disarankan.length >= 3);
    if (penuh.length) return salahIsi({ jenis: `${penuh.slice(0, 3).map((j) => j.nama).join(', ')}${penuh.length > 3 ? ` dan ${penuh.length - 3} lainnya` : ''} udah punya tiga tawaran. Kurangin dulu.` });
    const nggakCocok = s.isi.jenis.find((j) => pilih.has(j.id) && (t.jenis.length ? !t.jenis.includes(j.id) : t.butuh.some((b) => !s.isi.tambahan.some((x) => x.id === b) && !j.kemampuan.includes(b))));
    if (nggakCocok) return salahIsi({ jenis: `${nggakCocok.nama} nggak memenuhi syarat fitur ini.` });
    const ubah = s.isi.jenis.filter((j) => pilih.has(j.id) !== j.disarankan.includes(tambahan));
    if (!ubah.length) return ok(null);
    ubah.forEach((j) => { j.disarankan = pilih.has(j.id) ? [...j.disarankan, tambahan] : j.disarankan.filter((d) => d !== tambahan); });
    catat(s, a.nama, { menu: 'jenis', aksi: 'ubah', item: tambahan, teks: `Atur tawaran ${t.nama}, ${ubah.length} jenis usaha berubah` });
    return tulisAdmin(s) ? ok(null) : PENUH();
  },
  async bikinPesanan(isi) {
    await tunggu();
    const saya = izin('perangkat', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const u = s.isi.usaha.find((x) => x.id === isi.usaha_id && !x.terhapus);
    if (!u) return salahIsi({ usaha_id: 'Pilih usahanya.' });
    if (!/^\d{4}-\d\d-\d\d$/.test(isi.jatuh_tempo) || isi.jatuh_tempo < new Date().toLocaleDateString('sv')) return salahIsi({ jatuh_tempo: 'Pilih hari ini atau setelahnya.' });
    const h = susunPesanan(s.isi, isi);
    if ('salah' in h) return salahIsi(h.salah);
    const p: PesananPerangkat = { ...structuredClone(PESANAN_POLOS), id: idBaru(), nomor: `P-${String(++s.nomor).padStart(4, '0')}`, usaha_id: u.id, tagihan_id: '', dibuat: sekarang(), baris: [], alamat: rapi(isi.alamat, 300), ongkir: '0', total: '0', status: 'menunggu', kurir: '', resi: '', seri: [], garansi: [], klaim: [], riwayat: [] };
    s.isi.pesanan.unshift(p);
    tagihPesanan(s, p, h, isi, a.nama);
    catat(s, a.nama, { menu: 'perangkat', aksi: 'tambah', koleksi: 'pesanan', item: p.id, teks: `Bikin pesanan ${p.nomor} buat ${profil(u.id)?.nama}`, sesudah: p });
    return tulisAdmin(s) ? ok(p) : PENUH();
  },
  async aturSesi(id, isi) {
    await tunggu();
    const saya = izin('tiket', 'ubah');
    if ('ok' in saya) return saya;
    const { s, a } = saya;
    const t = s.isi.tiket.find((x) => x.sesi?.some((y) => y.id === id)), n = t?.sesi?.findIndex((x) => x.id === id) ?? -1;
    if (!t?.sesi) return TIDAK_ADA();
    if (t.sesi[n]!.versi !== isi.versi) return gagal('sudah_berubah', 'Sesinya baru diubah. Muat ulang dulu.');
    if (sesiKini(t.sesi.slice(0, n))) return gagal('dilarang', 'Selesaiin dulu sesi yang sebelumnya.');
    const h = langkahTim(t.sesi[n]!, isi, a.nama, Date.now());
    if ('salah' in h) return salahIsi(h.salah);
    if ('tolak' in h) return gagal('dilarang', h.tolak);
    if (h.sesi.status === 'terjadwal' && s.isi.tiket.some((x) => x.sesi?.some((y) => y.id !== id && ['terjadwal', 'jalan'].includes(y.status) && y.tim === a.nama && +new Date(y.mulai!) === +new Date(h.sesi.mulai!)))) return gagal('dilarang', 'Orangnya udah pegang sesi lain di jam itu.');
    const lama = structuredClone(t);
    t.sesi[n] = h.sesi;
    if (h.tiket) Object.assign(t, { status: tiketSesudah(t.sesi, h.tiket), tingkat: 'biasa', petugas: a.id });
    if (h.teks) t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'tim', oleh: a.nama, isi: h.teks });
    catat(s, a.nama, { menu: 'tiket', aksi: 'ubah', koleksi: 'tiket', item: t.id, teks: `Sesi ${t.nomor}: ${isi.apa}`, alasan: isi.catatan, sebelum: lama, sesudah: structuredClone(t) });
    return tulisAdmin(s) ? ok(t) : PENUH();
  },
  hargaiPesanan: (id, isi) => ubahPesanan(id, (p, s, oleh) => {
    if (p.status !== 'diminta' || !p.minta) return gagal('dilarang', 'Pesanannya udah ada harganya.');
    if (!/^\d{4}-\d\d-\d\d$/.test(isi.jatuh_tempo) || isi.jatuh_tempo < new Date().toLocaleDateString('sv')) return salahIsi({ jatuh_tempo: 'Pilih hari ini atau setelahnya.' });
    const h = susunPesanan(s.isi, { ...p.minta, ...isi, usaha_id: p.usaha_id, alamat: p.alamat });
    if ('salah' in h) return salahIsi(h.salah);
    tagihPesanan(s, p, h, isi, oleh);
    return `Kasih harga pesanan ${p.nomor}`;
  }),
  tolakPesanan: (id, alasan) => ubahPesanan(id, (p, _s, oleh) => {
    if (p.status !== 'diminta') return gagal('dilarang', 'Yang udah ada tagihannya dibatalin dari halaman Tagihan.');
    if (!rapi(alasan, 200)) return salahIsi({ alasan: 'Tulis alasannya.' });
    jejak(p, 'batal', oleh, rapi(alasan, 200));
    return `Tolak pesanan ${p.nomor}`;
  }),
  majukanPesanan: (id, isi) => ubahPesanan(id, (p, s, oleh) => {
    const ke = p.status === 'dibayar' && isi.ke === 'dibeli' ? 'dibeli' : LANJUT[p.status];
    if (!ke) return gagal('dilarang', p.status === 'menunggu' ? 'Tunggu tagihannya lunas dulu.' : 'Pesanannya udah beres.');
    let ket = rapi(isi.ket, 200);
    if (ke === 'dibeli') { const salah = salahBeli(isi); if (salah) return salah; Object.assign(p, { pemasok: rapi(isi.pemasok, 80), modal: isi.modal, datang: isi.datang, perkiraan: isi.perkiraan || p.perkiraan }); }
    if (ke === 'disiapkan') {
      const seri = (isi.seri ?? []).filter((x) => x.nomor.trim()).map((x) => ({ perangkat: x.perangkat, nomor: x.nomor.trim().toUpperCase().slice(0, 40) }));
      const salah = salahSeri(s.isi, p, seri);
      if (salah) return salahIsi({ seri: salah });
      if (p.status === 'dibayar') { const kurang = kurangStok(s.isi, isiPesanan(p.baris)); if (kurang) return gagal('dilarang', kurang); ubahStok(s.isi, isiPesanan(p.baris), -1); }
      p.seri = seri;
      const isinya = isiPesanan(p.baris);
      p.uji = [...s.isi.perangkat.filter((x) => isinya[x.id]).flatMap((x) => x.uji.map((teks) => ({ perangkat: x.id, teks, beres: false }))), ...setel(s, 'alat_uji_umum').split(',').map((x) => x.trim()).filter(Boolean).map((teks) => ({ perangkat: '', teks, beres: false }))];
    }
    if (ke === 'dikirim') {
      const belum = p.uji.filter((x) => !x.beres).length;
      if (belum) return gagal('dilarang', `Masih ada ${belum} yang belum lulus uji. Centang semuanya dulu.`);
      if (isi.lacak && !linkAman(isi.lacak)) return salahIsi({ lacak: 'Tempel link lacak yang depannya https://' });
      if (!rapi(isi.kurir, 40)) return salahIsi({ kurir: 'Isi kurirnya.' });
      if (!rapi(isi.resi, 60)) return salahIsi({ resi: 'Isi nomor resinya.' });
      Object.assign(p, { kurir: rapi(isi.kurir, 40), resi: rapi(isi.resi, 60), lacak: isi.lacak ?? '', perkiraan: isi.perkiraan || p.perkiraan });
      ket ||= `${p.kurir}, ${p.resi}`;
    }
    if (ke === 'selesai') p.garansi = Object.keys(isiPesanan(p.baris)).flatMap((x) => { const n = s.isi.perangkat.find((y) => y.id === x)?.garansi_bulan ?? 0; return n ? [{ perangkat: x, sampai: tambahBulan(new Date(), n).toLocaleDateString('sv') }] : []; });
    jejak(p, ke, oleh, ket);
    return `${{ dibeli: 'Beli ke pemasok', disiapkan: 'Siapin', dikirim: 'Kirim', diterima: 'Udah diterima', selesai: 'Beresin' }[ke as 'selesai']} pesanan ${p.nomor}`;
  }),
  betulinBeli: (id, isi) => ubahPesanan(id, (p) => {
    if (!p.pemasok || p.status === 'batal') return gagal('dilarang', 'Pesanan ini nggak dibeli ke pemasok.');
    const salah = salahBeli(isi, p.datang);
    if (salah) return salah;
    Object.assign(p, { pemasok: rapi(isi.pemasok, 80), modal: isi.modal, datang: isi.datang, perkiraan: isi.perkiraan || p.perkiraan });
    return `Betulin catatan beli ${p.nomor}`;
  }),
  centangUji: (id, urutan, beres) => ubahPesanan(id, (p) => {
    if (p.status !== 'disiapkan') return gagal('dilarang', 'Daftar ujinya cuma bisa dicentang waktu alatnya lagi disetel.');
    const x = p.uji[urutan];
    if (!x) return TIDAK_ADA();
    x.beres = beres;
    return `${beres ? 'Lulus uji' : 'Batal lulus uji'} ${p.nomor}: ${x.teks}`;
  }),
  klaimGaransi: (id, isi) => ubahPesanan(id, (p, s) => {
    if (p.status !== 'diterima' && p.status !== 'selesai') return gagal('dilarang', 'Barangnya belum diterima.');
    const jenis = isi.jenis ?? 'garansi', rusaknya = isi.rusaknya ?? 'rusak', batas = setelAngka(s, 'alat_lapor_hari');
    if (!isiPesanan(p.baris)[isi.perangkat]) return salahIsi({ perangkat: 'Pilih alatnya.' });
    if (jenis === 'datang') { const sampai = p.riwayat.find((x) => x.status === 'diterima'); if (!sampai || Date.now() > +new Date(sampai.waktu) + batas * HARI) return salahIsi({ jenis: `Lapor barang datang rusak paling lama ${batas} hari sejak sampai.` }); }
    else {
      const g = p.garansi.find((x) => x.perangkat === isi.perangkat);
      if (!g) return salahIsi({ perangkat: 'Barang ini nggak ada garansinya.' });
      if (g.sampai < new Date().toLocaleDateString('sv')) return salahIsi({ perangkat: 'Garansinya udah habis.' });
    }
    if (rusaknya !== 'kurang' && s.isi.perangkat.find((x) => x.id === isi.perangkat)?.berseri && !p.seri.some((x) => x.perangkat === isi.perangkat && x.nomor === isi.seri)) return salahIsi({ seri: 'Pilih nomor serinya.' });
    if (rapi(isi.masalah, 300).length < 10) return salahIsi({ masalah: 'Tulis masalahnya, minimal 10 huruf.' });
    if (p.klaim.some((x) => ['dicek', 'jauh', 'kirim'].includes(x.status) && x.perangkat === isi.perangkat && x.seri === isi.seri)) return salahIsi({ seri: 'Yang ini masih dicek.' });
    p.klaim.unshift({ ...KLAIM_POLOS, jenis, rusaknya, id: idBaru(), waktu: sekarang(), perangkat: isi.perangkat, seri: isi.seri, masalah: rapi(isi.masalah, 300), status: 'dicek', jawaban: '', seri_baru: '' });
    return `Catat laporan rusak ${p.nomor}`;
  }),
  jawabKlaim: (id, klaimId, isi) => ubahPesanan(id, (p, s) => {
    const k = p.klaim.find((x) => x.id === klaimId);
    if (!k) return TIDAK_ADA();
    if (!['dicek', 'jauh', 'kirim'].includes(k.status)) return gagal('dilarang', 'Laporannya udah dijawab.');
    if (isi.status === 'dicek' || isi.status === 'selesai' || isi.status === k.status || (k.status === 'kirim' && isi.status === 'jauh')) return salahIsi({ status: 'Pilih hasilnya.' });
    if (!rapi(isi.jawaban, 300)) return salahIsi({ jawaban: 'Tulis penjelasannya buat pelanggan.' });
    const pulang = k.status === 'kirim' && ['diperbaiki', 'diganti'].includes(isi.status);
    if (pulang && !rapi(isi.kurir_pulang, 40)) return salahIsi({ kurir_pulang: 'Isi kurirnya.' });
    if (pulang && !rapi(isi.resi_pulang, 60)) return salahIsi({ resi_pulang: 'Isi nomor resinya.' });
    if (isi.status === 'uang') { const t = s.isi.tagihan.find((x) => x.id === p.tagihan_id); if (t && !s.balik!.some((x) => x.tagihan_id === t.id && MASIH_JALAN.has(x.status))) s.balik!.unshift(ajuanTim(t, 'alat_rusak', k.masalah)); }
    let baru = '';
    if (isi.status === 'diganti') {
      const kurang = kurangStok(s.isi, { [k.perangkat]: 1 });
      if (kurang) return salahIsi({ status: kurang });
      if (k.seri) {
        baru = isi.seri_baru.trim().toUpperCase().slice(0, 40);
        if (!baru || baru === k.seri || s.isi.pesanan.some((x) => x.seri.some((y) => y.nomor === baru))) return salahIsi({ seri_baru: baru ? 'Nomor serinya udah pernah dipakai.' : 'Isi nomor seri penggantinya.' });
        p.seri = p.seri.map((x) => (x.perangkat === k.perangkat && x.nomor === k.seri ? { ...x, nomor: baru } : x));
      }
      ubahStok(s.isi, { [k.perangkat]: 1 }, -1);
    }
    Object.assign(k, { status: isi.status, jawaban: rapi(isi.jawaban, 300), seri_baru: baru, kurir_pulang: rapi(isi.kurir_pulang, 40), resi_pulang: rapi(isi.resi_pulang, 60) });
    return `Jawab laporan rusak ${p.nomor}`;
  }),
  async pendapatan() {
    await tunggu();
    const saya = izin('tagihan', 'lihat');
    return 'ok' in saya ? saya : ok(hitungPendapatan(saya.s));
  },
  ...lain,
  async catatUnduh(apa) {
    const saya = siapa();
    if ('ok' in saya) return saya;
    if (!saya.p.khusus.includes('unduh')) return TANPA_IZIN();
    if (!punyaKode(saya.s)) return PERLU_KODE();
    catat(saya.s, saya.a.nama, { menu: 'catatan', aksi: 'buka', teks: `Unduh ${rapi(apa, 60)}` });
    return tulisAdmin(saya.s) ? ok(null) : PENUH();
  },
  data: dataUsaha,
};

/** Hanya untuk versi percobaan. Dihapus sebelum rilis, lihat docs/project/SEBELUM_RILIS.md. */
export const cobaAdmin = {
  anggota: () => { const s = bacaAdmin(); return s.isi.anggota.filter((a) => a.aktif).map((a) => ({ id: a.id, nama: a.nama, email: a.email, peran: s.isi.peran.find((p) => p.id === a.peran)?.nama ?? '' })); },
  pilih(id: string) { tulisSesi({ anggota: id, langkah: 'kode', mulai: Date.now(), terakhir: Date.now(), kode: 0 }); },
  ulangi() { try { localStorage.removeItem(KUNCI); } catch { /* Penyimpanannya memang dimatikan. */ } contoh.hapusSemua(); katalogTerpasang = ''; },
};
export { UTAMA };
export const katalogKini = () => peta;
