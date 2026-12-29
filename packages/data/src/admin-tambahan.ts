/** Mesin fitur tambahan: syarat, masa aktif, jatah, dan buku kuota. Semua layar dan tagihan memakai hitungan yang sama. */
import type { Isi } from './admin-awal';
import { idBaru } from './hitung';
import { sekarang } from './simpanan';
import type { BukuKuota, PunyaTambahan, RilisTambahan, StatusPunya, StatusUsaha, TambahanAdmin, UsahaAdmin } from './tipe-admin';

export const KEMAMPUAN: Record<string, string> = { online: 'Internet', customers: 'Data pelanggan', staff: 'Karyawan', reports: 'Laporan', receipt: 'Struk', support: 'Bantuan tim', inventory: 'Stok barang', weight: 'Jual timbangan', booking: 'Jadwal', kitchen: 'Dapur', table: 'Meja' };
export const RILIS: Record<RilisTambahan, { nama: string; ket: string }> = {
  draf: { nama: 'Draf', ket: 'Belum bisa dipakai siapa pun' }, uji: { nama: 'Uji coba', ket: 'Cuma buat usaha peserta' }, umum: { nama: 'Umum', ket: 'Buat semua yang cocok' }, henti: { nama: 'Berhenti', ket: 'Nggak bisa dibeli lagi, yang punya tetap jalan' },
};

type Baris = [lingkup: TambahanAdmin['lingkup'], isi: number, letak: string, peran: string[], hasil: string, berhenti: string];
const P = 'pemilik', M = 'manajer', K = 'kasir', O = 'pemesan', S = 'stok', U = 'keuangan', L = 'pelaksana';
/** Lingkup dan jumlahnya dicocokkan dengan docs/blueprint-v2/data/rules.json lewat uji-admin. */
const ATURAN: Record<string, Baris> = {
  pay_auto: ['usaha', 1, 'Bayar, Otomatis', [P, M, K], 'Pembayaran QRIS dan tautan cocok sendiri sama pesanannya.', 'Nggak bisa bikin tagihan baru. Yang lama tetap diberesin.'],
  delivery: ['usaha', 1, 'Pesanan, Pengiriman', [P, M, O, L], 'Pilihan ongkir, nomor resi, dan pelacakan.', 'Kiriman yang jalan tetap bisa dilacak, tapi nggak bisa bikin baru.'],
  ai_dispatch: ['usaha', 100, 'Pengiriman, Bandingkan', [P, M, O, L], 'Saran kurir dan alasannya. Satu saran makan satu kredit.', 'Pilih kurir sendiri. Riwayat sarannya tetap ada.'],
  ai_message: ['usaha', 100, 'Pesanan, Buat draf', [P, M, O, L], 'Draf pesan siap dibaca. Satu draf makan satu kredit.', 'Tulis sendiri atau pakai contoh pesan.'],
  wa_auto: ['usaha', 1, 'Pengaturan, Pesan', [P], 'Pesan WA terkirim sesuai aturan, buat pelanggan yang setuju.', 'Pesan otomatis berhenti. Kirim manual tetap bisa.'],
  wa_credits: ['usaha', 100, 'Pesanan, Pesan', [P, M, O, L], 'Satu pesan yang diterima WA makan satu kredit.', 'Pesan baru ditahan, drafnya disimpan.'],
  ai_summary: ['usaha', 50, 'Ringkasan, Jelaskan angka', [P], 'Penjelasan angka lengkap sama tautan sumbernya.', 'Laporan biasa tetap bisa dibuka.'],
  loyalty: ['usaha', 1, 'Bayar, Poin', [P, M, K], 'Buku poin, hadiah, dan poin yang ikut balik waktu retur.', 'Nggak nambah poin baru. Poin lama tetap bisa ditukar.'],
  storefront: ['usaha', 1, 'Toko online', [P], 'Halaman toko sendiri dengan 10 template, pesanan yang masuk ke sini, dan chat langsung sama pembeli.', 'Toko online ditutup. Pesanan dan chat lama tetap bisa dibuka.'],
  qr_order: ['cabang', 1, 'Pesanan, Permintaan meja', [P, M, K], 'Pesanan dari meja masuk dulu buat disetujui.', 'Kode QR mati. Pesanan yang udah masuk tetap jalan.'],
  kds: ['cabang', 1, 'Dapur, Layar', [P, M, O, L], 'Layar dapur per bagian dan urutan pesanannya.', 'Balik ke daftar dapur biasa.'],
  booking_online: ['usaha', 1, 'Jadwal, Permintaan', [P, M, O, L], 'Halaman booking dan daftar permintaannya.', 'Pelanggan nggak bisa booking sendiri. Jadwal di dalam tetap jalan.'],
  commission: ['usaha', 1, 'Komisi', [P, M, U], 'Rekap komisi tiap orang, ikut menyesuaikan retur.', 'Aturannya dibekukan. Komisi yang udah didapat tetap ada.'],
  advanced_stock: ['usaha', 1, 'Stok, Rencana beli', [P, M, S], 'Saran belanja, batas per pemasok, dan usulan pindah stok.', 'Stok, batch, dan dokumen lama tetap ada.'],
  multichannel: ['usaha', 1, 'Barang, Tempat jualan', [P], 'Stok dan pesanan marketplace jadi satu.', 'Pesanan baru nggak diambil lagi. Yang ketunda tetap kelihatan.'],
  service_plan: ['usaha', 1, 'Layanan, Paket kunjungan', [P, M, K], 'Sisa kunjungan dan masa berlaku tiap pelanggan.', 'Nggak bisa jual paket baru. Sisa kunjungan lama tetap dilayani.'],
  reports_plus: ['ruang', 1, 'Laporan, Jadwal', [P, U], 'Bandingin periode dan kirim laporan berkala.', 'Jadwal kirimnya berhenti. Laporan dasar tetap ada.'],
  staff5: ['ruang', 5, 'Karyawan, Tambah jatah', [P], 'Jatah lima karyawan lagi. Hak aksesnya tetap diatur pemilik.', 'Pemilik pilih siapa yang tetap aktif. Riwayatnya nggak dihapus.'],
  outlet1: ['ruang', 1, 'Cabang, Tambah jatah', [P], 'Jatah satu cabang lagi, di paket mana pun.', 'Cabang yang paling baru cuma bisa dilihat dulu. Datanya tetap utuh.'],
  brand_receipt: ['usaha', 1, 'Pengaturan, Nota', [P], 'Logo, tagline, sosmed, dan desain nota buat satu usaha.', 'Tetap punya selama usahanya ada.'],
  labels: ['usaha', 1, 'Stok, Cetak label', [P, M, S], 'Ukuran label sendiri dan cetak banyak sekaligus.', 'Tetap punya. Pengaturannya disimpan.'],
  documents: ['usaha', 1, 'Pengaturan, Dokumen', [P], 'Tata letak surat kerja, penawaran, dan serah terima.', 'Tetap punya. Dokumen biasa selalu gratis.'],
  scale_link: ['cabang', 1, 'Jumlah, Ambil berat', [P, M, K], 'Berat dari timbangan masuk sendiri. Timbangannya nggak termasuk.', 'Tetap punya. Beratnya juga bisa diketik.'],
  setup: ['ruang', 1, 'Bantuan, Penyiapan', [P], 'Satu sesi sampai 60 menit.', 'Tiketnya ditutup dan akses pendampingnya dicabut.'],
  migration: ['usaha', 1000, 'Barang, Bantuan pindah data', [P], 'Sampai 1.000 baris, lengkap sama laporan yang gagal.', 'Berkas sementaranya dihapus.'],
};
type Dasar = Pick<TambahanAdmin, 'id' | 'nama' | 'guna' | 'tagihan' | 'harga' | 'per' | 'dijual'> & { butuh: string | string[] };
/** Semuanya mulai dari draf. Yang membukanya admin, satu per satu. */
export function lengkapi(t: Dasar): TambahanAdmin {
  const [lingkup, isi, letak, peran, hasil, berhenti] = ATURAN[t.id] ?? ['usaha', 1, '', [P], '', ''];
  const butuh = (Array.isArray(t.butuh) ? t.butuh : [t.butuh]).filter((b) => KEMAMPUAN[b] || ATURAN[b]);
  return { ...t, butuh, rilis: t.dijual ? 'umum' : 'draf', peserta: [], lingkup, isi, jatah: t.id === 'staff5' ? 'karyawan' : t.id === 'outlet1' ? 'cabang' : null, maks: t.id === 'outlet1' ? 2 : 10, balik_hari: null, paket: [], jenis: [], peran, letak, hasil, berhenti };
}

/* Masa aktif */
/** Tanggal jangkar dijaga: 31 Jan jadi akhir Feb, lalu balik ke 31 Mar. */
export function geserBulan(dari: Date, bulan: number, jangkar: number): Date {
  const d = new Date(dari);
  d.setDate(1); d.setMonth(d.getMonth() + bulan);
  d.setDate(Math.min(jangkar, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
}
const habis = (p: PunyaTambahan) => p.sampai !== null && +new Date(p.sampai) <= Date.now();
export const saldoKuota = (isi: Isi, usaha: string, tambahan: string) => isi.kuota.reduce((n, b) => n + (b.usaha_id === usaha && b.tambahan === tambahan ? b.jumlah : 0), 0);

/** Semua yang perlu diketahui tentang satu usaha buat menentukan haknya. */
export type Keadaan = { isi: Isi; u: UsahaAdmin; status: StatusUsaha; jenis: string; kemampuan: string[]; cabang: { id: string; nama: string }[] };
const jalan = (s: StatusUsaha) => s === 'coba' || s === 'aktif' || s === 'tenggang';
export function statusPunya(k: Keadaan, p: PunyaTambahan, lewat: string[] = []): StatusPunya {
  if (p.lepas) return 'lepas';
  if (habis(p)) return 'habis';
  if (p.tahan) return 'tahan';
  const t = k.isi.tambahan.find((x) => x.id === p.tambahan);
  return jalan(k.status) && t && !yangKurang(k, t, lewat).length ? 'aktif' : 'beku';
}
export function bisaPakai(k: Keadaan, id: string, lewat: string[] = []): boolean {
  if (lewat.includes(id)) return false;
  const t = k.isi.tambahan.find((x) => x.id === id);
  if (!t) return false;
  if (t.tagihan === 'kredit') return jalan(k.status) && saldoKuota(k.isi, k.u.id, id) > 0 && !yangKurang(k, t, [...lewat, id]).length;
  return k.isi.punya.some((p) => p.usaha_id === k.u.id && p.tambahan === id && statusPunya(k, p, [...lewat, id]) === 'aktif');
}
/** Syarat yang belum terpenuhi, diperiksa sampai ke induknya. */
export const yangKurang = (k: Keadaan, t: TambahanAdmin, lewat: string[] = []): string[] => t.butuh.filter((b) => (KEMAMPUAN[b] ? !k.kemampuan.includes(b) : !bisaPakai(k, b, lewat)));
export const namaSyarat = (isi: Isi, b: string) => KEMAMPUAN[b] ?? isi.tambahan.find((x) => x.id === b)?.nama ?? b;
export function melingkar(semua: TambahanAdmin[], x: TambahanAdmin): boolean {
  const cek = (id: string, lewat: string[]): boolean => lewat.includes(id) || ((id === x.id ? x : semua.find((t) => t.id === id))?.butuh ?? []).some((b) => !KEMAMPUAN[b] && cek(b, [...lewat, id]));
  return cek(x.id, []);
}
/** Jatah dari fitur yang lagi aktif, ditambahkan ke jatah paketnya. */
export function jatahTambahan(k: Keadaan): { cabang: number; karyawan: number } {
  const n = { cabang: 0, karyawan: 0 };
  for (const p of k.isi.punya) { const t = p.usaha_id === k.u.id ? k.isi.tambahan.find((x) => x.id === p.tambahan) : null; if (t?.jatah && statusPunya(k, p) === 'aktif') n[t.jatah] += t.isi; }
  return n;
}

/* Beli, pasang, dan tarik */
export type Minta = { cabang: string[]; jumlah: number; punya: string | null };
/** Yang bisa dibeli lebih dari satu sekaligus. Sisanya satu per usaha atau per cabang. */
export const bisaBanyak = (t: TambahanAdmin) => t.tagihan === 'kredit' || t.tagihan === 'jasa' || !!t.jatah;
const sasaran = (isi: Isi, usaha: string, t: TambahanAdmin, m: Minta) => {
  const punya = isi.punya.filter((p) => p.usaha_id === usaha && p.tambahan === t.id && !p.lepas);
  if (m.punya) return punya.filter((p) => p.id === m.punya).map((p) => ({ cabang: p.cabang_id, p }));
  if (t.lingkup === 'cabang') return m.cabang.map((c) => ({ cabang: c as string | null, p: punya.find((p) => p.cabang_id === c) }));
  return t.jatah ? Array.from({ length: m.jumlah }, () => ({ cabang: null, p: undefined })) : [{ cabang: null, p: punya[0] }];
};
export const banyaknya = (t: TambahanAdmin, m: Minta) => (m.punya ? 1 : t.lingkup === 'cabang' ? m.cabang.length : bisaBanyak(t) ? m.jumlah : 1);
/** null berarti boleh. `lunas`: uangnya sudah masuk, jadi cuma sasarannya yang diperiksa lagi. */
export function alasanTolak(k: Keadaan, t: TambahanAdmin, m: Minta, cara: 'bayar' | 'gratis' | 'lunas'): Record<string, string> | null {
  const salah = (n: string, teks: string) => ({ [n]: teks });
  if (t.lingkup === 'cabang' && !m.punya && (!m.cabang.length || new Set(m.cabang).size !== m.cabang.length || m.cabang.some((c) => !k.cabang.some((x) => x.id === c)))) return salah('cabang', cara === 'lunas' ? 'Cabangnya udah nggak ada. Batalin tagihannya, terus bikin yang baru.' : 'Pilih cabangnya.');
  if (bisaBanyak(t) && (!Number.isInteger(m.jumlah) || m.jumlah < 1 || m.jumlah > 50)) return salah('jumlah', 'Isi 1 sampai 50.');
  const tuju = sasaran(k.isi, k.u.id, t, m);
  if (m.punya && !tuju.length) return salah('tambahan', 'Yang mau diperpanjang udah nggak ada.');
  if (tuju.some((x) => x.p?.tahan)) return salah('tambahan', `${t.nama} lagi ditahan. Lanjutin dulu sebelum diperpanjang.`);
  if (t.tagihan === 'sekali' && tuju.some((x) => x.p)) return salah(t.lingkup === 'cabang' ? 'cabang' : 'tambahan', 'Udah punya, nggak perlu beli lagi.');
  if (cara === 'lunas') return null;
  const lanjut = tuju.length > 0 && tuju.every((x) => x.p && !habis(x.p));
  if (t.rilis === 'draf') return salah('tambahan', `${t.nama} masih draf. Buka dulu di Fitur dan paket.`);
  if (t.rilis === 'uji' && !t.peserta.includes(k.u.id)) return salah('tambahan', `${t.nama} masih diuji, dan usaha ini belum jadi pesertanya.`);
  if (t.rilis === 'henti' && cara === 'bayar') return salah('tambahan', `${t.nama} udah nggak dijual lagi.`);
  if (cara === 'bayar' && !t.dijual && !lanjut) return salah('tambahan', `${t.nama} lagi nggak dijual.`);
  if (t.paket.length && k.u.paket !== 'khusus' && !t.paket.includes(k.u.paket)) return salah('tambahan', `Cuma buat paket ${t.paket.map((p) => k.isi.paket.find((x) => x.id === p)?.nama ?? p).join(', ')}.`);
  if (t.jenis.length && !t.jenis.includes(k.jenis)) return salah('tambahan', `${t.nama} bukan buat jenis usaha ini.`);
  const kurang = yangKurang(k, t);
  if (kurang.length) return salah('tambahan', `Usaha ini belum punya ${kurang.map((b) => namaSyarat(k.isi, b)).join(' dan ')}.`);
  if (!jalan(k.status)) return salah('usaha_id', 'Paket usahanya lagi nggak aktif.');
  if (cara === 'gratis') return null;
  if (k.status !== 'aktif') return salah('usaha_id', k.status === 'coba' ? 'Masih masa coba. Pilih paket berbayar dulu, atau kasih gratis dari halaman usahanya.' : 'Paketnya telat dibayar. Beresin dulu.');
  if (t.tagihan === 'bulan' && tuju.some(({ p }) => +akhirBaru(p, null) > +new Date(k.u.berakhir))) return salah('tambahan', 'Paketnya habis duluan sebelum fitur ini selesai. Perpanjang paketnya dulu.');
  return null;
}
const berjalan = (p?: PunyaTambahan) => !!p && !habis(p);
function akhirBaru(p: PunyaTambahan | undefined, hari: number | null): Date {
  const dari = berjalan(p) ? new Date(p!.sampai ?? Date.now()) : new Date();
  if (hari !== null) return new Date(+dari + hari * 86400000);
  return geserBulan(dari, 1, berjalan(p) ? p!.jangkar : new Date().getDate());
}
/** Dipanggil sekali saja: saat tagihan lunas, atau saat admin memberi gratis. Jasa jadi tiket di pemanggilnya. */
export function beriHak(k: Keadaan, t: TambahanAdmin, m: Minta, dari: { oleh: string; tagihan: string | null; ket: string; isi: number; hari?: number | null; harga: string }): PunyaTambahan[] {
  const { isi, u } = k;
  if (t.tagihan === 'jasa') return [];
  if (t.tagihan === 'kredit') { isi.kuota.unshift({ id: idBaru(), usaha_id: u.id, tambahan: t.id, waktu: sekarang(), jenis: 'masuk', jumlah: m.jumlah * dari.isi, oleh: dari.oleh, ket: dari.ket, tagihan: dari.tagihan }); return []; }
  const gratis = dari.tagihan === null;
  const tanpaAkhir = t.tagihan === 'sekali' || (gratis && dari.hari === null);
  return sasaran(isi, u.id, t, m).map(({ cabang, p }) => {
    const sampai = tanpaAkhir ? null : akhirBaru(p, gratis ? dari.hari ?? 30 : null).toISOString();
    if (p) {
      if (!berjalan(p)) p.jangkar = new Date().getDate();
      Object.assign(p, { sampai, gratis: gratis && (p.gratis || !berjalan(p)), harga: gratis ? p.harga : dari.harga, tagihan: dari.tagihan ? [...p.tagihan, dari.tagihan] : p.tagihan });
      return p;
    }
    const baru: PunyaTambahan = { id: idBaru(), usaha_id: u.id, tambahan: t.id, cabang_id: cabang, sejak: sekarang(), sampai, jangkar: new Date().getDate(), gratis, harga: gratis ? '0' : dari.harga, tahan: null, lepas: null, tagihan: dari.tagihan ? [dari.tagihan] : [] };
    isi.punya.unshift(baru);
    return baru;
  });
}
/** Uangnya dibalikin, jadi yang didapat ikut ditarik: bulannya mundur satu, yang sekali beli dilepas, kredit diambil sesisanya. */
export function tarikHak(isi: Isi, tagihan: { id: string; nomor: string }, oleh: string): string[] {
  const teks: string[] = [];
  for (const p of isi.punya.filter((x) => x.tagihan.includes(tagihan.id) && !x.lepas)) {
    const mundur = p.sampai && isi.tambahan.find((t) => t.id === p.tambahan)?.tagihan === 'bulan' ? geserBulan(new Date(p.sampai), -1, p.jangkar) : null;
    p.tagihan = p.tagihan.filter((x) => x !== tagihan.id);
    if (mundur && +mundur > Date.now() + 60000) { p.sampai = mundur.toISOString(); teks.push('masa aktifnya mundur sebulan'); }
    else { p.lepas = { waktu: sekarang(), alasan: `Uang ${tagihan.nomor} dibalikin` }; teks.push('fiturnya dilepas'); }
  }
  for (const b of isi.kuota.filter((x) => x.tagihan === tagihan.id && x.jenis === 'masuk')) {
    const n = Math.min(b.jumlah, saldoKuota(isi, b.usaha_id, b.tambahan));
    if (n > 0) isi.kuota.unshift({ ...b, id: idBaru(), waktu: sekarang(), jenis: 'balik', jumlah: -n, oleh, ket: `Uang ${tagihan.nomor} dibalikin` });
    teks.push(`${n} kredit ditarik${n < b.jumlah ? `, ${b.jumlah - n} udah kepakai` : ''}`);
  }
  return [...new Set(teks)];
}

/** Data contoh, supaya pantauannya kelihatan. Fiturnya sendiri tetap berstatus uji coba. */
export function contohTambahan(isi: Isi, cari: (nama: string) => { u: UsahaAdmin; cabang: string } | undefined) {
  const [H, kini] = [86400000, Date.now()];
  const pasang = (nama: string, id: string, sejak: number, sisa: number | null, gratis = false) => {
    const x = cari(nama); const t = isi.tambahan.find((y) => y.id === id);
    if (!x || !t) return;
    Object.assign(t, { rilis: 'uji', dijual: true, peserta: [...new Set([...t.peserta, x.u.id])] });
    const mulai = new Date(kini - sejak * H);
    const [punya, no] = [idBaru(), `BU-${String(isi.tagihan.length + 1).padStart(4, '0')}`];
    if (!gratis) isi.tagihan.unshift({ id: punya, nomor: no, usaha_id: x.u.id, terbit: mulai.toISOString(), jatuh_tempo: mulai.toLocaleDateString('sv'), baris: [{ nama: t.nama, jumlah: t.harga }], total: t.harga, promo: null, dapat: { jenis: 'tambahan', tambahan: id, cabang: t.lingkup === 'cabang' ? [x.cabang] : [], jumlah: 1, isi: t.isi, punya: null }, status: 'lunas', dibayar: { waktu: mulai.toISOString(), cara: 'QRIS', oleh: 'Tari' }, batal: null, lawan: null });
    if (t.tagihan === 'kredit') {
      const b = (hari: number, jenis: BukuKuota['jenis'], jumlah: number, ket: string) => isi.kuota.unshift({ id: idBaru(), usaha_id: x.u.id, tambahan: id, waktu: new Date(kini - hari * H).toISOString(), jenis, jumlah, oleh: jenis === 'masuk' ? 'Tari' : 'Sistem', ket, tagihan: jenis === 'masuk' ? punya : null });
      b(sejak, 'masuk', t.isi, no); b(3, 'pakai', -58, 'Pesan terkirim, contoh'); b(1, 'pakai', -31, 'Pesan terkirim, contoh');
      return;
    }
    isi.punya.unshift({ id: idBaru(), usaha_id: x.u.id, tambahan: id, cabang_id: t.lingkup === 'cabang' ? x.cabang : null, sejak: mulai.toISOString(), sampai: sisa === null ? null : new Date(kini + sisa * H).toISOString(), jangkar: new Date(kini + (sisa ?? 0) * H).getDate(), gratis, harga: gratis ? '0' : t.harga, tahan: null, lepas: null, tagihan: gratis ? [] : [punya] });
  };
  pasang('Toko Bu Sari', 'loyalty', 12, 18); pasang('Toko Bu Sari', 'wa_auto', 26, 4); pasang('Toko Bu Sari', 'wa_credits', 20, null); pasang('Toko Bu Sari', 'labels', 40, null);
  pasang('Grosir Sumber Jaya', 'staff5', 8, 22); pasang('Grosir Sumber Jaya', 'advanced_stock', 25, 5); pasang('Laundry Bersih', 'loyalty', 9, 21); pasang('Kopi Pojok', 'kds', 2, 7, true);
}
