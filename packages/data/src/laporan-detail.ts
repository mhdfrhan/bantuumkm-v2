/** Isi laporan detail buat layar dan Excel. Dipakai bareng dashboard dan aplikasi, jadi kalimat dan hitungannya sama. */
import { buatExcel, type LembarExcel } from './excel';
import { angkaBiasa } from './hitung';
import { rp } from './tambahan';
import { untungLaporan as untung } from './harga';
import type { JawabanAI, JumlahLaporan, Laporan, LaporanDetail, PeriodePanjang } from './tipe';

export const PERIODE_PANJANG = [{ nilai: 'hari', teks: 'Hari ini' }, { nilai: 'minggu', teks: '7 hari' }, { nilai: 'bulan', teks: '30 hari' }, { nilai: 'kuartal', teks: '90 hari' }] as const satisfies { nilai: PeriodePanjang; teks: string }[];
export const SEBELUMNYA: Record<PeriodePanjang, string> = { hari: 'kemarin', minggu: '7 hari sebelumnya', bulan: '30 hari sebelumnya', kuartal: '90 hari sebelumnya' };
export const HARI_LAPORAN = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const TANYA_CEPAT = ['Apa yang paling laku?', 'Barang mana yang nggak laku?', 'Kapan paling ramai?', 'Minggu depan enaknya ngapain?'];
export const MAKS_TANYA = 300;
/** Yang ditulis selama nunggu jawaban AI, urut sesuai kerjanya di server. */
export const TAHAP_TANYA = ['Lagi baca laporanmu', 'Lagi nyusun jawaban', 'Agak lama, masih ditunggu'] as const;
const NAMA_CARA: Record<string, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer', nanti: 'Bayar nanti' };
export const caraLaporan = (k: string) => NAMA_CARA[k] ?? k;

/** Naik atau turun berapa persen. Kosong kalau pembandingnya nol. */
export function beda(kini: string | null, dulu: string | null): number | null {
  if (kini === null || dulu === null || Number(dulu) <= 0) return null;
  return Math.round(((Number(kini) - Number(dulu)) / Number(dulu)) * 100);
}
export const kataBeda = (n: number | null) => (n === null ? 'Belum ada pembandingnya' : n === 0 ? 'Sama' : `${n > 0 ? 'Naik' : 'Turun'} ${Math.abs(n)}%`);
export const untungBarang = (b: LaporanDetail['barang'][number]) => (b.modal === null || b.modal_kurang ? null : Number(b.total) - Number(b.modal));
export const jumlahnya = (n: string, satuan: string) => `${angkaBiasa(n)}${/^\d/.test(satuan) ? ' x' : ''} ${satuan}`;

/** Jumlah tiap jam dan tiap hari dalam seminggu. */
export function ramai(d: LaporanDetail) {
  const jam = Array.from({ length: 24 }, () => 0), hari = Array.from({ length: 8 }, () => 0);
  for (const x of d.jam) { jam[x.jam]! += x.nota; hari[x.hari]! += Number(x.jual); }
  const buka = jam.flatMap((n, j) => (n ? [j] : []));
  return { jam: buka.length ? jam.slice(buka[0], buka.at(-1)! + 1).map((nota, n) => ({ jam: buka[0]! + n, nota })) : [], hari: hari.slice(1).map((jual, n) => ({ nama: HARI_LAPORAN[n + 1]!, jual })) };
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** Titik grafik. 90 hari dijumlah per minggu supaya batangnya tetap kebaca. `jarang` mengosongkan sebagian labelnya, buat grafik yang nggak menjarangkan sendiri. */
export function titikHari(d: LaporanDetail, periode: PeriodePanjang, jarang = false) {
  const tulis = (t: string) => `${Number(t.slice(8))} ${BULAN[Number(t.slice(5, 7)) - 1]}`;
  if (periode !== 'kuartal') return d.hari.map((h, n) => { const hari = HARI_LAPORAN[new Date(`${h.tanggal}T12:00:00`).getDay() || 7]!; return { label: periode === 'minggu' ? hari.slice(0, 3) : jarang && (d.hari.length - 1 - n) % 5 ? '' : String(Number(h.tanggal.slice(8))), panjang: `${hari}, ${tulis(h.tanggal)}`, nilai: Math.max(Number(h.jual), 0) }; });
  const minggu: LaporanDetail['hari'][] = [];
  for (let n = d.hari.length; n > 0; n -= 7) minggu.unshift(d.hari.slice(Math.max(n - 7, 0), n));
  return minggu.map((m, n) => ({ label: jarang && (minggu.length - 1 - n) % 3 ? '' : tulis(m[0]!.tanggal), panjang: `${tulis(m[0]!.tanggal)} sampai ${tulis(m.at(-1)!.tanggal)}`, nilai: Math.max(m.reduce((a, h) => a + Number(h.jual), 0), 0) }));
}
export const URUT_BARANG = [{ nilai: 'laku', teks: 'Paling laku' }, { nilai: 'untung', teks: 'Untung gede' }, { nilai: 'tipis', teks: 'Untung tipis' }] as const;
export type UrutBarang = (typeof URUT_BARANG)[number]['nilai'];
/** Yang modalnya kosong nggak ikut waktu diurutkan dari untungnya. */
export function pilihBarang(d: LaporanDetail, { cari, kelompok, urut }: { cari: string; kelompok: string; urut: UrutBarang }) {
  const isi = d.barang.filter((b) => b.nama.toLowerCase().includes(cari.trim().toLowerCase()) && (!kelompok || b.kelompok === kelompok));
  if (urut === 'laku') return isi;
  const bagian = (b: LaporanDetail['barang'][number]) => untungBarang(b)! / Math.max(Number(b.total), 1);
  return isi.filter((b) => untungBarang(b) !== null && Number(b.total) > 0).sort((a, b) => (urut === 'untung' ? untungBarang(b)! - untungBarang(a)! : bagian(a) - bagian(b)));
}
/** Yang didapat waktu naik paket, ditulis di layar yang terkunci. */
export const ISI_DETAIL = ['Untung tiap barang, dari yang paling gede sampai paling tipis', 'Naik turun dibanding masa sebelumnya', 'Hari dan jam yang paling ramai', 'Barang yang ngendap dan modalnya', 'Excel rapi yang bisa difilter', 'Tanya AI, dijawab dari angka usahamu'];

/** Kesimpulan yang dihitung langsung dari angkanya, tanpa AI. */
export function simpulan(d: LaporanDetail, periode: PeriodePanjang): string[] {
  const isi: string[] = [];
  const n = beda(d.total.jual, d.sebelumnya.jual);
  if (n) isi.push(`Hasil jualan ${n > 0 ? 'naik' : 'turun'} ${Math.abs(n)}% dibanding ${SEBELUMNYA[periode]}.`);
  const atas = d.barang[0];
  if (atas && Number(d.total.jual) > 0) isi.push(`${atas.nama} paling laku, nyumbang ${Math.round((Number(atas.total) / Number(d.total.jual)) * 100)}% dari hasil jualan.`);
  const tebal = d.barang.slice(0, 20).flatMap((b) => { const u = untungBarang(b); return u === null || Number(b.total) <= 0 ? [] : [{ nama: b.nama, bagian: u / Number(b.total) }]; }).sort((a, b) => a.bagian - b.bagian);
  if (tebal.length > 2 && tebal[0]!.bagian < 0.1) isi.push(tebal[0]!.bagian < 0 ? `${tebal[0]!.nama} dijual di bawah modal. Cek lagi harganya.` : `Untung ${tebal[0]!.nama} tipis, cuma ${Math.round(tebal[0]!.bagian * 100)}%.`);
  const r = ramai(d), jam = [...r.jam].sort((a, b) => b.nota - a.nota)[0], hari = [...r.hari].sort((a, b) => b.jual - a.jual)[0]!;
  if (jam && periode !== 'hari') isi.push(`Paling ramai hari ${hari.nama} dan sekitar jam ${jam.jam}.`); else if (jam) isi.push(`Paling ramai sekitar jam ${jam.jam}.`);
  if (d.diam.length) { const nilai = d.diam.reduce((a, b) => a + Number(b.nilai ?? 0), 0); isi.push(`${d.diam.length} barang nggak laku sama sekali${nilai > 0 ? `, modal yang ngendap ${rp(nilai)}` : ''}.`); }
  return isi.slice(0, 4);
}

/* Jawaban tiruan buat mode contoh. Di server, yang menjawab AI-nya. */
const DI_LUAR = 'Aku cuma bisa bantu soal usahamu. Coba tanya barang yang laris, jam ramai, pengeluaran, atau enaknya ngapain minggu depan.';
export function jawabTiruan(d: LaporanDetail, tanya: string, periode: PeriodePanjang): Omit<JawabanAI, 'sisa'> {
  const t = tanya.toLowerCase(), b = d.barang, r = ramai(d), jam = [...r.jam].sort((x, y) => y.nota - x.nota)[0], hari = [...r.hari].sort((x, y) => y.jual - x.jual)[0]!;
  const luar = { luar: true, jawab: DI_LUAR, saran: [], fakta: [], contoh: true };
  if (!b.length) return luar;
  const laku = `${b[0]!.nama}: ${jumlahnya(b[0]!.jumlah, b[0]!.satuan)}, ${rp(Number(b[0]!.total))}`;
  if (/(nggak|gak|ga|tidak|kurang) (laku|laris)|sepi|numpuk|ngendap/.test(t)) return d.diam.length
    ? { luar: false, jawab: `${d.diam.slice(0, 3).map((x) => x.nama).join(', ')} belum laku sama sekali, padahal stoknya masih ada.`, saran: [`Taruh ${d.diam[0]!.nama} di tempat yang gampang kelihatan.`, `Jual bareng ${b[0]!.nama} biar ikut kebawa.`], fakta: d.diam.slice(0, 3).map((x) => `${x.nama}: sisa ${jumlahnya(x.jumlah, x.satuan)}`), contoh: true }
    : { luar: false, jawab: 'Semua barangmu ada yang beli. Nggak ada yang ngendap.', saran: [`Jaga stok ${b[0]!.nama} biar nggak kehabisan.`], fakta: [laku], contoh: true };
  if (/ramai|jam|kapan/.test(t) && jam) return { luar: false, jawab: `Paling ramai sekitar jam ${jam.jam}, dan hari ${hari.nama} hasilnya paling gede.`, saran: [`Siapin stok ${b[0]!.nama} sebelum jam ${jam.jam}.`], fakta: [`Jam ${jam.jam}: ${jam.nota} nota`, `Hari ${hari.nama}: ${rp(hari.jual)}`], contoh: true };
  if (/keluar|biaya|boros|hemat/.test(t)) return { luar: false, jawab: d.pengeluaran.length ? `Pengeluaran paling gede buat ${d.pengeluaran[0]!.nama}, ${rp(Number(d.pengeluaran[0]!.jumlah))}.` : 'Belum ada pengeluaran yang dicatat.', saran: ['Catat tiap pengeluaran, biar kelihatan mana yang bisa dihemat.'], fakta: d.pengeluaran.slice(0, 3).map((x) => `${x.nama}: ${rp(Number(x.jumlah))}`), contoh: true };
  if (/laku|laris|jual|barang|produk|menu|stok|untung|harga|promo|depan|ngapain|saran|rekomendasi|usaha|pelanggan/.test(t)) return { luar: false, jawab: `${b[0]!.nama} paling laku${b[1] ? `, disusul ${b[1].nama}` : ''}. ${kataBeda(beda(d.total.jual, d.sebelumnya.jual))} dibanding ${SEBELUMNYA[periode]}.`, saran: [`Tambah stok ${b[0]!.nama} dulu sebelum yang lain.`, ...(b[1] ? [`Coba tawarin ${b[1].nama} ke yang beli ${b[0]!.nama}.`] : [])], fakta: [laku, `Hasil jualan: ${rp(Number(d.total.jual))}`], contoh: true };
  return luar;
}

/* Excel */
export function excelLaporan(d: LaporanDetail, { usaha, tempat, periode }: { usaha: string; tempat: string; periode: PeriodePanjang }): Uint8Array {
  const adaModal = d.total.modal !== null;
  const waktu = PERIODE_PANJANG.find((p) => p.nilai === periode)!.teks, ket = `${usaha}, ${tempat}. ${waktu}, sampai ${d.hari.at(-1)?.tanggal.split('-').reverse().join('/') ?? ''}.`;
  const rasio = (a: number, b: number) => (b > 0 ? a / b : null);
  const banding = (nama: string, ambil: (j: JumlahLaporan) => number | null) => { const [a, b] = [ambil(d.total), ambil(d.sebelumnya)]; return [nama, a, b, a === null || b === null ? null : a - b, a === null || b === null || b <= 0 ? null : (a - b) / b]; };
  const uang = (k: 'jual' | 'modal' | 'pengeluaran' | 'tanpa_modal' | 'sisa') => (j: JumlahLaporan) => (j[k] === null ? null : Number(j[k]));
  const lembar: LembarExcel[] = [
    {
      nama: 'Ringkasan', judul: 'Laporan usaha', ket, catatan: [...simpulan(d, periode), 'Ini perkiraan dari yang kamu catat, bukan buat lapor pajak.'],
      kolom: [{ judul: 'Yang dihitung', jenis: 'teks', lebar: 34 }, { judul: 'Sekarang', jenis: 'rupiah' }, { judul: 'Sebelumnya', jenis: 'rupiah' }, { judul: 'Bedanya', jenis: 'rupiah' }, { judul: 'Naik turun', jenis: 'persen', lebar: 14 }],
      baris: [banding('Hasil jualan', uang('jual')), ...(adaModal ? [banding('Modal barang yang terjual', uang('modal')), ...(Number(d.total.tanpa_modal) ? [banding('Jualan yang modalnya kosong', uang('tanpa_modal'))] : [])] : []), banding('Pengeluaran', uang('pengeluaran')), ...(adaModal ? [banding('Sisa buat kamu', uang('sisa'))] : []), banding('Rata-rata tiap nota', (j) => (j.nota ? Math.round(Number(j.jual) / j.nota) : null))],
      grafik: [...(d.hari.length > 1 ? [{ judul: 'Hasil jualan tiap hari', lembar: 'Per hari', label: 0, nilai: 1 }] : []), ...(d.barang.length ? [{ judul: 'Barang paling laku', lembar: 'Barang', label: 0, nilai: 4, mendatar: true, paling: 10 }] : [])],
    },
    {
      nama: 'Per hari', judul: 'Jualan tiap hari', ket, kolom: [{ judul: 'Tanggal', jenis: 'tanggal', lebar: 24 }, { judul: 'Hasil jualan', jenis: 'rupiah', batang: true, jumlah: true }, { judul: 'Nota', jenis: 'angka', lebar: 12, jumlah: true }, ...(adaModal ? [{ judul: 'Modal', jenis: 'rupiah', jumlah: true } as const] : []), { judul: 'Pengeluaran', jenis: 'rupiah', jumlah: true }],
      baris: d.hari.map((h) => [h.tanggal, Number(h.jual), h.nota, ...(adaModal ? [Number(h.modal)] : []), Number(h.pengeluaran)]),
    },
    {
      nama: 'Barang', judul: 'Jualan tiap barang', ket, catatan: d.barang_lebih ? ['Yang ditulis cuma 500 barang teratas.'] : [], kolom: [{ judul: 'Barang', jenis: 'teks', lebar: 34 }, { judul: 'Kelompok', jenis: 'teks', lebar: 20 }, { judul: 'Satuan', jenis: 'teks', lebar: 14 }, { judul: 'Terjual', jenis: 'angka', lebar: 13 }, { judul: 'Hasil jualan', jenis: 'rupiah', batang: true, jumlah: true }, { judul: 'Bagian', jenis: 'persen', lebar: 12 }, ...(adaModal ? [{ judul: 'Modal', jenis: 'rupiah', jumlah: true } as const, { judul: 'Untung', jenis: 'rupiah', batang: true, jumlah: true } as const, { judul: 'Untung per jualan', jenis: 'persen', lebar: 18 } as const] : [])],
      baris: d.barang.map((b) => { const u = untungBarang(b); return [b.nama, b.kelompok, b.satuan, Number(b.jumlah), Number(b.total), rasio(Number(b.total), Number(d.total.jual)), ...(adaModal ? [b.modal_kurang ? null : Number(b.modal), u, u === null ? null : rasio(u, Number(b.total))] : [])]; }),
    },
    { nama: 'Jam ramai', judul: 'Jam ramai', ket, kolom: [{ judul: 'Hari', jenis: 'teks', lebar: 16 }, { judul: 'Jam', jenis: 'angka', lebar: 12 }, { judul: 'Nota', jenis: 'angka', batang: true, jumlah: true, lebar: 16 }, { judul: 'Hasil jualan', jenis: 'rupiah', batang: true, jumlah: true }], baris: d.jam.map((x) => [HARI_LAPORAN[x.hari]!, x.jam, x.nota, Number(x.jual)]) },
    { nama: 'Cara bayar', judul: 'Dibayar pakai apa', ket, kolom: [{ judul: 'Cara bayar', jenis: 'teks' }, { judul: 'Berapa kali', jenis: 'angka', jumlah: true }, { judul: 'Jumlah', jenis: 'rupiah', batang: true, jumlah: true }], baris: d.cara.map((x) => [caraLaporan(x.nama), x.banyak, Number(x.jumlah)]) },
    { nama: 'Pengeluaran', judul: 'Pengeluaran tiap kelompok', ket, kolom: [{ judul: 'Kelompok', jenis: 'teks' }, { judul: 'Berapa kali', jenis: 'angka', jumlah: true }, { judul: 'Jumlah', jenis: 'rupiah', batang: true, jumlah: true }], baris: d.pengeluaran.map((x) => [x.nama, x.banyak, Number(x.jumlah)]) },
    { nama: 'Nggak laku', judul: 'Barang yang nggak laku', ket: `${ket} Stoknya masih ada tapi belum kejual.`, kolom: [{ judul: 'Barang', jenis: 'teks', lebar: 34 }, { judul: 'Satuan', jenis: 'teks', lebar: 14 }, { judul: 'Sisa stok', jenis: 'angka' }, ...(adaModal ? [{ judul: 'Modal yang ngendap', jenis: 'rupiah', batang: true, jumlah: true, lebar: 24 } as const] : [])], baris: d.diam.map((x) => [x.nama, x.satuan, Number(x.jumlah), ...(adaModal ? [x.nilai === null ? null : Number(x.nilai)] : [])]) },
    ...(d.pelanggan ? [{ nama: 'Pelanggan', judul: 'Pelanggan paling sering belanja', ket, kolom: [{ judul: 'Nama', jenis: 'teks', lebar: 30 }, { judul: 'Nota', jenis: 'angka', jumlah: true }, { judul: 'Belanjanya', jenis: 'rupiah', batang: true, jumlah: true }], baris: d.pelanggan.map((x) => [x.nama, x.banyak, Number(x.jumlah)]) } satisfies LembarExcel] : []),
  ];
  return buatExcel(lembar.filter((l, n) => n === 0 || l.baris.length > 0));
}
export const excelAbsensi = (usaha: string, bulan: string, isi: { nama: string; jabatan: string; cabang: string; hadir: number; telat: number; izin: number; bolong: number; menit: number }[]) => buatExcel([{
  nama: 'Absensi', judul: 'Rekap absensi', ket: `${usaha}, ${bulan}`,
  kolom: [{ judul: 'Nama', jenis: 'teks', lebar: 30 }, { judul: 'Jabatan', jenis: 'teks', lebar: 22 }, { judul: 'Cabang', jenis: 'teks', lebar: 22 }, { judul: 'Masuk', jenis: 'angka', lebar: 12, jumlah: true }, { judul: 'Telat', jenis: 'angka', lebar: 12, jumlah: true }, { judul: 'Izin atau sakit', jenis: 'angka', lebar: 18, jumlah: true }, { judul: 'Bolong', jenis: 'angka', lebar: 12, jumlah: true }, { judul: 'Jam kerja', jenis: 'angka', lebar: 18, batang: true, jumlah: true }],
  baris: isi.map((r) => [r.nama, r.jabatan, r.cabang, r.hadir, r.telat, r.izin, r.bolong, Math.round((r.menit / 60) * 10) / 10]),
  grafik: isi.length > 1 ? [{ judul: 'Jam kerja tiap orang', lembar: 'Absensi', label: 0, nilai: 7, mendatar: true, paling: 15 }] : [],
}]);
/** Isi berkas CSV laporan biasa, sama di dashboard dan aplikasi. */
/** Layanan, ongkir, pajak, dan pembulatan. Pajaknya titipan, jadi nggak ikut hasil jualan. */
export const tambahanLaporan = (l: Pick<Laporan, 'tambahan'>): [string, string][] => (l.tambahan ?? []).map((x) => [x.jenis === 'pajak' ? `${x.nama}, titipan` : x.nama, x.jumlah]);
export const tabelLaporan = (l: Laporan): string[][] => [['Hasil jualan', l.jual], ...(l.modal === null ? [] : [['Modalnya belum diisi', l.tanpa_modal], ['Modal barang', l.modal], ['Barang rusak atau hilang', l.susut ?? '0'], ['Upah yang udah masuk modal', l.upah_ganda ?? '0'], ['Perkiraan untung', String(untung(l))]]), ['Pengeluaran', l.pengeluaran], ['Diskon yang dikasih', l.diskon], ...tambahanLaporan(l), ['Uang masuk', l.uang_masuk], ['Uang keluar', l.uang_keluar], [], ['Cabang', 'Jualan', 'Pengeluaran'], ...l.cabang.map((c) => [c.nama, c.jual, c.pengeluaran]), [], ['Karyawan', 'Nota', 'Jualan', 'Diskon'], ...l.karyawan.map((k) => [k.nama, String(k.nota), k.jual, k.diskon]), ...(l.sales.length ? [[], ['Sales', 'Selisih harga', 'Haknya', 'Nunggu dibayar'], ...l.sales.map((s) => [s.nama, s.selisih, s.cair, s.nunggu])] : []), [], ['Terlaris', 'Jumlah', 'Satuan', 'Total'], ...l.terlaris.map((t) => [t.nama, t.jumlah, t.satuan, t.total])];
