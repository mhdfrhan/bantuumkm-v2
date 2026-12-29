/**
 * Data percobaan disimpan di localStorage browser pemakainya, jadi tiap orang punya salinannya sendiri
 * dan tetap ada setelah halaman dimuat ulang. Tidak ada yang dikirim ke server. Dihapus saat server disambungkan.
 */
import { USAHA_CONTOH, uuid, type UsahaContoh } from './contoh';
import { hargaBerlaku, hitungHpp, modalBarang } from './harga';
import { awalHari, hariIniTeks } from './waktu';
import { dariRibu, idBaru, keRibu, rapiModal } from './hitung';
import { lengkapiPeran, PEMILIK, peranAwal } from './peran';
import { cariPola, cariSub } from './peta';
import { khas } from './khas';
import { paketCukup, naikPaket, jatahPaket, segarkan } from './langganan';
import { PENGATURAN } from './pengaturan';
import type { SimpananToko } from './layanan-contoh-toko';
import { AREA_MEJA, areaCabang, areaDari, nomorDari } from './meja';
import type { Bawaan, Bulanan, UangBalikKu, AturanBooking, MintaBooking, MintaMeja, BarisMeja, JenisGaji, SlipGaji, AturanBeli, PengajuanBeli, AturanDokumen, Dokumen, LayarDapur, AturanKomisi, GerakKomisi, GerakPoin, Absen, Bantuan, Pembayaran, PesananAlat, Batch, GerakWadah, Aktivitas, Barang, BarisNota, Belanja, BiayaRutin, Bisnis, Cabang, GerakLaci, Karyawan, Kelas, Kerjaan, KirimRetur, MutasiStok, Pelanggan, Pemasok, Pengeluaran, PeranUsaha, Pindahan, Sesi, Shift, Tahanan, Transaksi, TambahanUsaha } from './tipe';

export type IsiCabang = {
  barang: Barang[]; kerjaan: Kerjaan[]; transaksi: (Transaksi & { contoh?: boolean })[]; pengeluaran: Pengeluaran[]; belanja: Belanja[]; shift: Shift | null; shift_lama: Shift[];
  /** Penjualan karangan per hari, mundur dari `mulai`. */
  riwayat: number[];
  aturanBeli?: AturanBeli[]; pengajuanBeli?: (Omit<PengajuanBeli, 'punyaku'>)[]; mutasi?: MutasiStok[]; tahan?: Tahanan[]; minta_retur?: { id: string; waktu: string; oleh: string; transaksi_id: string; isi: KirimRetur; nilai: number }[];
  laci?: GerakLaci[]; rutin?: BiayaRutin[];
  /** `bulan` yang bakal ditagih berikutnya, dan yang udah pernah ditagih. */
  bulanan?: (Omit<Bulanan, 'pelanggan' | 'berikutnya' | 'tagihan' | 'belum_bayar'> & { modul: string; bulan: string; ditagih: string[] })[];
  bawaan?: (Bawaan & { harga_awal: (string | null)[] })[];
  /** Modal barang yang rusak atau hilang. Minus berarti hitungan fisiknya malah lebih. */
  susut?: { waktu: string; nilai: string }[];
  /** Batch yang keluar per nomor nota, supaya yang balik masuk ke tanggal asalnya. */
  batch_keluar?: Record<string, (Batch & { barang_id: string })[]>;
  bagianModal: number; mulai: number; urut: number;
};
/** Isi Sampah beserta datanya, supaya bisa dibalikin utuh. */
export type Buangan = { id: string; nama: string; dihapus: string; oleh: string } & ({ jenis: 'karyawan'; isi: Karyawan } | { jenis: 'peran'; isi: PeranUsaha } | { jenis: 'cabang'; isi: Cabang; data: IsiCabang } | { jenis: 'pelanggan'; isi: Pelanggan } | { jenis: 'pemasok'; isi: Pemasok }
  | ({ cabang_id: string } & ({ jenis: 'barang'; isi: Barang } | { jenis: 'rutin'; isi: BiayaRutin } | { jenis: 'tahanan'; isi: Tahanan } | { jenis: 'kerjaan'; isi: Kerjaan } | { jenis: 'kelas'; isi: Kelas })));
/** Aturan lama nggak dihapus, cuma ditutup, supaya nota lama tetap dihitung pakai aturan waktu itu. `sejak` kosong berarti fiturnya lagi mati. */
export type SimpananKomisi = {
  sejak: string | null; aturan: (AturanKomisi & { mulai: string; tutup: string | null })[]; nama: Record<string, string>;
  sumber: Record<string, { cabang_id: string; kerja: boolean; karyawan_id: string | null; waktu: string; bagi: { karyawan_id: string; persen: number }[] | null; versi: number }>;
  catatan: { id: string; waktu: string; cabang_id: string; karyawan_id: string; jenis: GerakKomisi['jenis']; jumlah: number; sumber: string | null; pengeluaran: string | null }[];
  cek: Record<string, { waktu: string; oleh: string; sisa: number }>;
};
export type Ruang = { contoh: string | null; toko?: SimpananToko; /** Lagi ditutup, datanya dihapus tanggal ini. */ tutup?: string | null; poin?: (GerakPoin & { pelanggan_id: string })[]; komisi?: SimpananKomisi; booking?: Record<string, { aturan: AturanBooking; kode: string; tutup: string[]; minta: (Omit<MintaBooking, 'total_kini'> & { barang_id: string; satuan_id: string })[] }>; kodeMeja?: Record<string, string>; bukaMeja?: Record<string, boolean>; mintaMeja?: (Omit<MintaMeja, 'area' | 'total_kini' | 'baris'> & { cabang_id: string; baris: (BarisMeja & { barang_id: string; satuan_id: string })[] })[]; gaji?: Record<string, { jenis: JenisGaji; jumlah: string }>; slip?: (SlipGaji & { pengeluaran: string })[]; layar?: (LayarDapur & { cabang_id: string })[]; dokumen?: (Omit<Dokumen, 'dibagikan'> & { cabang_id: string; kerjaan_id: string; kode?: string })[]; aturanDokumen?: AturanDokumen; sampah?: Buangan[]; bantuan?: Bantuan[]; pesananAlat?: PesananAlat[]; balik?: UangBalikKu; pembayaran?: Pembayaran[]; absen?: Absen[]; pinAbsen?: Record<string, { pin: string; setuju: boolean }>; fotoAbsen?: { id: string; saat: 'masuk' | 'pulang'; isi: string }[]; logo?: string; paketDicek?: boolean; /** Nota yang pernah dibagikan ke pembeli. */ tautan?: { kode: string; cabang_id: string; jenis: 'transaksi' | 'kerjaan'; id: string }[]; sesi: Sesi; tambahan: string[]; daftarPeran: PeranUsaha[]; cabang: Record<string, IsiCabang>; pelanggan: Pelanggan[]; karyawan: Karyawan[]; pemasok?: Pemasok[]; pindahan?: Pindahan[]; aktivitas?: Aktivitas[]; wadah?: GerakWadah[]; tambahanku?: TambahanUsaha };
export type Simpanan = { /** Tablet dapur di browser ini. */ tablet?: { kode: string; sampai: string; layar?: string }; versi: 2; aktif: string | null; peran: string; ruang: Record<string, Ruang>; /** Karyawan yang masuk lewat undangannya sendiri. */ orang?: string; /** Nama petugas BantuUMKM yang sedang membantu dari admin. */ bantuan?: string };

export const KUNCI = 'bantuumkm-contoh';
export const HARI = 86400000;
export const sekarang = () => new Date().toISOString();
export { awalHari };
const kosong = (): Simpanan => ({ versi: 2, aktif: null, peran: PEMILIK, ruang: {} });

export function baca(): Simpanan {
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI) ?? 'null') as Simpanan | null;
    if (s?.versi !== 2 || typeof s.ruang !== 'object') return kosong();
    /* Data contoh lama cuma punya satu tingkat harga grosir. */
    Object.values(s.ruang).forEach((r) => Object.values(r.cabang).forEach((d) => d.barang.forEach((b) => { if (!Array.isArray(b.grosir)) b.grosir = b.grosir ? [b.grosir] : []; })));
    /* Usaha contoh yang dibuka sebelum ada pilihan alur. */
    Object.values(s.ruang).forEach((r) => { const b = r.sesi.bisnis[0]!; if (r.contoh) b.alur ??= USAHA_CONTOH.find((u) => u.kunci === r.contoh)?.alur.slice(); });
    /* Pesanan alat dan tawaran modul dari sebelum 27 Des 2026. */
    Object.values(s.ruang).forEach((r) => {
      r.pesananAlat = r.pesananAlat?.map((p) => ({ ...p, ongkir: p.ongkir ?? '0', datang: p.datang ?? null, perkiraan: p.perkiraan ?? null, lacak: p.lacak ?? '', seri: p.seri ?? [], uji: p.uji ?? [], klaim: p.klaim.map((k) => ({ ...k, seri: k.seri ?? '', seri_baru: k.seri_baru ?? '', jenis: k.jenis ?? 'garansi', rusaknya: k.rusaknya ?? 'rusak', kurir_pergi: k.kurir_pergi ?? '', resi_pergi: k.resi_pergi ?? '', kurir_pulang: k.kurir_pulang ?? '', resi_pulang: k.resi_pulang ?? '', bisa_ulang: k.bisa_ulang ?? false })) }));
      r.bantuan?.forEach((t) => { if (t.tawaran && !t.tawaran.jadi) t.tawaran = { ...t.tawaran, alur: '', tidak_termasuk: [], tanggal_jadi: null, berlaku: null, lewat: false, min_bulan: 0, bayar_dulu: false, jadi: [], kabar: '', kabar_pada: null, dicoba_sampai: null, titipan: null }; });
    });
    Object.values(s.ruang).forEach((r) => { r.daftarPeran.forEach(lengkapiPeran); r.sesi.langganan = langgananKini(r); });
    return s;
  } catch { return kosong(); }
}
/** Usaha contoh nggak pernah kehabisan masa coba, dan paketnya ikut jumlah cabang dan karyawannya. */
function langgananKini(r: Ruang): Ruang['sesi']['langganan'] {
  let l = r.sesi.langganan;
  if (l.status === 'coba') {
    if (r.contoh && +new Date(l.berakhir) < Date.now()) l = { ...l, berakhir: new Date(Date.now() + PENGATURAN.trialHari * HARI).toISOString() };
    const pakai = [r.sesi.bisnis[0]!.cabang.filter((c) => !c.istirahat).length, r.karyawan.filter((k) => k.aktif).length] as const;
    const jatah = jatahPaket(l, r.tambahanku?.punya);
    /* Fitur yang udah nyala di usaha contoh dicek sekali aja, supaya paketnya tetap bisa dicoba turun. */
    const cukup = paketCukup(...pakai, r.paketDicek ? [] : r.tambahan, r.sesi.bisnis[0]!.subkategori).nama;
    if (naikPaket(l.paket, cukup) && (!r.paketDicek || pakai[0] > jatah.cabang || pakai[1] > jatah.karyawan)) l = { ...l, paket: cukup };
    r.paketDicek = true;
  }
  return segarkan(l);
}
/** false berarti browser menolak menyimpan, misalnya penuh atau penyimpanannya dimatikan. */
export function tulis(s: Simpanan): boolean {
  try { localStorage.setItem(KUNCI, JSON.stringify(s)); return true; } catch { return false; }
}
export function hapusSemua() { try { localStorage.removeItem(KUNCI); } catch { /* Penyimpanannya memang dimatikan. */ } }

export const cabangKosong = (bagianModal = 0): IsiCabang => ({ barang: [], kerjaan: [], transaksi: [], pengeluaran: [], belanja: [], shift: null, shift_lama: [], riwayat: [], bagianModal, mulai: awalHari(), urut: 0 });
export function susunBisnis(n: number, nama: string, subkategori: string, cabang: string[]): Bisnis {
  const id = n ? uuid(n * 100) : idBaru();
  return { id, ruang_id: n ? uuid(n * 100 + 1) : idBaru(), nama, subkategori, pola: cariSub(subkategori)!.pola, nota: { alamat: '', telepon: '', penutup: 'Makasih, datang lagi ya' }, cabang: cabang.map((c, i): Cabang => ({ id: n ? uuid(n * 100 + 10 + i) : idBaru(), bisnis_id: id, nama: c, jenis: 'cabang', zona_waktu: 'Asia/Jakarta' })) };
}
export function ruangBaru(nama: string, wa: string, email: string | null, bisnis: Bisnis, tambahan: string[], contoh: string | null = null): Ruang {
  return {
    contoh, tambahan: [...new Set(tambahan)], daftarPeran: peranAwal(), cabang: Object.fromEntries(bisnis.cabang.map((c) => [c.id, cabangKosong()])), pelanggan: [], karyawan: [],
    sesi: {
      pengguna: { id: idBaru(), nama, nomor_wa: wa, nomor_dicek: false, email }, bisnis: [bisnis],
      penugasan: [{ bisnis_id: bisnis.id, cabang_id: null, peran: PEMILIK, jabatan: 'Pemilik', khusus: [] }],
      langganan: { paket: paketCukup(bisnis.cabang.length, 0, tambahan, bisnis.subkategori).nama, status: 'coba', berakhir: new Date(Date.now() + PENGATURAN.trialHari * HARI).toISOString() },
    },
  };
}

/* Usaha contoh */
/** "Telur ayam 3 peti" jadi 45 kg telur, supaya stoknya ikut naik saat barangnya datang. */
function barisBelanja(barang: Barang[], ringkas: string, total: number): Belanja['baris'] {
  const isi = ringkas.split(', ').map((bagian) => {
    const m = /^(.+) ([\d.]+) (\S+)$/.exec(bagian);
    const b = m && barang.find((x) => x.nama === m[1]);
    const s = b?.satuan.find((x) => x.nama.startsWith(m![3]!));
    return b && s ? { b, jumlah: Math.round(keRibu(m![2]!) * keRibu(s.faktor) / 1000) } : null;
  });
  if (isi.some((x) => !x)) return [];
  const bobot = isi.map((x) => Number(x!.b.modal) * x!.jumlah);
  const semua = bobot.reduce((a, n) => a + n, 0);
  return isi.map((x, n) => ({ barang_id: x!.b.id, nama: x!.b.nama, satuan: x!.b.satuan_dasar, jumlah: dariRibu(x!.jumlah), total: String(Math.round(total * bobot[n]! / semua)) }));
}
function isiContoh(u: UsahaContoh, bisnis: Bisnis, n: number, c: Cabang): IsiCabang {
  const alur = cariPola(bisnis.pola).alur;
  const barang: Barang[] = u.barang.map(([nama, jenis, kelompok, dasar, satuan, stok, menipis, modal]) => ({
    id: idBaru(), nama, jenis, kelompok, satuan_dasar: dasar, modal, batas_menipis: menipis, stok: stok && n ? dariRibu(Math.round(keRibu(stok) * 0.6 / 500) * 500) : stok,
    satuan: satuan.map(([sn, faktor, harga], k) => ({ id: idBaru(), nama: sn, faktor, harga, kode: u.kode?.[nama]?.[k] ?? null })),
    grosir: (u.grosir?.[nama] ?? []).map(([min, harga]) => ({ min, harga })), kedaluwarsa: null, resep: [], arsip: false, minimum: u.minimum?.[nama] ?? null,
  }));
  const cari = (nama: string) => barang.find((b) => b.nama === nama)!;
  for (const [nama, bahan] of Object.entries(u.resep ?? {})) cari(nama).resep = bahan.map(([b, jumlah]) => ({ barang_id: cari(b).id, jumlah }));
  for (const [nama, h] of Object.entries(u.hpp ?? {})) {
    const b = cari(nama);
    b.hpp = { biaya: h.biaya.map(([jenis, n, biaya]) => ({ jenis, nama: n, biaya, jumlah: '1', satuan: '' })), susut: h.susut ?? '0', hasil: '1', versi: 1, patokan: null };
    b.hpp.patokan = String(rapiModal(hitungHpp(b, barang).total! - (h.naik ?? 0)));
    if (b.stok === null) b.modal = String(modalBarang(b, barang));
  }
  for (const k of u.kelompok ?? []) for (const [nama, harga] of Object.entries(k.harga)) cari(nama).harga_kelompok = { ...cari(nama).harga_kelompok, [bisnis.kelompok_harga!.find((x) => x.nama === k.nama)!.id]: harga };
  for (const [nama, harga] of Object.entries(u.promo ?? {})) cari(nama).promo = { harga, mulai: hariIniTeks(), selesai: hariIniTeks(Date.now() + 7 * HARI) };
  const baris = (isi: [string, string, string?][] = []): BarisNota[] => isi.map(([nama, jumlah, catatan]) => { const b = cari(nama); const s = b.satuan[0]!; const { harga } = hargaBerlaku(b, s, jumlah, { bertingkat: !!u.modul_tambahan?.includes('harga_bertingkat') }); return { barang_id: b.id, nama, jumlah, satuan: s.nama, faktor: s.faktor, harga, total: String(Number(harga) * keRibu(jumlah) / 1000), kembali: '0', modal: b.modal ?? null, ...(catatan && { catatan }) }; });
  const lewat = Date.now() - awalHari();
  const jam = (n: number) => new Date(Date.now() + n * 3600000).toISOString();
  const jualan = n ? u.jualan.slice(0, 4) : u.jualan;
  const kerja = n ? u.kerjaan.slice(0, 4) : u.kerjaan;
  const denganArea = (r: Record<string, string>) => { const area = areaDari(areaCabang(bisnis, c.id), nomorDari(r.meja ?? '')); return area ? { ...r, [AREA_MEJA]: area } : r; };
  const keluar = alur.findIndex((t) => ['Perbaiki', 'Alokasikan stok', 'Keluarkan bahan', 'Kerjakan', 'Proses'].includes(t));
  return {
    ...cabangKosong(u.bagianModal), barang, urut: jualan.length + kerja.length,
    riwayat: Array.from({ length: 60 }, (_, i) => Math.round(u.harian[n]! * (0.82 + 0.3 * Math.abs(Math.sin((i + 2) * 1.7 + n)) + ((new Date(Date.now() - (i + 1) * HARI).getDay() % 6) === 0 ? 0.18 : 0)) / 500) * 500),
    kerjaan: kerja.map(([judul, pelanggan, t, total, dibayar, j, petugas, lebih], i) => {
      const isi = baris(lebih?.barang);
      const lain = isi.length && bisnis.pola !== 'production' ? total - isi.reduce((a, x) => a + Number(x.total), 0) : 0;
      return {
        id: idBaru(), cabang_id: c.id, modul: u.modulKerja!, nomor: `${new Date().getDate()}-${String(i + 1).padStart(3, '0')}`, judul, pelanggan, tahap: alur[t]!, mulai: lebih?.mulai === undefined ? null : jam(lebih.mulai), tenggat: jam(j), petugas,
        barang: isi, ...(lain > 0 && { biaya_lain: String(lain) }), rincian: denganArea(lebih?.rincian ?? {}), total: String(total), dibayar: String(dibayar), status_bayar: dibayar === 0 ? 'belum' : dibayar < total ? 'sebagian' : 'lunas', stok_keluar: keluar >= 0 && t >= keluar, stok_masuk: t === alur.length - 1 && bisnis.pola === 'production', dibatalkan: null,
        dibuat: jam(lebih?.dibuat ?? Math.min(-1 - i, (lebih?.mulai ?? 0) - 2)), jejak: Object.fromEntries(Object.entries(lebih?.jejak ?? {}).map(([x, n]) => [x, jam(n)])),
        centang: lebih?.langkah ? khas(u.subkategori).langkah.slice(0, lebih.langkah) : lebih?.centang ?? [], revisi: lebih?.revisi ?? 0, termin: lebih?.termin?.map(([nama, jumlah]) => ({ nama, jumlah: String(jumlah) })) ?? [],
        kiriman: lebih?.kiriman?.map(([n, jumlah]) => ({ waktu: jam(n), jumlah })) ?? [], titipan: lebih?.titipan ? { jumlah: String(lebih.titipan), cara: 'transfer', kembali: null } : null,
      };
    }),
    transaksi: jualan.map(([ringkas, total, cara_bayar], i) => ({ id: idBaru(), nomor: `A${String(jualan.length - i).padStart(3, '0')}`, waktu: new Date(awalHari() + lewat * (1 - (i + 0.6) / (jualan.length + 1.5) * 0.8)).toISOString(), oleh: u.karyawan.find((k) => k[2] === 'kasir' && k[3] === n)?.[0] ?? u.pemilik, ringkas, total: String(total), cara_bayar, status: 'selesai', jenis: 'jual', baris: [], rincian: {}, pelanggan: null, kerjaan_id: null, asal: null, catatan: null, contoh: true })),
    pengeluaran: n ? [] : u.keluar.map(([untuk, kelompok, jumlah], i) => ({ id: idBaru(), waktu: new Date(awalHari() + lewat * (0.5 - i * 0.2)).toISOString(), untuk, kelompok, jumlah: String(jumlah), oleh: u.pemilik, dibatalkan: null })),
    belanja: n ? [] : u.belanja.map(([dari, ringkas, total, status, hari]) => ({ id: idBaru(), waktu: new Date(Date.now() - hari * HARI - 3600000).toISOString(), dari, ringkas, total: String(total), status, baris: barisBelanja(barang, ringkas, total), ...(status === 'dipesan' && { bayar: [] }) })),
    shift: { id: idBaru(), dibuka: new Date(awalHari() + lewat * 0.05).toISOString(), oleh: u.pemilik, modal_awal: '200000', tunai_masuk: '0', tunai_keluar: '0', seharusnya: '0', ditutup: null },
  };
}
function susunContoh(n: number): Ruang {
  const u = USAHA_CONTOH[n]!;
  const bisnis = susunBisnis(n + 1, u.nama, u.subkategori, u.cabang);
  const r = ruangBaru(u.pemilik, `+62812000000${n + 1}0`, null, bisnis, [...cariSub(u.subkategori)!.modul_tambahan, ...u.modul_tambahan], u.kunci);
  bisnis.alur = [...u.alur];
  if (u.area_meja) bisnis.area_meja = { [bisnis.cabang[0]!.id]: u.area_meja };
  if (u.kelompok) bisnis.kelompok_harga = u.kelompok.map((k) => ({ id: idBaru(), nama: k.nama, asal: !!k.asal }));
  bisnis.cabang.forEach((c, i) => { r.cabang[c.id] = isiContoh(u, bisnis, i, c); });
  r.pelanggan = u.pelanggan.map(([nama, nomor_wa, b, batas], i) => ({ id: idBaru(), nama, nomor_wa, terakhir: new Date(Date.now() - (i + 0.2) * HARI).toISOString(), belum_bayar: String(b), batas: batas ? String(batas) : null, kelompok: bisnis.kelompok_harga?.find((k) => u.kelompok!.find((x) => x.nama === k.nama)!.pelanggan?.includes(nama))?.id ?? null }));
  r.pemasok = [...new Set(u.belanja.map((b) => b[0]))].map((nama) => ({ id: idBaru(), nama, nomor_wa: null, catatan: '' }));
  Object.values(r.cabang).forEach((d) => d.belanja.forEach((b) => { b.pemasok_id = r.pemasok!.find((p) => p.nama === b.dari)!.id; }));
  r.karyawan = u.karyawan.map(([nama, jabatan, peran, c, aktif], i) => ({ id: idBaru(), nama, nomor_wa: `+6281300000${n}${String(i).padStart(2, '0')}`, jabatan, peran, cabang: bisnis.cabang[c]!.nama, aktif }));
  return r;
}
/** Membuka usaha contoh. Perubahan sebelumnya di browser ini tetap ada. */
export function bukaContoh(kunci: string): boolean {
  const n = USAHA_CONTOH.findIndex((u) => u.kunci === kunci);
  if (n < 0) return false;
  const s = baca();
  const id = uuid((n + 1) * 100);
  s.ruang[id] ??= susunContoh(n);
  s.aktif = id; s.peran = PEMILIK;
  return tulis(s);
}
export function ulangiContoh(): boolean {
  const s = baca();
  const n = USAHA_CONTOH.findIndex((u) => u.kunci === (s.aktif && s.ruang[s.aktif]?.contoh));
  if (n < 0) return false;
  s.ruang[s.aktif!] = susunContoh(n); s.peran = PEMILIK;
  return tulis(s);
}
