/**
 * Satu-satunya tempat menghitung harga, diskon, retur, dan modal. Kasir, papan kerja, laporan, dan
 * pratinjau di layar memakai fungsi yang sama, jadi angkanya tidak bisa beda.
 * Urutannya mengikuti docs/rancangan/kasir-dan-untung.md. Semua bilangan bulat, tidak ada float untuk uang.
 */
import { hitungLagi, jumlahTambahan } from './biaya-nota';
import { dariRibu, kaliModal, kaliRupiah, keRibu, modalIsi, ribuModal } from './hitung';
import { tambahanRamai } from './kelas';
import type { Barang, BarisNota, Belanja, Desimal, JamRamai, JenisHarga, Kerjaan, Laporan, Potongan, Rupiah, Tambahan, Transaksi } from './tipe';
import { hariIniTeks } from './waktu';

const jumlahkan = (n: number[]) => n.reduce((a, b) => a + b, 0);
/** a x b / c dibulatkan setengah naik, lewat BigInt supaya nota besar tidak kehilangan angka. */
export const kaliBagi = (a: number, b: number, c: number): number => {
  if (c <= 0) return 0;
  const [x, y] = [BigInt(a) * BigInt(b), BigInt(c)];
  return x < 0n ? -Number((-x * 2n + y) / (2n * y)) : Number((x * 2n + y) / (2n * y));
};

/* Harga dasar */
type BahanHarga = Pick<Barang, 'grosir' | 'promo' | 'harga_kelompok' | 'gratis' | 'minimum'>;
export type CaraHarga = { bertingkat: boolean; /** Kelompok pembeli, misalnya member. */ kelompok?: string | null; /** Aplikasi pesan antar. Harganya selalu dipakai walau lebih mahal. */ asal?: string | null; hariIni?: string; /** Janji yang jamnya kena tarif ramai. */ ramai?: { aturan: JamRamai[] | undefined; mulai?: string | null; tenggat?: string | null } };
export { hariIniTeks };
/** Harga dasar yang termurah, lalu ditambah tarif jam ramai kalau jamnya kena. */
export function hargaBerlaku(b: BahanHarga, s: Barang['satuan'][number], jumlah: Desimal, cara: CaraHarga): { harga: Rupiah; jenis: JenisHarga; /** Yang dibayar kalau sebagiannya gratis. */ ditagih?: Desimal } {
  const h = hargaDasar(b, s, jumlah, cara);
  const bayar = cara.ramai || (cara.asal && b.harga_kelompok?.[cara.asal]) ? null : bayarGratis(b, s, jumlah, cara.hariIni ?? hariIniTeks());
  if (bayar !== null && kaliRupiah(s.harga, dariRibu(bayar)) < kaliRupiah(h.harga, jumlah)) return { harga: s.harga, jenis: 'gratis', ditagih: dariRibu(bayar) };
  const lebih = cara.ramai ? tambahanRamai(Number(h.harga), cara.ramai.aturan, cara.ramai.mulai, cara.ramai.tenggat) : 0;
  return lebih > 0 ? { harga: String(Number(h.harga) + lebih), jenis: 'ramai' } : h;
}
/** Beli X gratis Y, dalam seperseribu satuan yang tetap dibayar. null berarti nggak ada yang gratis. Dihitung dari harga jual biasa, nggak digabung dengan harga lain. */
function bayarGratis(b: BahanHarga, s: Barang['satuan'][number], jumlah: Desimal, hari: string): number | null {
  const g = b.gratis;
  if (!g || s.faktor !== '1' || hari < g.mulai || hari > g.selesai) return null;
  if (b.minimum && keRibu(jumlah) < keRibu(b.minimum)) return null;
  const n = keRibu(jumlah), utuh = Math.floor(n / 1000), kali = g.beli + g.gratis;
  const gratis = Math.floor(utuh / kali) * g.gratis + Math.max(utuh % kali - g.beli, 0);
  return gratis > 0 ? n - gratis * 1000 : null;
}
/** Yang termurah buat pembeli. Pengecualiannya harga aplikasi, yang selalu ikut asal pesanannya. */
function hargaDasar(b: BahanHarga, s: Barang['satuan'][number], jumlah: Desimal, cara: CaraHarga): { harga: Rupiah; jenis: JenisHarga } {
  const jual = { harga: s.harga, jenis: 'jual' as JenisHarga };
  if (s.faktor !== '1') return jual;
  const dariAplikasi = cara.asal && b.harga_kelompok?.[cara.asal];
  if (dariAplikasi) return { harga: dariAplikasi, jenis: 'aplikasi' };
  const pilihan = [jual];
  if (cara.bertingkat) for (const g of b.grosir) if (keRibu(jumlah) >= keRibu(g.min)) pilihan.push({ harga: g.harga, jenis: 'grosir' });
  const kelompok = cara.kelompok && b.harga_kelompok?.[cara.kelompok];
  if (kelompok) pilihan.push({ harga: kelompok, jenis: 'kelompok' });
  const hari = cara.hariIni ?? hariIniTeks();
  if (b.promo && b.promo.mulai <= hari && hari <= b.promo.selesai) pilihan.push({ harga: b.promo.harga, jenis: 'promo' });
  return pilihan.reduce((a, x) => (Number(x.harga) < Number(a.harga) ? x : a));
}
/** Pembeli minta "beras sepuluh ribu". Uangnya pas, jumlahnya mengikuti. */
export const jumlahSenilai = (harga: Rupiah, senilai: Rupiah): Desimal => dariRibu(kaliBagi(Number(senilai), 1000, Number(harga)));

/* Potongan */
/** null berarti isiannya salah atau melewati harganya. */
export function nilaiPotongan(p: Potongan | null | undefined, dari: number): number | null {
  if (!p || p.nilai === '' || p.nilai === '0') return 0;
  if (p.jenis === 'persen') return /^\d{1,3}(\.\d{1,2})?$/.test(p.nilai) && keRibu(p.nilai) <= 100000 ? kaliBagi(dari, keRibu(p.nilai), 100000) : null;
  return /^\d{1,12}$/.test(p.nilai) && Number(p.nilai) <= dari ? Number(p.nilai) : null;
}
/** Membagi potongan sebanding nilainya. Sisa pembulatan jatuh ke pecahan terbesar, lalu ke baris paling atas. */
export function bagiRata(potong: number, bobot: number[]): number[] {
  const semua = jumlahkan(bobot);
  if (semua <= 0 || potong <= 0) return bobot.map(() => 0);
  const bagian = bobot.map((b, n) => { const x = BigInt(potong) * BigInt(b); return { n, bulat: Number(x / BigInt(semua)), sisa: x % BigInt(semua) }; });
  let kurang = potong - jumlahkan(bagian.map((b) => b.bulat));
  for (const b of [...bagian].sort((a, c) => (c.sisa > a.sisa ? 1 : c.sisa < a.sisa ? -1 : a.n - c.n))) if (kurang > 0) { b.bulat += 1; kurang -= 1; }
  return bagian.map((b) => b.bulat);
}

/* Nota */
/** Nilai sebelum diskon apa pun, memakai harga yang berlaku saat itu. */
export const nilaiAwal = (b: BarisNota): number => (b.senilai && !b.harga_awal ? Number(b.senilai) : kaliRupiah(b.harga_awal ?? b.harga, b.ditagih ?? b.jumlah));
const nilaiKotor = (b: BarisNota): number => (b.senilai ? Number(b.senilai) : kaliRupiah(b.harga, b.ditagih ?? b.jumlah));
/** Yang dikurangi dari harga normal, termasuk karena harganya ditawar. Tidak pernah minus. */
export const potonganBaris = (b: BarisNota): number => Math.max(nilaiAwal(b) - Number(b.total) - Number(b.poin ?? 0), 0);
export const tambahanBaris = (b: BarisNota): number => Math.max(Number(b.total) + Number(b.poin ?? 0) - nilaiAwal(b), 0);
export const jumlahBaris = (b: Pick<BarisNota, 'total'>[]): number => jumlahkan(b.map((x) => Number(x.total)));
/** Menghitung ulang seluruh nota dari harga dan diskonnya. Aman dipanggil berkali-kali. */
export function hitungNota(baris: BarisNota[], diskon?: Potongan | null): { baris: BarisNota[]; total: number; potongNota: number } | { salah: 'baris' | 'nota' } {
  const bersih: number[] = [];
  for (const b of baris) {
    const potong = nilaiPotongan(b.diskon, nilaiKotor(b));
    if (potong === null) return { salah: 'baris' };
    bersih.push(nilaiKotor(b) - potong);
  }
  const potongNota = nilaiPotongan(diskon, jumlahkan(bersih));
  if (potongNota === null) return { salah: 'nota' };
  const bagian = bagiRata(potongNota, bersih);
  const hasil = baris.map((b, n): BarisNota => {
    const { potong_nota: _, ...sisanya } = b;
    return { ...sisanya, ...(bagian[n]! > 0 && { potong_nota: String(bagian[n]) }), total: String(bersih[n]! - bagian[n]!) };
  });
  return { baris: hasil, total: jumlahBaris(hasil), potongNota };
}
/** Persen potongan terbesar di satu nota, dibulatkan ke atas per seratus supaya batas 10 persen tidak bocor. */
export const persenPotongan = (baris: BarisNota[]): number => Math.max(0, ...baris.map((b) => { const awal = nilaiAwal(b); return awal > 0 ? Math.ceil((potonganBaris(b) * 10000) / awal) / 100 : 0; }));
export const diubahHarganya = (b: BarisNota): boolean => b.harga_awal !== undefined && b.harga_awal !== b.harga;

/** Uang yang kembali untuk sebagian baris. Dihitung menumpuk, jadi retur sedikit-sedikit jumlahnya tetap pas. */
export function nilaiRetur(b: Pick<BarisNota, 'total' | 'jumlah' | 'kembali'>, jumlah: Desimal): number {
  const [semua, sudah] = [keRibu(b.jumlah), keRibu(b.kembali)];
  return kaliBagi(Number(b.total), sudah + keRibu(jumlah), semua) - kaliBagi(Number(b.total), sudah, semua);
}

/* Bayar */
export const bagianBayar = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>) => t.bayar ?? [{ cara: t.cara_bayar, jumlah: t.total }];
/** Uang yang lewat cara tertentu. Nota campur dihitung per bagiannya. */
export const uangLewat = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>, cara: Transaksi['cara_bayar']): number => jumlahkan(bagianBayar(t).filter((b) => b.cara === cara).map((b) => Number(b.jumlah)));
export const uangDiterima = (t: Pick<Transaksi, 'bayar' | 'cara_bayar' | 'total'>): number => Number(t.total) - uangLewat(t, 'nanti');

/* Modal */
export type RincianModal = { bahan: number; kemasan: number; upah: number; lain: number; susut: number; satuBatch: number; /** null berarti ada bahan yang modalnya belum diisi. */ total: number | null; belum: string[] };
/** HPP satu satuan dasar dari rincian, dihitung per seribu rupiah seperti di server. Bahan setengah jadi ikut dihitung sampai ke bawah. */
export function hitungHpp(b: Pick<Barang, 'id' | 'resep' | 'hpp'>, semua: Barang[], jalur: string[] = []): RincianModal {
  const belum: string[] = [];
  const bahan = jumlahkan(b.resep.map((r) => {
    const x = semua.find((y) => y.id === r.barang_id);
    const modal = x && !jalur.includes(x.id) ? modalBarang(x, semua, [...jalur, b.id]) : null;
    if (modal === null) belum.push(x?.nama ?? 'Bahan yang udah dihapus');
    return modal === null ? 0 : ribuModal(modalIsi(modal, r.jumlah));
  }));
  const biaya = (jenis: string[]) => jumlahkan((b.hpp?.biaya ?? []).filter((x) => jenis.includes(x.jenis)).map((x) => Number(x.biaya) * 1000));
  const [kemasan, upah, lain] = [biaya(['kemasan']), biaya(['upah']), biaya(['bahan', 'pihak_lain', 'lain'])];
  const susut = kaliBagi(bahan + kemasan + biaya(['bahan']), keRibu(b.hpp?.susut ?? '0'), 100000);
  const satuBatch = bahan + kemasan + upah + lain + susut;
  return { bahan: bahan / 1000, kemasan: kemasan / 1000, upah: upah / 1000, lain: lain / 1000, susut: susut / 1000, satuBatch: satuBatch / 1000, total: belum.length ? null : kaliBagi(satuBatch, 1000, keRibu(b.hpp?.hasil ?? '1') || 1000) / 1000, belum };
}
/** Modal satu satuan dasar. Yang punya rincian ikut rinciannya, kecuali stoknya sudah punya modal rata-rata sendiri. */
export function modalBarang(b: Barang, semua: Barang[], jalur: string[] = []): number | null {
  if (b.isi_paket?.length) {
    const isi = b.isi_paket.map((x) => { const y = semua.find((z) => z.id === x.barang_id); const m = y && !jalur.includes(y.id) ? modalBarang(y, semua, [...jalur, b.id]) : null; return m === null ? null : ribuModal(modalIsi(m, x.jumlah)); });
    return isi.some((x) => x === null) ? null : jumlahkan(isi as number[]) / 1000;
  }
  if (b.hpp && (b.stok === null || !Number(b.modal))) return hitungHpp(b, semua, jalur).total;
  return Number(b.modal) > 0 ? Number(b.modal) : null;
}
/** Takaran bahan untuk membuat sekian (seperseribu satuan), sudah termasuk susut dan hasil sekali bikin. */
/** Bahan yang nggak dipakai menurut catatan pembelinya, misalnya "Tanpa gula". Sama dengan server. */
const kataDari = (t: string) => t.toLowerCase().split(/[^\p{L}\p{Nd}]+/u).filter(Boolean);
export function dilewati(catatan: string | null | undefined, bahan: string): boolean {
  const kata = kataDari(catatan ?? '');
  const tanpa = kata.filter((_, n) => kata[n - 1] === 'tanpa');
  return tanpa.length > 0 && kataDari(bahan).some((x) => tanpa.includes(x));
}
export const takaran = (b: Pick<Barang, 'resep' | 'hpp' | 'bikin'>, banyak: number): { barang_id: string; perlu: number }[] => {
  const [hasil, susut] = [keRibu((b.hpp ?? b.bikin)?.hasil ?? '1') || 1000, keRibu((b.hpp ?? b.bikin)?.susut ?? '0')];
  return b.resep.map((r) => ({ barang_id: r.barang_id, perlu: Math.round(keRibu(r.jumlah) * banyak / hasil * (100000 + susut) / 100000) }));
};
/** Biaya membuat sekian. null berarti ada bahan yang modalnya belum diisi. */
export const biayaBikin = (b: Barang, banyak: number, semua: Barang[]): number | null => { const h = hitungHpp(b, semua); return h.belum.length ? null : kaliBagi(ribuModal(h.satuBatch), banyak, (keRibu(b.hpp?.hasil ?? '1') || 1000) * 1000); };
export const upahBarang = (b: Barang): number => kaliBagi(jumlahkan((b.hpp?.biaya ?? []).filter((x) => x.jenis === 'upah').map((x) => Number(x.biaya) * 1000)), 1000, keRibu(b.hpp?.hasil ?? '1') || 1000) / 1000;
/** Benar kalau `bahan` di dalam rincian atau isi paket akhirnya kembali ke barang itu sendiri. */
export function memutar(id: string, isi: string[], semua: Barang[], lewat = new Set<string>()): boolean {
  return isi.some((x) => {
    if (x === id) return true;
    if (lewat.has(x)) return false;
    lewat.add(x);
    const b = semua.find((y) => y.id === x);
    return !!b && memutar(id, [...b.resep.map((r) => r.barang_id), ...(b.isi_paket ?? []).map((r) => r.barang_id)], semua, lewat);
  });
}
/** Per sepuluh persen, jadi 566 berarti 56,6%. Dua angka ini sering tertukar, makanya selalu tampil berdua. */
export const naikDariModal = (harga: number, modal: number): number => kaliBagi(harga * 1000 - ribuModal(modal), 1000, ribuModal(modal));
export const bagianUntung = (harga: number, modal: number): number => kaliBagi(harga * 1000 - ribuModal(modal), 1000, harga * 1000);
export const hargaDariModal = (modal: number, tambah: Potongan): number => Math.max(tambah.jenis === 'persen' ? kaliBagi(ribuModal(modal), 100000 + keRibu(tambah.nilai || '0'), 100000000) : 0, Math.ceil(modal + (tambah.jenis === 'persen' ? 0 : Number(tambah.nilai || 0))));
export const untungBaris = (b: BarisNota): number | null => (b.modal ? Number(b.total) - kaliModal(b.modal, b.jumlah) : null);

/** Sisa untung di Laporan. Yang modalnya kosong tidak dianggap untung, dan upah yang sudah masuk modal tidak dipotong dua kali. */
export const untungLaporan = (l: Pick<Laporan, 'jual' | 'tanpa_modal' | 'modal' | 'pengeluaran' | 'upah_ganda' | 'susut'>): number => Number(l.jual) - Number(l.tanpa_modal) - Number(l.modal) - Number(l.pengeluaran) - Number(l.susut ?? 0) + Number(l.upah_ganda ?? 0);
/** Harga selain harga utama yang malah di bawah modalnya. Sering kejadian karena salah isi satuan. */
export function hargaRugi(modal: number | null, isi: { satuan: { nama: string; faktor: Desimal; harga: Rupiah }[]; grosir?: Rupiah[]; promo?: Rupiah | null }): string[] {
  if (!modal) return [];
  return [...new Set([
    ...isi.satuan.filter((s) => Number(s.harga) > 0 && Number(s.harga) < modalIsi(modal, s.faktor)).map((s) => `harga ${s.nama}`),
    ...([...(isi.grosir ?? []).map((h) => ['harga grosir', h] as const), ['harga promo', isi.promo] as const]).filter(([, h]) => Number(h) > 0 && Number(h) < modal).map(([n]) => n),
  ])];
}

/* Sales */
/** Selisih di atas harga toko, sesudah diskon. Yang turun harga tidak membuat hak sales jadi minus. */
export const selisihSales = (baris: BarisNota[]): number => Math.max(jumlahkan(baris.map((b) => Number(b.total) - nilaiAwal(b))), 0);
export const hakSales = (selisih: number, aturan: { cara: 'usaha' | 'sales' | 'bagi'; persen: number }): number => (aturan.cara === 'usaha' ? 0 : aturan.cara === 'sales' ? selisih : kaliBagi(selisih, aturan.persen, 100));
/** Hak yang sudah boleh dibayar: ikut uang yang benar-benar masuk dan berkurang saat barangnya balik. */
export const hakCair = (t: Pick<Transaksi, 'sales' | 'total' | 'utang' | 'baris' | 'tambahan'>): number => {
  if (!t.sales) return 0;
  const total = Number(t.total) - jumlahTambahan(t.tambahan);
  const kembali = jumlahkan(t.baris.map((b) => kaliBagi(Number(b.total), keRibu(b.kembali), keRibu(b.jumlah))));
  const [bersih, dibayar] = [total - kembali, total - kembali - Number(t.utang ?? 0)];
  return bersih <= 0 || dibayar <= 0 ? 0 : kaliBagi(Number(t.sales.hak), Math.min(dibayar, bersih), total);
};

/** Kerjaan punya aturan yang sama: total selalu jumlah barisnya ditambah biaya lain, lalu layanan, ongkir, dan pajak dengan persen waktu dicatat. */
export function hitungKerjaan(k: Pick<Kerjaan, 'barang' | 'diskon' | 'biaya_lain' | 'tambahan'>): { barang: BarisNota[]; total: string; tambahan?: Tambahan[] } | { salah: 'baris' | 'nota' } {
  const h = hitungNota(k.barang, k.diskon);
  if ('salah' in h) return h;
  const harga = h.total + Number(k.biaya_lain ?? 0), tambahan = k.tambahan && hitungLagi(k.tambahan, harga);
  return { barang: h.baris, total: String(harga + jumlahTambahan(tambahan)), ...(tambahan && { tambahan }) };
}

/* Belanja */
/** Nilai sebagian baris belanja, menumpuk seperti retur supaya datang sedikit-sedikit tetap pas. */
export const nilaiSebagian = (total: Rupiah, semua: Desimal, sampai: Desimal): number => kaliBagi(Number(total), keRibu(sampai), keRibu(semua));
export function hitungBelanja(b: Belanja): { datang: number; dibayar: number; balik: number; sisa: number } {
  if (!b.bayar) return { datang: b.status === 'diterima' ? Number(b.total) : 0, dibayar: b.status === 'diterima' ? Number(b.total) : 0, balik: 0, sisa: 0 };
  const datang = b.baris.length ? jumlahkan(b.baris.map((x) => nilaiSebagian(x.total, x.jumlah, x.datang ?? '0'))) : b.status === 'diterima' ? Number(b.total) : 0;
  const dibayar = jumlahkan(b.bayar.map((x) => Number(x.jumlah)));
  const balik = jumlahkan((b.retur ?? []).map((x) => Number(x.nilai)));
  return { datang, dibayar, balik, sisa: b.status === 'dibatalkan' ? 0 : datang - balik - dibayar };
}
