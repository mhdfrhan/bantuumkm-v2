/**
 * Pengganti server selama tampilan dibuat. Semua halaman hanya mengenal antarmuka `Layanan`,
 * jadi nanti cukup diganti `layananServer`. Semua yang ditambah, diubah, dan dihapus tersimpan di browser
 * pemakainya lewat simpanan.ts. Kata sandi tidak pernah disimpan.
 * Izin tetap diperiksa di tiap fungsi supaya keadaan "tanpa izin" ikut teruji, tapi penjaga aslinya adalah server.
 */
import { buatTokoContoh } from './layanan-contoh-toko';
import { daftarHari, jamDitawarkan, jamSah, penuh, type Rentang } from './booking';
import { alurBaru, alurBulanan, alurCabang, alurKasir, alurSemuaCabang, alurSub, berpaket, bolehBelakangan, cariAlur, modulAlur, rapikanAlur, syaratAlur, tahapKerja, tertahan, tetangga } from './alur';
import type { BelumNotif, LihatNotif } from './notifikasi';
import type { Notifikasi } from './tipe';
import { notifikasiContoh } from './notifikasi-contoh';
import { ambilBatch, batchnya, layakJual, lewatTanggal, ubahBatch } from './batch';
import { jawabCerita } from './cerita';
import { USAHA_CONTOH } from './contoh';
import { DAFTAR_CONTOH } from './daftar-contoh';
import { HIAS_POLOS, rapikanHias } from './nota';
import { bulanGaji, hariSebulan, hitungGaji, namaBulan } from './gaji';
import { cukupHari, HARI_LIHAT, KIRIM_BAWAAN, lebihnya, saranBeli, type Laju } from './rencana-beli';
import { bagiRata, bagianBayar, type CaraHarga, diubahHarganya, hakCair, hakSales, hargaBerlaku, hitungBelanja, hitungHpp, hitungKerjaan, hitungNota, jumlahBaris, jumlahSenilai, dilewati, kaliBagi, memutar, modalBarang, nilaiAwal, nilaiRetur, nilaiSebagian, potonganBaris, persenPotongan, selisihSales, uangDiterima, uangLewat, untungBaris, takaran, upahBarang } from './harga';
import { hitungKomisi, MAKS_ATURAN, periksaAturan, perSepuluhRibu, type BarisKomisi } from './komisi';
import { gantiOngkir, hargaKerja, hitungLagi, hitungTambahan, barisBulat, jumlahTambahan, periksaBiaya, salahOngkir, selisihBulat, tambahanKerja, tambahanRetur, tanpaPajak, TANPA_ATURAN } from './biaya-nota';
import { periksaPoin, POIN_AWAL, poinDapat, salahPoin, sisaPoin } from './poin';
import { angkaBenar, dariRibu, emailBenar, idBaru, jumlahBenar, kaliModal, kaliRupiah, keRibu, lebihNol, modalBenar, PALING_TINGKAT, periksaSandi, rapikanWa, ratakanModal, ringkasBaris, statusBayar, urutTingkat } from './hitung';
import { batasDiskon, bolehMemberi, IZIN_KHUSUS, PEMILIK, peranAwal, pilihanHak, rapikanHak } from './peran';
import { cariKhas, daftarWadah, ISIAN_ALUR, khas, PESANAN_APP, rapikanApp } from './khas';
import { bacaTiruan, KOSONG_AI, MAKS_TULISAN } from './isi-ai';
import { jawabTiruan, MAKS_TANYA } from './laporan-detail';
import { AREA_MEJA, areaCabang, areaDari, nomorDari, nomorMeja, periksaArea, semuaMeja } from './meja';
import { jamBeririsan, JATAH, jatahKelas, paketHangus, pesertaKelas, SAMPAI, sesiBerikut } from './kelas';
import { alurModul, cariModul, cariPola, cariSub, modulAktif, peta, semuaSub } from './peta';
import { bagianJaminan, hitungWadah, isiTerkunci, sisaBaris, sisaDiambil, sisaDiLuar, sisaTerpakai } from './sebagian';
import { hariIniTeks, hariMinggu, pukul, sehari, tanggalKe } from './waktu';
import { awalHari, baca, type Buangan, bukaContoh, cabangKosong, hapusSemua, HARI, type IsiCabang, KUNCI, type Ruang, ruangBaru, sekarang, type Simpanan, susunBisnis, tulis, ulangiContoh } from './simpanan';
import { alatNggakCocok, cariAlat, cariSet, pecahAlat } from './alat';
import { ISI_ALAT } from './alat-isi';
import { alasanBisa, BANK, bisaMintaBalik, lagiJalan, rekeningSiap, salahCair, TANPA_CERITA } from './uang-balik';
import { geserBulan } from './admin-tambahan';
import { KATA_PIN, pinGampang, hitungTelat, keWaktu, lupaPulang, tanggalDi } from './absensi';
import { jatahPaket, kelebihan, KHUSUS, sisaNilai, tawarkanKhusus, tawarkanPaket, terkunci } from './langganan';
import { bacaKabar, bolehPindah, JAM_BERLAKU, kodeHidup, ongkosBayar, type KabarBayar } from './pembayaran';
import { bahanBelum, bulanDepan, judulTagihan, periksaBahan, periksaHitungan, rapikanBahan, tagihPada } from './titip';
import { KELOMPOK_BANTUAN, PENGATURAN } from './pengaturan';
import { bisaDitambah, cocokBuat, katalogTambahan, masihJalan, tawarkan } from './tambahan';
import type { Bawaan, Bulanan, KirimBulanan, Tambahan, TambahanLaporan, HasilPutus, UangBalikKu, KeadaanBooking, BookingCabang, KabarBooking, PesananMeja, KodeMeja, OrangGaji, SlipGaji, SaranBeli, GerakKomisi, IsiAturanKomisi, KerjaanKomisi, OrangKomisi, GerakPoin, LaporanDetail, PeriodePanjang, Absen, Bantuan, Pembayaran, UntukBayar, PaketKu, PesananAlat, PratinjauJenis, MintaTambahan, TambahanKu, Kelas, Barang, BarisNota, Batch, Belanja, BiayaRutin, Bisnis, Cabang, CaraBayar, Galat, Hasil, JenisSampah, Karyawan, Kerjaan, KirimBarang, KirimRetur, Layanan, Pelanggan, Pemasok, Pengeluaran, PeranUsaha, Periode, Pindahan, PilihBarang, Potongan, Permintaan, Shift, Tahanan, Transaksi, NotaPublik, JenisDokumen, Dokumen, DokumenPublik } from './tipe';
import type { AturSesi } from './tipe-admin';
import { LANGKAH_ATUR, langkahPelanggan, langkahTim, sesiBaru, sesiKini, tiketSesudah } from './atur-usaha';

/** Pura-pura menunggu server, supaya keadaan memuat di web ikut teruji. Aplikasi HP mematikannya karena datanya memang ada di HP itu. */
let kaliTunggu = 1;
const tunggu = (lama = 260) => new Promise((r) => setTimeout(r, lama * kaliTunggu));
const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data: structuredClone(data) });
type Gagal = { ok: false; galat: Galat };
const gagal = (kode: string, pesan: string, isian: Record<string, string> = {}): Gagal => ({ ok: false, galat: { kode, pesan, isian, request_id: idBaru() } });
const TIDAK_ADA = () => gagal('tidak_ada', 'Datanya nggak ketemu. Coba muat ulang.');
/** Alasan khusus dari pemeriksaan izin terakhir, supaya pesannya nggak menyalahkan peran. */
let sebabTolak: [string, string] | null = null;
const TANPA_IZIN = () => (sebabTolak ? gagal(...sebabTolak) : gagal('tidak_diizinkan', 'Bagian ini bukan buat peranmu. Minta izin ke pemilik usaha, ya.'));
const BELUM_BUKA = () => gagal('shift_tutup', 'Kasirnya belum dibuka. Buka dulu di menu Kas, ya.');
const isianSalah = (isian: Record<string, string>) => gagal('isian_salah', 'Ada isian yang perlu dibetulin.', isian);
const adaSalah = (isian: Record<string, string>) => Object.keys(isian).length > 0;
const halaman = <T,>(isi: T[]) => ok({ isi, berikutnya: null });
const rapi = (t: string | null | undefined, maks: number) => (t ?? '').trim().slice(0, maks);
/** Menyimpan perubahan. Browser bisa menolak kalau penyimpanannya penuh, dan itu harus terlihat. */
const simpan = <T,>(s: Simpanan, data: T): Hasil<T> => (samakanKomisi(s.aktif ? s.ruang[s.aktif] : undefined), samakanPoin(s.aktif ? s.ruang[s.aktif] : undefined), tulis(s) ? ok(data) : gagal('penuh', 'Penyimpanan browsermu penuh, jadi yang barusan belum kesimpan.'));

const TOLERANSI_AWAL = 10;
/* Membaca dengan izin */
type Izin = { s: Simpanan; r: Ruang; bisnis: Bisnis; peran: PeranUsaha; hak: string; /** null berarti boleh semua cabang. */ tugas: string | null; d: IsiCabang };
/** Karyawan cuma bekerja di cabang tempat dia ditugaskan. Pemilik bebas di semua cabang. */
const orangnya = (r: Ruang, peran: PeranUsaha, id?: string) => (peran.id === PEMILIK ? undefined : r.karyawan.find((k) => k.id === id && k.peran === peran.id && k.aktif) ?? r.karyawan.find((k) => k.peran === peran.id && k.aktif));
function cabangTugas(r: Ruang, peran: PeranUsaha, id?: string): string | null {
  const orang = orangnya(r, peran, id);
  return (orang && r.sesi.bisnis.flatMap((b) => b.cabang).find((c) => c.nama === orang.cabang)?.id) ?? null;
}
/** Yang nyala tapi nggak kebuka di paketnya dianggap mati. Catatannya tetap ada. */
/** Pesanan toko online butuh papan Pesanan, jadi papannya ikut nyala. Tetap ada sesudah fiturnya habis selama masih ada yang belum beres, sama dengan server. */
const papanToko = (r: Ruang) => {
  if (!r.tambahan.includes('toko_online') || !['retail', 'fnb', 'production'].includes(r.sesi.bisnis[0]!.pola)) return [];
  const jalan = Object.values(r.cabang).flatMap((d) => d.kerjaan).filter((k) => !k.dibatalkan && k.tahap !== alurModul(r.sesi.bisnis[0]!.pola, 'pesanan')?.at(-1)).map((k) => k.id);
  return r.tambahanku?.punya.some((p) => p.kunci === 'storefront' && masihJalan(p)) || r.toko?.pesanan.some((p) => p.order_id && jalan.includes(p.order_id)) ? ['pesanan', 'kirim'] : [];
};
const aktifDi = (r: Ruang) => { const b = r.sesi.bisnis[0]!; return new Set([...modulAktif({ pola: b.pola, modul_tambahan: [] }, [...r.tambahan.filter((m) => !terkunci(r.sesi.langganan.paket, m, b.subkategori)), ...modulDariAlur(r), ...papanToko(r)]), ...(adaSisaKomisi(r) ? ['komisi'] : [])]); };
/* Komisi. Dihitung ulang dari keadaan notanya, lalu yang ditulis cuma selisihnya, sama dengan server. */
const komisiNyala = (r: Ruang) => r.tambahan.includes('komisi') && !terkunci(r.sesi.langganan.paket, 'komisi', r.sesi.bisnis[0]!.subkategori);
const sisaKomisi = (r: Ruang, cabang: string, orang: string) => jumlahkan((r.komisi?.catatan ?? []).filter((x) => x.cabang_id === cabang && x.karyawan_id === orang).map((x) => x.jumlah));
/** Yang fiturnya udah mati tetap bisa dibuka selama masih ada yang belum dibayar. */
function adaSisaKomisi(r: Ruang) {
  const sisa = new Map<string, number>();
  for (const x of r.komisi?.catatan ?? []) sisa.set(`${x.cabang_id}|${x.karyawan_id}`, (sisa.get(`${x.cabang_id}|${x.karyawan_id}`) ?? 0) + x.jumlah);
  return [...sisa.values()].some((n) => n !== 0);
}
type SumberKomisi = NonNullable<Ruang['komisi']>['sumber'][string];
const aturanWaktu = (r: Ruang, dari: 'kerjaan' | 'jualan', waktu: string) => r.komisi!.aturan.filter((a) => a.dari === dari && a.mulai <= waktu && (!a.tutup || a.tutup > waktu));
const orangSumber = (x: SumberKomisi) => x.bagi ?? (x.karyawan_id ? [{ karyawan_id: x.karyawan_id, persen: 100 }] : []);
/** Kosong berarti belum lunas, belum beres, atau semuanya udah dibalikin. */
function barisKomisi(r: Ruang, id: string, x: SumberKomisi): BarisKomisi[] {
  const d = r.cabang[x.cabang_id];
  if (!x.kerja) { const t = d?.transaksi.find((y) => y.id === id); return !t || Number(t.utang ?? 0) > 0 ? [] : t.baris.map((b) => ({ barang_id: b.barang_id, jumlah: keRibu(b.jumlah) - keRibu(b.kembali), dibayar: Number(b.total) - Math.floor((Number(b.total) * keRibu(b.kembali)) / Math.max(keRibu(b.jumlah), 1)) })); }
  const k = d?.kerjaan.find((y) => y.id === id);
  if (!k || !beresKomisi(r, k) || Number(k.dibayar) < Number(k.total)) return [];
  return k.barang.length ? k.barang.map((b) => ({ barang_id: b.barang_id, jumlah: keRibu(b.jumlah), dibayar: Number(b.total) })) : [{ barang_id: null, jumlah: 1000, dibayar: hargaKerja(k) }];
}
const beresKomisi = (r: Ruang, k: Kerjaan) => !k.dibatalkan && k.tahap === alurModul(r.sesi.bisnis[0]!.pola, k.modul)?.at(-1);
function samakanKomisi(r: Ruang | undefined) {
  if (!r || (!r.komisi && !komisiNyala(r))) return;
  const m = (r.komisi ??= { sejak: null, aturan: [], nama: {}, sumber: {}, catatan: [], cek: {} });
  m.sejak = komisiNyala(r) ? m.sejak ?? sekarang() : null;
  for (const o of r.karyawan) m.nama[o.id] = o.nama;
  const siapa = (nama: string | null | undefined) => r.karyawan.find((o) => o.nama === nama)?.id ?? null;
  for (const [cabang_id, d] of Object.entries(r.cabang)) {
    for (const t of d.transaksi) {
      const orang = t.jenis === 'jual' && !t.kerjaan_id && !m.sumber[t.id] && m.sejak && t.waktu >= m.sejak ? siapa(t.sales?.nama ?? t.oleh) : null;
      if (orang && aturanWaktu(r, 'jualan', t.waktu).length) m.sumber[t.id] = { cabang_id, kerja: false, karyawan_id: orang, waktu: t.waktu, bagi: null, versi: 1 };
    }
    for (const k of d.kerjaan) {
      /* Tiket dapur dari kasir udah punya nota, dan produksi buat stok nggak ada uangnya. */
      if (k.modul === 'produksi' || !beresKomisi(r, k) || (k.modul === 'dapur' && d.transaksi.some((t) => t.nomor === k.nomor && !t.kerjaan_id))) continue;
      const waktu = k.jejak?.[k.tahap] ?? sekarang();
      if (!m.sumber[k.id] && m.sejak && waktu >= m.sejak && aturanWaktu(r, 'kerjaan', waktu).length) m.sumber[k.id] = { cabang_id, kerja: true, karyawan_id: siapa(k.petugas), waktu, bagi: null, versi: 1 };
      const x = m.sumber[k.id];
      if (x && !x.bagi && siapa(k.petugas) !== x.karyawan_id && (siapa(k.petugas) || !k.petugas)) { x.karyawan_id = siapa(k.petugas); x.versi += 1; }
    }
  }
  const sudah = new Map<string, number>();
  for (const c of m.catatan) if (c.sumber) sudah.set(`${c.sumber}|${c.karyawan_id}`, (sudah.get(`${c.sumber}|${c.karyawan_id}`) ?? 0) + c.jumlah);
  for (const [id, x] of Object.entries(m.sumber)) {
    const [aturan, baris, hak] = [aturanWaktu(r, x.kerja ? 'kerjaan' : 'jualan', x.waktu), barisKomisi(r, id, x), orangSumber(x)];
    const semua = new Set([...hak.map((o) => o.karyawan_id), ...[...sudah.keys()].flatMap((k) => (k.startsWith(`${id}|`) ? [k.slice(id.length + 1)] : []))]);
    for (const karyawan_id of semua) {
      const beda = hitungKomisi(aturan, karyawan_id, hak.find((o) => o.karyawan_id === karyawan_id)?.persen ?? 0, baris) - (sudah.get(`${id}|${karyawan_id}`) ?? 0);
      if (beda) m.catatan.push({ id: idBaru(), waktu: sekarang(), cabang_id: x.cabang_id, karyawan_id, jenis: beda > 0 ? 'dapat' : 'tarik', jumlah: beda, sumber: id, pengeluaran: null });
    }
  }
}
/** Data kerjaan yang komisinya bisa dibagi. */
function kerjaKomisi(i: Izin, cabangId: string, id: string): { x: SumberKomisi; isi: KerjaanKomisi } | null {
  const [x, k] = [i.r.komisi?.sumber[id], i.d.kerjaan.find((y) => y.id === id)];
  if (!x?.kerja || x.cabang_id !== cabangId || !k) return null;
  const [aturan, baris] = [aturanWaktu(i.r, 'kerjaan', x.waktu), barisKomisi(i.r, id, x)];
  return { x, isi: { id, nomor: k.nomor, judul: k.judul, total: k.total, versi: x.versi, orang: orangSumber(x).map((o) => ({ ...o, nama: i.r.komisi!.nama[o.karyawan_id] ?? '', jumlah: String(hitungKomisi(aturan, o.karyawan_id, o.persen, baris)) })) } };
}
function daftarKomisi(i: Izin, cabangId: string): OrangKomisi[] {
  const nama = i.bisnis.cabang.find((c) => c.id === cabangId)!.nama;
  const aku = orangnya(i.r, i.peran, i.s.orang)?.id;
  const kerja = new Set(i.r.karyawan.filter((o) => o.aktif && o.cabang === nama).map((o) => o.id));
  const punya = new Set((i.r.komisi?.catatan ?? []).filter((x) => x.cabang_id === cabangId).map((x) => x.karyawan_id));
  return [...new Set([...kerja, ...punya])].flatMap((id): OrangKomisi[] => {
    const sisa = sisaKomisi(i.r, cabangId, id);
    if ((!kerja.has(id) && !sisa) || (i.hak === 'sendiri' && id !== aku)) return [];
    const cek = i.r.komisi?.cek[`${cabangId}|${id}`];
    return [{ id, nama: i.r.karyawan.find((o) => o.id === id)?.nama ?? i.r.komisi?.nama[id] ?? 'Karyawan', sisa: String(sisa), kerja: kerja.has(id), aku: id === aku, dicek: cek ? { waktu: cek.waktu, oleh: cek.oleh, cocok: cek.sisa === sisa } : null, dibayar: i.r.komisi?.catatan.findLast((x) => x.cabang_id === cabangId && x.karyawan_id === id && x.jenis === 'bayar')?.waktu ?? null }];
  }).sort((a, b) => Number(b.sisa) - Number(a.sisa) || a.nama.localeCompare(b.nama));
}
const KOMISI_BERUBAH = () => gagal('sudah_lewat', 'Komisinya barusan berubah. Cek lagi angkanya, ya.');
const BUKAN_KOMISIMU = () => gagal('tidak_diizinkan', 'Ada bagianmu di sini, jadi cuma pemilik yang bisa ngaturnya.');
/** Fitur yang dibutuhkan alur yang dipakai. Kerjaan dengan alur lama ikut dihitung, supaya tetap bisa diberesin sesudah alurnya diganti. */
function modulDariAlur(r: Ruang): string[] {
  const b = r.sesi.bisnis[0]!;
  const lama = new Set(Object.values(r.cabang).flatMap((d) => d.kerjaan.flatMap((k) => (k.alur && !k.dibatalkan && k.tahap !== alurModul(b.pola, k.modul)?.at(-1) ? [k.alur] : []))));
  return modulAlur([...alurSemuaCabang(b), ...[...lama].flatMap((k) => cariAlur(k) ?? [])]);
}
const perluPaket = (i: Pick<Izin, 'r' | 'bisnis'>, kunci: string): Gagal | null => { const f = terkunci(i.r.sesi.langganan.paket, kunci, i.bisnis.subkategori); return f && gagal('perlu_paket', `${f.nama} ada di paket ${f.paket}. Naik paket dulu buat pakai ini.`, { paket: f.paket }); };
/** Usaha dan cabang harus milik sesi ini, modulnya harus menyala, lalu perannya harus boleh. */
function izin(modul: string, menulis: boolean, { bisnisId, cabangId }: { bisnisId?: string; cabangId?: string | null }): Izin | null {
  sebabTolak = null;
  const s = baca();
  const r = s.aktif ? s.ruang[s.aktif] : undefined;
  const bisnis = r?.sesi.bisnis.find((b) => (bisnisId ? b.id === bisnisId : b.cabang.some((c) => c.id === cabangId)));
  if (!r || !bisnis || (cabangId && !bisnis.cabang.some((c) => c.id === cabangId))) return null;
  const peran = r.daftarPeran.find((p) => p.id === s.peran);
  const hak = peran?.hak[modul];
  if (!peran || !hak || (menulis && hak === 'lihat')) return null;
  const tugas = s.bantuan ? null : cabangTugas(r, peran, s.orang);
  if (tugas && cabangId && cabangId !== tugas) return null;
  if (menulis && r.tutup && !s.bantuan) { sebabTolak = ['lagi_ditutup', 'Usahamu lagi ditutup, jadi catatannya cuma bisa dilihat dan diunduh. Berubah pikiran? Batalin di Akunku.']; return null; }
  if (menulis && modul !== 'fitur' && !s.bantuan && r.sesi.langganan.status === 'baca_saja') { sebabTolak = ['masa_habis', 'Masa paketmu habis, jadi catatannya cuma bisa dilihat dan diunduh. Perpanjang dulu buat nyatet lagi.']; return null; }
  if (menulis && cabangId && modul !== 'cabang' && bisnis.cabang.find((c) => c.id === cabangId)!.istirahat) { sebabTolak = ['cabang_istirahat', 'Cabang ini lagi diistirahatin. Buka lagi dulu di menu Cabang.']; return null; }
  return { s, r, bisnis, peran, hak, tugas, d: (r.cabang[cabangId ?? tugas ?? bisnis.cabang[0]!.id] ??= cabangKosong()) };
}
/** Mencatat pesanan makan. Pelayan nggak pegang kasir, tapi haknya di Dapur boleh mencatat. */
function izinCatat(cabangId: string): Izin | null {
  const i = izin('kasir', true, { cabangId });
  if (i) return i;
  const d = izin('dapur', true, { cabangId });
  return d && d.bisnis.pola === 'fnb' && d.hak !== 'sendiri' ? d : null;
}
/** Nama orang yang sedang dilihat perannya, dipakai untuk membatasi catatan "sendiri". */
const pelaku = ({ r, peran, s }: Pick<Izin, 'r' | 'peran'> & { s?: Simpanan }) => s?.bantuan || orangnya(r, peran, s?.orang)?.nama || r.sesi.pengguna.nama;
/** Jejak tindakan yang mengubah uang, harga, stok, atau akses. Hanya ditambah, tidak pernah diubah. */
const catat = (i: Izin, teks: string) => { i.r.aktivitas = [{ id: idBaru(), waktu: sekarang(), oleh: pelaku(i), teks: rapi(teks, 200) }, ...(i.r.aktivitas ?? [])].slice(0, 300); };
const pemilikAja = (i: Izin | null): i is Izin => !!i && i.peran.id === PEMILIK;

/* Hitungan */
const jumlahkan = (n: number[]) => n.reduce((a, b) => a + b, 0);
const LAMA: Record<Periode, number> = { hari: 1, minggu: 7, bulan: 30 };
const TIGA_JAM = 3 * 3600000;
const dalam = (w: string, awal: number, akhir: number) => { const t = +new Date(w); return t >= awal && t < akhir; };
/** Uang yang benar-benar diterima. Yang bayar nanti baru dihitung saat dilunasi. */
const uangMasuk = (d: IsiCabang, awal: number, akhir: number) => jumlahkan(d.transaksi.filter((t) => t.jenis !== 'titipan' && dalam(t.waktu, awal, akhir)).map(uangDiterima));
/** Sebelum data contoh dibuat, angkanya dari riwayat karangan. Sesudahnya dari transaksi yang dicatat. */
function perHari(d: IsiCabang, mundur: number) {
  const hari = awalHari() - mundur * HARI;
  return hari >= d.mulai ? uangMasuk(d, hari, hari + HARI) : d.riwayat[Math.round((d.mulai - hari) / HARI) - 1] ?? 0;
}
const rentang = (d: IsiCabang, dari: number, lama: number) => jumlahkan(Array.from({ length: lama }, (_, n) => perHari(d, dari + n)));
function hitungShift(d: IsiCabang): Shift | null {
  const s = d.shift;
  if (!s || s.ditutup) return s;
  const tunai = d.transaksi.filter((t) => t.waktu >= s.dibuka).map((t) => uangLewat(t, 'tunai'));
  /* Uang balik dari pemasok dicatat minus di belanjanya, tapi di laci itu uang masuk. */
  const pemasok = d.belanja.flatMap((b) => b.bayar ?? []).filter((b) => b.cara === 'tunai' && b.waktu >= s.dibuka).map((b) => Number(b.jumlah));
  const masuk = jumlahkan(tunai.filter((n) => n > 0)) - jumlahkan(pemasok.filter((n) => n < 0));
  const keluar = -jumlahkan(tunai.filter((n) => n < 0)) + jumlahkan(d.pengeluaran.filter((p) => !p.dibatalkan && (p.cara ?? 'tunai') === 'tunai' && p.waktu >= s.dibuka).map((p) => Number(p.jumlah)))
    + jumlahkan(pemasok.filter((n) => n > 0));
  const laci = (d.laci ?? []).filter((x) => x.waktu >= s.dibuka);
  const pindah = jumlahkan(laci.map((x) => (x.jenis === 'setor' ? 1 : -1) * Number(x.jumlah)));
  return { ...s, laci, tunai_masuk: String(masuk), tunai_keluar: String(keluar), seharusnya: String(Number(s.modal_awal) + masuk - keluar + pindah) };
}
/** Sisa bayar pesanan satu pelanggan di semua cabang. Pesanan dapur yang sudah punya nota dihitung dari notanya. */
const sisaPesanan = (r: Izin['r'], p: Pelanggan) => jumlahkan(Object.values(r.cabang).flatMap((d) => d.kerjaan.filter((k) => !k.dibatalkan && k.pelanggan?.toLowerCase() === p.nama.toLowerCase() && !(k.modul === 'dapur' && d.transaksi.some((t) => t.nomor === k.nomor))).map((k) => Math.max(Number(k.total) - Number(k.dibayar), 0))));
/** Satu nomor seri cuma bisa keluar sekali di seluruh cabang, kecuali notanya sudah dikembalikan. */
const pisahSeri = (n: string | undefined) => (n ?? '').split(/[,;\s]+/).map((x) => x.toUpperCase()).filter(Boolean);
const seriTerjual = (i: Izin, n: string | undefined): string | null => {
  const minta = pisahSeri(n);
  if (new Set(minta).size !== minta.length) return minta.find((x, y) => minta.indexOf(x) !== y)!;
  const keluar = new Set(Object.values(i.r.cabang).flatMap((d) => d.transaksi.filter((t) => t.jenis === 'jual' && t.status !== 'dikembalikan').flatMap((t) => pisahSeri(t.rincian.seri))));
  return minta.find((x) => keluar.has(x)) ?? null;
};
const kasirBuka = (d: IsiCabang) => !!d.shift && !d.shift.ditutup;
const nomorBaru = (d: IsiCabang, awalan: string) => `${awalan}${String(++d.urut).padStart(3, '0')}`;

/* Barang di dalam nota */
type CaraSusun = Pick<CaraHarga, 'kelompok' | 'asal' | 'ramai'>;
/** Kelompok dari pelanggannya, asal dari aplikasi pesan antar. Keduanya harus terdaftar di usaha ini. */
function caraSusun(i: Izin, pelanggan: Pelanggan | undefined, asal?: string | null): CaraSusun {
  const ada = (id: string | null | undefined, dari: boolean) => i.bisnis.kelompok_harga?.find((k) => k.id === id && k.asal === dari)?.id ?? null;
  return { kelompok: ada(pelanggan?.kelompok, false), asal: ada(asal, true) };
}
const cariPelanggan = (i: Izin, nama: string | null | undefined, id?: string | null) => i.r.pelanggan.find((x) => (id ? x.id === id : !!nama && x.nama.toLowerCase() === nama.toLowerCase()));
/** Satu-satunya yang membuat baris nota. Harga dan modalnya dari daftar barang, bukan dari layar. */
function susunBaris(d: IsiCabang, aktif: Set<string>, isi: PilihBarang[], cara: CaraSusun = {}): { baris: BarisNota[] } | Gagal {
  const hasil: BarisNota[] = [];
  for (const x of isi) {
    const b = d.barang.find((y) => y.id === x.barang_id && !y.arsip);
    const s = b?.satuan.find((y) => y.id === x.satuan_id);
    if (!b || !s || (!x.senilai && !lebihNol(x.jumlah))) return gagal('isian_salah', 'Ada barang yang belum benar.');
    if (aktif.has('kedaluwarsa') && layakJual(b) === 0 && (b.stok === null || keRibu(b.stok) > 0)) return gagal('kedaluwarsa', `${b.nama} udah lewat tanggalnya, jangan dijual ya.`);
    if (x.senilai && (!angkaBenar(x.senilai) || Number(x.senilai) === 0)) return gagal('isian_salah', 'Isi uangnya pakai angka.');
    if (x.harga && (!angkaBenar(x.harga) || Number(x.harga) === 0)) return gagal('isian_salah', 'Isi harganya pakai angka.');
    const toko = hargaBerlaku(b, s, x.senilai ? '0' : x.jumlah, { bertingkat: aktif.has('harga_bertingkat'), ...cara });
    const ditawar = !!x.harga && x.harga !== toko.harga;
    const alasan = rapi(x.alasan, 160);
    if (ditawar && !alasan) return gagal('perlu_alasan', `Tulis dulu kenapa harga ${b.nama} beda.`, { alasan: 'Tulis alasannya.' });
    const harga = ditawar ? String(Number(x.harga)) : toko.harga;
    const jumlah = x.senilai ? jumlahSenilai(harga, x.senilai) : dariRibu(keRibu(x.jumlah));
    if (keRibu(jumlah) <= 0) return gagal('isian_salah', `Uangnya kurang buat beli ${b.nama}.`);
    const kurang = !x.senilai && !!b.minimum && s.faktor === '1' && keRibu(jumlah) < keRibu(b.minimum);
    const gratis = !ditawar && toko.ditagih;
    const catatan = rapi(x.catatan, 80);
    const modal = modalBarang(b, d.barang);
    const upah = upahBarang(b);
    hasil.push({
      ...(kurang && { ditagih: b.minimum! }), ...(gratis && { ditagih: gratis }), ...(catatan && { catatan }), ...(ditawar && { harga_awal: toko.harga }), ...(toko.jenis !== 'jual' && { jenis_harga: toko.jenis }), ...(x.senilai && { senilai: String(Number(x.senilai)) }),
      ...(x.diskon && x.diskon.nilai !== '' && Number(x.diskon.nilai) !== 0 && { diskon: { jenis: x.diskon.jenis, nilai: x.diskon.nilai } }), ...(alasan && { alasan }), ...(b.hpp && { versi_hpp: b.hpp.versi }), ...(upah && { upah: String(Math.round(upah * keRibu(s.faktor) / 1000)) }),
      barang_id: b.id, nama: b.nama, jumlah, satuan: s.nama, faktor: s.faktor, harga, total: '0', kembali: '0', modal: modal ? String(Math.round(modal * keRibu(s.faktor) / 1000)) : null,
    });
  }
  const h = hitungNota(hasil);
  return 'salah' in h ? gagal('diskon_lewat', 'Diskonnya nggak boleh lebih dari harganya.', { diskon: 'Kelewat besar.' }) : { baris: h.baris };
}
/** null berarti boleh langsung. Pesannya sengaja tidak menyebut modal, supaya modalnya tidak tertebak. */
function periksaHarga(i: Izin, baris: BarisNota[]): 'dilarang' | 'perlu_izin' | null {
  if (i.peran.id === PEMILIK) return null;
  if (baris.some(diubahHarganya) && !i.peran.khusus.includes('harga')) return 'dilarang';
  if (persenPotongan(baris) > batasDiskon(i.peran)) return 'perlu_izin';
  return baris.some((b) => Number(b.total) < nilaiAwal(b) && (untungBaris(b) ?? 0) < 0) ? 'perlu_izin' : null;
}
const PERLU_IZIN = () => gagal('perlu_persetujuan', 'Harga ini perlu persetujuan. Tulis alasannya, nanti atasanmu yang cek.', { alasan: 'Tulis alasannya.' });
const HARGA_DILARANG = () => gagal('tidak_diizinkan', 'Peranmu belum boleh ganti harga. Minta izin ke pemilik, ya.');
const DISKON_LEWAT = () => gagal('diskon_lewat', 'Diskonnya nggak boleh lebih dari totalnya.', { diskon: 'Kelewat besar.' });
const rapikanPotongan = (p: Potongan | null | undefined): Potongan | null => (p && p.nilai !== '' && Number(p.nilai) !== 0 ? { jenis: p.jenis === 'persen' ? 'persen' : 'rupiah', nilai: p.nilai } : null);
const dasar = (b: Pick<BarisNota, 'jumlah' | 'faktor'>) => Math.round(keRibu(b.jumlah) * keRibu(b.faktor) / 1000);
/** Yang berkurang saat dijual: stok barangnya sendiri, atau bahan di resepnya. */
function kebutuhan(d: IsiCabang, aktif: Set<string>, baris: BarisNota[], cumaBahan = false) {
  const pakai = new Map<Barang, number>();
  /** Paket memakai isinya, menu memakai resepnya, dan bahan setengah jadi tanpa stok turun ke bahannya lagi. */
  const ambil = (b: Barang | undefined, n: number, jalur: string[], catatan: string | null | undefined, bahanSaja = false) => {
    if (!b || n <= 0 || jalur.includes(b.id)) return;
    const lagi = [...jalur, b.id];
    if (b.isi_paket?.length) { b.isi_paket.forEach((r) => ambil(d.barang.find((y) => y.id === r.barang_id), Math.round(keRibu(r.jumlah) * n / 1000), lagi, catatan)); return; }
    if (!bahanSaja && b.stok !== null) { pakai.set(b, (pakai.get(b) ?? 0) + n); return; }
    if (!aktif.has('resep')) return;
    takaran(b, n).forEach((r) => { const bahan = d.barang.find((y) => y.id === r.barang_id); if (bahan && !dilewati(catatan, bahan.nama)) ambil(bahan, r.perlu, lagi, catatan); });
  };
  for (const x of baris) ambil(d.barang.find((y) => y.id === x.barang_id), dasar(x), [], x.catatan, cumaBahan);
  return pakai;
}
/** Isi paket dan resep bisa berubah sesudah dijual, jadi tiap baris nota mencatat barang yang benar-benar keluar. */
const catatKeluar = (d: IsiCabang, aktif: Set<string>, baris: BarisNota[]) => baris.forEach((b) => { b.keluar = [...kebutuhan(d, aktif, [b])].map(([x, n]) => ({ barang_id: x.id, jumlah: dariRibu(n) })); });
/** Yang balik dihitung menumpuk, jadi retur sedikit-sedikit tetap pas. Nota lama tanpa catatan ikut isi sekarang. */
function yangBalik(d: IsiCabang, aktif: Set<string>, ambil: { b: BarisNota; j: string }[]) {
  if (!ambil.some(({ b }) => b.keluar)) return kebutuhan(d, aktif, ambil.map(({ b, j }) => ({ ...b, jumlah: j })));
  const balik = new Map<Barang, number>();
  for (const { b, j } of ambil) for (const x of b.keluar ?? []) { const y = d.barang.find((z) => z.id === x.barang_id); if (y && y.stok !== null) balik.set(y, (balik.get(y) ?? 0) + nilaiRetur({ total: String(keRibu(x.jumlah)), jumlah: b.jumlah, kembali: b.kembali }, j)); }
  return balik;
}
/** Setiap stok yang berubah lewat sini, jadi riwayatnya selalu cocok dengan sisanya. */
function gerakkan(i: Izin, b: Barang, n: number, sebab: string, rujukan: string | null = null, nilai: number | null = null, batch?: Batch[]) {
  if (n === 0 || b.stok === null) return;
  const gerak = ubahBatch(b, n, batch?.length ? batch : undefined);
  if (n < 0 && rujukan && gerak.length) ((i.d.batch_keluar ??= {})[rujukan] ??= []).push(...gerak.map((x) => ({ ...x, barang_id: b.id })));
  b.stok = dariRibu(keRibu(b.stok) + n);
  i.d.mutasi = [{ id: idBaru(), waktu: sekarang(), barang_id: b.id, nama: b.nama, satuan: b.satuan_dasar, jumlah: dariRibu(n), sisa: b.stok, sebab: rapi(sebab, 160), oleh: pelaku(i), rujukan, nilai: nilai === null ? null : String(nilai) }, ...(i.d.mutasi ?? [])].slice(0, 400);
}
/** Yang keluar buat dijual atau dipakai cuma dari tanggal yang masih layak. `semua` dipakai waktu balikin ke pemasok. */
function kurangiStok(i: Izin, pakai: Map<Barang, number>, sebab: string, rujukan: string | null = null, semua = false): Gagal | null {
  const layak = !semua && aktifDi(i.r).has('kedaluwarsa');
  for (const [b, n] of pakai) {
    if (keRibu(b.stok!) < n) return gagal('stok_kurang', `Stok ${b.nama} tinggal ${b.stok!.replace('.', ',')} ${b.satuan_dasar}.`);
    if (layak && layakJual(b)! < n) return gagal('kedaluwarsa', `${b.nama} yang masih layak tinggal ${dariRibu(layakJual(b)!).replace('.', ',')} ${b.satuan_dasar}. Sisanya udah lewat tanggal.`);
  }
  pakai.forEach((n, b) => gerakkan(i, b, -n, sebab, rujukan, null, ambilBatch(b, n, { layak })));
  return null;
}
/** Barang yang balik masuk lagi ke tanggal asalnya, bukan ke tanggal lain yang lebih panjang. */
function batchAsal(i: Izin, b: Barang, n: number, rujukan: string | null): Batch[] | undefined {
  const keluar = (rujukan && i.d.batch_keluar?.[rujukan]?.filter((x) => x.barang_id === b.id && keRibu(x.jumlah) > 0)) || [];
  const ambil = ambilBatch({ ...b, batch: keluar.map(({ barang_id: _, ...x }) => x) }, n);
  if (jumlahkan(ambil.map((x) => keRibu(x.jumlah))) !== n) return undefined;
  for (const x of ambil) { const y = keluar.find((z) => z.id === x.id && keRibu(z.jumlah) >= keRibu(x.jumlah)) ?? keluar.find((z) => z.id === x.id); if (y) y.jumlah = dariRibu(Math.max(keRibu(y.jumlah) - keRibu(x.jumlah), 0)); }
  return ambil;
}
/** Barang yang hilang atau rusak tetap ada modalnya. Dicatat supaya untung di laporan nggak kelihatan lebih besar. */
const catatSusut = (i: Izin, nilai: number) => { if (nilai) (i.d.susut ??= []).push({ waktu: sekarang(), nilai: String(nilai) }); };
const modalSekian = (i: Izin, b: Barang, ribu: number) => kaliModal(modalBarang(b, i.d.barang) ?? 0, dariRibu(ribu));
/** Bahan yang terlanjur dimasak atau dipasang tidak bisa balik ke rak. Modalnya dicatat hilang, stoknya dibiarkan. */
const susutkan = (i: Izin, pakai: Map<Barang, number>) => catatSusut(i, jumlahkan([...pakai].map(([b, n]) => modalSekian(i, b, n))));
/** Uang tunai yang keluar tidak mungkin lebih dari isi laci. Kalau dibiarkan, tutup kasirnya pasti selisih. */
function laciKurang(i: Izin, keluar: number): Gagal | null {
  const s = hitungShift(i.d);
  if (!s || s.ditutup || keluar <= Number(s.seharusnya)) return null;
  return gagal('laci_kurang', `Uang di laci tinggal Rp${Math.max(Number(s.seharusnya), 0).toLocaleString('id-ID')}. Pilih cara lain, atau tambah dulu uang lacinya.`);
}
const balikinStok = (i: Izin, pakai: Map<Barang, number>, sebab: string, rujukan: string | null = null) => pakai.forEach((n, b) => gerakkan(i, b, n, sebab, rujukan, null, batchAsal(i, b, n, rujukan)));
/** Barang datang: stok bertambah dan modalnya dirata-ratakan. */
function masukStok(i: Izin, b: Barang, n: number, biaya: number, sebab: string, rujukan: string | null = null, batch?: Batch[]) {
  const lama = Math.max(keRibu(b.stok ?? '0'), 0);
  if (n > 0 && biaya > 0) b.modal = String(ratakanModal(b.modal ?? 0, lama, biaya, n));
  b.stok ??= '0';
  gerakkan(i, b, n, sebab, rujukan, biaya, batch);
}
const tanpaModal = <T extends { baris?: BarisNota[]; barang?: BarisNota[] }>(x: T): T => ({ ...x, ...(x.baris && { baris: x.baris.map(({ modal: _, upah: _u, ...b }) => b) }), ...(x.barang && { barang: x.barang.map(({ modal: _, upah: _u, ...b }) => b) }) });
function transaksiBaru(i: Izin, isi: Pick<Transaksi, 'ringkas' | 'total' | 'cara_bayar'> & Partial<Transaksi>, awalan = 'A'): Transaksi {
  const t: Transaksi = { id: idBaru(), nomor: nomorBaru(i.d, awalan), waktu: sekarang(), oleh: pelaku(i), jenis: 'jual', baris: [], rincian: {}, pelanggan: null, kerjaan_id: null, asal: null, catatan: null, status: 'selesai', ...isi };
  i.d.transaksi.unshift(t);
  return t;
}
/** Hanya kolom milik fitur yang menyala. Nilai di luar itu dibuang. */
const rapikanRincian = (aktif: Set<string>, di: 'kasir' | 'papan', isi: Record<string, string> = {}, sub = '') => Object.fromEntries([...[...khas(sub).isian, ...Object.values(ISIAN_ALUR)].flatMap((x): [string, string][] => { const n = x.kunci === PESANAN_APP ? rapikanApp(rapi(isi[x.kunci], 160)) : rapi(isi[x.kunci], 160); return n ? [[x.kunci, n]] : []; }), ...peta.modul.flatMap((m): [string, string][] => { const n = rapi(isi[m.kunci], 160); return m.isian?.di.includes(di) && aktif.has(m.kunci) && n ? [[m.kunci, n]] : []; })]);

/** Pesanan aplikasi yang sama jangan sampai dimasak atau dikirim dua kali. Nomornya bisa dipakai lagi di hari lain. */
function sudahDicatat(i: Izin, rincian: Record<string, string>, asal: string | null | undefined, kecuali?: string): Gagal | null {
  const polos = (x: string | undefined) => x?.replace(/[-./_]/g, '');
  const n = rincian[PESANAN_APP];
  const sama = n && i.d.kerjaan.find((x) => x.id !== kecuali && polos(x.rincian[PESANAN_APP]) === polos(n) && !x.dibatalkan && (!asal || !x.asal_harga || x.asal_harga === asal) && (x.tahap !== alurModul(i.bisnis.pola, x.modul)?.at(-1) || Date.now() - +new Date(x.dibuat ?? 0) < 86400000));
  return sama ? isianSalah({ [`rincian.${PESANAN_APP}`]: `Pesanan ${n} udah dicatat di nomor ${sama.nomor}.` }) : null;
}

/* Papan kerja */
/** Tahap yang menggerakkan stok. Sewa tidak ada di sini karena barangnya cuma keluar sementara. */
const STOK_KELUAR: Record<string, string[]> = { servis: ['Perbaiki'], pesanan: ['Alokasikan stok', 'Dikemas', 'Proses'], pekerjaan: ['Kerjakan'], jadwal: ['Selesai'], proyek: ['Kerjakan'], produksi: ['Keluarkan bahan'] };
const STOK_MASUK = 'Masukkan stok jadi';
const HARUS_LUNAS: Record<string, string> = { work: 'Serahkan', fnb: 'Tutup pesanan', wholesale: 'Lunas', digital: 'Proses' };
/** Kelas berjadwal di cabang yang sedang dibuka. */
const kelasDi = (i: Izin) => (i.bisnis.kelas ?? []).filter((x) => i.r.cabang[x.cabang_id] === i.d);
/** Orang, ruangan, atau barang yang sama tidak bisa dipakai dua kali di jam yang sama. */
function bentrok(i: Izin, modul: string, k: Pick<Kerjaan, 'mulai' | 'tenggat' | 'petugas' | 'rincian' | 'barang' | 'kelas_id' | 'alur'>, kecuali?: string): Record<string, string> {
  if (!k.mulai || !k.tenggat || k.kelas_id) return {};
  const akhir = alurModul(i.bisnis.pola, modul)!.at(-1);
  /* Barang sewa yang belum balik atau masih dirawat tetap dihitung keluar sampai sekarang. */
  const sampai = (x: Kerjaan) => (modul === 'sewa' && ['Dipakai', 'Dikembalikan', 'Periksa'].includes(x.tahap) && x.tenggat! < sekarang() ? sekarang() : x.tenggat!);
  /* Yang diambil lebih awal dari janjinya sudah kehitung keluar sejak sekarang, bukan sejak jam janjinya. */
  const sejak = (x: Kerjaan) => (modul === 'sewa' && ['Dipakai', 'Dikembalikan', 'Periksa'].includes(x.tahap) && x.mulai! > sekarang() ? sekarang() : x.mulai!);
  const jeda = modul === 'jadwal' ? (i.bisnis.jeda ?? 0) * 60000 : 0;
  const geser = (w: string, n: number) => new Date(+new Date(w) + n).toISOString();
  const lain = i.d.kerjaan.filter((x) => x.modul === modul && !x.kelas_id && x.id !== kecuali && !x.dibatalkan && x.tahap !== akhir && x.mulai && x.tenggat && sejak(x) < geser(k.tenggat!, jeda) && geser(sampai(x), jeda) > k.mulai!);
  if (modul === 'jadwal') {
    const jam = i.r.karyawan.find((x) => x.nama === k.petugas)?.jam;
    const [awalnya, akhirnya] = [new Date(k.mulai), new Date(k.tenggat)];
    if (jam && (!jam.hari.includes(hariMinggu(awalnya)) || pukul(awalnya) < jam.mulai || pukul(akhirnya) > jam.selesai || !sehari(awalnya, akhirnya))) return { petugas: jam.hari.includes(hariMinggu(awalnya)) ? `${k.petugas} kerjanya jam ${jam.mulai} sampai ${jam.selesai}.` : `${k.petugas} libur di hari itu.` };
    if (k.petugas && lain.some((x) => x.petugas === k.petugas)) return { petugas: `${k.petugas} udah ada jadwal di jam itu.` };
    const kelas = k.petugas && sehari(awalnya, akhirnya) && kelasDi(i).find((x) => x.pengajar === k.petugas && x.hari.includes(hariMinggu(awalnya)) && jamBeririsan(x, { mulai: pukul(awalnya), selesai: pukul(akhirnya) }));
    if (kelas) return { petugas: `${k.petugas} ngajar ${kelas.nama} jam ${kelas.mulai} sampai ${kelas.selesai}.` };
    const ruang = k.rincian.ruangan?.toLowerCase();
    if (ruang && lain.some((x) => x.rincian.ruangan?.toLowerCase() === ruang)) return { 'rincian.ruangan': 'Udah dipakai orang lain di jam itu.' };
  }
  if (modul === 'sewa' && k.petugas && cariAlur(k.alur)?.sopir && lain.some((x) => x.petugas === k.petugas && cariAlur(x.alur)?.sopir)) return { petugas: `${k.petugas} udah nyopir di waktu itu.` };
  if (modul === 'sewa') for (const b of k.barang) {
    const punya = keRibu(i.d.barang.find((x) => x.id === b.barang_id)?.stok ?? '1');
    const keluar = jumlahkan(lain.flatMap((x) => { const sisa = sisaTerpakai(x); return x.barang.map((y, n) => (y.barang_id === b.barang_id ? dasar({ jumlah: dariRibu(sisa[n]!), faktor: y.faktor }) : 0)); }));
    if (keluar + dasar(b) > punya) return { barang: `${b.nama} lagi disewa di tanggal itu. Sisa ${dariRibu(Math.max(punya - keluar, 0)).replace('.', ',')}.` };
  }
  return {};
}
/** Diskon lewat batas tetap bisa dicatat, tapi uangnya ditahan sampai atasannya setuju. */
function izinHarga<T extends { barang: BarisNota[]; total: string }>(i: Izin, isi: T, alasan: string | undefined, lama?: Kerjaan): Gagal | { isi: T & { izin_harga: Kerjaan['izin_harga'] } } {
  const batas = periksaHarga(i, isi.barang);
  if (!batas) return { isi: { ...isi, izin_harga: null } };
  if (batas === 'dilarang') return HARGA_DILARANG();
  /* Yang sudah disetujui tidak perlu ditanya lagi selama potongannya tidak bertambah. */
  if (lama?.izin_harga && lama.izin_harga.status !== 'ditolak' && persenPotongan(isi.barang) <= persenPotongan(lama.barang)) return { isi: { ...isi, izin_harga: lama.izin_harga } };
  if (!rapi(alasan, 200)) return PERLU_IZIN();
  return { isi: { ...isi, izin_harga: { status: 'menunggu', oleh: pelaku(i), alasan: rapi(alasan, 200), penyetuju: null } } };
}
function periksaKerjaan(i: Izin, modul: string, k: Parameters<Layanan['tambahKerjaan']>[2], lama?: Kerjaan) {
  const aktif = aktifDi(i.r);
  const isian: Record<string, string> = {};
  const waktu = (w: string | null | undefined) => (w && !Number.isNaN(+new Date(w)) ? new Date(w).toISOString() : null);
  const kelasId = k.kelas_id !== undefined ? k.kelas_id : lama?.kelas_id ?? null;
  const kelas = kelasId ? kelasDi(i).find((x) => x.id === kelasId) : undefined;
  if (kelasId && !kelas) return isianSalah({ kelas_id: 'Kelasnya udah nggak ada.' });
  /* Peserta kelas ikut jadwal kelasnya, jadi jamnya tidak diisi sendiri. */
  const sesi = kelas ? (lama?.kelas_id === kelas.id && lama.mulai ? { mulai: lama.mulai, tenggat: lama.tenggat } : sesiBerikut(kelas)) : null;
  const mulai = kelas ? sesi?.mulai ?? null : waktu(k.mulai);
  const tenggat = kelas ? sesi?.tenggat ?? null : waktu(k.tenggat);
  const pilihan = lama ? { ok: true as const, alur: cariAlur(lama.alur) } : (k as { dari_toko?: true }).dari_toko ? { ok: true as const, alur: cariAlur(k.alur) } : alurBaru(i.bisnis, cabangnya(i), modul, { alur: k.alur, kelas_id: kelasId, rincian: k.rincian });
  if (!pilihan.ok) return isianSalah({ alur: 'Cara ini nggak dipakai di cabangmu.' });
  const alur = pilihan.alur;
  /* Yang udah kejual tetap dilayani, yang baru butuh fitur tambahannya. */
  if (alur && !lama) { const g = perluTambahan(i, alur); if (g) return g; }
  const beku = !!lama && isiTerkunci(lama);
  /* Harga yang sudah disepakati tidak ikut berubah cuma karena jamnya digeser tanpa hitung ulang. */
  const hargaTetap = !!lama && !!k.total && Number(k.total) === hargaKerja(lama) && JSON.stringify((k.barang ?? []).map((x) => [x.barang_id, x.jumlah])) === JSON.stringify(lama.barang.map((x) => [x.barang_id, x.jumlah]));
  const ramai = modul === 'jadwal' && !kelas && !alur?.paket ? { aturan: i.bisnis.jam_ramai, ...(hargaTetap ? { mulai: lama!.mulai, tenggat: lama!.tenggat } : { mulai, tenggat }) } : undefined;
  const disusun = beku ? { baris: lama!.barang } : susunBaris(i.d, aktif, k.barang ?? [], { ...caraSusun(i, cariPelanggan(i, k.pelanggan)), ramai });
  if ('ok' in disusun) return disusun;
  const barang = disusun.baris;
  const judul = rapi(k.judul, 120) || (kelas ? kelas.nama : ringkasBaris(barang));
  if (!judul) isian.judul = 'Tulis dulu apa yang dikerjain.';
  if (!k.pelanggan.trim() && modul !== 'produksi') isian.pelanggan = 'Punya siapa?';
  if (modul === 'produksi' && !barang.length) isian.barang = 'Pilih dulu yang mau dibikin.';
  if (modul === 'sewa' && !barang.length) isian.barang = 'Pilih dulu yang disewa.';
  if (((modul === 'jadwal' && !alur?.paket) || modul === 'sewa') && !mulai) isian.mulai = 'Pilih tanggal dan jamnya.';
  if (modul === 'sewa' && !tenggat) isian.tenggat = 'Kapan baliknya?';
  if (mulai && tenggat && tenggat <= mulai) isian.tenggat = 'Harus setelah mulainya.';
  /* Kalau ada barangnya, total mengikuti barangnya. Lebihnya jadi biaya lain, kurangnya dihitung sebagai diskon. */
  const adaBarang = barang.length > 0 && modul !== 'produksi';
  const isiTotal = k.total || (adaBarang ? '' : '0');
  if (isiTotal && !angkaBenar(isiTotal)) isian.total = 'Isi angka aja.';
  const lepas = hitungNota(barang, null);
  const penuh = 'salah' in lepas ? 0 : lepas.total;
  let diskon = k.diskon === undefined ? lama?.diskon ?? null : rapikanPotongan(k.diskon);
  let biayaLain = 0;
  if (adaBarang && isiTotal && !isian.total && !(k.diskon === undefined && Number(isiTotal) === penuh)) {
    const nota = hitungNota(barang, diskon);
    const beda = Number(isiTotal) - ('salah' in nota ? penuh : nota.total);
    if (beda > 0) biayaLain = beda;
    else if (beda < 0) diskon = Number(isiTotal) < penuh ? { jenis: 'rupiah', nilai: String(penuh - Number(isiTotal)) } : null;
  }
  const ongkirLama = jumlahTambahan(lama?.tambahan, 'ongkir'), ongkirSalah = salahOngkir(k.ongkir, i.bisnis.biaya?.ongkir, ongkirLama);
  if (ongkirSalah) isian.ongkir = ongkirSalah;
  /* Persennya ikut waktu kerjaannya dicatat, jadi ganti aturan nggak mengubah tagihan yang udah ada. */
  const dasarnya = lama ? lama.tambahan ?? [] : tambahanKerja(i.bisnis.biaya, modul);
  const kena = k.ongkir === undefined || ongkirSalah || modul === 'produksi' ? dasarnya : gantiOngkir(dasarnya, Number(k.ongkir || 0));
  const tetap = adaBarang || isian.total ? [] : hitungLagi(kena, Number(isiTotal));
  const jadi = adaBarang ? hitungKerjaan({ barang, diskon, biaya_lain: String(biayaLain), tambahan: kena }) : { barang, total: isian.total ? isiTotal : String(Number(isiTotal) + jumlahTambahan(tetap)), tambahan: tetap };
  if ('salah' in jadi) return DISKON_LEWAT();
  const total = jadi.total;
  const petugas = kelas ? kelas.pengajar : k.petugas && i.r.karyawan.some((x) => x.nama === k.petugas && x.aktif) ? k.petugas : null;
  const isi = { ...(alur && { alur: alur.kunci }), judul, pelanggan: rapi(k.pelanggan, 80) || null, barang: jadi.barang, diskon: adaBarang ? diskon : null, biaya_lain: String(biayaLain), tambahan: jadi.tambahan, mulai, tenggat, petugas, total, ...(kelas && { kelas_id: kelas.id }), rincian: rapikanRincian(aktif, 'papan', k.rincian, i.bisnis.subkategori), termin: (k.termin ?? lama?.termin ?? []).filter((x) => x.nama.trim() && Number(x.jumlah) > 0).map((x) => ({ nama: rapi(x.nama, 60), jumlah: x.jumlah })) };
  if (isi.termin.length && (isi.termin.some((x) => !angkaBenar(x.jumlah)) || jumlahkan(isi.termin.map((x) => Number(x.jumlah))) !== Number(total))) isian.termin = 'Jumlah semua tahapnya harus sama dengan biayanya.';
  for (const [m, n] of Object.entries(isi.rincian)) if (['angka', 'uang'].includes(cariKhas(i.bisnis.subkategori, m)?.jenis ?? cariModul(m)?.isian?.jenis ?? '') && !jumlahBenar(n)) isian[`rincian.${m}`] = 'Isi pakai angka.';
  for (const [m, pesan] of Object.entries(alur?.wajib ?? {})) if (m === 'petugas' ? !petugas : !isi.rincian[m]) isian[m === 'petugas' ? m : `rincian.${m}`] = pesan;
  if (alur?.kapan && !(alur.kapan.kolom === 'mulai' ? mulai : tenggat)) isian[alur.kapan.kolom] = 'Pilih tanggalnya dulu.';
  if (kelas || alur?.paket) {
    const jatah = isi.rincian[JATAH] ?? (kelas ? '1' : '');
    if (!/^\d{1,3}$/.test(jatah) || Number(jatah) < 1) isian[`rincian.${JATAH}`] = 'Isi jumlah pertemuannya, misalnya 8.';
    else if (Number(jatah) < (lama?.hadir?.length ?? 0)) isian[`rincian.${JATAH}`] = `Udah hadir ${lama!.hadir!.length} kali.`;
    const sampai = isi.rincian[SAMPAI];
    if (alur?.paket && sampai !== lama?.rincian[SAMPAI] && (!TANGGAL.test(sampai ?? '') || sampai! < sekarangLokal())) isian[`rincian.${SAMPAI}`] = 'Pilih tanggal yang belum lewat.';
    /* Nambah jatah sesudah dibayar sama aja ngasih gratis, jadi cuma atasan yang boleh. */
    if (lama && Number(lama.dibayar) > 0 && i.hak !== 'kelola') for (const m of [JATAH, SAMPAI]) if (isi.rincian[m] !== lama.rincian[m]) isian[`rincian.${m}`] = 'Udah dibayar. Minta manajer atau pemilik yang ganti.';
  }
  if (kelas) {
    const peserta = pesertaKelas(i.d.kerjaan, kelas.id).filter((x) => x.id !== lama?.id);
    if (peserta.some((x) => x.pelanggan?.toLowerCase() === isi.pelanggan?.toLowerCase())) isian.pelanggan = `${isi.pelanggan} udah ada di kelas ini.`;
    /* Kursi dihitung ulang di sini, jadi dua orang yang berebut kursi terakhir cuma satu yang dapat. */
    else if (peserta.length >= kelas.kapasitas) isian.kelas_id = `${kelas.nama} udah penuh, ${peserta.length} dari ${kelas.kapasitas} kursi.`;
  }
  const kembaran = isi.rincian[PESANAN_APP] !== lama?.rincian[PESANAN_APP] && sudahDicatat(i, isi.rincian, lama?.asal_harga, lama?.id);
  if (kembaran && !adaSalah(isian)) return kembaran;
  return adaSalah(isian) ? isianSalah(isian) : adaSalah(bentrok(i, modul, isi, lama?.id)) ? isianSalah(bentrok(i, modul, isi, lama?.id)) : izinHarga(i, isi, k.alasan, lama);
}
const perluTambahan = (i: Izin, a: { nama: string; tambahan?: string }): Gagal | null => (!a.tambahan || (i.r.tambahanku?.punya ?? []).some((p) => p.kunci === a.tambahan && masihJalan(p)) ? null : gagal('perlu_tambahan', `${a.nama} butuh fitur tambahan. Yang udah terjual tetap bisa dipakai.`, { tambahan: a.tambahan }));
const cabangnya = (i: Izin) => i.bisnis.cabang.find((c) => i.r.cabang[c.id] === i.d)!.id;
/** Uang untuk satu kerjaan selalu lewat sini, supaya kas dan catatannya tidak pernah beda. */
function terimaUang(i: Izin, k: Kerjaan, jumlah: number, cara: CaraBayar): Gagal | null {
  if (cara === 'nanti') return gagal('isian_salah', 'Pilih cara bayarnya dulu.');
  const kas = izin('kas', true, { bisnisId: i.bisnis.id });
  if (!kas) return TANPA_IZIN();
  if (k.izin_harga?.status === 'menunggu') return gagal('nunggu_persetujuan', 'Diskonnya masih nunggu disetujui, jadi belum bisa dibayar.');
  if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
  k.dibayar = String(Number(k.dibayar) + jumlah);
  k.status_bayar = statusBayar(Number(k.dibayar), Number(k.total));
  transaksiBaru(i, { ringkas: `${k.status_bayar === 'lunas' ? 'Bayar' : 'Uang muka'} ${k.judul}`, total: String(jumlah), cara_bayar: cara, pelanggan: k.pelanggan, kerjaan_id: k.id });
  return null;
}
function cariKerjaan(cabangId: string, id: string) {
  const k = (izin('ringkasan', false, { cabangId })?.d.kerjaan ?? []).find((x) => x.id === id);
  const i = k && izin(k.modul, true, { cabangId });
  const asli = i && i.d.kerjaan.find((x) => x.id === id);
  return i && asli && (i.hak !== 'sendiri' || !asli.petugas || asli.petugas === pelaku(i)) ? { i, k: asli } : null;
}

const lewati = (k: Kerjaan, tahap: string) => !!cariAlur(k.alur)?.lewati?.includes(tahap);
/** Pesanan yang bikin tagihan pelanggannya lewat batas ditahan. */
function lewatKredit(i: Izin, k: Kerjaan): Gagal | null {
  const p = i.r.pelanggan.find((x) => x.nama.toLowerCase() === k.pelanggan?.toLowerCase());
  return p?.batas && sisaPesanan(i.r, p) + Number(p.belum_bayar) > Number(p.batas) ? gagal('batas_kredit', `Tagihan ${p.nama} bakal lewat batasnya.`) : null;
}
/** Satu langkah maju atau mundur. Perubahannya baru tersimpan kalau pemanggilnya memanggil simpan. */
function langkah({ i, k }: { i: Izin; k: Kerjaan }, tahap: string): Gagal | null {
  const pola = i.bisnis.pola;
  const alur = alurModul(pola, k.modul)!;
  const [dari, ke] = [alur.indexOf(k.tahap), alur.indexOf(tahap)];
  const { mundur, lanjut } = tetangga(pola, k);
  if (k.bulanan_id) return gagal('sudah_lewat', 'Ini tagihan bulanan, jadi nggak punya tahap. Tinggal terima bayarannya.');
  if (ke < 0 || (tahap !== mundur && tahap !== lanjut)) return gagal('isian_salah', 'Tahapnya harus urut, satu-satu.');
  if (k.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
  const aktif = aktifDi(i.r);
  const milikPola = cariPola(pola).papan === k.modul;
  if (ke < dari && (k.kembali?.length || k.diambil?.length)) return gagal('sudah_lewat', 'Barangnya udah ada yang diserahin, jadi nggak bisa mundur.');
  if (ke > dari) {
    if (k.modul === 'sewa' && k.kembali?.length && jumlahkan(sisaDiLuar(k)) > 0 && alur.indexOf('Dikembalikan') <= ke) return gagal('masih_di_luar', 'Masih ada yang belum balik. Terima dulu sisanya.');
    if (berpaket(k) && tahap === alur.at(-1) && (k.hadir?.length ?? 0) < jatahKelas(k) && !paketHangus(k)) return gagal('masih_jalan', 'Jatahnya belum habis. Kalau berhenti di tengah, batalin aja.');
    if (k.kelas_id && tahap === alur.at(-1) && (k.hadir?.length ?? 0) < jatahKelas(k)) return gagal('masih_jalan', 'Paketnya belum habis. Kalau berhenti di tengah, batalin aja.');
    if ((milikPola ? HARUS_LUNAS[pola] : k.modul === 'pesanan' ? 'Selesai' : null) === tahap && k.status_bayar !== 'lunas' && Number(k.total) > 0) return gagal('belum_lunas', `Belum lunas. Terima bayarannya dulu sebelum ke ${tahap}.`);
    const syarat = syaratAlur(k, tahap);
    if (syarat) return gagal(syarat.kode, syarat.pesan);
    const bahan = tahap === alur.at(-1) && cariAlur(k.alur)?.titipan ? bahanBelum(k.bahan) : undefined;
    if (bahan) return gagal('bahan_belum', `Catat dulu ${bahan.nama} yang dipakai dan sisanya.`, { bahan: 'Belum dihitung sisanya.' });
    /* Klaim garansi yang gratis nggak perlu diajuin, sama seperti di server. */
    const gratis = !!k.asal_id && Number(k.total) === 0;
    if (k.modul === 'servis' && !gratis && tahap === 'Disetujui' && aktif.has('persetujuan') && !k.rincian.persetujuan) return gagal('belum_disetujui', 'Tulis dulu pelanggannya setuju lewat apa.');
    if (k.modul === 'servis' && !gratis && tahap === 'Ajukan biaya' && Number(k.total) === 0) return gagal('isian_salah', 'Isi dulu perkiraan biayanya.');
    if (k.tahap === 'Periksa batas kredit') { const g = lewatKredit(i, k); if (g) return g; }
    if (k.modul === 'pesanan' && tahap === 'Terima' && k.kiriman?.length && sisaBaris(k, k.kiriman).some((n) => n > 0)) return gagal('belum_dikirim', 'Masih ada yang belum dikirim. Kirim dulu sisanya, baru ditandain sampai.');
    if (k.modul === 'sewa' && ['Periksa', 'Tutup'].includes(tahap)) {
      if (Number(k.total) > Number(k.dibayar)) return gagal('belum_lunas', 'Sewanya belum lunas. Terima bayarannya dulu.');
      if (k.titipan && k.titipan.kembali === null) return gagal('sudah_lewat', 'Jaminannya masih dipegang. Terima barangnya dulu, baru jaminannya dibalikin.');
    }
    if (!k.stok_keluar && STOK_KELUAR[k.modul]?.includes(tahap)) {
      const g = aktif.has('stok') ? kurangiStok(i, kebutuhan(i.d, aktif, k.barang, k.modul === 'produksi'), k.modul === 'produksi' ? 'Dipakai produksi' : 'Dipakai kerjaan', k.nomor) : null;
      if (g) return g;
      k.stok_keluar = true;
    }
    if (k.modul === 'produksi' && tahap === STOK_MASUK && !k.stok_masuk) {
      const rusak = keRibu(jumlahBenar(k.rincian.hasil_rusak ?? '') ? k.rincian.hasil_rusak! : '0');
      if (k.barang[0] && rusak > dasar(k.barang[0])) return gagal('isian_salah', 'Yang rusak lebih banyak dari yang dibikin.');
      k.barang.forEach((x, n) => {
        const b = i.d.barang.find((y) => y.id === x.barang_id);
        if (!b) return;
        const biaya = aktif.has('resep') ? hitungHpp(b, i.d.barang).satuBatch * dasar(x) / (keRibu(b.hpp?.hasil ?? '1') || 1000) : 0;
        const jadi = dasar(x) - (n ? 0 : rusak);
        if (jadi > 0) masukStok(i, b, jadi, Math.round(biaya), 'Hasil produksi', k.nomor);
        /* Rusak semua: nggak ada stok yang nanggung modalnya, jadi bahannya langsung dihitung hilang. */
        else catatSusut(i, Math.round(biaya));
      });
      k.stok_masuk = true;
    }
  } else if ((k.stok_keluar && STOK_KELUAR[k.modul]?.includes(k.tahap)) || (k.stok_masuk && k.tahap === STOK_MASUK)) return gagal('sudah_lewat', 'Stoknya udah bergerak, jadi nggak bisa dibalikin. Batalin aja kalau salah.');
  /* Sisa yang belum diambil ikut keluar waktu semuanya diserahkan. */
  if (k.diambil?.length && tahap === alur.at(-1) && sisaDiambil(k).some((n) => n > 0)) k.diambil.push({ waktu: sekarang(), oleh: pelaku(i), jumlah: sisaDiambil(k).map(dariRibu) });
  if (i.hak === 'sendiri') k.petugas = pelaku(i);
  k.tahap = tahap;
  (k.jejak ??= {})[tahap] = sekarang();
  return null;
}
function lompat(c: { i: Izin; k: Kerjaan }, tujuan: string): Gagal | null {
  const alur = alurModul(c.i.bisnis.pola, c.k.modul)!;
  const [dari, ke] = [alur.indexOf(c.k.tahap), alur.indexOf(tujuan)];
  if (ke < dari) return gagal('isian_salah', 'Tahapnya udah lewat.');
  const setuju = cariAlur(c.k.alur)?.setuju;
  for (const t of tahapKerja(c.i.bisnis.pola, c.k).filter((x) => alur.indexOf(x) > dari && alur.indexOf(x) <= ke)) {
    if (t === setuju && t !== tujuan) return gagal('belum_disetujui', 'Pelanggannya harus setuju dulu, baru dikerjain.');
    const g = langkah(c, t);
    if (g) return g;
  }
  return null;
}
/* Langganan bulanan. Aturannya sama dengan apps/api/internal/orders/monthly.go. */
type BulananKu = NonNullable<IsiCabang['bulanan']>[number];
function keBulanan(i: Izin, { modul: _, bulan, ditagih: _d, ...x }: BulananKu): Bulanan {
  const tagihan = i.d.kerjaan.filter((k) => k.bulanan_id === x.id && !k.dibatalkan);
  return { ...x, pelanggan: i.r.pelanggan.find((p) => p.id === x.pelanggan_id)?.nama ?? '', berikutnya: tagihPada(bulan, x.tanggal), tagihan: tagihan.length, belum_bayar: String(jumlahkan(tagihan.map((k) => Number(k.total) - Number(k.dibayar)))) };
}
function periksaBulanan(i: Izin, isi: Omit<KirimBulanan, 'pelanggan_id'>, lama?: string | null): Record<string, string> {
  return {
    ...(!isi.judul.trim() && { judul: 'Isi dulu langganannya apa.' }), ...((!angkaBenar(isi.harga) || Number(isi.harga) === 0) && { harga: 'Isi harganya pakai angka.' }),
    ...((!Number.isInteger(isi.tanggal) || isi.tanggal < 1 || isi.tanggal > 31) && { tanggal: 'Pilih tanggal 1 sampai 31.' }), ...(isi.petugas && isi.petugas !== lama && !i.r.karyawan.some((x) => x.nama === isi.petugas && x.aktif) && { petugas: 'Pilih dari daftar karyawan.' }),
  };
}
function tagihSebulan(i: Izin, cabangId: string, x: BulananKu) {
  const akhir = alurModul(i.bisnis.pola, x.modul)!.at(-1)!, tambahan = hitungLagi(tambahanKerja(i.bisnis.biaya, x.modul), Number(x.harga));
  i.d.kerjaan.unshift({ ...kerjaanKosong(cabangId, x.modul, nomorBaru(i.d, `${tanggalKe(Date.now())}-`), akhir), alur: x.alur, bulanan_id: x.id, judul: judulTagihan(x.judul, x.bulan), pelanggan: i.r.pelanggan.find((p) => p.id === x.pelanggan_id)?.nama ?? null, petugas: x.petugas,
    mulai: null, tenggat: null, barang: [], rincian: {}, biaya_lain: '0', diskon: null, tambahan, total: String(Number(x.harga) + jumlahTambahan(tambahan)), jejak: { [akhir]: sekarang() } });
  x.ditagih.push(x.bulan); x.bulan = bulanDepan(x.bulan);
}
/** Di server ini jalan sendiri. Di data contoh disusul waktu papannya dibuka. */
function susulBulanan(i: Izin, cabangId: string) {
  if (i.r.tutup || i.r.sesi.langganan.status === 'baca_saja' || i.bisnis.cabang.find((c) => c.id === cabangId)?.istirahat) return;
  let ada = false;
  for (const x of i.d.bulanan ?? []) while (x.status === 'jalan' && tagihPada(x.bulan, x.tanggal) <= hariIniTeks() && i.r.pelanggan.some((p) => p.id === x.pelanggan_id)) { tagihSebulan(i, cabangId, x); ada = true; }
  if (ada) tulis(i.s);
}
const adaBulanan = (d: IsiCabang | undefined, pelanggan?: string) => !!d?.bulanan?.some((x) => x.status !== 'berhenti' && (!pelanggan || x.pelanggan_id === pelanggan));

/* Barang yang dibawa atau dititip. Aturannya sama dengan apps/api/internal/sales/carry.go. */
const HARGA_BAWA = 'Harga waktu dibawa';
const salahTempo = (utang: number, t?: string | null) => utang > 0 && !!t && (!TANGGAL.test(t) || t < hariIniTeks() || t > hariIniTeks(awalHari(Date.now(), 366)));
const SALAH_TEMPO = () => isianSalah({ jatuh_tempo: 'Pilih hari ini sampai setahun ke depan.' });
const tempoTerdekat = (r: Ruang, id: string) => Object.values(r.cabang).flatMap((d) => d.transaksi).filter((t) => t.pelanggan_id === id && Number(t.utang ?? 0) > 0 && t.jatuh_tempo).map((t) => t.jatuh_tempo!).sort()[0] ?? null;
const adaBawaan = (d: IsiCabang | undefined, cocok: (x: Bawaan) => boolean = () => true) => !!d?.bawaan?.some((x) => !x.selesai && cocok(x));
const tanpaAwal = ({ harga_awal: _, ...x }: NonNullable<IsiCabang['bawaan']>[number]): Bawaan => x;
const polosBawaan = ({ ditagih: _, jenis_harga: _j, ...b }: BarisNota): BarisNota => ({ ...b, total: String(kaliRupiah(b.harga, b.jumlah)) });
/** Cara yang masih jalan di luar papan, jadi belum bisa dilepas. */
const caraJalan = (r: Ruang) => Object.entries(r.cabang).flatMap(([cabang, d]) => [...(d.bulanan ?? []).filter((x) => x.status !== 'berhenti'), ...(d.bawaan ?? []).filter((x) => !x.selesai)].map((x) => ({ cabang, alur: x.alur })));
function jualBawaan(i: Izin, cabangId: string, k: NonNullable<IsiCabang['bawaan']>[number], laku: number[], isi: Parameters<Layanan['cekBawaan']>[2]): { t: Transaksi; kembali: number } | Gagal {
  if (!izin('kas', true, { cabangId })) return TANPA_IZIN();
  if (!kasirBuka(i.d)) return BELUM_BUKA();
  const { d } = i, aktif = aktifDi(i.r), pakai = k.baris.flatMap((b, n) => (laku[n] ? [{ b, j: dariRibu(laku[n]!), awal: k.harga_awal[n] ?? null }] : []));
  const h = susunBaris(d, aktif, pakai.map(({ b, j }) => ({ barang_id: b.barang_id, satuan_id: d.barang.find((x) => x.id === b.barang_id)!.satuan[0]!.id, jumlah: j })));
  if ('ok' in h) return h;
  const baris = h.baris.map((x, n) => polosBawaan({ ...x, harga: pakai[n]!.b.harga, ...(pakai[n]!.awal && { harga_awal: pakai[n]!.awal!, alasan: HARGA_BAWA }) }));
  const awal = jumlahkan(baris.map((x) => Number(x.total))), biaya = i.bisnis.biaya ?? TANPA_ATURAN, tambahan = hitungTambahan(awal, biaya, 0);
  const bayar = (total: number) => (isi.bayar ?? [{ cara: isi.cara_bayar, jumlah: String(total) }]).filter((b) => Number(b.jumlah) !== 0);
  if (bayar(1).every((b) => b.cara === 'tunai')) tambahan.push(...barisBulat(selisihBulat(awal + jumlahTambahan(tambahan), biaya)));
  const total = awal + jumlahTambahan(tambahan), bagian = bayar(total);
  if (isi.tagih !== undefined && Number(isi.tagih) !== total) return gagal('harga_berubah', `Harganya berubah. Yang ditagih Rp${Number(isi.tagih).toLocaleString('id-ID')}, sekarang Rp${total.toLocaleString('id-ID')}.`);
  if (bagian.some((b) => !angkaBenar(b.jumlah)) || jumlahkan(bagian.map((b) => Number(b.jumlah))) !== total) return isianSalah({ bayar: 'Jumlah semua bagiannya harus sama dengan totalnya.' });
  const lewat = (cara: CaraBayar) => Number(bagian.find((b) => b.cara === cara)?.jumlah ?? 0), utang = lewat('nanti'), tunai = lewat('tunai'), diterima = tunai ? Number(isi.diterima) : 0;
  if ((tunai && !angkaBenar(isi.diterima)) || diterima < tunai) return gagal('uang_kurang', 'Uangnya belum cukup.');
  const p = i.r.pelanggan.find((x) => x.id === (k.pelanggan_id ?? isi.pelanggan_id));
  /* Barangnya udah di tangan mereka, jadi boleh dicatat utang walau bayar nanti nggak dinyalain. */
  if (utang && !p) return isianSalah({ pelanggan_id: 'Pilih dulu siapa yang bayar nanti.' });
  if (utang && p!.batas && Number(p!.belum_bayar) + sisaPesanan(i.r, p!) + utang > Number(p!.batas)) return isianSalah({ pelanggan_id: `Lewat batasnya ${p!.nama}.` });
  if (salahTempo(utang, isi.jatuh_tempo)) return SALAH_TEMPO();
  const nomor = `A${String(d.urut + 1).padStart(3, '0')}`, kurang = kurangiStok(i, kebutuhan(d, aktif, baris), 'Terjual', nomor, true);
  if (kurang) return kurang;
  catatKeluar(d, aktif, baris);
  if (p) { p.belum_bayar = String(Number(p.belum_bayar) + utang); p.terakhir = sekarang(); }
  const selisih = selisihSales(baris), sales = !k.pelanggan_id && i.r.karyawan.some((x) => x.nama === k.pembawa && x.aktif) ? k.pembawa : null;
  const t = transaksiBaru(i, {
    ringkas: ringkasBaris(baris), total: String(total), cara_bayar: [...bagian].sort((a, b) => Number(b.jumlah) - Number(a.jumlah))[0]?.cara ?? 'tunai', baris, pelanggan: p?.nama ?? null, pelanggan_id: p?.id ?? null, ...(bagian.length > 1 && { bayar: bagian }), ...(utang > 0 && { utang: String(utang), jatuh_tempo: isi.jatuh_tempo || null }), ...(tambahan.length > 0 && { tambahan }),
    ...(p && aktif.has('poin') && { poin_aturan: { belanja: (i.bisnis.poin ?? POIN_AWAL).belanja, poin: (i.bisnis.poin ?? POIN_AWAL).poin } }), ...(sales && { sales: { nama: sales, selisih: String(selisih), hak: String(hakSales(selisih, i.bisnis.sales ?? SALES_AWAL)) } }),
  });
  hadiahPoin(i, d, t);
  return { t, kembali: diterima - tunai };
}
/** Yang boleh disentuh tablet dapur. Mengantar dan menutup tetap lewat orang yang masuk akun. */
const TAHAP_LAYAR = ['Konfirmasi', 'Siapkan', 'Siap disajikan'];
const TANPA_LAYAR = () => gagal('layar_tidak_ada', 'Layar ini belum dipasang, atau udah dicabut pemiliknya.');
function layarIni(): 'nunggu' | { i: Izin; x: NonNullable<Izin['r']['layar']>[number] } | null {
  const s = baca();
  if (!s.tablet) return null;
  if (!s.tablet.layar) return +new Date(s.tablet.sampai) > Date.now() ? 'nunggu' : null;
  const ada = s.aktif ? s.ruang[s.aktif]?.layar?.find((y) => y.id === s.tablet!.layar) : undefined;
  const i = ada && izin('dapur', true, { cabangId: ada.cabang_id });
  return i ? { i, x: i.r.layar!.find((y) => y.id === ada.id)! } : null;
}
/* Sama dengan server: nilainya sebelum diskon, dan harga yang dinaikin waktu tawar-menawar nggak nyebut harga aslinya. */
function rincianNota(barang: BarisNota[], total: number, poin = 0, polos = false) {
  const baris: NotaPublik['baris'] = barang.map((y) => {
    const ket = `${y.jumlah.replace('.', ',')} ${y.satuan}`;
    if (polos) return { nama: y.nama, ket, nilai: y.total };
    const z = y.harga_awal && Number(y.harga_awal) < Number(y.harga) ? { ...y, harga_awal: y.harga } : y;
    return { nama: y.nama, ket, harga: z.harga_awal ?? z.harga, nilai: String(Math.max(nilaiAwal(z), Number(y.total) + Number(y.poin ?? 0))) };
  });
  const potongan = polos ? 0 : barang.reduce((a, y, n) => a + Number(baris[n]!.nilai) - Number(y.total) - Number(y.poin ?? 0), 0);
  const lain = polos || !baris.length ? 0 : Math.max(total + potongan + poin - baris.reduce((a, y) => a + Number(y.nilai), 0), 0);
  return { baris, potongan, lain };
}
const urutPengajuan = <T extends { status: string; waktu: string }>(p: T[]) => [...p].sort((a, b) => Number(b.status === 'menunggu') - Number(a.status === 'menunggu') || b.waktu.localeCompare(a.waktu)).slice(0, 50);
/** Terpakai dihitung dari nota dan kerjaan yang stoknya udah keluar, termasuk bahan resepnya. */
function lajuCabang(r: Izin['r'], cabang: string, d: Izin['d']) {
  const aktif = aktifDi(r), kini = Date.now();
  const pakai = new Map<string, { n: number; awal: number }>();
  const hitung = (baris: BarisNota[], waktu: string, arah: number) => kebutuhan(d, aktif, baris).forEach((n, b) => {
    const x = pakai.get(b.id) ?? { n: 0, awal: kini };
    if (arah > 0) x.awal = Math.min(x.awal, +new Date(waktu));
    if (kini - +new Date(waktu) < HARI_LIHAT * HARI) x.n += n * arah;
    pakai.set(b.id, x);
  });
  for (const t of d.transaksi) if (t.jenis !== 'titipan' && t.jenis !== 'pelunasan') hitung(t.baris, t.waktu, t.jenis === 'retur' ? -1 : 1);
  for (const k of d.kerjaan) if (k.stok_keluar && k.dibuat) hitung(k.barang, k.dibuat, 1);
  return d.barang.filter((b) => b.stok !== null && !b.arsip).map((b) => {
    const a = d.aturanBeli?.find((y) => y.barang_id === b.id);
    const s = b.satuan.find((y) => y.id === a?.satuan_id) ?? b.satuan[0]!;
    const p = pakai.get(b.id);
    const pesan = jumlahkan(d.belanja.filter((y) => y.status === 'dipesan' || y.status === 'sebagian').flatMap((y) => y.baris.filter((z) => z.barang_id === b.id).map((z) => keRibu(z.jumlah) - keRibu(z.datang ?? '0'))));
    const jalan = jumlahkan((r.pindahan ?? []).filter((y) => y.ke === cabang && y.status === 'jalan').flatMap((y) => y.baris.filter((z) => z.nama.toLowerCase() === b.nama.toLowerCase() && z.satuan === b.satuan_dasar).map((z) => keRibu(z.jumlah))));
    const x: Laju = { terpakai: p?.n ?? 0, batas: keRibu(b.batas_menipis ?? '0'), stok: keRibu(b.stok!), datang: pesan + jalan, faktor: keRibu(s.faktor), hari: p ? Math.min(Math.max(Math.floor((kini - p.awal) / HARI), 1), HARI_LIHAT) : 1, kirim: a?.lama_kirim ?? KIRIM_BAWAAN };
    return { b, x, s };
  });
}
/* Booking online */
const LAYANAN_TUTUP = () => isianSalah({ layanan: 'Layanan ini lagi nggak dibuka. Pilih yang lain, ya.' });
const JAM_PENUH = () => gagal('jam_penuh', 'Jam itu udah nggak kosong. Pilih jam lain, ya.');
/** Antrean, kelas, dan paket kunjungan nggak lewat booking online. */
const janjiBiasa = (a: { papan: string | null; langsung?: boolean; kelas?: boolean; paket?: boolean }) => a.papan === 'jadwal' && !a.langsung && !a.kelas && !a.paket;
const bisaBooking = (i: Izin, cabang: string) => { const a = alurCabang(i.bisnis, cabang); return i.bisnis.pola === 'booking' && aktifDi(i.r).has('jadwal') && (!a.length || a.some(janjiBiasa)); };
function penjawab(cabangId: string, menulis: boolean): Izin | Gagal {
  const i = izin('jadwal', menulis, { cabangId });
  if (!i || i.hak === 'sendiri' || i.hak === 'lihat' || !bisaBooking(i, cabangId)) return TANPA_IZIN();
  return perluPaket(i, 'booking') ?? i;
}
/** Harga satu layanan, ditambah tarif jam ramai kalau jamnya udah dipilih. */
/** Yang dilihat pembeli di meja, udah sama layanan dan pajaknya. */
const tagihanMeja = (i: Izin, harga: number) => String(harga + jumlahTambahan(tambahanKerja(i.bisnis.biaya, 'dapur', harga)));
function hargaBooking(i: Izin, barang: string, satuan: string, mulai?: string, menit = 0) {
  const b = i.d.barang.find((x) => x.id === barang && !x.arsip && x.jenis === 'jasa'), s = b?.satuan.find((x) => x.id === satuan);
  if (!b || !s) return null;
  const h = susunBaris(i.d, aktifDi(i.r), [{ barang_id: barang, satuan_id: satuan, jumlah: '1' }], { ...caraSusun(i, undefined), ...(mulai && { ramai: { aturan: i.bisnis.jam_ramai, mulai, tenggat: new Date(+new Date(mulai) + menit * 60000).toISOString() } }) });
  if ('ok' in h || !cukupStok(i, h.baris)) return null;
  const n = hitungNota(h.baris, null);
  return 'salah' in n ? null : { nama: b.satuan.length > 1 ? `${b.nama}, ${s.nama}` : b.nama, satuan: s.nama, polos: String(n.total), harga: String(n.total + jumlahTambahan(tambahanKerja(i.bisnis.biaya, 'jadwal', n.total))) };
}
type IsiBooking = NonNullable<Izin['r']['booking']>[string];
const jamKeisi = (i: Izin, b: IsiBooking, kecuali?: string): Rentang[] => [
  ...b.minta.filter((m) => m.id !== kecuali && m.status === 'menunggu' && !lewatMeja(m.waktu)).map((m) => ({ dari: +new Date(m.mulai), sampai: +new Date(m.selesai) })),
  ...i.d.kerjaan.filter((k) => k.modul === 'jadwal' && !k.kelas_id && !k.dibatalkan && k.tahap !== 'Selesai' && k.mulai).map((k) => ({ dari: +new Date(k.mulai!), sampai: +new Date(k.tenggat ?? +new Date(k.mulai!) + 3600000) })),
];
function keKeadaan(i: Izin, m: IsiBooking['minta'][number]): KeadaanBooking {
  const k = m.kerjaan_id ? i.d.kerjaan.find((x) => x.id === m.kerjaan_id) : undefined;
  return { id: m.id, status: m.status === 'menunggu' && lewatMeja(m.waktu) ? 'lewat' : m.status === 'diterima' && (!k || k.dibatalkan) ? 'dibatalkan' : m.status, layanan: m.layanan, mulai: m.mulai, selesai: m.selesai, total: m.total, alasan: m.alasan };
}
function bookingDi(i: Izin, cabang: string): BookingCabang {
  const b = i.r.booking?.[cabang];
  if (!b) return { aturan: null, kode: null, tutup: [], isi: [] };
  const isi = b.minta.filter((m) => (m.status === 'menunggu' ? !lewatMeja(m.waktu) : Date.now() - +new Date(m.waktu) < 7 * HARI));
  return structuredClone({ aturan: b.aturan, kode: i.hak === 'kelola' ? b.kode : null, tutup: b.tutup.filter((h) => h >= hariIniTeks()), isi: [...isi.filter((m) => m.status === 'menunggu').sort((x, y) => x.waktu.localeCompare(y.waktu)), ...isi.filter((m) => m.status !== 'menunggu')].map(({ barang_id, satuan_id, ...m }) => ({
    ...m, total_kini: m.status === 'menunggu' ? hargaBooking(i, barang_id, satuan_id, m.mulai, (+new Date(m.selesai) - +new Date(m.mulai)) / 60000)?.harga ?? null : null })) });
}
/** Semua sebab tutup dijawab sama, jadi pelanggan nggak tahu urusan paketnya. */
function cariBooking(kode: string, status = false): { i: Izin; b: IsiBooking; cabang: string } | Gagal {
  const s = baca(), cari = kode.trim().toUpperCase();
  for (const r of Object.values(s.ruang)) {
    const [cabang, b] = Object.entries(r.booking ?? {}).find(([, x]) => cari && x.kode === cari) ?? [];
    const bisnis = r.sesi.bisnis.find((x) => x.cabang.some((c) => c.id === cabang)), c = bisnis?.cabang.find((x) => x.id === cabang);
    if (!cabang || !b || !bisnis || !c) continue;
    const i: Izin = { s, r, bisnis, peran: r.daftarPeran.find((p) => p.id === PEMILIK)!, hak: 'kelola', tugas: null, d: (r.cabang[cabang] ??= cabangKosong()) };
    if (!status && (!bisaBooking(i, cabang) || perluPaket(i, 'booking') || c.istirahat || r.tutup || r.sesi.langganan.status === 'baca_saja' || !b.aturan.buka)) return gagal('booking_tutup', 'Lagi nggak terima booking dari sini. Hubungi tempatnya langsung, ya.');
    return { i, b, cabang };
  }
  return gagal('booking_tidak_ada', 'Tautannya udah nggak dipakai. Minta yang baru ke tempatnya, ya.');
}
/* Pesan dari meja */
const HARGA_MEJA = () => gagal('harga_berubah', 'Harganya barusan berubah. Cek lagi totalnya, ya.');
const MEJA_TUTUP = () => gagal('meja_tutup', 'Lagi nggak terima pesanan dari sini. Panggil pelayannya, ya.');
const lewatMeja = (w: string) => Date.now() - +new Date(w) > 2 * 3600000;
const keKeranjang = (baris: { barang_id: string; satuan_id: string; jumlah: number; catatan: string }[]) => baris.map((b) => ({ barang_id: b.barang_id, satuan_id: b.satuan_id, jumlah: String(b.jumlah), ...(b.catatan && { catatan: b.catatan }) }));
const cukupStok = (i: Izin, baris: BarisNota[]) => [...kebutuhan(i.d, aktifDi(i.r), baris)].every(([b, n]) => keRibu(b.stok!) >= n && (!aktifDi(i.r).has('kedaluwarsa') || layakJual(b)! >= n));
const pakaiMejaDi = (i: Izin) => i.bisnis.pola === 'fnb' && aktifDi(i.r).has('meja');
const penerima = (cabangId: string, menulis: boolean) => (menulis ? izinCatat(cabangId) : izin('kasir', false, { cabangId }) ?? izinCatat(cabangId)) ?? izin('pesanan', menulis, { cabangId });
const kePesananMeja = (m: NonNullable<Izin['r']['mintaMeja']>[number]): PesananMeja => ({ id: m.id, status: m.status === 'menunggu' && lewatMeja(m.waktu) ? 'lewat' : m.status, alasan: m.alasan, total: m.total, waktu: m.waktu, baris: m.baris.map(({ barang_id: _b, satuan_id: _s, ...b }) => b) });
const daftarKodeMeja = (i: Izin, cabang: string): KodeMeja[] => { const a = areaCabang(i.bisnis, cabang); return semuaMeja(a).map((meja) => ({ meja, area: areaDari(a, meja) ?? '', kode: i.r.kodeMeja?.[`${cabang}|${meja}`] ?? null })); };
/** Usahanya dibaca dengan izin pemiliknya, dan semua sebab tutup dijawab sama. */
function cariMeja(kode: string, status = false): { i: Izin; cabang: string; meja: number } | Gagal {
  const s = baca(), cari = kode.trim().toUpperCase();
  for (const r of Object.values(s.ruang)) {
    const k = cari && Object.entries(r.kodeMeja ?? {}).find(([, x]) => x === cari)?.[0];
    if (!k) continue;
    const [cabang, meja] = [k.slice(0, k.lastIndexOf('|')), Number(k.slice(k.lastIndexOf('|') + 1))];
    const bisnis = r.sesi.bisnis.find((b) => b.cabang.some((c) => c.id === cabang)), c = bisnis?.cabang.find((x) => x.id === cabang);
    if (!bisnis || !c || !semuaMeja(areaCabang(bisnis, cabang)).includes(meja)) break;
    const i: Izin = { s, r, bisnis, peran: r.daftarPeran.find((p) => p.id === PEMILIK)!, hak: 'kelola', tugas: null, d: (r.cabang[cabang] ??= cabangKosong()) };
    if (!status && (!pakaiMejaDi(i) || perluPaket(i, 'pesan_meja') || c.istirahat || r.tutup || r.sesi.langganan.status === 'baca_saja' || !r.bukaMeja?.[cabang])) return MEJA_TUTUP();
    return { i, cabang, meja };
  }
  return gagal('meja_tidak_ada', 'Kode mejanya udah nggak dipakai. Minta tolong pelayannya, ya.');
}
const GAJI_MAKS = 1_000_000_000;
const zonaGaji = (i: Izin, cabang: string) => i.bisnis.cabang.find((c) => c.id === cabang)!.zona_waktu;
const bulanBoleh = (i: Izin, cabang: string, bulan: string) => bulanGaji(tanggalDi(zonaGaji(i, cabang))).includes(bulan);
const slipUmum = (s: (SlipGaji & { pengeluaran: string })[]): SlipGaji[] => [...s].sort((a, b) => b.bulan.localeCompare(a.bulan) || b.waktu.localeCompare(a.waktu)).map(({ pengeluaran: _, ...x }) => x);
/** Yang masih kerja di cabang ini. Yang udah keluar cuma ikut kalau bulan itu masih ada absennya, slipnya, atau komisinya. */
function orangGaji(i: Izin, cabang: string, bulan: string): OrangGaji[] {
  const nama = i.bisnis.cabang.find((c) => c.id === cabang)!.nama;
  const absen = (i.r.absen ?? []).filter((a) => a.jenis === 'hadir' && a.status !== 'ditolak' && a.tanggal.startsWith(bulan));
  return i.r.karyawan.flatMap((o): OrangGaji[] => {
    const kerja = o.aktif && o.cabang === nama, punya = absen.filter((a) => a.karyawan_id === o.id), komisi = sisaKomisi(i.r, cabang, o.id);
    if (o.peran === PEMILIK || !(kerja || komisi || punya.some((a) => a.cabang_id === cabang) || i.r.slip?.some((x) => x.karyawan_id === o.id && x.cabang === nama && x.bulan === bulan))) return [];
    return [{ id: o.id, nama: o.nama, kerja, gaji: i.r.gaji?.[o.id] ?? null, hari: aktifDi(i.r).has('absensi') ? punya.filter((a) => a.status === 'sah').length : null, menunggu: punya.filter((a) => a.status === 'menunggu').length, komisi: String(komisi) }];
  }).sort((a, b) => Number(b.kerja) - Number(a.kerja) || a.nama.localeCompare(b.nama));
}
const kodeAcak = () => [...crypto.getRandomValues(new Uint8Array(20))].map((n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
const AWALAN: Record<JenisDokumen, string> = { penawaran: 'PN', surat_kerja: 'SK', serah_terima: 'ST' };
const TANPA_DOKUMEN = () => gagal('dokumen_tidak_ada', 'Dokumennya nggak ketemu. Minta tautan yang baru ke penjualnya, ya.');
const DOKUMEN_BARU = () => gagal('dokumen_berubah', 'Dokumennya udah ada versi yang lebih baru. Lihat dulu yang terbaru.');
const barisRapi = (t: string) => t.split('\n').map((x) => rapi(x.replace(/\s+/g, ' '), 5000)).join('\n').trim();
const keDokumen = ({ cabang_id: _c, kerjaan_id: _k, kode, ...d }: NonNullable<Izin['r']['dokumen']>[number]): Dokumen => ({ ...d, dibagikan: !!kode });
/** Dokumen satu kerjaan, urut dari versi terbaru. */
const dokumenDari = (r: Izin['r'], kerjaan: string, jenis?: JenisDokumen) => (r.dokumen ?? []).filter((d) => d.kerjaan_id === kerjaan && (!jenis || d.jenis === jenis)).sort((a, b) => a.jenis.localeCompare(b.jenis) || b.versi - a.versi);
function cariDokumen(s: Simpanan, kode: string) {
  for (const r of Object.values(s.ruang)) {
    const d = r.dokumen?.find((x) => x.kode && x.kode === kode.trim().toUpperCase());
    const k = d && r.cabang[d.cabang_id]?.kerjaan.find((x) => x.id === d.kerjaan_id);
    if (d && k) return { r, d, k };
  }
  return null;
}
function dokumenUmum({ r, d, k }: NonNullable<ReturnType<typeof cariDokumen>>): DokumenPublik {
  const b = r.sesi.bisnis[0]!;
  const zona = (b.cabang.find((c) => c.id === d.cabang_id) ?? b.cabang[0]!).zona_waktu;
  const { penerima: _p, ...isi } = d.isi;
  return { jenis: d.jenis, nomor: d.nomor, versi: d.versi, isi, berlaku: d.berlaku, dibuat: d.dibuat, disetujui: d.disetujui, terbaru: dokumenDari(r, d.kerjaan_id, d.jenis)[0] === d, lewat: !!d.berlaku && d.berlaku < tanggalDi(zona), batal: !!k.dibatalkan, zona_waktu: zona, hias: b.nota.hias, ...(r.logo && { logo: `data:image/jpeg;base64,${r.logo}` }) };
}
const kerjaanKosong = (cabang_id: string, modul: string, nomor: string, tahap: string) => ({ id: idBaru(), cabang_id, modul, nomor, tahap, dibayar: '0', status_bayar: 'belum' as const, stok_keluar: false, stok_masuk: false, dibatalkan: null, dibuat: sekarang() });
/** Baris pesanan yang rencananya masih jalan atau udah jadi. Yang dibatalin boleh dibikin lagi. */
const rencanaDari = (d: IsiCabang, k: Kerjaan) => d.kerjaan.flatMap((x) => (x.dibuat_untuk?.id === k.id && !x.dibatalkan ? [x.dibuat_untuk.baris] : [])).sort((a, b) => a - b);
const denganRencana = (d: IsiCabang, k: Kerjaan): Kerjaan => { const rencana = rencanaDari(d, k); return rencana.length ? { ...k, rencana } : k; };
/** Kapan kerjaan dihitung terjual: saat barangnya sampai atau diserahkan, bukan saat uang mukanya masuk. */
const TERJUAL: Record<string, string> = { wholesale: 'Terima', project: 'Serahkan' };
function kerjaanTerjual(i: Izin, d: IsiCabang): { k: Kerjaan; waktu: string; total: number }[] {
  const dariKasir = new Set(d.transaksi.filter((t) => t.jenis === 'jual' && !t.kerjaan_id).map((t) => t.nomor));
  return d.kerjaan.flatMap((k) => {
    if (k.modul === 'produksi' || (k.modul === 'dapur' && dariKasir.has(k.nomor))) return [];
    if (k.dibatalkan) return Number(k.dibayar) > 0 ? [{ k, waktu: k.dibatalkan.waktu, total: Number(k.dibayar) }] : [];
    const alur = alurModul(i.bisnis.pola, k.modul);
    if (!alur) return [];
    const tanda = cariPola(i.bisnis.pola).papan === k.modul ? TERJUAL[i.bisnis.pola] ?? alur.at(-1)! : alur.at(-1)!;
    if (alur.indexOf(k.tahap) < alur.indexOf(tanda)) return [];
    return [{ k, waktu: k.jejak?.[tanda] ?? Object.values(k.jejak ?? {}).sort().at(-1) ?? k.dibuat ?? k.tenggat ?? '', total: tanpaPajak(k) }];
  });
}
/** Pajaknya titipan, jadi dijumlah sendiri di luar hasil jualan. */
function kumpulTambahan(ke: TambahanLaporan[], isi: Tambahan[] | undefined) {
  for (const x of isi ?? []) {
    if (x.jumlah === '0') continue;
    const ada = ke.find((y) => y.jenis === x.jenis && y.nama === x.nama);
    if (ada) ada.jumlah = String(Number(ada.jumlah) + Number(x.jumlah)); else ke.push({ jenis: x.jenis, nama: x.nama, jumlah: x.jumlah });
  }
}
let jatahTanya = { kapan: '', sisa: 0 };
const LAMA_PANJANG: Record<PeriodePanjang, number> = { ...LAMA, kuartal: 90 };
const JAM_CONTOH = [2, 4, 6, 7, 6, 8, 7, 5, 5, 7, 9, 12, 10, 6, 3]; // mulai jam 7
/** Aturan hitungnya sama dengan `laporan`, jadi jumlahnya selalu pas. Hari sebelum data contoh dibuat memakai angka karangan. */
function detailContoh(i: Izin, cabangId: string | null, periode: PeriodePanjang): LaporanDetail {
  const lama = LAMA_PANJANG[periode], lihatModal = i.peran.khusus.includes('modal'), hariIni = awalHari();
  const kosong = () => ({ jual: 0, nota: 0, modal: 0, tanpa: 0, keluar: 0, upah: 0, gaji: 0, susut: 0 });
  const hari = Array.from({ length: 2 * lama }, kosong);
  const pas = (w: string) => { const n = Math.floor((hariIni + HARI - 1 - +new Date(w)) / HARI); return n < 0 ? 0 : n; };
  const barang = new Map<string, { nama: string; satuan: string; kelompok: string; jumlah: number; total: number; modal: number; kurang: boolean }>();
  const kumpul = () => new Map<string, { jumlah: number; banyak: number }>();
  const [cara, biaya, orang] = [kumpul(), kumpul(), kumpul()], jam = new Map<string, { hari: number; jam: number; nota: number; jual: number }>();
  const tambah = (m: ReturnType<typeof kumpul>, k: string, jumlah: number, banyak = 1) => { const x = m.get(k) ?? { jumlah: 0, banyak: 0 }; m.set(k, { jumlah: x.jumlah + jumlah, banyak: x.banyak + banyak }); };
  const laku = (nama: string, satuan: string, kelompok: string, jumlah: number, total: number, modal: number | null) => { const k = `${nama}|${satuan}`, x = barang.get(k) ?? { nama, satuan, kelompok, jumlah: 0, total: 0, modal: 0, kurang: false }; barang.set(k, { ...x, kelompok: x.kelompok || kelompok, jumlah: x.jumlah + jumlah, total: x.total + total, modal: x.modal + (modal ?? 0), kurang: x.kurang || modal === null }); };
  const ramai = (t: number, j: number, nota: number, jual: number) => { const h = new Date(t).getDay() || 7, k = `${h}|${j}`, x = jam.get(k) ?? { hari: h, jam: j, nota: 0, jual: 0 }; jam.set(k, { ...x, nota: x.nota + nota, jual: x.jual + jual }); };
  const diam: LaporanDetail['diam'] = [], lebih: TambahanLaporan[] = [];
  for (const c of cabangId ? i.bisnis.cabang.filter((x) => x.id === cabangId) : i.bisnis.cabang) {
    const d = i.r.cabang[c.id] ?? cabangKosong();
    const nota = d.transaksi.filter((x) => x.jenis === 'jual' && !x.kerjaan_id && Number(x.total) > 0);
    const rata = Math.max(nota.length ? jumlahkan(nota.map((x) => Number(x.total))) / nota.length : perHari(d, 1) / 10, 1);
    let [sampai, dalamMasa] = [0, 0];
    const bertahap = (n: number, f: (x: number) => number) => f(sampai + n) - f(sampai);
    hari.forEach((h, n) => {
      const k = hariIni - n * HARI < d.mulai ? perHari(d, n) : 0;
      if (!k) return;
      const banyak = bertahap(k, (x) => Math.round(x / rata)), ongkos = bertahap(k, (x) => Math.round(x * 0.05 / 1000) * 1000);
      h.jual += k; h.nota += banyak; h.keluar += ongkos; h.modal += bertahap(k, (x) => Math.round(x * d.bagianModal));
      sampai += k;
      if (n >= lama) return;
      dalamMasa += k; if (ongkos) tambah(biaya, 'Operasional', ongkos);
      const semua = jumlahkan(JAM_CONTOH); let lewat = 0, terbagi = 0;
      JAM_CONTOH.forEach((b, ke) => { lewat += b; const kini = Math.round((banyak * lewat) / semua); if (kini > terbagi) ramai(hariIni - n * HARI, 7 + ke, kini - terbagi, Math.round((k * (kini - terbagi)) / Math.max(banyak, 1))); terbagi = kini; });
    });
    if (dalamMasa) {
      const dijual = d.barang.filter((b) => b.jenis !== 'bahan' && !b.arsip), dipakai = dijual.slice(0, Math.max(5, Math.min(20, dijual.length - 2))), sisa = Math.max(dipakai.length - 5, 1);
      dipakai.forEach((b, n) => { const s = b.satuan[0]!, j = Math.round(dalamMasa * ([0.24, 0.17, 0.13, 0.09, 0.06][n] ?? (0.62 * (sisa - n + 5)) / (sisa * (sisa + 1))) / Number(s.harga)), total = j * Number(s.harga); if (j > 0) laku(b.nama, s.nama, b.kelompok ?? '', j * 1000, total, Math.round(total * Math.min(d.bagianModal * (0.86 + (n % 5) * 0.07), 1))); });
      for (const [k, b] of [['tunai', 0.6], ['qris', 0.3], ['transfer', 0.1]] as const) tambah(cara, k, Math.round(dalamMasa * b), Math.max(1, Math.round((dalamMasa / rata) * b)));
    }
    const kelompok = (id: string | null) => d.barang.find((b) => b.id === id)?.kelompok ?? '';
    const barisnya = (h: ReturnType<typeof kosong>, isi: BarisNota[], tanda: number, masuk: boolean) => isi.forEach((b) => {
      const modal = b.modal ? tanda * kaliModal(b.modal, b.jumlah) : null;
      if (modal === null) h.tanpa += tanda * Number(b.total); else { h.modal += modal; h.upah += tanda * kaliModal(b.upah ?? '0', b.jumlah); }
      if (masuk) laku(b.nama, b.satuan, kelompok(b.barang_id), tanda * keRibu(b.jumlah), tanda * Number(b.total), modal);
    });
    for (const t of d.transaksi) {
      const n = pas(t.waktu), h = hari[n], masuk = n < lama;
      if (!h || t.jenis === 'titipan') continue;
      if (masuk) for (const b of bagianBayar(t)) tambah(cara, b.cara, Number(b.jumlah));
      if (t.kerjaan_id || t.jenis === 'pelunasan') continue;
      const tanda = t.jenis === 'retur' ? -1 : 1, total = tanpaPajak(t);
      if (masuk) kumpulTambahan(lebih, t.tambahan);
      h.jual += total; if (tanda > 0) h.nota += 1;
      if (!t.baris.length && t.contoh) h.modal += Math.round(total * d.bagianModal);
      barisnya(h, t.baris, tanda, masuk);
      if (masuk && tanda > 0) ramai(+new Date(t.waktu), new Date(t.waktu).getHours(), 1, total);
      if (masuk && t.pelanggan) tambah(orang, t.pelanggan, total, tanda > 0 ? 1 : 0);
    }
    for (const { k, waktu, total } of kerjaanTerjual(i, d)) {
      const n = pas(waktu), h = hari[n], masuk = n < lama;
      if (!h) continue;
      h.jual += total; if (masuk && k.pelanggan) tambah(orang, k.pelanggan, total, k.dibatalkan ? 0 : 1);
      if (k.dibatalkan) continue;
      if (masuk) kumpulTambahan(lebih, k.tambahan);
      h.nota += 1; if (masuk) ramai(+new Date(waktu), new Date(waktu).getHours(), 1, total);
      if (k.barang.length) barisnya(h, k.modul === 'sewa' ? k.barang.map((b) => (d.barang.find((x) => x.id === b.barang_id)?.stok ? { ...b, modal: '0', upah: '0' } : b)) : k.barang, 1, masuk); else h.modal += Math.round(total * d.bagianModal);
    }
    for (const p of d.pengeluaran) { const n = pas(p.waktu), h = hari[n]; if (!h || p.dibatalkan) continue; h.keluar += Number(p.jumlah); if (p.kelompok === 'Gaji') h.gaji += Number(p.jumlah); if (n < lama) tambah(biaya, p.kelompok, Number(p.jumlah)); }
    for (const x of d.susut ?? []) { const h = hari[pas(x.waktu)]; if (h) h.susut += Number(x.nilai); }
    const terjual = new Set([...barang.values()].map((x) => x.nama));
    for (const b of d.barang) if (b.jenis === 'barang' && !b.arsip && Number(b.stok) > 0 && !terjual.has(b.nama)) diam.push({ nama: b.nama, satuan: b.satuan_dasar, jumlah: b.stok!, nilai: lihatModal && Number(b.modal) > 0 ? String(kaliRupiah(b.modal!, b.stok!)) : null });
  }
  const total = (isi: ReturnType<typeof kosong>[]): LaporanDetail['total'] => {
    const n = (k: keyof ReturnType<typeof kosong>) => jumlahkan(isi.map((h) => h[k]));
    return { jual: String(n('jual')), nota: n('nota'), pengeluaran: String(n('keluar')), tanpa_modal: String(n('tanpa')), modal: lihatModal ? String(n('modal')) : null, sisa: lihatModal ? String(n('jual') - n('tanpa') - n('modal') - n('keluar') - Math.max(n('susut'), 0) + Math.min(Math.max(n('upah'), 0), n('gaji'))) : null };
  };
  const bagian = (m: ReturnType<typeof kumpul>) => [...m].map(([nama, x]) => ({ nama, jumlah: String(x.jumlah), banyak: x.banyak })).sort((a, b) => Number(b.jumlah) - Number(a.jumlah));
  return {
    total: total(hari.slice(0, lama)), sebelumnya: total(hari.slice(lama)),
    hari: hari.slice(0, lama).map((h, n) => ({ tanggal: new Date(hariIni - n * HARI + HARI / 2).toLocaleDateString('sv-SE'), jual: String(h.jual), nota: h.nota, pengeluaran: String(h.keluar), modal: lihatModal ? String(h.modal) : null })).reverse(),
    barang: [...barang.values()].filter((b) => b.jumlah || b.total).sort((a, b) => b.total - a.total).slice(0, 500).map((b) => ({ nama: b.nama, satuan: b.satuan, kelompok: b.kelompok, jumlah: dariRibu(Math.round(b.jumlah)), total: String(b.total), modal: lihatModal ? String(b.modal) : null, modal_kurang: b.kurang })), barang_lebih: barang.size > 500,
    cara: bagian(cara), tambahan: lebih, jam: [...jam.values()].map((x) => ({ ...x, jual: String(x.jual) })).sort((a, b) => a.hari - b.hari || a.jam - b.jam), pengeluaran: bagian(biaya), diam: diam.sort((a, b) => Number(b.nilai) - Number(a.nilai)).slice(0, 50),
    pelanggan: izin('pelanggan', false, { bisnisId: i.bisnis.id, cabangId }) ? bagian(orang).slice(0, 20) : null,
  };
}
const centangRapi = (isi: string[]) => [...new Set(isi.map((x) => rapi(x, 60)).filter(Boolean))].slice(0, 60);
/** Jaminan masuk dan keluar laci, tapi tidak pernah dihitung sebagai penjualan. */
const catatTitipan = (i: Izin, k: Kerjaan, ringkas: string, total: number, cara: CaraBayar) => transaksiBaru(i, { jenis: 'titipan', ringkas: `${ringkas} ${k.pelanggan}`, total: String(total), cara_bayar: cara, pelanggan: k.pelanggan, kerjaan_id: k.id }, 'J');

/* Barang */
const JAM = /^([01]\d|2[0-3]):[0-5]\d$/;
const tanpaModalPindah = (p: Pindahan): Pindahan => ({ ...p, baris: p.baris.map(({ modal: _, ...x }) => x) });
/** Tanggal 31 di bulan yang pendek jatuh di hari terakhirnya, bukan meloncat ke bulan berikutnya. */
function majukanTanggal(tanggal: string, tiap: BiayaRutin['tiap']): string {
  const [t = 0, b = 1, h = 1] = tanggal.split('-').map(Number);
  const d = tiap === 'minggu' ? new Date(t, b - 1, h + 7) : new Date(t, b, Math.min(h, new Date(t, b + 1, 0).getDate()));
  return d.toLocaleDateString('sv');
}
const hariBenar = (h: number[]) => h.length > 0 && h.every((x) => [0, 1, 2, 3, 4, 5, 6].includes(x));
const sekarangLokal = () => hariIniTeks();
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
function periksaBarang(i: Izin, isi: Omit<KirimBarang, 'stok' | 'varian'>, kecuali?: Barang) {
  const isian: Record<string, string> = {};
  const nama = rapi(isi.nama, 80);
  if (!nama) isian.nama = 'Namanya belum diisi.';
  else if (i.d.barang.some((b) => b !== kecuali && !b.arsip && b.nama.toLowerCase() === nama.toLowerCase())) isian.nama = 'Nama ini udah ada.';
  if (!angkaBenar(isi.harga) || Number(isi.harga) === 0) isian.harga = 'Isi harganya pakai angka.';
  if (!rapi(isi.satuan_dasar, 20)) isian.satuan_dasar = 'Misalnya: bungkus.';
  if (isi.modal && !modalBenar(isi.modal)) isian.modal = 'Isi modalnya pakai angka.';
  if (isi.minimum && !jumlahBenar(isi.minimum)) isian.minimum = 'Isi pakai angka.';
  if (isi.batas_menipis && !jumlahBenar(isi.batas_menipis)) isian.batas_menipis = 'Isi pakai angka.';
  const lain = isi.satuan_lain ?? [];
  if (lain.some((s) => !s.nama.trim() || !lebihNol(s.faktor) || !angkaBenar(s.harga) || Number(s.harga) === 0)) isian.satuan_lain = 'Lengkapi nama, isi, dan harganya.';
  const kode = [isi.kode, ...lain.map((x) => x.kode)].map((x) => rapi(x, 40)).filter(Boolean);
  const punya = kode.length ? i.d.barang.find((b) => b !== kecuali && !b.arsip && b.satuan.some((x) => x.kode && kode.includes(x.kode))) : undefined;
  if (punya) isian.kode = `Kode ini udah dipakai ${punya.nama}.`; else if (new Set(kode).size < kode.length) isian.kode = 'Tiap satuan harus beda kodenya.';
  const grosir = urutTingkat(isi.grosir ?? []);
  if (grosir.length > PALING_TINGKAT) isian.grosir = 'Paling banyak 5 tingkat harga.';
  else if (grosir.some((g) => !lebihNol(g.min) || !angkaBenar(g.harga) || Number(g.harga) === 0)) isian.grosir = 'Isi jumlah minimal dan harganya.';
  else if (grosir[0] && Number(grosir[0].harga) >= Number(isi.harga)) isian.grosir = 'Harga grosirnya harus lebih murah.';
  else if (grosir.some((g, n) => n && keRibu(g.min) === keRibu(grosir[n - 1]!.min))) isian.grosir = 'Ada jumlah minimal yang sama. Bedain, ya.';
  else if (grosir.some((g, n) => n && Number(g.harga) >= Number(grosir[n - 1]!.harga))) isian.grosir = 'Makin banyak belinya, harganya harus makin murah.';
  const isinya = [...(isi.resep ?? []), ...(isi.isi_paket ?? [])];
  if ((isi.resep ?? []).some((r) => !lebihNol(r.jumlah) || !i.d.barang.some((b) => b.id === r.barang_id && !b.arsip && b.jenis === 'bahan'))) isian.resep = 'Lengkapi bahan dan takarannya.';
  else if (kecuali && memutar(kecuali.id, isinya.map((r) => r.barang_id), i.d.barang)) isian[isi.isi_paket?.length ? 'isi_paket' : 'resep'] = 'Bahannya muter ke barang ini sendiri. Coba cek lagi.';
  if ((isi.isi_paket ?? []).some((r) => !lebihNol(r.jumlah) || !i.d.barang.some((b) => b.id === r.barang_id && !b.arsip))) isian.isi_paket = 'Lengkapi isi paketnya.';
  if (isi.jenis === 'paket' && isi.isi_paket && !isi.isi_paket.length) isian.isi_paket = 'Pilih dulu isi paketnya.';
  if (isi.promo && (!angkaBenar(isi.promo.harga) || Number(isi.promo.harga) === 0 || Number(isi.promo.harga) >= Number(isi.harga))) isian.promo = 'Harga promonya harus lebih murah.';
  else if (isi.promo && (!TANGGAL.test(isi.promo.mulai) || !TANGGAL.test(isi.promo.selesai) || isi.promo.selesai < isi.promo.mulai)) isian.promo = 'Isi tanggal mulai dan selesainya.';
  const g = isi.gratis;
  if (g && (!TANGGAL.test(g.mulai) || !TANGGAL.test(g.selesai) || g.selesai < g.mulai)) isian.gratis = 'Isi tanggal mulai dan selesainya.';
  else if (g && (![g.beli, g.gratis].every((n) => Number.isInteger(n) && n > 0) || g.beli > 100 || g.gratis > g.beli)) isian.gratis = 'Gratisnya paling banyak sama dengan yang dibeli, dan belinya sampai 100.';
  if (Object.entries(isi.harga_kelompok ?? {}).some(([id, h]) => !i.bisnis.kelompok_harga?.some((k) => k.id === id) || !angkaBenar(h) || Number(h) === 0)) isian.harga_kelompok = 'Isi harganya pakai angka.';
  if (isi.hpp && isi.hpp.biaya.some((x) => !rapi(x.nama, 60) || !angkaBenar(x.biaya) || !lebihNol(x.jumlah || '1'))) isian.hpp = 'Lengkapi nama dan biayanya.';
  else if (isi.hpp && (!jumlahBenar(isi.hpp.susut) || keRibu(isi.hpp.susut) >= 100000)) isian.susut = 'Isi 0 sampai 99.';
  else if (isi.hpp && !lebihNol(isi.hpp.hasil)) isian.hasil = 'Jadi berapa sekali bikin?';
  return adaSalah(isian) ? isianSalah(isian) : null;
}
function terapkanBarang(b: Barang, i: Izin, isi: Omit<KirimBarang, 'stok' | 'varian'>, nama = rapi(isi.nama, 80)) {
  const dasarnya = rapi(isi.satuan_dasar, 20);
  const idLama = (n: string, faktor: string) => b.satuan.find((s) => (faktor === '1' ? s.faktor === '1' : s.nama === n))?.id ?? idBaru();
  const kodeLama = (id: string) => b.satuan.find((s) => s.id === id)?.kode ?? null;
  const satu = (id: string, kode: string | null | undefined, s: { nama: string; faktor: string; harga: string }) => ({ id, ...s, kode: kode === undefined ? kodeLama(id) : rapi(kode, 40) || null });
  Object.assign(b, {
    jenis: isi.jenis, nama, kelompok: rapi(isi.kelompok, 40) || null, satuan_dasar: dasarnya, batas_menipis: isi.batas_menipis || null, grosir: urutTingkat(isi.grosir ?? []), minimum: isi.minimum || null, resep: isi.resep ?? [],
    satuan: [satu(idLama(dasarnya, '1'), isi.kode, { nama: b.satuan.find((s) => s.faktor === '1' && b.satuan_dasar === dasarnya)?.nama ?? dasarnya, faktor: '1', harga: isi.harga }), ...(isi.satuan_lain ?? []).map((s) => satu(idLama(s.nama.trim(), s.faktor), s.kode, { nama: rapi(s.nama, 30), faktor: dariRibu(keRibu(s.faktor)), harga: s.harga }))],
  });
  if (isi.promo !== undefined) b.promo = isi.promo;
  if (isi.gratis !== undefined) b.gratis = isi.gratis;
  /* Yang tanggalnya sudah lebih dari satu diatur dari menu Stok, supaya tidak ketimpa satu tanggal. */
  const batch = batchnya(b);
  if (isi.kedaluwarsa !== undefined && batch.length < 2) { b.kedaluwarsa = isi.kedaluwarsa || null; if (batch[0]) b.batch = [{ ...batch[0], kedaluwarsa: b.kedaluwarsa }]; else delete b.batch; }
  if (isi.harga_kelompok) b.harga_kelompok = isi.harga_kelompok;
  if (isi.isi_paket) b.isi_paket = isi.jenis === 'paket' ? isi.isi_paket.map((x) => ({ barang_id: x.barang_id, jumlah: dariRibu(keRibu(x.jumlah)) })) : [];
  /* Yang tidak boleh melihat modal juga tidak boleh mengubahnya, walau formulirnya dikirim. */
  if (!i.peran.khusus.includes('modal')) return;
  if (isi.modal !== undefined) b.modal = isi.modal || '0';
  if (isi.hpp !== undefined) {
    const lama = b.hpp;
    b.hpp = isi.hpp && { biaya: isi.hpp.biaya.map((x) => ({ ...x, nama: rapi(x.nama, 60), satuan: rapi(x.satuan, 20) })), susut: isi.hpp.susut, hasil: isi.hpp.hasil, versi: (lama?.versi ?? 0) + 1, patokan: null };
    if (b.hpp) b.hpp.patokan = ((n) => (n === null ? null : String(n)))(hitungHpp(b, i.d.barang).total);
  }
}
const barangKosong = (): Barang => ({ id: idBaru(), jenis: 'barang', nama: '', kelompok: null, satuan_dasar: '', satuan: [], stok: null, batas_menipis: null, grosir: [], kedaluwarsa: null, resep: [], arsip: false });
const keluarkanBarang = (i: Izin, { modal, hpp, ...b }: Barang): Barang => (i.peran.khusus.includes('modal') ? { ...b, modal: String(modalBarang({ ...b, modal, hpp }, i.d.barang) ?? 0), ...(hpp && { hpp }) } : { ...b, ...(hpp && { bikin: { hasil: hpp.hasil, susut: hpp.susut } }) });

/* Keranjang, retur, dan persetujuan */
const SALES_AWAL = { cara: 'usaha' as const, persen: 0 };
type IsiKeranjang = { isi: PilihBarang[]; diskon?: Potongan | null; pelanggan_id?: string | null; asal_harga?: string | null };
function susunKeranjang(i: Izin, k: IsiKeranjang): { baris: BarisNota[]; total: number; diskon: Potongan | null; kelompok: string | null } | Gagal {
  const cara = caraSusun(i, k.pelanggan_id ? cariPelanggan(i, null, k.pelanggan_id) : undefined, k.asal_harga);
  const h = susunBaris(i.d, aktifDi(i.r), k.isi, cara);
  if ('ok' in h) return h;
  if (!h.baris.length) return gagal('isian_salah', 'Keranjangnya masih kosong.');
  const diskon = rapikanPotongan(k.diskon);
  const n = hitungNota(h.baris, diskon);
  return 'salah' in n ? DISKON_LEWAT() : { baris: n.baris, total: n.total, diskon, kelompok: cara.asal ?? cara.kelompok ?? null };
}
/** Isi yang menentukan harga. Kalau berubah sedikit saja, persetujuannya hangus. */
const sidikKeranjang = (k: IsiKeranjang) => JSON.stringify([k.isi.map((x) => [x.barang_id, x.satuan_id, x.jumlah, rapikanPotongan(x.diskon), x.harga ?? null, x.senilai ?? null]), rapikanPotongan(k.diskon), k.pelanggan_id ?? null, k.asal_harga ?? null]);
function periksaRetur(t: Transaksi, { baris, alasan }: Pick<KirimRetur, 'baris' | 'alasan'>): { ambil: { b: BarisNota; j: string; nilai: number }[]; total: number; tambahan: Tambahan[] } | Gagal {
  if (!alasan.trim()) return isianSalah({ alasan: 'Tulis alasannya biar gampang dicek nanti.' });
  if (t.jenis !== 'jual' || t.status === 'dikembalikan') return gagal('sudah_lewat', 'Nota ini nggak bisa dikembaliin lagi.');
  if (t.kerjaan_id) return gagal('sudah_lewat', 'Uangnya punya kerjaan. Batalin dari kerjaannya, ya.');
  const pilih = t.baris.map((b, n) => { const sisa = keRibu(b.jumlah) - keRibu(b.kembali); return { b, sisa, j: baris ? baris.find((x) => x.urutan === n)?.jumlah ?? '0' : dariRibu(sisa) }; });
  if (pilih.some(({ j, sisa }) => !jumlahBenar(j) || keRibu(j) > sisa)) return isianSalah({ baris: 'Jumlahnya lebih dari yang dibeli.' });
  const ambil = pilih.filter(({ j }) => keRibu(j) > 0).map(({ b, j }) => ({ b, j: dariRibu(keRibu(j)), nilai: nilaiRetur(b, j) }));
  if (t.baris.length && !ambil.length) return isianSalah({ baris: 'Pilih dulu yang dikembaliin.' });
  if (!t.baris.length) return { ambil, total: Number(t.total), tambahan: [] };
  const tambahan = tambahanRetur(t, pilih.map(({ j }) => j));
  return { ambil, total: jumlahkan(ambil.map((x) => x.nilai)) + jumlahTambahan(tambahan), tambahan };
}
/** Uang kembali sebesar harga yang benar-benar dibayar, bukan harga di daftar barang. */
function prosesRetur(i: Izin, id: string, isi: KirimRetur, diminta?: string): Transaksi | Gagal {
  const t = i.d.transaksi.find((x) => x.id === id);
  if (!t) return TANPA_IZIN();
  const h = periksaRetur(t, isi);
  if ('ok' in h) return h;
  /* Yang belum dibayar cukup dipotong dari utangnya. Sisanya baru keluar sebagai uang. */
  const p = i.r.pelanggan.find((x) => (t.pelanggan_id ? x.id === t.pelanggan_id : x.nama === t.pelanggan));
  const masihUtang = t.utang !== undefined ? Number(t.utang) : t.cara_bayar === 'nanti' ? Math.min(Number(t.total), Number(p?.belum_bayar ?? 0)) : 0;
  const potongUtang = Math.min(h.total, masihUtang);
  const keluar = h.total - potongUtang;
  const cara = isi.cara && isi.cara !== 'nanti' ? isi.cara : [...bagianBayar(t)].filter((b) => b.cara !== 'nanti').sort((a, b) => Number(b.jumlah) - Number(a.jumlah))[0]?.cara ?? 'tunai';
  if (keluar > 0 && cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
  const kurang = keluar > 0 && cara === 'tunai' ? laciKurang(i, keluar) : null;
  if (kurang) return kurang;
  const balik = yangBalik(i.d, aktifDi(i.r), h.ambil);
  const hasil = h.ambil.map(({ b, j, nilai }): BarisNota => { const poin = b.poin ? nilaiRetur({ ...b, total: b.poin }, j) : 0; b.kembali = dariRibu(keRibu(b.kembali) + keRibu(j)); const { potong_nota: _, diskon: _d, senilai: _s, ditagih: _t, poin: _p, keluar: _k, ...polos } = b; return { ...polos, ...(poin > 0 && { poin: String(poin) }), jumlah: j, total: String(nilai), kembali: '0' }; });
  if (isi.layak) balikinStok(i, balik, 'Barang balik dari pembeli', t.nomor);
  /* Uangnya balik tapi barangnya nggak bisa dijual lagi, jadi modalnya tetap hilang. */
  else catatSusut(i, jumlahkan(hasil.map((b) => kaliModal(b.modal ?? '0', b.jumlah))));
  if (t.baris.every((b) => keRibu(b.kembali) >= keRibu(b.jumlah))) {
    t.status = 'dikembalikan';
    const k = i.d.kerjaan.find((x) => x.modul === 'dapur' && x.nomor === t.nomor);
    if (k && !k.dibatalkan) k.dibatalkan = { waktu: sekarang(), oleh: pelaku(i), alasan: rapi(isi.alasan, 200) };
  }
  if (potongUtang > 0) { t.utang = String(masihUtang - potongUtang); if (p) p.belum_bayar = String(Math.max(Number(p.belum_bayar) - potongUtang, 0)); }
  const bayar = ([['nanti', potongUtang], [cara, keluar]] as [CaraBayar, number][]).filter(([, n]) => n > 0).map(([c, n]) => ({ cara: c, jumlah: String(-n) }));
  catat(i, `Kembaliin ${t.nomor} senilai Rp${h.total.toLocaleString('id-ID')}`);
  const poin = jumlahkan(hasil.map((b) => Number(b.poin ?? 0)));
  const r = transaksiBaru(i, { jenis: 'retur', ...(h.tambahan.length > 0 && { tambahan: h.tambahan.map((x) => ({ ...x, jumlah: String(-Number(x.jumlah)) })) }), ...(poin > 0 && { poin: String(poin) }), ringkas: `Kembali ${t.baris.length ? ringkasBaris(hasil) : t.ringkas}`, total: String(-h.total), cara_bayar: bayar[0]?.cara ?? cara, ...(bayar.length > 1 && { bayar }), baris: hasil, pelanggan: t.pelanggan, pelanggan_id: t.pelanggan_id ?? null, asal: t.nomor, catatan: rapi(diminta ? `${isi.alasan} (diminta ${diminta})` : isi.alasan, 200) }, 'R');
  /* Poin yang balik dihitung dari rupiah yang udah balik semuanya, jadi retur sedikit-sedikit tetap pas. */
  if (poin && p) {
    const banyak = (sampai: number) => Math.floor(sampai / (t.poin_nilai ?? 1));
    const semua = jumlahkan(i.d.transaksi.filter((x) => x.asal === t.nomor && x.jenis === 'retur').map((x) => Number(x.poin ?? 0)));
    geserPoin(i, p, 'balik', banyak(semua) - banyak(semua - poin), r.nomor);
  }
  hadiahPoin(i, i.d, t);
  return r;
}
const dipegang = (i: Izin) => jumlahkan(i.r.pelanggan.map((p) => Math.max(sisaPoin(p), 0)));
/** Saldo poin selalu sama dengan jumlah catatannya. Aturannya sama dengan server. */
function geserPoin(i: Pick<Izin, 'r' | 'bisnis'>, p: Pelanggan, jenis: GerakPoin['jenis'], n: number, nomor: string) {
  if (!n) return;
  const tulis = (j: GerakPoin['jenis'], poin: number, no: string | null) => { i.r.poin = [...(i.r.poin ?? []), { id: idBaru(), waktu: sekarang(), jenis: j, poin, nomor: no, pelanggan_id: p.id }]; p.poin = (p.poin ?? 0) + poin; };
  if (jenis !== 'tarik' && (p.poin ?? 0) > 0 && sisaPoin(p) <= 0) tulis('hangus', -p.poin!, null);
  if ((p.poin ?? 0) <= 0) p.poin_sampai = null;
  const selamanya = (p.poin ?? 0) > 0 && !p.poin_sampai;
  const { bulan } = i.bisnis.poin ?? POIN_AWAL;
  if (jenis !== 'tarik') {
    const nanti = new Date(); nanti.setMonth(nanti.getMonth() + bulan);
    if (!bulan) p.poin_sampai = null; else if (!selamanya && (!p.poin_sampai || nanti > new Date(p.poin_sampai))) p.poin_sampai = nanti.toISOString();
  }
  tulis(jenis, n, nomor);
}
/** Kerjaan dapat poin sesudah beres dan lunas, dari uang yang benar-benar masuk. Aturannya dikunci waktu dicatat. Sama dengan server. */
function samakanPoin(r: Ruang | undefined) {
  const bisnis = r?.sesi.bisnis[0];
  if (!r || !bisnis) return;
  const nyala = aktifDi(r).has('poin'), { belanja, poin } = bisnis.poin ?? POIN_AWAL;
  for (const d of Object.values(r.cabang)) for (const k of d.kerjaan) {
    if (k.poin_aturan === undefined) k.poin_aturan = nyala && k.modul !== 'produksi' && !(k.modul === 'dapur' && d.transaksi.some((t) => t.nomor === k.nomor && !t.kerjaan_id)) ? { belanja, poin } : null;
    if (!k.poin_aturan) continue;
    const milik = r.pelanggan.find((p) => p.nama === k.pelanggan);
    const hak = milik && beresKomisi(r, k) && Number(k.dibayar) >= Number(k.total) ? poinDapat(Number(k.dibayar) - jumlahTambahan(k.tambahan), k.poin_aturan) : 0;
    const lama = k.poin_dapat ? r.pelanggan.find((p) => p.id === k.poin_dapat!.pelanggan_id) : undefined;
    if (lama && lama.id !== milik?.id) { geserPoin({ r, bisnis }, lama, 'tarik', -k.poin_dapat!.poin, k.nomor); k.poin_dapat = null; }
    const beda = hak - (k.poin_dapat?.poin ?? 0);
    if (!milik || !beda) continue;
    geserPoin({ r, bisnis }, milik, beda < 0 ? 'tarik' : 'dapat', beda, k.nomor);
    k.poin_dapat = hak ? { pelanggan_id: milik.id, poin: hak } : null;
  }
}
/** Menyamakan poin satu nota dengan yang benar-benar udah dibayar. Aman dipanggil berkali-kali. */
function hadiahPoin(i: Izin, d: IsiCabang, t: Transaksi) {
  const p = t.poin_aturan ? i.r.pelanggan.find((x) => x.id === t.pelanggan_id) : undefined;
  if (!p) return;
  const bersih = hargaKerja(t) + jumlahkan(d.transaksi.filter((x) => x.asal === t.nomor && x.jenis === 'retur').map(hargaKerja));
  const beda = (Number(t.utang ?? 0) > 0 ? 0 : poinDapat(bersih, t.poin_aturan!)) - (t.poin_dapat ?? 0);
  geserPoin(i, p, beda < 0 ? 'tarik' : 'dapat', beda, t.nomor);
  t.poin_dapat = (t.poin_dapat ?? 0) + beda;
}
/** Utang lama dilunasi duluan. Utang dari sebelum pakai BantuUMKM tidak punya nota, jadi itu yang paling dulu. */
function bagiPelunasan(i: Izin, p: Pelanggan, jumlah: number) {
  const nota = Object.values(i.r.cabang).flatMap((d) => d.transaksi).filter((t) => t.pelanggan_id === p.id && Number(t.utang ?? 0) > 0).sort((a, b) => a.waktu.localeCompare(b.waktu));
  let sisa = Math.max(jumlah - Math.max(Number(p.belum_bayar) - jumlahkan(nota.map((t) => Number(t.utang))), 0), 0);
  for (const t of nota) { const n = Math.min(sisa, Number(t.utang)); t.utang = String(Number(t.utang) - n); sisa -= n; if (n) hadiahPoin(i, Object.values(i.r.cabang).find((d) => d.transaksi.includes(t))!, t); }
}
type AsalPermintaan = { p: Permintaan; tahan?: Tahanan; kerjaan?: Kerjaan; retur?: NonNullable<IsiCabang['minta_retur']>[number] };
/** Yang bisa memutuskan melihat semuanya, yang meminta cuma melihat miliknya. */
function daftarPermintaan(i: Izin): AsalPermintaan[] {
  const bolehHarga = (persen: number, minta: string) => i.peran.id === PEMILIK || (batasDiskon(i.peran) >= persen && !!i.peran.hak.kasir && minta !== pelaku(i));
  const bolehRetur = ['buat', 'kelola'].includes(i.peran.hak.transaksi ?? '');
  const semua: AsalPermintaan[] = [
    ...(i.d.tahan ?? []).filter((t) => t.izin?.status === 'menunggu').map((t) => { const h = susunKeranjang(i, t); const persen = 'ok' in h ? 100 : persenPotongan(h.baris); return { tahan: t, p: { id: t.id, jenis: 'harga' as const, waktu: t.waktu, oleh: t.oleh, judul: t.ringkas, alasan: t.izin!.alasan, awal: t.awal, total: t.total, persen, boleh: bolehHarga(persen, t.oleh) } }; }),
    ...i.d.kerjaan.filter((k) => k.izin_harga?.status === 'menunggu' && !k.dibatalkan).map((k) => { const persen = persenPotongan(k.barang); return { kerjaan: k, p: { id: k.id, jenis: 'kerjaan' as const, waktu: k.dibuat ?? sekarang(), oleh: k.izin_harga!.oleh, judul: `${k.nomor} ${k.judul}`, alasan: k.izin_harga!.alasan, awal: String(jumlahkan(k.barang.map(nilaiAwal)) + Number(k.biaya_lain ?? 0)), total: String(hargaKerja(k)), persen, boleh: bolehHarga(persen, k.izin_harga!.oleh) } }; }),
    ...(i.d.minta_retur ?? []).flatMap((r) => { const t = i.d.transaksi.find((x) => x.id === r.transaksi_id); return t ? [{ retur: r, p: { id: r.id, jenis: 'retur' as const, waktu: r.waktu, oleh: r.oleh, judul: `${t.nomor} ${t.ringkas}`, alasan: r.isi.alasan, awal: t.total, total: String(-r.nilai), persen: 0, boleh: bolehRetur } }] : []; }),
  ];
  return semua.filter(({ p }) => p.boleh || p.oleh === pelaku(i)).sort((a, b) => b.p.waktu.localeCompare(a.p.waktu));
}

/** Belanja paket cuma urusan pemilik. Petugas yang lagi membantu dari admin juga nggak boleh membelikan. */
const jumlahPakai = (i: Izin) => ({ cabang: i.bisnis.cabang.filter((c) => !c.istirahat).length, karyawan: i.r.karyawan.filter((k) => k.aktif).length });
const paketKini = (i: Izin): PaketKu => ({ langganan: i.r.sesi.langganan, dipakai: jumlahPakai(i), jatah: jatahPaket(i.r.sesi.langganan, i.r.tambahanku?.punya), tagihan: i.r.tambahanku?.tagihan ?? [] });
/** Pesan kalau jatahnya udah penuh. */
const jatahPenuh = (i: Izin, apa: 'cabang' | 'karyawan'): Gagal | null => { const j = jatahPaket(i.r.sesi.langganan, i.r.tambahanku?.punya)[apa]; return jumlahPakai(i)[apa] >= j ? gagal('jatah_habis', `Paket ${i.r.sesi.langganan.paket} cuma buat ${j} ${apa}. Ganti paketnya dulu di menu Paket dan tagihan.`) : null; };
function tiketBaru(i: Izin, kelompok: string, judul: string, isi: string): Bantuan {
  const semua = (i.r.bantuan ??= []);
  const t: Bantuan = { id: idBaru(), nomor: `T-${String(semua.length + 1).padStart(4, '0')}`, judul, kelompok, status: 'baru', dibuat: sekarang(), pesan: [{ id: idBaru(), waktu: sekarang(), dari: 'pelanggan', oleh: i.r.sesi.pengguna.nama, isi }] };
  semua.unshift(t);
  return t;
}
const cariUndangan = (s: Simpanan, kode: string) => { for (const r of Object.values(s.ruang)) { const k = r.karyawan.find((x) => x.undangan?.kode === kode.trim().toUpperCase()); if (k) return +new Date(k.undangan!.sampai) > Date.now() && k.aktif ? { r, k } : null; } return null; };
const UNDANGAN_MATI = () => gagal('undangan_mati', 'Undangannya udah dipakai atau lewat waktunya. Minta yang baru ke pemilik usaha, ya.');
/** Yang masih dikerjakan, dari semua cabang. */
const kerjaTerbuka = (i: Izin) => Object.values(i.r.cabang).flatMap((d) => d.kerjaan).filter((k) => !k.dibatalkan && k.tahap !== alurModul(i.bisnis.pola, k.modul)?.at(-1)).length;
/** Harga dan jatahnya dari tawaran tim di obrolan itu, bukan dari layar. */
function hitungKhusus(i: Izin, tiketId: string): ReturnType<typeof tawarkanPaket> | Gagal {
  const t = i.r.bantuan?.find((x) => x.id === tiketId);
  const k = t?.tawaran;
  if (!t || !k || !['menunggu', 'siap', 'jalan'].includes(k.status)) return gagal('dilarang', 'Modulnya belum siap, jadi belum perlu dibayar.');
  if (k.status === 'menunggu') {
    if (k.berlaku && Date.now() > +new Date(k.berlaku)) return gagal('dilarang', 'Tawarannya udah lewat waktunya. Minta yang baru di obrolan ini, ya.');
    /* Masanya baru dihitung waktu modulnya jalan, jadi langganan yang sekarang nggak berubah. */
    return { ok: true, langganan: i.r.sesi.langganan, tawaran: { baris: [{ judul: `Paket ${KHUSUS}, bulan pertama`, ket: k.nama, jumlah: k.sewa }], total: k.sewa, mulai: sekarang(), sampai: sekarang(), langsung: true, berlaku: new Date(Date.now() + 15 * 60000).toISOString(), titipan: true } };
  }
  return tawarkanKhusus({ nama: k.nama, sewa: k.sewa, cabang: k.cabang, karyawan: k.karyawan, tiket: t.id }, i.r.sesi.langganan, jumlahPakai(i), i.r.tambahanku?.punya ?? []);
}
/** Hitung ulang dari server, bukan dari angka yang dikirim layar. */
function rincianBayar(i: Izin, u: UntukBayar): { baris: Pembayaran['baris']; total: string } | Gagal {
  if (u.jenis === 'alat') {
    const p = i.r.pesananAlat?.find((x) => x.id === u.pesanan);
    if (!p || p.status !== 'menunggu' || !p.total) return gagal('dilarang', 'Pesanan ini belum bisa dibayar.');
    return { baris: [{ judul: `Alat kasir ${p.nomor}`, ket: p.baris.map((b) => `${b.jumlah} ${b.nama}`).join(', '), jumlah: p.total }], total: p.total };
  }
  const h = u.jenis === 'paket' ? tawarkanPaket(u, i.r.sesi.langganan, jumlahPakai(i), i.r.tambahanku?.punya ?? []) : u.jenis === 'tambahan' ? tawar(i, u) : u.jenis === 'khusus' ? hitungKhusus(i, u.tiket) : null;
  if (!h) return gagal('isian_salah', 'Yang mau dibayar nggak dikenal.');
  if ('galat' in h) return h;
  return h.ok ? h.tawaran : isianSalah(h.isian);
}
/** Kode contoh, nggak bisa dibayar beneran. */
const kodeBaru = (p: Pembayaran) => Object.assign(p, { ...ongkosBayar(p.total), kode_bayar: `CONTOH-${p.nomor}-${idBaru()}`, kode_sampai: p.berlaku });
const segarkanBayar = (r: Ruang) => r.pembayaran?.forEach((p) => { if (p.status === 'menunggu' && Date.now() >= +new Date(p.berlaku)) p.status = 'lewat'; });
const uangKu = (r: Ruang): UangBalikKu => (r.balik ??= { daftar: [], rekening: null, saldo: '0', gerak: [], cair: [] });
function geserSaldo(u: UangBalikKu, jenis: UangBalikKu['gerak'][number]['jenis'], jumlah: number, ket: string) { u.saldo = String(Number(u.saldo) + jumlah); u.gerak.unshift({ jenis, jumlah: String(jumlah), ket, waktu: sekarang() }); }
const ALAT_KOSONG = { ongkir: '0', datang: null, perkiraan: null, lacak: '', seri: [] as PesananAlat['seri'], uji: [] as PesananAlat['uji'] };
const KHUSUS_KOSONG = { alur: '', tidak_termasuk: [] as string[], tanggal_jadi: null, berlaku: null, lewat: false, min_bulan: 0, bayar_dulu: true, jadi: [] as number[], kabar: '', kabar_pada: null, dicoba_sampai: null, titipan: null };
/** Yang dibeli dipasang di sini, dan cuma dipanggil setelah uangnya benar-benar masuk. */
function pasangBelian(i: Izin, b: Pembayaran): Gagal | null {
  const u = b.untuk;
  const milik = (i.r.tambahanku ??= { punya: [], tagihan: [] });
  if (u.jenis === 'alat') {
    const p = i.r.pesananAlat?.find((x) => x.id === u.pesanan);
    if (!p || p.status !== 'menunggu') return gagal('dilarang', 'Pesanannya udah berubah.');
    p.status = 'dibayar'; p.riwayat.push({ waktu: sekarang(), status: 'dibayar' });
  } else if (u.jenis === 'paket') {
    const h = tawarkanPaket(u, i.r.sesi.langganan, jumlahPakai(i), milik.punya);
    if (!h.ok) return isianSalah(h.isian);
    i.r.sesi.langganan = h.langganan;
  } else if (u.jenis === 'khusus') {
    const h = hitungKhusus(i, u.tiket);
    if ('galat' in h) return h;
    if (!h.ok) return isianSalah(h.isian);
    i.r.sesi.langganan = h.langganan;
    const k = i.r.bantuan!.find((x) => x.id === u.tiket)!.tawaran!;
    if (k.status === 'menunggu') Object.assign(k, { status: 'dibuat', titipan: b.id }); else k.status = 'jalan';
  } else {
    const h = tawar(i, u);
    if (!h.ok) return isianSalah(h.isian);
    const t = katalogTambahan().find((x) => x.kunci === u.kunci)!;
    const waktu = sekarang();
    const banyak = bisaDitambah(t) && !t.jatah ? u.jumlah : 1;
    const perpanjang = t.tagihan === 'bulan' && u.perpanjang;
    for (const x of h.sasaran) {
      const lama = x.lama && milik.punya.find((p) => p.id === x.lama!.id);
      const saldo = t.tagihan === 'kredit' ? (lama?.saldo ?? 0) + t.isi * banyak : null;
      if (lama) Object.assign(lama, { sampai: x.sampai, saldo, perpanjang, ...(lama.sampai && !masihJalan(lama) && { dibeli: waktu }) });
      else milik.punya.unshift({ id: idBaru(), kunci: t.kunci, cabang_id: x.cabang_id, dibeli: waktu, sampai: x.sampai, perpanjang, saldo, jumlah: banyak, isi: t.isi } satisfies TambahanKu);
    }
    if (t.kunci === 'setup') {
      const x = tiketBaru(i, 'Jasa', t.nama, 'Udah dibayar. Pilih tiga waktu yang cocok di sini, nanti tim kami ambil salah satunya.');
      Object.assign(x.pesan[0]!, { dari: 'tim', oleh: 'BantuUMKM' }); x.sesi = sesiBaru(idBaru, banyak, true, b.id);
    }
    else if (t.tagihan === 'jasa') tiketBaru(i, 'Jasa', t.nama, `Udah dibayar buat ${banyak} ${t.per}. Tolong kabarin jadwalnya, ya.`);
    i.r.sesi.langganan = h.langganan;
  }
  milik.tagihan.unshift({ id: b.id, nomor: b.nomor, waktu: sekarang(), baris: b.baris, total: b.total });
  return null;
}
/** Satu pintu buat kabar dari penyedia bayar. Yang dobel, telat, atau nominalnya beda nggak mengubah apa-apa. */
function terimaKabar(s: Simpanan, r: Ruang, id: string, k: KabarBayar): Pembayaran | null {
  const b = r.pembayaran?.find((x) => x.id === id);
  const jadi = bacaKabar(k);
  if (!b || !jadi || Number(k.gross_amount) !== Number(b.total) || !bolehPindah(b.status, jadi)) return null;
  const bisnis = r.sesi.bisnis[0]!;
  const i: Izin = { s, r, bisnis, peran: r.daftarPeran.find((p) => p.id === PEMILIK)!, hak: 'kelola', tugas: null, d: r.cabang[bisnis.cabang[0]!.id]! };
  const telat = !['menunggu', 'dicek'].includes(b.status);
  Object.assign(b, { status: jadi, cara: k.payment_type, ...(jadi === 'lunas' && { dibayar: sekarang() }) });
  if (jadi === 'dikembalikan') r.bantuan?.forEach((t) => t.sesi?.forEach((x) => { if (x.tagihan_id === b.id && x.status !== 'selesai') Object.assign(x, { status: 'batal', pilihan: [], versi: x.versi + 1 }); }));
  if (jadi === 'dikembalikan') tiketBaru(i, 'Tagihan', `Pengembalian ${b.nomor}`, `Uang ${b.nomor} dikembalikan. Tolong cek paket atau fiturnya, ya.`);
  if (jadi !== 'lunas') return b;
  /* Uangnya udah masuk tapi pesanannya berubah: jangan ditebak, biar tim yang cek. */
  const macet = telat ? gagal('telat', 'Bayarnya masuk setelah tagihannya ditutup.') : pasangBelian(i, b);
  if (macet) tiketBaru(i, 'Tagihan', `Cek pembayaran ${b.nomor}`, `Uangnya udah masuk, tapi belum bisa dipasang otomatis. ${Object.values(macet.galat.isian)[0] ?? macet.galat.pesan}`);
  catat(i, `Pembayaran ${b.nomor} lunas, ${b.total} rupiah`);
  return b;
}

type BukaAbsen = { i: Izin; aku: Karyawan | null; toleransi: number; sejak: string };
const zonaDi = (b: Bisnis, cabang?: string) => (b.cabang.find((c) => c.nama === cabang) ?? b.cabang[0]!).zona_waktu;
function bukaAbsensi(bisnisId: string, menulis: boolean): BukaAbsen | Gagal {
  const i = izin('absensi', menulis, { bisnisId });
  if (!i) return TANPA_IZIN();
  const kunci = perluPaket(i, 'absensi');
  if (kunci) return kunci;
  if (!aktifDi(i.r).has('absensi')) return gagal('belum_nyala', 'Absensinya belum dinyalain.');
  return { i, aku: i.s.bantuan ? null : orangnya(i.r, i.peran, i.s.orang) ?? null, toleransi: i.bisnis.absensi?.toleransi ?? TOLERANSI_AWAL, sejak: i.bisnis.absensi?.sejak ?? tanggalDi(zonaDi(i.bisnis)) };
}
/** "Sendiri" cuma catatannya sendiri. Selain itu ikut cabang tugasnya. */
function bolehLihatAbsen({ i, aku }: BukaAbsen, k: Karyawan) {
  if (k.id === aku?.id) return true;
  return i.hak !== 'sendiri' && (!i.tugas || i.bisnis.cabang.find((c) => c.id === i.tugas)?.nama === k.cabang);
}
const denganFoto = (r: Ruang, x: Absen): Absen => { const ada = (saat: 'masuk' | 'pulang') => !!r.fotoAbsen?.some((f) => f.id === x.id && f.saat === saat); return { ...x, foto: { masuk: ada('masuk'), pulang: ada('pulang') } }; };
/** Nggak ada yang boleh ngatur absennya sendiri. */
const bolehAturAbsen = (a: BukaAbsen, k: Karyawan) => a.i.hak === 'kelola' && k.id !== a.aku?.id && bolehLihatAbsen(a, k);
const pembeli = (i: Izin | null): i is Izin => pemilikAja(i) && !i.s.bantuan;
const tawar = (i: Izin, isi: MintaTambahan) => tawarkan(isi, { sub: cariSub(i.bisnis.subkategori)!, cabang: i.bisnis.cabang, punya: i.r.tambahanku?.punya ?? [], langganan: i.r.sesi.langganan });

const TOKO_ONLINE = buatTokoContoh<Izin>({
  izin, tunggu, simpan, ok, gagal, tanpaIzin: TANPA_IZIN, catat, pelaku, punya: (i) => !perluTambahan(i, { nama: '', tambahan: 'storefront' }),
  /** Ongkirnya udah disepakati di toko, jadi nggak ikut sakelar ongkir kasir. */
  async tambahKerjaan(cabang, isi) {
    const atur = (biaya: Bisnis['biaya']) => { const s = baca(), b = s.ruang[s.aktif ?? '']?.sesi.bisnis.find((x) => x.cabang.some((c) => c.id === cabang)), lama = b?.biaya; if (b) { b.biaya = biaya; tulis(s); } return lama; };
    const lama = atur(undefined);
    atur({ ...(lama ?? TANPA_ATURAN), ongkir: true });
    const h = await layananContoh.tambahKerjaan(cabang, 'pesanan', isi);
    atur(lama);
    return h;
  },
});

export const layananContoh: Layanan = {
  ...TOKO_ONLINE,
  async petaUsaha() { return ok(peta); },
  async ceritakan(g) {
    await tunggu(700);
    const pesan = g.pesan.trim();
    if (!pesan || pesan.length > 500) return gagal('isian_salah', 'Ceritanya 1 sampai 500 huruf, ya.');
    return ok(jawabCerita({ ...g, pesan }));
  },
  async daftar(k) {
    await tunggu(900);
    const wa = rapikanWa(k.nomor_wa);
    const isian: Record<string, string> = {};
    if (!k.nama.trim()) isian.nama = 'Namanya belum diisi.';
    if (!wa) isian.nomor_wa = 'Nomornya belum benar.';
    if (k.email && !emailBenar(k.email)) isian.email = 'Emailnya belum benar.';
    const sandi = periksaSandi(k.kata_sandi, k.nomor_wa);
    if (sandi) isian.kata_sandi = sandi;
    const sub = cariSub(k.usaha.subkategori) ?? (k.pengajuan && peta.kategori.flatMap((x) => x.subkategori).find((s) => s.pola === k.pengajuan!.pola_sementara));
    if (!sub || !k.usaha.nama_usaha?.trim()) isian.usaha = 'Data usahanya belum lengkap.';
    const alur = sub && k.usaha.alur?.length ? rapikanAlur(sub.kunci, k.usaha.alur) : undefined;
    if (alur === null || alur?.some((x) => cariAlur(x)?.tambahan)) isian.usaha = 'Pilih lagi cara usahamu jalan, ya.';
    if (adaSalah(isian) || !wa || !sub) return isianSalah(isian);
    const s = baca();
    if (Object.values(s.ruang).some((r) => !r.contoh && r.sesi.pengguna.nomor_wa === wa)) return isianSalah({ nomor_wa: 'Nomor ini udah pernah daftar di browser ini. Masuk aja, ya.' });
    const nama = rapi(k.usaha.nama_usaha, 80);
    const banyak = Math.min(Math.max(k.usaha.jumlah_cabang ?? 1, 1), 50);
    const bisnis = susunBisnis(0, nama, sub.kunci, Array.from({ length: banyak }, (_, i) => (i ? `Cabang ${i + 1}` : nama)));
    if (alur) bisnis.alur = alur;
    const r = ruangBaru(rapi(k.nama, 80), wa, k.email, bisnis, [...sub.modul_tambahan, ...k.usaha.modul_tambahan.filter((m) => sub.modul_opsional.includes(m))]);
    s.ruang[bisnis.id] = r; s.aktif = bisnis.id; s.peran = PEMILIK;
    return simpan(s, r.sesi);
  },
  async masuk(nomorWa, kataSandi) {
    await tunggu(700);
    const s = baca();
    const wa = rapikanWa(nomorWa);
    const r = Object.values(s.ruang).find((x) => !x.contoh && x.sesi.pengguna.nomor_wa === wa);
    if (!r || kataSandi.length < 8) return gagal('gagal_masuk', 'Nomor WA atau kata sandinya nggak cocok.');
    s.aktif = r.sesi.bisnis[0]!.id; s.peran = PEMILIK;
    return simpan(s, r.sesi);
  },
  async keluar() { const s = baca(); s.aktif = null; return simpan(s, null); },
  async sesi() {
    const s = baca();
    const r = s.aktif ? s.ruang[s.aktif] : undefined;
    const peran = r?.daftarPeran.find((p) => p.id === s.peran);
    if (!r || !peran) return gagal('belum_masuk', 'Masuk dulu, ya.');
    return ok({ ...r.sesi, hapus_pada: r.tutup ?? null, pengguna: { ...r.sesi.pengguna, nama: pelaku({ r, peran, s: { ...s, bantuan: undefined } }) }, penugasan: r.sesi.penugasan.map((p) => ({ ...p, cabang_id: s.bantuan ? null : cabangTugas(r, peran, s.orang), peran: peran.id, jabatan: peran.nama, khusus: peran.khusus, batas_diskon: batasDiskon(peran) })) });
  },
  async mintaKodeSandi(email) { await tunggu(600); return emailBenar(email) ? ok(null) : gagal('isian_salah', 'Emailnya belum benar.', { email: 'Emailnya belum benar.' }); },
  async cekKode(_dari, _akun, kode) { await tunggu(500); return kode === KODE_CONTOH ? ok(null) : gagal('kode_salah', 'Kodenya salah atau udah lewat waktunya.', { kode: 'Kodenya salah atau udah lewat waktunya.' }); },
  async gantiSandi(_email, kode, kataSandi) {
    await tunggu(700);
    if (kode !== KODE_CONTOH) return gagal('kode_salah', 'Kodenya salah atau udah lewat waktunya.', { kode: 'Kodenya salah atau udah lewat waktunya.' });
    const salah = periksaSandi(kataSandi);
    if (salah) return gagal('isian_salah', salah, { kata_sandi: salah });
    const s = baca(), r = Object.values(s.ruang).find((x) => !x.contoh);
    if (!r) return gagal('kode_salah', 'Belum ada akun di browser ini. Daftar dulu, ya.');
    s.aktif = r.sesi.bisnis[0]!.id; s.peran = PEMILIK;
    return simpan(s, r.sesi);
  },
  async caraPulih() { return ok({ wa: true, wa_berhenti: false, email: true }); },
  async mintaKodeWa(nomorWa) { await tunggu(600); return rapikanWa(nomorWa) ? ok(PESAN_WA) : isianSalah({ nomor_wa: 'Nomornya belum benar.' }); },
  gantiSandiWa: (_nomor, kode, kataSandi) => layananContoh.gantiSandi('', kode, kataSandi),
  gantiSandiTim: (_nomor, kode, kataSandi) => layananContoh.gantiSandi('', kode, kataSandi),
  async bantuanMasuk() { return ok(null); },
  async tolakBantuanMasuk() { return ok(null); },
  async buktikanNomor() { await tunggu(300); return ok(PESAN_WA); },
  async cekNomor(kode) {
    await tunggu(300);
    const s = baca();
    const r = s.aktif ? s.ruang[s.aktif] : undefined;
    if (!r || kode !== KODE_CONTOH) return gagal('kode_salah', 'Kodenya salah atau udah lewat waktunya.', { kode: 'Kodenya salah atau udah lewat waktunya.' });
    r.sesi.pengguna.nomor_dicek = true;
    return simpan(s, null);
  },
  async mintaKodeEmail(email, kataSandi) {
    await tunggu(300);
    if (!emailBenar(email)) return isianSalah({ email: 'Emailnya belum benar.' });
    const s = baca();
    if (!kataSandi && s.aktif && s.ruang[s.aktif]?.sesi.pengguna.email_dicek) return isianSalah({ kata_sandi: 'Kata sandinya belum diisi.' });
    emailBaru = email;
    return ok(null);
  },
  async cekEmail(kode) {
    await tunggu(300);
    const s = baca();
    const r = s.aktif ? s.ruang[s.aktif] : undefined;
    if (!r || !emailBaru || kode !== KODE_CONTOH) return gagal('kode_salah', 'Kodenya salah atau udah lewat waktunya.', { kode: 'Kodenya salah atau udah lewat waktunya.' });
    Object.assign(r.sesi.pengguna, { email: emailBaru, email_dicek: true });
    return simpan(s, null);
  },
  async pilihUsaha() { return ok(null); },
  async modul(bisnisId) {
    const i = izin('ringkasan', false, { bisnisId });
    if (!i) return TANPA_IZIN();
    return ok([...aktifDi(i.r)].flatMap((kunci) => { const hak = cariModul(kunci)!.halaman ? i.peran.hak[kunci] : 'lihat'; return hak ? [{ kunci, hak }] : []; }));
  },
  async ringkasan(bisnisId, cabangId, periode) {
    await tunggu();
    const i = izin('ringkasan', false, { bisnisId, cabangId });
    if (!i) return TANPA_IZIN();
    cabangId ??= i.tugas;
    const d = (cabangId ? [cabangId] : i.bisnis.cabang.map((c) => c.id)).map((c) => i.r.cabang[c] ?? cabangKosong());
    const aktif = aktifDi(i.r);
    const bolehUang = i.peran.khusus.includes('uang');
    const hak = i.peran.hak;
    const lama = LAMA[periode];
    const semua = (dari: number, n: number) => jumlahkan(d.map((x) => rentang(x, dari, n)));
    const nilai = semua(0, lama);
    const lalu = semua(lama, lama);
    const kerja = d.flatMap((x) => x.kerjaan).filter((k) => !k.dibatalkan && aktif.has(k.modul) && hak[k.modul] && (hak[k.modul] !== 'sendiri' || !k.petugas || k.petugas === pelaku(i)));
    const jalan = kerja.filter((k) => k.tahap !== alurModul(i.bisnis.pola, k.modul)?.at(-1));
    const tipis = d.flatMap((x) => x.barang).filter((b) => !b.arsip && b.stok && b.batas_menipis && keRibu(b.stok) <= keRibu(b.batas_menipis));
    const belum = !bolehUang ? 0 : jumlahkan(i.r.pelanggan.map((p) => Number(p.belum_bayar) + sisaPesanan(i.r, p)));
    const modulKerja = kerja[0]?.modul ?? cariPola(i.bisnis.pola).papan ?? 'transaksi';
    const tgl = (n: number) => new Date(Date.now() - n * HARI).toISOString();
    const nota = d.flatMap((x) => x.transaksi).filter((t) => t.jenis === 'jual' && dalam(t.waktu, awalHari(), awalHari() + HARI)).length;
    const tren = !bolehUang ? [] : periode === 'hari'
      ? Array.from({ length: 8 }, (_, n) => { const a = awalHari() + n * TIGA_JAM; return { tanggal: new Date(a).toISOString(), nilai: String(Math.max(jumlahkan(d.map((x) => uangMasuk(x, a, a + TIGA_JAM))), 0)) }; })
      : periode === 'minggu' ? Array.from({ length: 7 }, (_, n) => ({ tanggal: tgl(6 - n), nilai: String(Math.max(semua(6 - n, 1), 0)) }))
        : Array.from({ length: 5 }, (_, n) => ({ tanggal: tgl((4 - n) * 6 + 5), nilai: String(Math.max(semua((4 - n) * 6, 6), 0)) }));
    const laci = hak.kas === 'sendiri' ? hitungShift(d[0]!) : null;
    const kedaluwarsa = aktif.has('kedaluwarsa') && hak.stok ? d.flatMap((x) => x.barang).filter((b) => !b.arsip && b.kedaluwarsa && +new Date(b.kedaluwarsa) < Date.now() + 7 * HARI) : [];
    return ok({
      diperbarui: sekarang(),
      angka: [
        ...(bolehUang ? [{ kunci: 'masuk', label: 'Uang masuk', nilai: String(nilai), satuan: 'rupiah' as const, pembanding: lalu > 0 ? String(lalu) : null, tautan: 'transaksi' }] : []),
        ...(laci && !laci.ditutup ? [{ kunci: 'laci', label: 'Uang di laci', nilai: laci.seharusnya, satuan: 'rupiah' as const, pembanding: null, tautan: 'kas' }] : []),
        ...(kerja.length ? [{ kunci: 'jalan', label: 'Masih dikerjain', nilai: String(jalan.length), satuan: 'jumlah' as const, pembanding: null, tautan: modulKerja }] : []),
        ...(bolehUang ? [{ kunci: 'transaksi', label: 'Transaksi hari ini', nilai: String(nota), satuan: 'jumlah' as const, pembanding: null, tautan: 'transaksi' }] : []),
        ...(aktif.has('stok') && hak.stok ? [{ kunci: 'tipis', label: 'Barang mau habis', nilai: String(tipis.length), satuan: 'jumlah' as const, pembanding: null, tautan: 'stok' }] : []),
        ...(hak.pelanggan && belum ? [{ kunci: 'belum', label: 'Pelanggan belum bayar', nilai: String(belum), satuan: 'rupiah' as const, pembanding: null, tautan: 'pelanggan' }] : []),
      ],
      tren,
      perlu_dicek: [
        ...(aktif.has('stok') && hak.stok ? tipis.slice(0, 3).map((b) => ({ id: b.id, modul: 'stok', teks: `${b.nama} tinggal ${b.stok!.replace('.', ',')} ${b.satuan_dasar}`, tingkat: 'penting' as const, tautan: 'stok' })) : []),
        ...kedaluwarsa.slice(0, 2).map((b) => ({ id: `${b.id}k`, modul: 'katalog', teks: `${b.nama} kedaluwarsa ${b.kedaluwarsa!.split('-').reverse().join('/')}`, tingkat: 'penting' as const, tautan: 'katalog' })),
        ...jalan.filter((k) => !k.kelas_id && k.tenggat && +new Date(k.tenggat) < Date.now() - 1800000).slice(0, 2).map((k) => ({ id: k.id, modul: k.modul, teks: `${k.judul}${k.pelanggan ? ` punya ${k.pelanggan}` : ''} udah lewat waktunya`, tingkat: 'penting' as const, tautan: k.modul })),
        ...(aktif.has('pembelian') && hak.pembelian ? d.flatMap((x) => x.belanja).filter((b) => b.status === 'dipesan').slice(0, 2).map((b) => ({ id: b.id, modul: 'pembelian', teks: `Belanjaan dari ${b.dari} belum datang`, tingkat: 'info' as const, tautan: 'pembelian' })) : []),
      ],
    });
  },
  async laporan(bisnisId, cabangId, periode) {
    await tunggu();
    const i = izin('laporan', false, { bisnisId, cabangId });
    if (!i) return TANPA_IZIN();
    cabangId ??= i.tugas;
    const awal = awalHari() - (LAMA[periode] - 1) * HARI;
    let [jual, modal, keluar, kurang, tanpa, upah, gaji, diskon, masuk, uangKeluar, susut] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const laku = new Map<string, { nama: string; satuan: string; jumlah: number; total: number }>();
    const catatLaku = (nama: string, satuan: string, jumlah: number, total: number) => { const k = `${nama}|${satuan}`; const x = laku.get(k) ?? { nama, satuan, jumlah: 0, total: 0 }; laku.set(k, { ...x, jumlah: x.jumlah + jumlah, total: x.total + total }); };
    const orang = new Map<string, { nota: number; jual: number; diskon: number }>(), lebih: TambahanLaporan[] = [];
    const catatOrang = (nama: string, total: number, potong: number, nota: number) => { const x = orang.get(nama) ?? { nota: 0, jual: 0, diskon: 0 }; orang.set(nama, { nota: x.nota + nota, jual: x.jual + total, diskon: x.diskon + potong }); };
    const sales = new Map<string, { selisih: number; cair: number; nunggu: number }>();
    const baris = (isi: BarisNota[], tanda: number) => isi.forEach((b) => {
      catatLaku(b.nama, b.satuan, tanda * keRibu(b.jumlah), tanda * Number(b.total));
      if (!b.modal) { kurang += 1; tanpa += tanda * Number(b.total); return; }
      modal += tanda * kaliModal(b.modal, b.jumlah); upah += tanda * kaliModal(b.upah ?? '0', b.jumlah);
    });
    const hitungSisa = () => jual - tanpa - modal - keluar - Math.max(susut, 0) + Math.min(Math.max(upah, 0), gaji);
    const banyakNota = () => jumlahkan([...orang.values()].map((x) => x.nota));
    const perCabang = (cabangId ? i.bisnis.cabang.filter((c) => c.id === cabangId) : i.bisnis.cabang).map((c) => {
      const d = i.r.cabang[c.id] ?? cabangKosong();
      const [jualAwal, keluarAwal, untungAwal, notaAwal] = [jual, keluar, hitungSisa(), banyakNota()];
      /* Hari sebelum data contoh dibuat memakai angka karangan, dibagi ke barang yang dijual. */
      const karangan = jumlahkan(Array.from({ length: LAMA[periode] }, (_, n) => (awalHari() - n * HARI < d.mulai ? perHari(d, n) : 0)));
      const biayaKarangan = Math.round(karangan * 0.05 / 1000) * 1000;
      jual += karangan; masuk += karangan; modal += Math.round(karangan * d.bagianModal); keluar += biayaKarangan; uangKeluar += biayaKarangan;
      d.barang.filter((b) => b.jenis !== 'bahan' && !b.arsip && karangan > 0).slice(0, 5).forEach((b, n) => { const s = b.satuan[0]!; const j = Math.round(karangan * [0.24, 0.17, 0.13, 0.09, 0.06][n]! / Number(s.harga)); if (j > 0) catatLaku(b.nama, s.nama, j * 1000, j * Number(s.harga)); });
      if (karangan > 0) {
        /* Notanya ikut dikarang dari rata-rata nota contoh, supaya jumlah nota, rata-rata, dan yang melayani nyambung sama hasil jualannya. */
        const nota = d.transaksi.filter((x) => x.jenis === 'jual' && !x.kerjaan_id && Number(x.total) > 0);
        const rata = nota.length ? jumlahkan(nota.map((x) => Number(x.total))) / nota.length : perHari(d, 1) / 10;
        const nama = nota.length ? [...new Set(nota.map((x) => x.oleh))] : [i.r.karyawan.find((k) => k.aktif && k.cabang === c.nama)?.nama ?? pelaku(i)];
        const banyak = Math.max(nama.length, Math.round(karangan / Math.max(rata, 1)));
        const bagi = (n: number, ke: number) => Math.floor(n / nama.length) + (ke < n % nama.length ? 1 : 0);
        nama.forEach((o, ke) => catatOrang(o, bagi(karangan, ke), 0, bagi(banyak, ke)));
      }
      const biaya = d.pengeluaran.filter((p) => !p.dibatalkan && +new Date(p.waktu) >= awal);
      const jumlahBiaya = jumlahkan(biaya.map((p) => Number(p.jumlah)));
      keluar += jumlahBiaya; gaji += jumlahkan(biaya.filter((p) => p.kelompok === 'Gaji').map((p) => Number(p.jumlah)));
      uangKeluar += jumlahBiaya + jumlahkan(d.belanja.flatMap((b) => b.bayar ?? []).filter((b) => +new Date(b.waktu) >= awal).map((b) => Number(b.jumlah)));
      masuk += uangMasuk(d, awal, Infinity);
      susut += jumlahkan((d.susut ?? []).filter((x) => +new Date(x.waktu) >= awal).map((x) => Number(x.nilai)));
      /* Nota kasir langsung jadi penjualan. Uang muka belum, sampai kerjaannya diserahkan. */
      for (const t of d.transaksi.filter((x) => +new Date(x.waktu) >= awal && !x.kerjaan_id && (x.jenis === 'jual' || x.jenis === 'retur'))) {
        const tanda = t.jenis === 'retur' ? -1 : 1;
        jual += tanpaPajak(t); kumpulTambahan(lebih, t.tambahan);
        const potong = tanda > 0 ? jumlahkan(t.baris.map(potonganBaris)) : 0;
        /* Barang yang kembali mengurangi penjualan yang menjualnya, bukan yang memproses. */
        diskon += potong; catatOrang((tanda < 0 && d.transaksi.find((x) => x.nomor === t.asal)?.oleh) || t.oleh, tanpaPajak(t), potong, tanda > 0 ? 1 : 0);
        if (!t.baris.length && t.contoh) modal += Math.round(Number(t.total) * d.bagianModal);
        baris(t.baris, tanda);
        if (t.sales && Number(t.sales.selisih)) { const x = sales.get(t.sales.nama) ?? { selisih: 0, cair: 0, nunggu: 0 }; const cair = hakCair(t); sales.set(t.sales.nama, { selisih: x.selisih + Number(t.sales.selisih), cair: x.cair + cair, nunggu: x.nunggu + (Number(t.utang ?? 0) > 0 ? Number(t.sales.hak) - cair : 0) }); }
      }
      for (const { k, waktu, total } of kerjaanTerjual(i, d).filter((x) => +new Date(x.waktu) >= awal)) {
        jual += total;
        const potong = k.dibatalkan ? 0 : jumlahkan(k.barang.map(potonganBaris));
        diskon += potong; if (k.petugas && waktu) catatOrang(k.petugas, total, potong, 1);
        if (k.dibatalkan) continue;
        kumpulTambahan(lebih, k.tambahan);
        /* Unit sewa balik lagi, jadi harga belinya nggak dipotong tiap disewa. */
        if (k.barang.length) baris(k.modul === 'sewa' ? k.barang.map((b) => (d.barang.find((x) => x.id === b.barang_id)?.stok ? { ...b, modal: '0', upah: '0' } : b)) : k.barang, 1); else modal += Math.round(total * d.bagianModal);
      }
      return { id: c.id, nama: c.nama, jual: String(jual - jualAwal), pengeluaran: String(keluar - keluarAwal), ...(terkunci(i.r.sesi.langganan.paket, 'banding_cabang', i.bisnis.subkategori) ? {} : { banding: { nota: banyakNota() - notaAwal, sisa: i.peran.khusus.includes('modal') ? String(hitungSisa() - untungAwal) : null } }) };
    });
    const lihatModal = i.peran.khusus.includes('modal');
    return ok({
      jual: String(jual), modal: lihatModal ? String(modal) : null, modal_kurang: kurang, tanpa_modal: String(tanpa), pengeluaran: String(keluar), upah_ganda: lihatModal ? String(Math.min(Math.max(upah, 0), gaji)) : null, susut: lihatModal ? String(Math.max(susut, 0)) : null, diskon: String(diskon),
      uang_masuk: String(masuk), uang_keluar: String(uangKeluar), tambahan: lebih, cabang: perCabang,
      karyawan: [...orang].map(([nama, x]) => ({ nama, nota: x.nota, jual: String(x.jual), diskon: String(x.diskon) })).sort((a, b) => Number(b.jual) - Number(a.jual)),
      sales: [...sales].map(([nama, x]) => ({ nama, selisih: String(x.selisih), cair: String(x.cair), nunggu: String(x.nunggu) })),
      terlaris: [...laku.values()].filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 5).map((x) => ({ nama: x.nama, satuan: x.satuan, jumlah: dariRibu(Math.round(x.jumlah)), total: String(Math.round(x.total)) })),
    });
  },

  async laporanDetail(bisnisId, cabangId, periode) {
    await tunggu();
    const i = izin('laporan', false, { bisnisId, cabangId });
    return i ? perluPaket(i, 'laporan_detail') ?? ok(detailContoh(i, cabangId ?? i.tugas, periode)) : TANPA_IZIN();
  },
  async tanyaLaporan(bisnisId, cabangId, periode, tanya) {
    await tunggu(900);
    const i = izin('laporan', false, { bisnisId, cabangId });
    if (!i) return TANPA_IZIN();
    const kurang = perluPaket(i, 'tanya_ai');
    if (kurang) return kurang;
    if (tanya.trim().length < 3 || tanya.length > MAKS_TANYA) return isianSalah({ tanya: 'Tulis pertanyaannya dulu, paling banyak 300 huruf.' });
    const kini = `${bisnisId}|${hariIniTeks()}`;
    if (jatahTanya.kapan !== kini) jatahTanya = { kapan: kini, sisa: 20 };
    if (jatahTanya.sisa < 1) return gagal('ai_habis', 'Jatah tanya hari ini udah habis. Besok bisa nanya lagi, ya.');
    jatahTanya.sisa -= 1;
    return ok({ ...jawabTiruan(detailContoh(i, cabangId ?? i.tugas, periode), tanya, periode), sisa: jatahTanya.sisa });
  },

  async kerjaan(cabangId, modul) {
    await tunggu();
    const i = izin(modul, false, { cabangId });
    if (!i || !alurModul(i.bisnis.pola, modul)) return TANPA_IZIN();
    susulBulanan(i, cabangId);
    return halaman(i.d.kerjaan.filter((k) => k.modul === modul && (i.hak !== 'sendiri' || !k.petugas || k.petugas === pelaku(i))).map((k) => tanpaModal(denganRencana(i.d, k))));
  },
  async petugas(cabangId) {
    const i = izin('ringkasan', false, { cabangId });
    const nama = i?.bisnis.cabang.find((c) => c.id === cabangId)?.nama;
    return i ? ok(i.r.karyawan.filter((k) => k.aktif && k.cabang === nama && k.peran !== 'keuangan').map((k) => k.nama)) : TANPA_IZIN();
  },
  async tambahKerjaan(cabangId, modul, k) {
    await tunggu(350);
    const i = izin(modul, true, { cabangId });
    const alur = i && alurModul(i.bisnis.pola, modul);
    if (!i || !alur || i.hak === 'sendiri' || modul === 'dapur' || !aktifDi(i.r).has(modul)) return TANPA_IZIN();
    const h = periksaKerjaan(i, modul, k);
    if ('ok' in h) return h;
    const titipan = cariAlur(h.isi.alur)?.titipan ? k.bahan ?? [] : null, bahanSalah = titipan && periksaBahan(titipan);
    if (bahanSalah) return isianSalah({ bahan: bahanSalah });
    if (!angkaBenar(k.dibayar) || Number(k.dibayar) > Number(h.isi.total)) return isianSalah({ dibayar: 'Nggak boleh lebih dari totalnya.' });
    if (k.asal_id && (modul !== 'servis' || !i.d.kerjaan.some((x) => x.id === k.asal_id && x.modul === 'servis' && x.tahap === 'Serahkan' && !x.dibatalkan))) return isianSalah({ asal_id: 'Pilih servis yang udah diserahin.' });
    const baru: Kerjaan = { ...(k.asal_id && { asal_id: k.asal_id }), ...kerjaanKosong(cabangId, modul, nomorBaru(i.d, `${tanggalKe(Date.now())}-`), alur[0]!), ...h.isi, ...(titipan && { bahan: rapikanBahan(titipan) }), status_bayar: statusBayar(0, Number(h.isi.total)) };
    i.d.kerjaan.unshift(baru);
    if (Number(k.dibayar) > 0) { const g = terimaUang(i, baru, Number(k.dibayar), k.cara_bayar ?? 'tunai'); if (g) return g.galat.kode === 'tidak_diizinkan' ? isianSalah({ dibayar: 'Peranmu nggak pegang uang. Kosongin dulu, nanti kasir yang terima.' }) : g; }
    return simpan(i.s, tanpaModal(baru));
  },
  async ubahKerjaan(cabangId, id, isi) {
    await tunggu(300);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.i.hak === 'sendiri') return TANPA_IZIN();
    if (c.k.dibatalkan || c.k.modul === 'dapur') return gagal('sudah_lewat', 'Yang ini udah nggak bisa diubah.');
    const h = periksaKerjaan(c.i, c.k.modul, { ...isi, dibayar: '0' }, c.k);
    if ('ok' in h) return h;
    if (Number(h.isi.total) < Number(c.k.dibayar)) return isianSalah({ total: 'Udah dibayar lebih dari ini.' });
    /* Yang dibikin harus tetap sama dengan yang dipesan. */
    if (rencanaDari(c.i.d, c.k).some((n) => h.isi.barang[n]?.barang_id !== c.k.barang[n]?.barang_id || !h.isi.barang[n] || dasar(h.isi.barang[n]!) !== dasar(c.k.barang[n]!))) return gagal('sudah_lewat', 'Barangnya udah masuk rencana produksi. Batalin dulu rencananya kalau mau diganti.');
    /* Estimasi yang berubah harus disetujui lagi, sesuai v2 usaha/repair. */
    if (c.k.modul === 'servis' && ['Disetujui', 'Perbaiki', 'Uji'].includes(c.k.tahap) && h.isi.total !== c.k.total && !lewati(c.k, 'Ajukan biaya')) { c.k.tahap = 'Ajukan biaya'; delete h.isi.rincian.persetujuan; }
    const naik = Number(h.isi.total) > Number(c.k.total);
    Object.assign(c.k, h.isi, { status_bayar: statusBayar(Number(c.k.dibayar), Number(h.isi.total)) });
    /* Tagihan yang dinaikin sesudah batas kreditnya dicek harus lolos lagi. */
    if (naik && c.i.bisnis.pola === 'wholesale' && c.k.modul === 'pesanan' && !['Pesan', 'Periksa batas kredit'].includes(c.k.tahap) && !lewati(c.k, 'Periksa batas kredit')) { const g = lewatKredit(c.i, c.k); if (g) return g; }
    return simpan(c.i.s, tanpaModal(c.k));
  },
  async ubahTahap(cabangId, id, tahap) {
    await tunggu(120);
    const c = cariKerjaan(cabangId, id);
    if (!c) return TANPA_IZIN();
    return langkah(c, tahap) ?? simpan(c.i.s, tanpaModal(c.k));
  },
  async majukan(cabangId, id, tujuan) {
    await tunggu(180);
    const c = cariKerjaan(cabangId, id);
    if (!c) return TANPA_IZIN();
    return lompat(c, tujuan) ?? simpan(c.i.s, tanpaModal(c.k));
  },
  async catatKerjaan(cabangId, id, isi) {
    await tunggu(80);
    const c = cariKerjaan(cabangId, id);
    if (!c) return TANPA_IZIN();
    const { i, k } = c;
    if (k.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
    if (isi.rincian) {
      const app = k.rincian[PESANAN_APP];
      k.rincian = { ...k.rincian, ...rapikanRincian(aktifDi(i.r), k.modul === 'dapur' ? 'kasir' : 'papan', isi.rincian, i.bisnis.subkategori) };
      const kembaran = k.rincian[PESANAN_APP] !== app && sudahDicatat(i, k.rincian, k.asal_harga, k.id);
      if (kembaran) return kembaran;
      if (k.modul === 'dapur' && isi.rincian.meja) { k.pelanggan = k.rincian.meja ?? k.pelanggan; k.rincian = denganArea(i.bisnis, cabangId, k.rincian); }
    }
    if (isi.centang) k.centang = centangRapi(isi.centang);
    if (isi.revisi !== undefined) k.revisi = Math.min(Math.max(Math.trunc(isi.revisi) || 0, 0), 99);
    if (i.hak === 'sendiri') k.petugas = pelaku(i);
    return simpan(i.s, tanpaModal(k));
  },
  async catatBahan(cabangId, id, bahan) {
    await tunggu(200);
    const c = cariKerjaan(cabangId, id);
    if (!c || !cariAlur(c.k.alur)?.titipan) return TANPA_IZIN();
    const { i, k } = c;
    if (k.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
    if (k.tahap === alurModul(i.bisnis.pola, k.modul)!.at(-1)) return gagal('sudah_lewat', 'Yang udah selesai nggak bisa diubah.');
    const salah = periksaBahan(bahan);
    if (salah) return isianSalah({ bahan: salah });
    k.bahan = rapikanBahan(bahan);
    catat(i, `Catat bahan titipan ${k.nomor}`);
    return simpan(i.s, tanpaModal(k));
  },
  async bulanan(cabangId, modul) {
    await tunggu();
    const i = izin(modul, false, { cabangId });
    if (!i || i.hak === 'lihat' || i.hak === 'sendiri') return TANPA_IZIN();
    susulBulanan(i, cabangId);
    const urut = (x: BulananKu) => Number(x.status === 'berhenti');
    return halaman((i.d.bulanan ?? []).filter((x) => x.modul === modul).sort((a, b) => urut(a) - urut(b)).map((x) => keBulanan(i, x)));
  },
  async tambahBulanan(cabangId, modul, isi) {
    await tunggu(300);
    const i = izin(modul, true, { cabangId });
    if (!i || i.hak === 'sendiri' || !aktifDi(i.r).has(modul)) return TANPA_IZIN();
    const alur = alurBulanan(i.bisnis, cabangId, modul);
    if (!alur) return isianSalah({ alur: 'Cara ini nggak dipakai di cabangmu.' });
    const kurang = perluTambahan(i, alur);
    if (kurang) return kurang;
    const isian = periksaBulanan(i, isi);
    if (!i.r.pelanggan.some((p) => p.id === isi.pelanggan_id)) isian.pelanggan_id = 'Pilih dari daftar pelanggan.';
    if (adaSalah(isian)) return isianSalah(isian);
    const x: BulananKu = { id: idBaru(), alur: alur.kunci, modul, judul: rapi(isi.judul, 120), pelanggan_id: isi.pelanggan_id, petugas: isi.petugas, harga: String(Number(isi.harga)), tanggal: isi.tanggal, status: 'jalan', bulan: hariIniTeks().slice(0, 7), ditagih: [] };
    i.d.bulanan = [x, ...(i.d.bulanan ?? [])];
    tagihSebulan(i, cabangId, x);
    catat(i, `Mulai langganan ${x.judul}`);
    return simpan(i.s, keBulanan(i, x));
  },
  async ubahBulanan(cabangId, id, isi) {
    await tunggu(250);
    const modul = izin('ringkasan', false, { cabangId })?.d.bulanan?.find((y) => y.id === id)?.modul;
    const i = modul ? izin(modul, true, { cabangId }) : null;
    const x = i?.d.bulanan?.find((y) => y.id === id);
    if (!i || !x || i.hak === 'sendiri') return TANPA_IZIN();
    if (x.status === 'berhenti') return gagal('sudah_lewat', 'Langganan ini udah berhenti. Bikin yang baru aja, ya.');
    const isian = periksaBulanan(i, isi, x.petugas);
    if (adaSalah(isian)) return isianSalah(isian);
    /* Bulan yang lewat waktu dijeda nggak ditagih belakangan. */
    if (x.status === 'jeda' && isi.status === 'jalan') { const kini = hariIniTeks(), ini = kini.slice(0, 7); x.bulan = tagihPada(ini, isi.tanggal) >= kini && !x.ditagih.includes(ini) ? ini : bulanDepan(ini); }
    Object.assign(x, { judul: rapi(isi.judul, 120), petugas: isi.petugas, harga: String(Number(isi.harga)), tanggal: isi.tanggal, status: isi.status });
    catat(i, `Ubah langganan ${x.judul}`);
    return simpan(i.s, keBulanan(i, x));
  },
  async bawaan(cabangId) {
    await tunggu();
    const i = izin('pesanan', false, { cabangId });
    if (!i || i.hak === 'lihat' || i.hak === 'sendiri') return TANPA_IZIN();
    return halaman((i.d.bawaan ?? []).map(tanpaAwal).sort((a, b) => Number(!!a.selesai) - Number(!!b.selesai)));
  },
  async bawaBarang(cabangId, isi) {
    await tunggu(300);
    const i = izin('pesanan', true, { cabangId });
    if (!i || i.hak === 'sendiri' || !aktifDi(i.r).has('pesanan')) return TANPA_IZIN();
    const alur = alurCabang(i.bisnis, cabangId).find((a) => a.bawa && a.kunci === isi.alur);
    if (!alur) return isianSalah({ alur: 'Cara ini nggak dipakai di cabangmu.' });
    const tambahan = perluTambahan(i, alur);
    if (tambahan) return tambahan;
    const keliling = alur.bawa === 'sales';
    const orang = keliling ? i.r.karyawan.find((x) => x.nama === isi.petugas && x.aktif) : undefined, p = keliling ? undefined : i.r.pelanggan.find((x) => x.id === isi.pelanggan_id);
    if (keliling && !orang) return isianSalah({ petugas: isi.petugas ? 'Pilih dari daftar karyawan.' : 'Pilih dulu siapa yang bawa.' });
    if (!keliling && !p) return isianSalah({ pelanggan_id: isi.pelanggan_id ? 'Pilih dari daftar pelanggan.' : 'Pilih dulu warungnya.' });
    const barang = isi.baris.map((x) => i.d.barang.find((b) => b.id === x.barang_id && b.stok !== null && !b.arsip));
    if (!barang.length || barang.some((b, n) => !b || !lebihNol(isi.baris[n]!.jumlah)) || new Set(isi.baris.map((x) => x.barang_id)).size !== barang.length) return isianSalah({ baris: 'Pilih barang dan jumlahnya.' });
    /* Beli minimal dan bonus barang berlaku per nota, jadi yang dikunci cuma harga satuannya. */
    const h = susunBaris(i.d, aktifDi(i.r), isi.baris.map((x, n) => ({ barang_id: x.barang_id, satuan_id: barang[n]!.satuan[0]!.id, jumlah: x.jumlah, ...(x.harga && { harga: x.harga, alasan: HARGA_BAWA }) })), caraSusun(i, p));
    if ('ok' in h) return h;
    const baris = h.baris.map((b) => polosBawaan(b));
    const gratis = baris.find((b) => Number(b.harga) === 0);
    if (gratis) return isianSalah({ baris: `Harga ${gratis.nama} masih kosong.` });
    const batas = periksaHarga(i, baris);
    if (batas) return batas === 'dilarang' ? HARGA_DILARANG() : gagal('perlu_persetujuan', 'Harganya kelewat murah buat peranmu. Minta pemilik yang catat, ya.', { baris: 'Kelewat murah.' });
    const nomor = nomorBaru(i.d, 'B'), pembawa = orang?.nama ?? p!.nama;
    const kurang = kurangiStok(i, new Map(barang.map((b, n) => [b!, keRibu(isi.baris[n]!.jumlah)])), `${keliling ? 'Dibawa' : 'Dititip di'} ${pembawa}`, nomor);
    if (kurang) return kurang;
    const baru = { id: idBaru(), nomor, alur: alur.kunci, pembawa, pelanggan_id: p?.id ?? null, catatan: rapi(isi.catatan, 160), oleh: pelaku(i), waktu: sekarang(), selesai: null, cek: [], harga_awal: baris.map((b) => b.harga_awal ?? null),
      baris: baris.map((b) => ({ barang_id: b.barang_id!, nama: b.nama, satuan: b.satuan, harga: b.harga, jumlah: b.jumlah, laku: '0', balik: '0', hilang: '0' })) };
    i.d.bawaan = [baru, ...(i.d.bawaan ?? [])];
    catat(i, `${nomor} dibawa ${pembawa}`);
    return simpan(i.s, tanpaAwal(baru));
  },
  async cekBawaan(cabangId, id, isi) {
    await tunggu(300);
    const i = izin('pesanan', true, { cabangId });
    const k = i?.d.bawaan?.find((x) => x.id === id);
    if (!i || !k || i.hak === 'sendiri') return TANPA_IZIN();
    if (k.selesai) return gagal('sudah_lewat', 'Yang ini udah beres.');
    if (isi.baris.length !== k.baris.length) return isianSalah({ baris: 'Barangnya berubah. Muat ulang dulu, ya.' });
    const keliling = cariAlur(k.alur)?.bawa === 'sales';
    const salah = periksaHitungan(k.baris, isi.baris, isi.alasan, keliling);
    if (adaSalah(salah)) return isianSalah(salah);
    const ribu = isi.baris.map((x) => ({ laku: keRibu(x.laku || '0'), balik: keRibu(x.balik || '0'), hilang: keRibu(x.hilang || '0') }));
    const barang = k.baris.map((x) => i.d.barang.find((b) => b.id === x.barang_id)!);
    /* Semuanya dihitung balik dulu, lalu yang laku keluar lagi lewat notanya. */
    ribu.forEach((x, n) => { const semua = x.laku + x.balik + x.hilang; if (semua) balikinStok(i, new Map([[barang[n]!, semua]]), `Dihitung balik dari ${k.nomor}`, k.nomor); });
    const rusak = new Map(ribu.flatMap((x, n) => (x.hilang ? [[barang[n]!, x.hilang] as const] : [])));
    const galat = kurangiStok(i, rusak, `Hilang atau rusak waktu dibawa: ${rapi(isi.alasan, 120)}`, k.nomor, true);
    if (galat) return galat;
    susutkan(i, rusak);
    const jadi = ribu.some((x) => x.laku) ? jualBawaan(i, cabangId, k, ribu.map((x) => x.laku), isi) : null;
    if (jadi && 'ok' in jadi) return jadi;
    k.baris.forEach((b, n) => { b.laku = dariRibu(keRibu(b.laku) + ribu[n]!.laku); b.balik = dariRibu(keRibu(b.balik) + ribu[n]!.balik); b.hilang = dariRibu(keRibu(b.hilang) + ribu[n]!.hilang); });
    k.cek.push({ waktu: sekarang(), oleh: pelaku(i), alasan: rapi(isi.alasan, 160), nomor: jadi?.t.nomor ?? null, total: jadi?.t.total ?? null });
    if (k.baris.every((b) => keRibu(b.laku) + keRibu(b.balik) + keRibu(b.hilang) === keRibu(b.jumlah))) k.selesai = sekarang();
    catat(i, `Cek ${k.nomor}, ${k.pembawa}`);
    return simpan(i.s, { bawaan: tanpaAwal(k), nota: jadi ? tanpaModal(jadi.t) : null, kembalian: String(jadi?.kembali ?? 0) });
  },
  async tambahPesanan(cabangId, id, isi) {
    await tunggu(180);
    const i = izinCatat(cabangId);
    const k = i?.d.kerjaan.find((x) => x.id === id && x.modul === 'dapur');
    if (!i || !k) return TANPA_IZIN();
    const alur = alurModul(i.bisnis.pola, 'dapur')!;
    if (k.dibatalkan || k.tahap === alur.at(-1)) return gagal('sudah_lewat', 'Pesanan ini udah ditutup.');
    /* Notanya sudah jadi di kasir. Kalau ditambah di sini, tambahannya nggak akan masuk ke penjualan. */
    if (i.d.transaksi.some((t) => t.nomor === k.nomor)) return gagal('sudah_lewat', 'Pesanan ini udah dibayar di kasir. Bikin pesanan baru aja buat tambahannya.');
    const aktif = aktifDi(i.r);
    const h = susunBaris(i.d, aktif, isi, caraSusun(i, cariPelanggan(i, k.pelanggan), k.asal_harga));
    if ('ok' in h) return h;
    const batas = periksaHarga(i, h.baris);
    if (batas) return batas === 'dilarang' ? HARGA_DILARANG() : PERLU_IZIN();
    if (!h.baris.length) return gagal('isian_salah', 'Keranjangnya masih kosong.');
    const kurang = kurangiStok(i, kebutuhan(i.d, aktif, h.baris), 'Tambahan pesanan', k.nomor);
    if (kurang) return kurang;
    /* Yang lama sudah dimasak, jadi dapur cukup melihat yang baru. */
    if (alur.indexOf(k.tahap) > alur.indexOf('Siapkan')) { k.centang = k.barang.map((_, n) => String(n)); k.tahap = alur[1]!; }
    k.barang.push(...h.baris);
    k.judul = ringkasBaris(k.barang);
    const baru = hitungKerjaan(k);
    if ('salah' in baru) return DISKON_LEWAT();
    Object.assign(k, baru);
    k.status_bayar = statusBayar(Number(k.dibayar), Number(k.total));
    (k.jejak ??= {})[k.tahap] = sekarang();
    return simpan(i.s, tanpaModal(k));
  },
  async kirimBarang(cabangId, id, jumlah) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.k.modul !== 'pesanan' || c.i.bisnis.pola !== 'wholesale') return TANPA_IZIN();
    const { i, k } = c;
    if (!['Alokasikan stok', 'Kirim'].includes(k.tahap)) return gagal('sudah_lewat', 'Siapin barangnya dulu, baru dikirim.');
    if (jumlah.length !== k.barang.length || jumlah.some((n) => !jumlahBenar(n)) || !jumlah.some(lebihNol)) return gagal('isian_salah', 'Isi jumlah yang dikirim.');
    const sisa = k.barang.map((b, n) => keRibu(b.jumlah) - jumlahkan((k.kiriman ?? []).map((x) => keRibu(x.jumlah[n] ?? '0'))));
    const lebih = jumlah.findIndex((n, x) => keRibu(n) > sisa[x]!);
    if (lebih >= 0) return gagal('isian_salah', `Sisa ${k.barang[lebih]!.nama} tinggal ${dariRibu(sisa[lebih]!).replace('.', ',')}.`);
    if (!aktifDi(i.r).has('kirim_sebagian') && jumlah.some((n, x) => keRibu(n) < sisa[x]!)) return gagal('isian_salah', 'Kirim sebagian belum dinyalain di menu Fitur.');
    (k.kiriman ??= []).push({ waktu: sekarang(), jumlah: jumlah.map((n) => dariRibu(keRibu(n))) });
    return (k.tahap === 'Kirim' ? null : langkah(c, 'Kirim')) ?? simpan(i.s, tanpaModal(k));
  },
  async terimaKiriman(cabangId, id, { jumlah, alasan, cara }) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.k.modul !== 'pesanan' || c.i.bisnis.pola !== 'wholesale') return TANPA_IZIN();
    const { i, k } = c;
    if (k.tahap !== 'Kirim') return gagal('sudah_lewat', 'Barangnya belum dikirim atau udah ditandain sampai.');
    if (k.kiriman?.length && sisaBaris(k, k.kiriman).some((n) => n > 0)) return gagal('belum_dikirim', 'Masih ada yang belum dikirim. Kirim dulu sisanya, baru ditandain sampai.');
    if (jumlah.length !== k.barang.length || jumlah.some((n, x) => !jumlahBenar(n) || keRibu(n) > keRibu(k.barang[x]!.jumlah))) return isianSalah({ jumlah: 'Isi yang diterima, nggak boleh lebih dari yang dikirim.' });
    const kurang = jumlah.some((n, x) => keRibu(n) < keRibu(k.barang[x]!.jumlah));
    if (kurang && !alasan.trim()) return isianSalah({ alasan: 'Tulis kenapa yang diterima kurang.' });
    if (kurang) {
      catatSusut(i, jumlahkan(k.barang.map((b, n) => kaliModal(b.modal ?? '0', dariRibu(keRibu(b.jumlah) - keRibu(jumlah[n]!))))));
      const baris = k.barang.map((b, n): BarisNota => {
        const [ada, semua] = [keRibu(jumlah[n]!), keRibu(b.jumlah)];
        if (ada === semua) return b;
        const { ditagih: _, ...sisanya } = b;
        const potong = b.diskon?.jenis === 'rupiah' ? { diskon: { ...b.diskon, nilai: String(kaliBagi(Number(b.diskon.nilai), ada, semua)) } } : {};
        return { ...sisanya, ...potong, ...(b.senilai && { senilai: String(kaliBagi(Number(b.senilai), ada, semua)) }), ...(b.jenis_harga === 'gratis' && b.ditagih && ada && { ditagih: dariRibu(kaliBagi(keRibu(b.ditagih), ada, semua)) }), ...(ada ? { jumlah: jumlah[n]! } : { ditagih: '0' }) };
      });
      const penuh = hitungNota(baris, null);
      const diskon = k.diskon?.jenis === 'rupiah' && !('salah' in penuh) && Number(k.diskon.nilai) > penuh.total ? { ...k.diskon, nilai: String(penuh.total) } : k.diskon;
      const baru = hitungKerjaan({ barang: baris, diskon, biaya_lain: k.biaya_lain, tambahan: k.tambahan });
      if ('salah' in baru) return DISKON_LEWAT();
      Object.assign(k, baru, { diskon });
      const lebih = Number(k.dibayar) - Number(k.total);
      if (lebih > 0) {
        if (!cara || cara === 'nanti') return isianSalah({ cara: `Bayarnya jadi lebih Rp${lebih.toLocaleString('id-ID')}. Pilih dulu dibalikin pakai apa.` });
        if (!izin('kas', true, { cabangId })) return TANPA_IZIN();
        if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
        const laci = cara === 'tunai' ? laciKurang(i, lebih) : null;
        if (laci) return laci;
        transaksiBaru(i, { jenis: 'retur', ringkas: `Kelebihan bayar ${k.judul}`, total: String(-lebih), cara_bayar: cara, pelanggan: k.pelanggan, kerjaan_id: k.id, asal: k.nomor, catatan: rapi(alasan, 160) }, 'R');
        k.dibayar = k.total;
      }
      k.status_bayar = statusBayar(Number(k.dibayar), Number(k.total));
      catat(i, `${k.nomor} diterima kurang: ${rapi(alasan, 80)}`);
    }
    return langkah(c, 'Terima') ?? simpan(i.s, tanpaModal(k));
  },
  async serahkanSewa(cabangId, id, { jaminan, cara, kondisi, centang }) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.k.modul !== 'sewa') return TANPA_IZIN();
    const { i, k } = c;
    if (!angkaBenar(jaminan || '0')) return isianSalah({ jaminan: 'Isi angka aja.' });
    if (Number(jaminan) > 0 && cariAlur(k.alur)?.sopir) return isianSalah({ jaminan: 'Sewa pakai sopir nggak perlu jaminan.' });
    /* Kalender cuma tahu janjinya. Yang telat balik dicek lagi di sini, supaya satu unit nggak keluar dua kali. */
    const luar = i.d.kerjaan.filter((x) => x.modul === 'sewa' && x.id !== k.id && !x.dibatalkan && ['Dipakai', 'Dikembalikan', 'Periksa'].includes(x.tahap));
    for (const id of new Set(k.barang.map((b) => b.barang_id))) {
      const hitung = (x: Kerjaan, sisa: number[]) => jumlahkan(x.barang.map((y, n) => (y.barang_id === id ? dasar({ jumlah: dariRibu(sisa[n]!), faktor: y.faktor }) : 0)));
      const punya = keRibu(i.d.barang.find((x) => x.id === id)?.stok ?? '1');
      const pemegang = luar.find((x) => hitung(x, sisaTerpakai(x)) > 0);
      if (jumlahkan(luar.map((x) => hitung(x, sisaTerpakai(x)))) + hitung(k, k.barang.map((b) => keRibu(b.jumlah))) <= punya) continue;
      const nama = k.barang.find((b) => b.barang_id === id)!.nama;
      return pemegang ? gagal('masih_di_luar', `${nama} masih di ${pemegang.tahap === 'Periksa' ? 'perawatan' : pemegang.pelanggan}. Terima dulu yang itu.`) : gagal('stok_kurang', `${nama} tinggal ${dariRibu(punya).replace('.', ',')}. Ganti barangnya dulu, ya.`);
    }
    /* Diambil lebih awal: pastikan nggak motong pesanan orang lain sebelum jam janjinya. */
    if (k.mulai && k.tenggat && k.mulai > sekarang() && bentrok(i, 'sewa', { ...k, mulai: sekarang() }, k.id).barang) return gagal('stok_kurang', 'Sebelum jam janjinya, barang ini udah dipesan orang lain. Serahinnya nanti sesuai jadwal, ya.');
    const g = lompat(c, 'Dipakai');
    if (g) return g;
    if (Number(jaminan) > 0 && !k.titipan) {
      if (!izin('kas', true, { cabangId })) return isianSalah({ jaminan: 'Peranmu nggak pegang uang. Minta kasir yang terima.' });
      if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
      catatTitipan(i, k, 'Jaminan dari', Number(jaminan), cara);
      k.titipan = { jumlah: jaminan, cara, kembali: null };
    }
    k.rincian = { ...k.rincian, ...rapikanRincian(aktifDi(i.r), 'papan', { cek_kondisi: kondisi, jaminan }, i.bisnis.subkategori) };
    k.centang = centangRapi(centang);
    return simpan(i.s, tanpaModal(k));
  },
  async terimaSewa(cabangId, id, { denda, alasan, cara, centang, rawat, jumlah, hilang }) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.k.modul !== 'sewa') return TANPA_IZIN();
    const { i, k } = c;
    const potong = Number(denda || '0');
    const pegang = k.titipan && k.titipan.kembali === null ? Number(k.titipan.jumlah) : 0;
    const sisa = sisaDiLuar(k);
    if (jumlah && (jumlah.length !== sisa.length || jumlah.some((n, x) => !jumlahBenar(n) || keRibu(n) > sisa[x]!) || (!hilang && !jumlah.some(lebihNol)))) return isianSalah({ jumlah: 'Isi yang balik, nggak boleh lebih dari yang masih di luar.' });
    const balik = jumlah ? jumlah.map(keRibu) : sisa;
    const kurang = balik.map((n, x) => sisa[x]! - n);
    const adaKurang = kurang.some((n) => n > 0);
    if (!angkaBenar(denda || '0')) return isianSalah({ denda: 'Isi angka aja.' });
    /* Baru sebagian: sisanya tetap di luar, dan jaminannya ditahan sampai semuanya beres. */
    if (adaKurang && !hilang) {
      if (!['Dipakai', 'Dikembalikan'].includes(k.tahap)) return gagal('sudah_lewat', 'Barangnya belum keluar atau udah beres.');
      if (potong > 0) return isianSalah({ denda: 'Potongnya nanti, waktu semuanya udah balik.' });
      (k.kembali ??= []).push({ waktu: sekarang(), oleh: pelaku(i), jumlah: balik.map(dariRibu), ...(rawat && { rawat: true }) });
      return simpan(i.s, tanpaModal(k));
    }
    if (potong > pegang) return isianSalah({ denda: 'Nggak boleh lebih dari jaminannya.' });
    if ((potong > 0 || adaKurang) && !alasan.trim()) return isianSalah({ alasan: adaKurang ? 'Tulis kenapa ada yang nggak balik.' : 'Tulis kenapa jaminannya dipotong.' });
    /* Sudah pernah diterima, tinggal menunggu beres dirawat. */
    if (k.tahap !== 'Periksa') {
      if (Number(k.total) > Number(k.dibayar)) return gagal('belum_lunas', 'Sewanya belum lunas. Terima bayarannya dulu.');
      if (pegang > 0) {
        if (!izin('kas', true, { cabangId })) return TANPA_IZIN();
        if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
        const kurangUang = cara === 'tunai' ? laciKurang(i, pegang - potong) : null;
        if (kurangUang) return kurangUang;
        catatTitipan(i, k, 'Jaminan balik ke', -pegang, cara);
        if (potong > 0) transaksiBaru(i, { ringkas: `Denda ${k.pelanggan}`, total: String(potong), cara_bayar: cara, pelanggan: k.pelanggan, catatan: rapi(alasan, 200) });
        k.titipan = { ...k.titipan!, kembali: String(pegang - potong) };
      }
      k.kembali ??= [];
      if (balik.some((n) => n > 0)) k.kembali.push({ waktu: sekarang(), oleh: pelaku(i), jumlah: balik.map(dariRibu), ...(rawat && { rawat: true }) });
      if (adaKurang) {
        k.kembali.push({ waktu: sekarang(), oleh: pelaku(i), jumlah: kurang.map(dariRibu), hilang: true });
        k.barang.forEach((x, n) => { const b = i.d.barang.find((y) => y.id === x.barang_id); if (!b || kurang[n]! <= 0) return; const lepas = Math.min(dasar({ jumlah: dariRibu(kurang[n]!), faktor: x.faktor }), keRibu(b.stok ?? '0')); gerakkan(i, b, -lepas, `Hilang waktu disewa ${k.pelanggan}: ${alasan}`, k.nomor); });
        catat(i, `Sewa ${k.nomor} ada yang hilang: ${rapi(alasan, 100)}`);
      }
      const g = lompat(c, 'Periksa');
      if (g) return g;
    } else if (!rawat) k.kembali = k.kembali?.map(({ rawat: _, ...x }) => x);
    k.centang = centangRapi(centang);
    return (rawat || k.kembali?.some((x) => x.rawat) ? null : langkah(c, 'Tutup')) ?? simpan(i.s, tanpaModal(k));
  },
  async siapSewa(cabangId, id) {
    await tunggu(180);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.k.modul !== 'sewa') return TANPA_IZIN();
    c.k.kembali = c.k.kembali?.map(({ rawat: _, ...x }) => x);
    return (c.k.tahap === 'Periksa' ? langkah(c, 'Tutup') : null) ?? simpan(c.i.s, tanpaModal(c.k));
  },
  async ambilSebagian(cabangId, id, jumlah) {
    await tunggu(200);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.k.modul !== 'pekerjaan') return TANPA_IZIN();
    const { i, k } = c;
    if (k.dibatalkan || !['Kerjakan', 'Periksa', 'Siap diambil'].includes(k.tahap)) return gagal('sudah_lewat', 'Belum ada yang bisa diambil, atau udah diambil semua.');
    const sisa = sisaDiambil(k);
    if (!sisa.length) return gagal('isian_salah', 'Catatan ini nggak punya rincian barang, jadi cuma bisa diserahin semua.');
    if (jumlah.length !== sisa.length || jumlah.some((n, x) => !jumlahBenar(n) || keRibu(n) > sisa[x]!) || !jumlah.some(lebihNol)) return isianSalah({ jumlah: 'Isi yang diambil, nggak boleh lebih dari sisanya.' });
    if (Number(k.total) > Number(k.dibayar)) return gagal('belum_lunas', 'Belum lunas. Terima bayarannya dulu, baru boleh dibawa.');
    (k.diambil ??= []).push({ waktu: sekarang(), oleh: pelaku(i), jumlah: jumlah.map((n) => dariRibu(keRibu(n))) });
    return (sisaDiambil(k).some((n) => n > 0) ? null : lompat(c, 'Serahkan')) ?? simpan(i.s, tanpaModal(k));
  },
  async absen(cabangId, id, tanggal, batal) {
    await tunggu(120);
    const c = cariKerjaan(cabangId, id);
    const paket = !!c && berpaket(c.k);
    if (!c || (!c.k.kelas_id && !paket)) return TANPA_IZIN();
    const { i, k } = c;
    const kelas = kelasDi(i).find((x) => x.id === k.kelas_id);
    if (!kelas && !paket) return TANPA_IZIN();
    if (k.dibatalkan) return gagal('sudah_lewat', paket ? 'Paket ini udah dibatalin.' : 'Peserta ini udah dibatalin.');
    if (!TANGGAL.test(tanggal) || tanggal > sekarangLokal()) return gagal('isian_salah', 'Absennya cuma bisa buat hari ini atau yang udah lewat.');
    const hadir = k.hadir ?? [];
    if (batal) {
      if (!hadir.includes(tanggal)) return gagal('sudah_lewat', 'Belum ada absen di tanggal itu.');
      if (k.tahap === 'Selesai') {
        if (kelas && pesertaKelas(i.d.kerjaan, kelas.id).length >= kelas.kapasitas) return gagal('penuh', 'Kursinya udah diisi orang lain, jadi absennya nggak bisa dibatalin.');
        if (kebutuhan(i.d, aktifDi(i.r), k.barang).size) return gagal('sudah_lewat', 'Paketnya udah selesai dan stoknya udah bergerak.');
        k.tahap = 'Hadir'; k.stok_keluar = false; delete k.jejak?.Selesai;
      }
      k.hadir = hadir.filter((x) => x !== tanggal);
      return simpan(i.s, tanpaModal(k));
    }
    /* Tekan dua kali di hari yang sama tidak boleh memotong dua pertemuan. */
    if (hadir.includes(tanggal)) return gagal('sudah_absen', `${k.pelanggan} udah diabsen hari itu.`);
    if (hadir.length >= jatahKelas(k)) return gagal('jatah_habis', `Paket ${k.pelanggan} udah habis.`);
    if (paket && tanggal > (k.rincian[SAMPAI] ?? '')) return gagal('kedaluwarsa', 'Masa berlaku paketnya udah lewat.');
    k.hadir = [...hadir, tanggal].sort();
    /* Jam yang tadi udah kepakai. Janji berikutnya diisi belakangan. */
    if (paket) Object.assign(k, { mulai: null, tenggat: null });
    const g = lompat(c, k.hadir.length >= jatahKelas(k) ? 'Selesai' : 'Hadir');
    if (g) return g;
    const lanjut = kelas && sesiBerikut(kelas, awalHari(Date.now(), 1));
    if (lanjut && k.tahap !== 'Selesai') Object.assign(k, lanjut);
    return simpan(i.s, tanpaModal(k));
  },
  async rencanakan(cabangId, id) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id);
    const i = c && izin('produksi', true, { cabangId });
    const pesanan = i?.d.kerjaan.find((x) => x.id === id);
    if (!i || !pesanan || !['kelola', 'buat'].includes(i.hak) || !cariAlur(pesanan.alur)?.modul?.includes('produksi') || pesanan.modul === 'produksi') return TANPA_IZIN();
    if (pesanan.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
    if (pesanan.stok_keluar) return gagal('sudah_lewat', 'Barangnya udah disiapin, jadi nggak perlu dibikin lagi.');
    const tahan = tertahan(i.bisnis.pola, pesanan, 'Dikemas');
    if (tahan) return gagal(tahan.kode, tahan.pesan);
    const sudah = rencanaDari(i.d, pesanan);
    const baru: Kerjaan[] = [];
    for (const [baris, b] of pesanan.barang.entries()) {
      const satuan = i.d.barang.find((x) => x.id === b.barang_id && !x.arsip)?.satuan[0];
      if (sudah.includes(baris) || !satuan) continue;
      const h = periksaKerjaan(i, 'produksi', { judul: `${b.nama.slice(0, 80)} buat ${pesanan.nomor}`, pelanggan: '', total: '0', dibayar: '0', tenggat: pesanan.tenggat, barang: [{ barang_id: b.barang_id!, satuan_id: satuan.id, jumlah: dariRibu(dasar(b)) }], rincian: { batch: pesanan.nomor } });
      if ('ok' in h) return h;
      baru.push({ ...kerjaanKosong(cabangId, 'produksi', nomorBaru(i.d, `${tanggalKe(Date.now())}-`), alurModul(i.bisnis.pola, 'produksi')![0]!), ...h.isi, dibuat_untuk: { id, baris } });
      i.d.kerjaan.unshift(baru.at(-1)!);
    }
    return baru.length ? simpan(i.s, tanpaModal(denganRencana(i.d, pesanan))) : gagal('sudah_lewat', 'Nggak ada barang yang perlu direncanain lagi.');
  },
  async simpanKelas(cabangId, id, isi) {
    await tunggu(250);
    const i = izin('jadwal', true, { cabangId });
    if (!i || i.hak !== 'kelola') return TANPA_IZIN();
    const lama = id ? kelasDi(i).find((x) => x.id === id) : undefined;
    if (id && !lama) return TANPA_IZIN();
    const nama = rapi(isi.nama, 60);
    const isian: Record<string, string> = {};
    const terisi = lama ? pesertaKelas(i.d.kerjaan, lama.id).length : 0;
    if (!nama) isian.nama = 'Nama kelasnya belum diisi.';
    else if (kelasDi(i).some((x) => x !== lama && x.nama.toLowerCase() === nama.toLowerCase())) isian.nama = 'Nama kelas ini udah ada.';
    if (!Number.isInteger(isi.kapasitas) || isi.kapasitas < 1 || isi.kapasitas > 500) isian.kapasitas = 'Isi 1 sampai 500 kursi.';
    else if (isi.kapasitas < terisi) isian.kapasitas = `Udah ada ${terisi} peserta di kelas ini.`;
    if (!hariBenar(isi.hari)) isian.hari = 'Pilih harinya.';
    if (!JAM.test(isi.mulai) || !JAM.test(isi.selesai) || isi.selesai <= isi.mulai) isian.jam = 'Jam selesainya harus setelah mulai.';
    if (isi.pengajar && !i.r.karyawan.some((x) => x.nama === isi.pengajar && x.aktif)) isian.pengajar = 'Pilih dari daftar karyawan.';
    const tabrak = isi.pengajar && !adaSalah(isian) ? (i.bisnis.kelas ?? []).find((x) => x !== lama && x.pengajar === isi.pengajar && x.hari.some((h) => isi.hari.includes(h)) && jamBeririsan(x, isi)) : undefined;
    if (tabrak) isian.pengajar = `${isi.pengajar} udah ngajar ${tabrak.nama} di jam itu.`;
    if (adaSalah(isian)) return isianSalah(isian);
    const baru: Kelas = { id: lama?.id ?? idBaru(), cabang_id: cabangId, nama, kapasitas: isi.kapasitas, pengajar: isi.pengajar || null, hari: [...new Set(isi.hari)].sort(), mulai: isi.mulai, selesai: isi.selesai };
    i.bisnis.kelas = lama ? i.bisnis.kelas!.map((x) => (x === lama ? baru : x)) : [...(i.bisnis.kelas ?? []), baru];
    /* Jadwal peserta yang masih jalan ikut pindah, supaya tidak menunjuk jam lama. */
    const sesi = sesiBerikut(baru);
    if (lama && sesi) for (const k of pesertaKelas(i.d.kerjaan, lama.id)) { if (k.judul === lama.nama) k.judul = nama; Object.assign(k, sesi, { petugas: baru.pengajar }); }
    catat(i, `${lama ? 'Ubah' : 'Tambah'} kelas ${nama}, ${baru.kapasitas} kursi`);
    return simpan(i.s, baru);
  },
  async hapusKelas(cabangId, id) {
    await tunggu(200);
    const i = izin('jadwal', true, { cabangId });
    const x = i && kelasDi(i).find((y) => y.id === id);
    if (!i || i.hak !== 'kelola' || !x) return TANPA_IZIN();
    if (pesertaKelas(i.d.kerjaan, id).length) return gagal('masih_dipakai', 'Masih ada peserta yang paketnya jalan. Beresin dulu, ya.');
    i.bisnis.kelas = i.bisnis.kelas!.filter((y) => y !== x);
    buang(i, { jenis: 'kelas', id, nama: x.nama, cabang_id: cabangId, isi: x });
    catat(i, `Hapus kelas ${x.nama}`);
    return simpan(i.s, null);
  },
  async isiOtomatis(cabangId, form, teks) {
    await tunggu(700);
    if (!izin(form === 'barang' ? 'katalog' : form === 'belanja' ? 'pembelian' : 'kasir', true, { cabangId })) return TANPA_IZIN();
    if (teks.trim().length < 3 || teks.length > MAKS_TULISAN) return isianSalah({ teks: 'Tulis dulu isinya, paling banyak 1.000 huruf.' });
    const h = bacaTiruan(form, teks);
    return h.baris.length || h.area.length ? ok(h) : gagal('ai_kosong', KOSONG_AI[form]);
  },
  async aturMeja(cabangId, area) {
    await tunggu(80);
    const i = izin('kasir', true, { cabangId });
    if (!i || i.hak === 'sendiri') return TANPA_IZIN();
    const lama = semuaMeja(areaCabang(i.bisnis, cabangId));
    const isi = area.map((x) => ({ nama: rapi(x.nama, 30), meja: [...x.meja].sort((a, b) => a - b) }));
    const akhir = cariPola('fnb').alur.at(-1);
    const salah = periksaArea(isi, i.d.kerjaan.filter((k) => k.modul === 'dapur' && !k.dibatalkan && k.tahap !== akhir).flatMap((k) => nomorMeja(k) ?? []).filter((n) => lama.includes(n)));
    if (adaSalah(salah)) return salah.areas ? gagal('masih_dipakai', salah.areas) : isianSalah(salah);
    i.bisnis.area_meja = { ...i.bisnis.area_meja, [cabangId]: isi };
    return simpan(i.s, i.bisnis);
  },
  async bayarKerjaan(cabangId, id, jumlah, cara) {
    await tunggu(300);
    const i = izin('kas', true, { cabangId });
    const k = i?.d.kerjaan.find((x) => x.id === id);
    if (!i || !k) return TANPA_IZIN();
    if (k.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
    if (!angkaBenar(jumlah) || Number(jumlah) === 0) return isianSalah({ jumlah: 'Isi jumlahnya pakai angka.' });
    /* Bayar tunai sekaligus boleh dibulatkan, asal pas dengan angka bulatnya. */
    const geser = k.modul === 'dapur' && cara === 'tunai' && !Number(k.dibayar) && !jumlahTambahan(k.tambahan, 'bulat') ? selisihBulat(Number(k.total), i.bisnis.biaya ?? TANPA_ATURAN) : 0;
    const bulat = geser !== 0 && Number(jumlah) === Number(k.total) + geser;
    if (!bulat && Number(jumlah) > Number(k.total) - Number(k.dibayar)) return isianSalah({ jumlah: 'Lebih dari sisa tagihannya.' });
    if (bulat && kasirBuka(i.d) && k.izin_harga?.status !== 'menunggu') { k.tambahan = [...(k.tambahan ?? []), ...barisBulat(geser)]; k.total = jumlah; }
    return terimaUang(i, k, Number(jumlah), cara) ?? simpan(i.s, tanpaModal(k));
  },
  async batalkanKerjaan(cabangId, id, { alasan, uang_kembali, biaya, terpakai }) {
    await tunggu(300);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.i.hak === 'sendiri') return TANPA_IZIN();
    const { i, k } = c;
    if (!alasan.trim()) return isianSalah({ alasan: 'Tulis alasannya biar gampang dicek nanti.' });
    if (k.dibatalkan) return gagal('sudah_lewat', 'Udah dibatalin sebelumnya.');
    if ((k.tahap === alurModul(i.bisnis.pola, k.modul)!.at(-1) && !k.bulanan_id) || k.stok_masuk) return gagal('sudah_lewat', 'Yang udah selesai nggak bisa dibatalin.');
    if (k.modul === 'dapur' && i.d.transaksi.some((t) => t.nomor === k.nomor)) return gagal('sudah_lewat', 'Udah dibayar di kasir. Kembaliin uangnya lewat Riwayat.');
    const tetap = Number(biaya || 0);
    if (biaya && (!angkaBenar(biaya) || (tetap > 0 && !['servis', 'pekerjaan', 'proyek', 'jadwal'].includes(k.modul)))) return isianSalah({ biaya: 'Isi pakai angka.' });
    if (tetap > Number(k.dibayar)) {
      if (!uang_kembali) return isianSalah({ biaya: 'Pilih dulu dibayar pakai apa.' });
      k.total = String(Math.max(Number(k.total), tetap));
      const g = terimaUang(i, k, tetap - Number(k.dibayar), uang_kembali);
      if (g) return g;
    } else if (uang_kembali && Number(k.dibayar) > tetap) {
      if (!izin('kas', true, { cabangId })) return TANPA_IZIN();
      if (uang_kembali === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
      const kurang = uang_kembali === 'tunai' ? laciKurang(i, Number(k.dibayar) - tetap) : null;
      if (kurang) return kurang;
      transaksiBaru(i, { jenis: 'retur', ringkas: `Batal ${k.judul}`, total: String(tetap - Number(k.dibayar)), cara_bayar: uang_kembali, pelanggan: k.pelanggan, kerjaan_id: k.id, asal: k.nomor, catatan: rapi(alasan, 200) }, 'R');
      k.dibayar = String(tetap);
    }
    if (k.modul === 'sewa' && ['Dipakai', 'Dikembalikan'].includes(k.tahap)) return gagal('sudah_lewat', 'Barangnya lagi di luar. Terima barangnya dulu.');
    if (k.kembali?.length || k.diambil?.length) return gagal('sudah_lewat', 'Barangnya udah ada yang diserahin. Beresin sisanya dulu.');
    if (k.titipan && k.titipan.kembali === null) return gagal('sudah_lewat', 'Barangnya lagi di luar dan jaminannya masih dipegang. Terima barangnya dulu.');
    if (k.stok_keluar) {
      const pakai = kebutuhan(i.d, aktifDi(i.r), k.barang, k.modul === 'produksi');
      if (terpakai) susutkan(i, pakai); else balikinStok(i, pakai, 'Kerjaan dibatalin', k.nomor);
    }
    k.dibatalkan = { waktu: sekarang(), oleh: pelaku(i), alasan: rapi(alasan, 200) };
    catat(i, `Batalin ${k.nomor} ${rapi(k.judul, 60)}: ${rapi(alasan, 80)}`);
    return simpan(i.s, tanpaModal(k));
  },
  async hapusKerjaan(cabangId, id) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id);
    if (!c || c.i.hak === 'sendiri') return TANPA_IZIN();
    const { i, k } = c;
    if (i.d.transaksi.some((t) => t.kerjaan_id === id || t.nomor === k.nomor) || k.stok_keluar || Number(k.dibayar) > 0) return gagal('ada_riwayat', 'Udah ada uang atau stok yang jalan, jadi cuma bisa dibatalin.');
    if (k.dibatalkan) return gagal('ada_riwayat', 'Yang udah dibatalin tetap disimpan di riwayat.');
    catat(i, `Hapus ${k.nomor} ${k.judul}`);
    i.d.kerjaan = i.d.kerjaan.filter((x) => x.id !== id);
    buang(i, { jenis: 'kerjaan', id, nama: `${k.nomor} ${k.judul}`, cabang_id: cabangId, isi: k });
    return simpan(i.s, null);
  },

  async barang(cabangId, cari) {
    await tunggu();
    const i = izin('katalog', false, { cabangId });
    if (!i) return TANPA_IZIN();
    const kata = cari.trim().toLowerCase();
    return halaman(i.d.barang.filter((b) => b.nama.toLowerCase().includes(kata)).map((b) => keluarkanBarang(i, b)));
  },
  async tambahBarang(cabangId, kiriman) {
    await tunggu(350);
    const i = izin('katalog', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const varian = [...new Set((kiriman.varian ?? []).map((v) => rapi(v, 30)).filter(Boolean))];
    /* Tiap pilihan barang sendiri, jadi satu kode tidak bisa dipakai bareng. */
    const isi = varian.length ? { ...kiriman, kode: null, satuan_lain: kiriman.satuan_lain?.map((x) => ({ ...x, kode: null })) } : kiriman;
    const nama = varian.length ? varian.map((v) => `${rapi(isi.nama, 60)}, ${v}`) : [rapi(isi.nama, 80)];
    const salah = nama.map((n) => periksaBarang(i, { ...isi, nama: rapi(isi.nama, 60) && n })).find(Boolean);
    if (salah) return salah;
    if (isi.stok !== null && !jumlahBenar(isi.stok)) return isianSalah({ stok: 'Isi angka, misalnya 12 atau 2,5.' });
    const baru = nama.map((n) => { const b = barangKosong(); terapkanBarang(b, i, isi, n); b.stok = isi.jenis === 'jasa' && i.bisnis.pola !== 'rental' ? null : isi.stok; return b; });
    i.d.barang.unshift(...baru);
    return simpan(i.s, keluarkanBarang(i, baru[0]!));
  },
  async ubahBarang(cabangId, id, isi) {
    await tunggu(300);
    const i = izin('katalog', true, { cabangId });
    const b = i?.d.barang.find((x) => x.id === id);
    if (!i || !b) return TANPA_IZIN();
    const salah = periksaBarang(i, isi, b);
    if (salah) return salah;
    const hargaLama = b.satuan.find((x) => x.faktor === '1')?.harga;
    const lain = () => JSON.stringify([b.satuan.filter((x) => x.faktor !== '1').map((x) => [x.nama, x.faktor, x.harga]), b.grosir, b.promo ?? null, b.gratis ?? null, b.harga_kelompok ?? {}]);
    const [lainLama, modalLama] = [lain(), Number(b.modal ?? 0)];
    terapkanBarang(b, i, isi);
    if (hargaLama !== isi.harga) catat(i, `Ubah harga ${b.nama} dari Rp${Number(hargaLama ?? 0).toLocaleString('id-ID')} jadi Rp${Number(isi.harga).toLocaleString('id-ID')}`);
    if (lainLama !== lain()) catat(i, `Ubah harga satuan, grosir, promo, atau kelompok ${b.nama}`);
    if (modalLama !== Number(b.modal ?? 0)) catat(i, `Ubah modal ${b.nama}`);
    return simpan(i.s, keluarkanBarang(i, b));
  },
  async hapusBarang(cabangId, id) {
    await tunggu(250);
    const i = izin('katalog', true, { cabangId });
    const b = i?.d.barang.find((x) => x.id === id);
    if (!i || !b) return TANPA_IZIN();
    const resep = i.d.barang.find((x) => !x.arsip && x.id !== id && [...x.resep, ...(x.isi_paket ?? [])].some((r) => r.barang_id === id));
    if (resep) return gagal('masih_dipakai', `Masih dipakai di resep ${resep.nama}. Ganti dulu resepnya.`);
    if (adaBawaan(i.d, (x) => x.baris.some((y) => y.barang_id === id))) return gagal('masih_dipakai', 'Masih ada yang dibawa sales atau dititip. Beresin dulu, ya.');
    const dipakai = [...i.d.transaksi.flatMap((t) => t.baris), ...i.d.kerjaan.flatMap((k) => k.barang)].some((x) => x.barang_id === id) || i.d.belanja.some((x) => x.baris.some((y) => y.barang_id === id)) || !!i.r.pindahan?.some((x) => x.baris.some((y) => y.barang_id === id));
    catat(i, `Hapus barang ${b.nama}`);
    buang(i, { jenis: 'barang', id, nama: b.nama, isi: b, cabang_id: cabangId });
    if (dipakai) b.arsip = true; else i.d.barang = i.d.barang.filter((x) => x.id !== id);
    return simpan(i.s, { diarsipkan: dipakai });
  },
  async pulihkanBarang(cabangId, id) {
    await tunggu(250);
    const i = izin('katalog', true, { cabangId });
    const b = i?.d.barang.find((x) => x.id === id);
    if (!i || !b) return TANPA_IZIN();
    if (i.d.barang.some((x) => x !== b && !x.arsip && x.nama.toLowerCase() === b.nama.toLowerCase())) return gagal('isian_salah', 'Udah ada barang lain yang namanya sama.');
    b.arsip = false; keluarkan(i, 'barang', id); catat(i, `Pulihin barang ${b.nama}`);
    return simpan(i.s, keluarkanBarang(i, b));
  },
  async buatKode(cabangId, satuan) {
    await tunggu(350);
    const i = izin('stok', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const semua = i.d.barang.filter((b) => !b.arsip).flatMap((b) => b.satuan);
    const punya = satuan.map((id) => semua.find((s) => s.id === id));
    if (!satuan.length || satuan.length > 500) return isianSalah({ semua: 'Pilih 1 sampai 500 barang.' });
    if (punya.includes(undefined)) return isianSalah({ semua: 'Barangnya udah berubah. Muat ulang dulu.' });
    const kosong = [...new Set(punya)].filter((s) => !s!.kode);
    for (const s of kosong) {
      let kode = '';
      do kode = `2${Array.from(crypto.getRandomValues(new Uint8Array(11)), (n) => n % 10).join('')}`; while (semua.some((x) => x.kode === kode));
      s!.kode = kode;
    }
    if (kosong.length) catat(i, `Bikin kode buat ${kosong.length} barang`);
    return simpan(i.s, punya.map((s) => ({ satuan_id: s!.id, kode: s!.kode! })));
  },
  async ubahStok(cabangId, id, stok, alasan) {
    await tunggu(300);
    const i = izin('stok', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const b = i.d.barang.find((x) => x.id === id);
    const isian: Record<string, string> = {};
    if (!jumlahBenar(stok)) isian.stok = 'Isi angka, misalnya 12 atau 2,5.';
    if (!alasan.trim()) isian.alasan = 'Tulis alasannya biar gampang dicek nanti.';
    if (!b || b.stok === null || adaSalah(isian)) return isianSalah(isian);
    catat(i, `Ubah stok ${b.nama} dari ${b.stok.replace('.', ',')} jadi ${stok.replace('.', ',')}: ${rapi(alasan, 80)}`);
    const beda = keRibu(stok) - keRibu(b.stok);
    if (beda < 0) catatSusut(i, modalSekian(i, b, -beda));
    gerakkan(i, b, beda, alasan);
    return simpan(i.s, keluarkanBarang(i, b));
  },

  async hitungKeranjang(cabangId, k) {
    const i = izin('kasir', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const h = susunKeranjang(i, k);
    if ('ok' in h) return h;
    return ok({ baris: tanpaModal({ baris: h.baris }).baris!, awal: String(jumlahkan(h.baris.map(nilaiAwal))), total: String(h.total), persen: persenPotongan(h.baris), perlu_izin: periksaHarga(i, h.baris) !== null });
  },
  async jual(cabangId, k) {
    await tunggu(180);
    const i = izin('kasir', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const { d } = i;
    const sudah = k.id_kirim ? d.transaksi.find((t) => t.id_kirim === k.id_kirim) : undefined;
    if (sudah) return ok({ ...tanpaModal(sudah), kembalian: String(Math.max(Number(k.diterima || 0) - uangLewat(sudah, 'tunai'), 0)) });
    if (!kasirBuka(d)) return BELUM_BUKA();
    const aktif = aktifDi(i.r);
    const h = susunKeranjang(i, k);
    if ('ok' in h) return h;
    const { baris, total: awal } = h;
    const p = k.pelanggan_id ? i.r.pelanggan.find((x) => x.id === k.pelanggan_id) : undefined;
    if (k.pelanggan_id && !p) return isianSalah({ pelanggan_id: 'Pelanggannya udah nggak ada.' });
    const poinSalah = salahPoin(k.poin, p, i.bisnis.poin, awal);
    if (poinSalah) return isianSalah({ [poinSalah.isian]: poinSalah.pesan });
    const [banyakPoin, nilaiPoin] = [Number(k.poin || 0), (i.bisnis.poin ?? POIN_AWAL).nilai];
    const poin = banyakPoin * nilaiPoin;
    const ongkirSalah = salahOngkir(k.ongkir, i.bisnis.biaya?.ongkir);
    if (ongkirSalah) return isianSalah({ ongkir: ongkirSalah });
    const biaya = i.bisnis.biaya ?? TANPA_ATURAN, tambahan = hitungTambahan(awal - poin, biaya, Number(k.ongkir || 0));
    const semuaTunai = (k.bayar ?? [{ cara: k.cara_bayar, jumlah: '1' }]).every((b) => b.cara === 'tunai' || !Number(b.jumlah));
    if (semuaTunai) tambahan.push(...barisBulat(selisihBulat(awal - poin + jumlahTambahan(tambahan), biaya)));
    const total = awal - poin + jumlahTambahan(tambahan);
    if (k.tagih !== undefined && Number(k.tagih) !== total) return gagal('harga_berubah', `Harganya berubah. Yang ditagih Rp${Number(k.tagih).toLocaleString('id-ID')}, sekarang Rp${total.toLocaleString('id-ID')}.`);
    const kembar = aktif.has('seri') ? seriTerjual(i, k.rincian?.seri) : null;
    if (kembar) return gagal('seri_terjual', `Nomor seri ${kembar} udah pernah dijual. Cek lagi nomornya, ya.`);
    /* Persetujuan hanya berlaku untuk keranjang yang persis sama dengan yang diajukan. */
    const tahan = k.tahan_id ? d.tahan?.find((x) => x.id === k.tahan_id) : undefined;
    if (k.tahan_id && !tahan) return gagal('sudah_lewat', 'Keranjang ini udah dibayar atau dihapus.');
    const disetujui = tahan?.izin?.status === 'disetujui' && sidikKeranjang(tahan) === sidikKeranjang(k) && Number(tahan.total) === awal ? tahan.izin.penyetuju : null;
    const batas = disetujui ? null : periksaHarga(i, baris);
    if (batas) return batas === 'dilarang' ? HARGA_DILARANG() : PERLU_IZIN();
    const bayar = (k.bayar ?? [{ cara: k.cara_bayar, jumlah: String(total) }]).filter((b) => Number(b.jumlah) !== 0);
    if (bayar.some((b) => !angkaBenar(b.jumlah)) || new Set(bayar.map((b) => b.cara)).size !== bayar.length) return isianSalah({ bayar: 'Isi tiap bagiannya pakai angka.' });
    if (total > 0 && jumlahkan(bayar.map((b) => Number(b.jumlah))) !== total) return isianSalah({ bayar: 'Jumlah semua bagiannya harus sama dengan totalnya.' });
    const lewat = (cara: CaraBayar) => Number(bayar.find((b) => b.cara === cara)?.jumlah ?? 0);
    const [tunai, utang] = [lewat('tunai'), lewat('nanti')];
    const diterima = tunai > 0 ? Number(k.diterima) : 0;
    if ((tunai > 0 && !angkaBenar(k.diterima)) || diterima < tunai) return gagal('uang_kurang', 'Uangnya belum cukup.');
    if (utang > 0) {
      if (!aktif.has('bayar_nanti')) return gagal('isian_salah', 'Bayar nanti belum dinyalain di menu Fitur.');
      if (!p) return isianSalah({ pelanggan_id: 'Pilih dulu siapa yang bayar nanti.' });
      if (p.batas && Number(p.belum_bayar) + sisaPesanan(i.r, p) + utang > Number(p.batas)) return isianSalah({ pelanggan_id: `Lewat batasnya ${p.nama}.` });
      if (salahTempo(utang, k.jatuh_tempo)) return SALAH_TEMPO();
    }
    if (k.sales && !i.r.karyawan.some((x) => x.nama === k.sales && x.aktif)) return isianSalah({ sales: 'Pilih dari daftar karyawan.' });
    const nomor = `A${String(d.urut + 1).padStart(3, '0')}`;
    const rincian = rapikanRincian(aktif, 'kasir', k.rincian, i.bisnis.subkategori);
    const cara = alurKasir(i.bisnis, cabangId);
    const alur = k.alur ? cara.find((a) => a.kunci === k.alur) : cara[0];
    if (k.alur && !alur) return isianSalah({ alur: 'Cara ini nggak dipakai di cabangmu.' });
    const wajib = alur?.papan ? Object.entries(alur.wajib ?? {}).filter(([m]) => !rincian[m]) : [];
    if (wajib.length) return isianSalah(Object.fromEntries(wajib.map(([m, pesan]) => [`rincian.${m}`, pesan])));
    const kurang = (i.bisnis.pola === 'fnb' && sudahDicatat(i, rincian, h.kelompok)) || kurangiStok(i, kebutuhan(d, aktif, baris), 'Terjual', nomor);
    if (kurang) return kurang;
    catatKeluar(d, aktif, baris);
    if (p) { p.belum_bayar = String(Number(p.belum_bayar) + utang); p.terakhir = sekarang(); }
    const selisih = selisihSales(baris);
    /* Poin dipotong sesudah diskon dan hak sales dihitung, jadi nggak ikut batas diskon kasir. */
    const bagianPoin = bagiRata(poin, baris.map((b) => Number(b.total)));
    if (poin) baris.forEach((b, n) => { if (bagianPoin[n]) { b.poin = String(bagianPoin[n]); b.total = String(Number(b.total) - bagianPoin[n]!); } });
    /* Yang membereskan nota orang lain tidak ikut tercatat sebagai penjualnya. */
    const penjual = k.putus && (i.peran.id === PEMILIK || i.peran.khusus.includes('harga')) && i.r.karyawan.some((x) => x.nama === k.putus!.oleh) ? k.putus.oleh : null;
    const utama = [...bayar].sort((a, b) => Number(b.jumlah) - Number(a.jumlah))[0]?.cara ?? 'tunai';
    const t = transaksiBaru(i, {
      ringkas: ringkasBaris(baris), total: String(total), cara_bayar: utama, baris, rincian, pelanggan: p?.nama ?? null, pelanggan_id: p?.id ?? null,
      ...(bayar.length > 1 && { bayar }), ...(utang > 0 && { utang: String(utang), jatuh_tempo: k.jatuh_tempo || null }), ...(h.diskon && { diskon: h.diskon }), ...(disetujui && { penyetuju: disetujui, catatan: tahan!.izin!.alasan }), ...(h.kelompok && { kelompok: h.kelompok }),
      ...(tambahan.length > 0 && { tambahan }), ...(k.id_kirim && { id_kirim: k.id_kirim }), ...(penjual && { oleh: penjual }), ...(k.putus && { catatan: `Dijual ${rapi(k.putus.oleh, 60)} waktu internet putus, ${new Date(k.putus.waktu).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}` }),
      ...(poin > 0 && { poin: String(poin), poin_nilai: nilaiPoin }), ...(p && aktif.has('poin') && { poin_aturan: { belanja: (i.bisnis.poin ?? POIN_AWAL).belanja, poin: (i.bisnis.poin ?? POIN_AWAL).poin } }),
      ...(k.sales && { sales: { nama: k.sales, selisih: String(selisih), hak: String(hakSales(selisih, i.bisnis.sales ?? SALES_AWAL)) } }),
    });
    if (poin) geserPoin(i, p!, 'pakai', -banyakPoin, t.nomor);
    hadiahPoin(i, d, t);
    if (baris.some(diubahHarganya) || persenPotongan(baris) > 0) catat(i, `Nota ${t.nomor} dapat potongan atau ganti harga, total Rp${total.toLocaleString('id-ID')}`);
    if (tahan) d.tahan = d.tahan!.filter((x) => x !== tahan);
    /* Yang langsung dibawa nggak perlu tiket dapur, jadi nggak ada pesanan yang nyangkut. */
    if (i.bisnis.pola === 'fnb' && (alur ? alur.papan === 'dapur' : !alurCabang(i.bisnis, cabangId).length)) d.kerjaan.unshift({ ...kerjaDapur(i.bisnis, cabangId, t.nomor, { ...t, total: String(awal - poin) }, awal - poin), ...(alur && { alur: alur.kunci }) });
    return simpan(i.s, { ...tanpaModal(t), kembalian: String(diterima - tunai) });
  },
  async pesan(cabangId, k) {
    await tunggu(180);
    /* Penerima pesanan boleh mencatat tanpa hak memegang kasir. Uangnya tetap diterima kasir. */
    const i = izinCatat(cabangId) ?? izin('pesanan', true, { cabangId });
    if (!i || i.bisnis.pola !== 'fnb') return TANPA_IZIN();
    const aktif = aktifDi(i.r);
    const h = susunKeranjang(i, k);
    if ('ok' in h) return h;
    const batas = periksaHarga(i, h.baris);
    if (batas) return batas === 'dilarang' ? HARGA_DILARANG() : PERLU_IZIN();
    const cara = alurKasir(i.bisnis, cabangId);
    const alur = k.alur ? cara.find((a) => a.kunci === k.alur) : cara.find(bolehBelakangan);
    if (k.alur && !alur) return isianSalah({ alur: 'Cara ini nggak dipakai di cabangmu.' });
    if (alur ? !bolehBelakangan(alur) : alurCabang(i.bisnis, cabangId).length) return gagal('belum_lunas', 'Di cara ini bayar dulu, baru dibikin.');
    const nomor = nomorBaru(i.d, 'P');
    const rincian = rapikanRincian(aktif, 'kasir', k.rincian, i.bisnis.subkategori);
    const kurang = sudahDicatat(i, rincian, h.kelompok) ?? kurangiStok(i, kebutuhan(i.d, aktif, h.baris), 'Dipesan', nomor);
    if (kurang) return kurang;
    const baru: Kerjaan = { ...kerjaDapur(i.bisnis, cabangId, nomor, { ringkas: ringkasBaris(h.baris), total: String(h.total), baris: h.baris, rincian }, 0), ...(alur && { alur: alur.kunci }), stok_keluar: true, diskon: h.diskon, asal_harga: h.kelompok };
    const ongkirSalah = salahOngkir(k.ongkir, i.bisnis.biaya?.ongkir);
    if (ongkirSalah) return isianSalah({ ongkir: ongkirSalah });
    const kena = tambahanKerja(i.bisnis.biaya, 'dapur', h.total, Number(k.ongkir || 0));
    if (kena.length) Object.assign(baru, { tambahan: kena, total: String(h.total + jumlahTambahan(kena)), status_bayar: 'belum' });
    i.d.kerjaan.unshift(baru);
    return simpan(i.s, tanpaModal(baru));
  },
  async aturDiskon(cabangId, id, { diskon, alasan }) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, id) ?? ((i) => { const k = i?.d.kerjaan.find((x) => x.id === id && x.modul === 'dapur'); return i && k ? { i, k } : null; })(izin('kasir', true, { cabangId }));
    if (!c || c.i.hak === 'sendiri') return TANPA_IZIN();
    const { i, k } = c;
    if (k.dibatalkan || k.status_bayar === 'lunas') return gagal('sudah_lewat', 'Yang udah lunas nggak bisa didiskon. Kembaliin uangnya lewat Riwayat.');
    if (!k.barang.length || k.modul === 'produksi') return gagal('isian_salah', 'Diskon butuh rincian barangnya dulu.');
    const isi = { barang: k.barang, diskon: rapikanPotongan(diskon), biaya_lain: k.biaya_lain, tambahan: k.tambahan };
    const h = hitungKerjaan(isi);
    if ('salah' in h) return DISKON_LEWAT();
    if (Number(h.total) < Number(k.dibayar)) return isianSalah({ diskon: 'Udah dibayar lebih dari ini.' });
    const g = izinHarga(i, { ...h, diskon: isi.diskon }, alasan, k);
    if ('ok' in g) return g;
    Object.assign(k, g.isi, { status_bayar: statusBayar(Number(k.dibayar), Number(h.total)) });
    return simpan(i.s, tanpaModal(k));
  },
  async tahanan(cabangId) {
    await tunggu(120);
    const i = izin('kasir', false, { cabangId });
    return i ? halaman(i.d.tahan ?? []) : TANPA_IZIN();
  },
  async tahan(cabangId, isi) {
    await tunggu(200);
    const i = izin('kasir', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const h = susunKeranjang(i, isi);
    if ('ok' in h) return h;
    const batas = periksaHarga(i, h.baris);
    if (batas === 'dilarang') return HARGA_DILARANG();
    const alasan = rapi(isi.alasan, 200);
    if (isi.alasan !== undefined && batas && !alasan) return PERLU_IZIN();
    if ((i.d.tahan?.length ?? 0) >= 30) return gagal('penuh', 'Keranjang yang disimpan udah 30. Beresin dulu yang lama.');
    const baru: Tahanan = {
      id: idBaru(), nama: rapi(isi.nama, 40) || `Keranjang ${(i.d.tahan?.length ?? 0) + 1}`, waktu: sekarang(), oleh: pelaku(i), isi: structuredClone(isi.isi), diskon: h.diskon, pelanggan_id: isi.pelanggan_id, asal_harga: isi.asal_harga, ...(isi.ongkir && { ongkir: isi.ongkir }), rincian: rapikanRincian(aktifDi(i.r), 'kasir', isi.rincian, i.bisnis.subkategori),
      ringkas: ringkasBaris(h.baris), awal: String(jumlahkan(h.baris.map(nilaiAwal))), total: String(h.total), izin: batas && alasan ? { status: 'menunggu', alasan, penyetuju: null, catatan: null } : null,
    };
    i.d.tahan = [baru, ...(i.d.tahan ?? [])];
    return simpan(i.s, baru);
  },
  async hapusTahanan(cabangId, id) {
    await tunggu(150);
    const i = izin('kasir', true, { cabangId });
    const t = i?.d.tahan?.find((x) => x.id === id);
    if (!i || !t) return TANPA_IZIN();
    catat(i, `Hapus keranjang yang disimpan`);
    buang(i, { jenis: 'tahanan', id, nama: t.nama, isi: t, cabang_id: cabangId });
    i.d.tahan = i.d.tahan!.filter((x) => x.id !== id);
    return simpan(i.s, null);
  },
  async permintaan(cabangId) {
    await tunggu(120);
    const i = izin('ringkasan', false, { cabangId });
    return i ? halaman(daftarPermintaan(i).map(({ p }) => p)) : TANPA_IZIN();
  },
  async putuskan(cabangId, id, setuju, catatan) {
    await tunggu(250);
    const i = izin('ringkasan', false, { cabangId });
    const x = i && daftarPermintaan(i).find((y) => y.p.id === id);
    if (!i || !x || !x.p.boleh) return TANPA_IZIN();
    if (!setuju && !rapi(catatan, 160)) return isianSalah({ catatan: 'Tulis kenapa ditolak, biar yang minta tahu.' });
    catat(i, `${setuju ? 'Setujui' : 'Tolak'} permintaan ${x.p.oleh}: ${x.p.judul}`);
    const status = setuju ? 'disetujui' as const : 'ditolak' as const;
    if (x.tahan) x.tahan.izin = { ...x.tahan.izin!, status, penyetuju: pelaku(i), catatan: rapi(catatan, 160) || null };
    if (x.kerjaan) {
      const k = x.kerjaan;
      k.izin_harga = { ...k.izin_harga!, status, penyetuju: pelaku(i) };
      /* Ditolak berarti kembali ke harga toko, supaya tidak ada diskon yang tertinggal. */
      if (!setuju) {
        const polos = k.barang.map(({ diskon: _, ...b }): BarisNota => ({ ...b, harga: b.harga_awal && Number(b.harga_awal) > Number(b.harga) ? b.harga_awal : b.harga }));
        const h = hitungKerjaan({ barang: polos, diskon: null, biaya_lain: k.biaya_lain, tambahan: k.tambahan });
        if (!('salah' in h)) Object.assign(k, h, { diskon: null, status_bayar: statusBayar(Number(k.dibayar), Number(h.total)) });
      }
    }
    if (x.retur) {
      if (setuju) { const g = prosesRetur(i, x.retur.transaksi_id, x.retur.isi, x.retur.oleh); if ('ok' in g) return g; }
      i.d.minta_retur = i.d.minta_retur!.filter((r) => r !== x.retur);
    }
    return simpan(i.s, null);
  },
  async transaksi(cabangId) {
    await tunggu();
    const i = izin('transaksi', false, { cabangId });
    return i ? halaman(i.d.transaksi.filter((t) => i.hak !== 'sendiri' || t.oleh === pelaku(i)).map(tanpaModal)) : TANPA_IZIN();
  },
  async kembalikan(cabangId, id, isi) {
    await tunggu(350);
    const i = izin('transaksi', true, { cabangId });
    /* Kasir bisa melihat notanya sendiri, tapi mengembalikan uang butuh hak lebih. */
    if (!i || i.hak === 'sendiri') return TANPA_IZIN();
    const h = prosesRetur(i, id, isi);
    return 'ok' in h ? h : simpan(i.s, tanpaModal(h));
  },
  async ajukanRetur(cabangId, id, isi) {
    await tunggu(250);
    const i = izin('transaksi', false, { cabangId });
    const t = i?.d.transaksi.find((x) => x.id === id);
    if (!i || !t || (i.hak === 'sendiri' && t.oleh !== pelaku(i))) return TANPA_IZIN();
    const h = periksaRetur(t, isi);
    if ('ok' in h) return h;
    if (i.d.minta_retur?.some((x) => x.transaksi_id === id)) return gagal('sudah_lewat', 'Nota ini udah diajuin. Tinggal nunggu dicek.');
    i.d.minta_retur = [{ id: idBaru(), waktu: sekarang(), oleh: pelaku(i), transaksi_id: id, isi: structuredClone(isi), nilai: h.total }, ...(i.d.minta_retur ?? [])];
    return simpan(i.s, null);
  },

  async pengeluaran(cabangId) { await tunggu(); const i = izin('pengeluaran', false, { cabangId }); return i ? halaman(i.d.pengeluaran) : TANPA_IZIN(); },
  async catatPengeluaran(cabangId, isi) {
    await tunggu(300);
    const i = izin('pengeluaran', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const isian: Record<string, string> = {};
    if (!isi.untuk.trim()) isian.untuk = 'Uangnya buat apa?';
    if (!angkaBenar(isi.jumlah) || Number(isi.jumlah) === 0) isian.jumlah = 'Isi jumlahnya pakai angka.';
    if (isi.cara === 'nanti') isian.cara = 'Pilih cara bayarnya.';
    const rutin = isi.rutin_id ? i.d.rutin?.find((x) => x.id === isi.rutin_id) : undefined;
    if (adaSalah(isian)) return isianSalah(isian);
    if ((isi.kerjaan_id && !i.d.kerjaan.some((k) => k.id === isi.kerjaan_id)) || (isi.rutin_id && !rutin)) return gagal('tidak_ada', 'Datanya udah nggak ada.');
    const kurang = (isi.cara ?? 'tunai') === 'tunai' ? laciKurang(i, Number(isi.jumlah)) : null;
    if (kurang) return kurang;
    if (rutin) rutin.berikutnya = majukanTanggal(rutin.berikutnya, rutin.tiap);
    const baru: Pengeluaran = { id: idBaru(), waktu: sekarang(), untuk: rapi(isi.untuk, 100), kelompok: rapi(isi.kelompok, 40), jumlah: isi.jumlah, oleh: pelaku(i), dibatalkan: null, cara: isi.cara ?? 'tunai', kerjaan_id: isi.kerjaan_id ?? null, rutin_id: rutin?.id ?? null };
    i.d.pengeluaran.unshift(baru);
    return simpan(i.s, baru);
  },
  async batalkanPengeluaran(cabangId, id, alasan) {
    await tunggu(250);
    const i = izin('pengeluaran', true, { cabangId });
    const p = i?.d.pengeluaran.find((x) => x.id === id);
    if (!i || !p) return TANPA_IZIN();
    if (!alasan.trim()) return isianSalah({ alasan: 'Tulis alasannya biar gampang dicek nanti.' });
    if (p.dibatalkan) return gagal('sudah_lewat', 'Udah dibatalin sebelumnya.');
    const slip = i.r.slip?.find((x) => x.pengeluaran === p.id && !x.batal);
    if (slip && i.peran.id !== PEMILIK) return gagal('tidak_diizinkan', 'Ini bayaran gaji, jadi cuma pemilik yang bisa batalin.');
    if (slip) slip.batal = true;
    const komisi = i.r.komisi?.catatan.find((x) => x.pengeluaran === p.id && x.jenis === 'bayar');
    if (komisi && i.peran.id !== PEMILIK) return gagal('tidak_diizinkan', 'Ini bayaran komisi, jadi cuma pemilik yang bisa batalin.');
    if (komisi) i.r.komisi!.catatan.push({ ...komisi, id: idBaru(), waktu: sekarang(), jenis: 'batal', jumlah: -komisi.jumlah });
    p.dibatalkan = rapi(alasan, 200);
    catat(i, `Batalin pengeluaran ${p.untuk} Rp${Number(p.jumlah).toLocaleString('id-ID')}: ${rapi(alasan, 80)}`);
    return simpan(i.s, p);
  },

  async belanja(cabangId) { await tunggu(); const i = izin('pembelian', false, { cabangId }); return i ? halaman(i.d.belanja) : TANPA_IZIN(); },
  async tambahBelanja(cabangId, isi) {
    await tunggu(300);
    const i = izin('pembelian', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const isian: Record<string, string> = {};
    if (!isi.dari.trim()) isian.dari = 'Belanja di mana?';
    const baris = isi.baris.map((x) => ({ ...x, b: i.d.barang.find((y) => y.id === x.barang_id && !y.arsip && y.jenis !== 'jasa') }));
    if (!baris.length || baris.some((x) => !x.b || !lebihNol(x.jumlah) || !angkaBenar(x.total) || Number(x.total) === 0)) isian.baris = 'Lengkapi barang, jumlah, dan harganya.';
    if (adaSalah(isian)) return isianSalah(isian);
    const rapikan = baris.map(({ b, jumlah, total }) => ({ barang_id: b!.id, nama: b!.nama, satuan: b!.satuan_dasar, jumlah: dariRibu(keRibu(jumlah)), total }));
    if (isi.jatuh_tempo && !TANGGAL.test(isi.jatuh_tempo)) return isianSalah({ jatuh_tempo: 'Pilih tanggalnya.' });
    const p = (i.r.pemasok ?? []).find((x) => x.nama.toLowerCase() === isi.dari.trim().toLowerCase());
    const pemasok = p ?? { id: idBaru(), nama: rapi(isi.dari, 80), nomor_wa: null, catatan: '' };
    if (!p) i.r.pemasok = [...(i.r.pemasok ?? []), pemasok];
    const baru: Belanja = { id: idBaru(), waktu: sekarang(), pemasok_id: pemasok.id, jatuh_tempo: isi.jatuh_tempo || null, bayar: [], dari: rapi(isi.dari, 80), ringkas: ringkasBaris(rapikan), total: String(jumlahkan(rapikan.map((x) => Number(x.total)))), status: 'dipesan' as const, baris: rapikan };
    i.d.belanja.unshift(baru);
    return simpan(i.s, baru);
  },
  async terimaBelanja(cabangId, id, jumlah, batch) {
    await tunggu(300);
    const i = izin('pembelian', true, { cabangId });
    const b = i?.d.belanja.find((x) => x.id === id);
    if (!i || !b) return TANPA_IZIN();
    if (b.status !== 'dipesan' && b.status !== 'sebagian') return gagal('sudah_lewat', 'Belanjaan ini udah beres.');
    const sisa = b.baris.map((x) => keRibu(x.jumlah) - keRibu(x.datang ?? '0'));
    const datang = jumlah ?? sisa.map(dariRibu);
    if (datang.length !== b.baris.length || datang.some((n, x) => !jumlahBenar(n) || keRibu(n) > sisa[x]!) || (datang.length && !datang.some(lebihNol))) return isianSalah({ jumlah: 'Isi yang datang, nggak boleh lebih dari pesanannya.' });
    const lewat = aktifDi(i.r).has('kedaluwarsa') ? batch?.findIndex((x, n) => lebihNol(datang[n] ?? '0') && !!x.kedaluwarsa && (!TANGGAL.test(x.kedaluwarsa) || lewatTanggal(x))) ?? -1 : -1;
    if (lewat >= 0) return isianSalah({ [`batch.${lewat}`]: `${b.baris[lewat]?.nama ?? 'Ini'} udah lewat tanggalnya. Jangan diterima, ya.` });
    b.baris.forEach((x, n) => {
      const y = i.d.barang.find((z) => z.id === x.barang_id);
      const kini = dariRibu(keRibu(x.datang ?? '0') + keRibu(datang[n]!));
      const nilai = nilaiSebagian(x.total, x.jumlah, kini) - nilaiSebagian(x.total, x.jumlah, x.datang ?? '0');
      x.datang = kini;
      if (y) { const t = batch?.[n]; masukStok(i, y, keRibu(datang[n]!), nilai, `Belanja dari ${b.dari}`, null, t && (t.kedaluwarsa || t.kode || batchnya(y).length) && lebihNol(datang[n]!) ? [{ id: idBaru(), kode: rapi(t.kode, 40), kedaluwarsa: t.kedaluwarsa || null, jumlah: dariRibu(keRibu(datang[n]!)) }] : undefined); }
    });
    b.bayar ??= [];
    b.status = b.baris.every((x) => keRibu(x.datang!) >= keRibu(x.jumlah)) ? 'diterima' : 'sebagian';
    b.waktu = sekarang();
    return simpan(i.s, b);
  },
  async bayarBelanja(cabangId, id, jumlah, cara) {
    await tunggu(300);
    const i = izin('pembelian', true, { cabangId });
    const b = i?.d.belanja.find((x) => x.id === id);
    if (!i || !b || !['kelola', 'buat'].includes(i.peran.hak.pengeluaran ?? '')) return TANPA_IZIN();
    if (b.status === 'dibatalkan' || (!b.bayar && b.status === 'diterima')) return gagal('sudah_lewat', 'Belanjaan ini udah beres.');
    b.bayar ??= [];
    if (cara === 'nanti') return gagal('isian_salah', 'Pilih cara bayarnya dulu.');
    if (!angkaBenar(jumlah) || Number(jumlah) === 0) return isianSalah({ jumlah: 'Isi jumlahnya pakai angka.' });
    const h = hitungBelanja(b);
    if (Number(jumlah) > Number(b.total) - h.balik - h.dibayar) return isianSalah({ jumlah: 'Lebih dari sisa tagihannya.' });
    if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
    const kurang = cara === 'tunai' ? laciKurang(i, Number(jumlah)) : null;
    if (kurang) return kurang;
    b.bayar.push({ waktu: sekarang(), jumlah: String(Number(jumlah)), cara, oleh: pelaku(i) });
    return simpan(i.s, b);
  },
  async uangBalikPemasok(cabangId, id, jumlah, cara) {
    await tunggu(300);
    const i = izin('pembelian', true, { cabangId });
    const b = i?.d.belanja.find((x) => x.id === id);
    if (!i || !b || !['kelola', 'buat'].includes(i.peran.hak.pengeluaran ?? '')) return TANPA_IZIN();
    if (cara === 'nanti') return gagal('isian_salah', 'Pilih cara bayarnya dulu.');
    if (!angkaBenar(jumlah) || Number(jumlah) === 0) return isianSalah({ jumlah: 'Isi jumlahnya pakai angka.' });
    const h = hitungBelanja(b);
    if (!b.bayar || Number(jumlah) > h.dibayar - (Number(b.total) - h.balik)) return isianSalah({ jumlah: 'Lebih dari uangmu yang masih di pemasok.' });
    if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
    b.bayar.push({ waktu: sekarang(), jumlah: String(-Number(jumlah)), cara, oleh: pelaku(i) });
    catat(i, `Terima uang balik dari ${b.dari} Rp${Number(jumlah).toLocaleString('id-ID')}`);
    return simpan(i.s, b);
  },
  async returBelanja(cabangId, id, { jumlah, alasan }) {
    await tunggu(300);
    const i = izin('pembelian', true, { cabangId });
    const b = i?.d.belanja.find((x) => x.id === id);
    if (!i || !b) return TANPA_IZIN();
    if (!['diterima', 'sebagian'].includes(b.status) || !b.bayar) return gagal('sudah_lewat', 'Yang ini nggak bisa dibalikin dari sini. Betulin lewat hitung stok.');
    if (!alasan.trim()) return isianSalah({ alasan: 'Tulis kenapa dibalikin.' });
    const bisa = b.baris.map((x) => keRibu(x.datang ?? '0') - keRibu(x.balik ?? '0'));
    if (jumlah.length !== b.baris.length || jumlah.some((n, x) => !jumlahBenar(n) || keRibu(n) > bisa[x]!) || !jumlah.some(lebihNol)) return isianSalah({ jumlah: 'Isi jumlah yang dibalikin, nggak boleh lebih dari yang datang.' });
    const pakai = new Map<Barang, number>();
    b.baris.forEach((x, n) => { const y = i.d.barang.find((z) => z.id === x.barang_id); if (y && y.stok !== null && keRibu(jumlah[n]!) > 0) pakai.set(y, (pakai.get(y) ?? 0) + keRibu(jumlah[n]!)); });
    const lama = new Map([...pakai].map(([y]) => [y, keRibu(y.stok!)]));
    const kurang = kurangiStok(i, pakai, `Dibalikin ke ${b.dari}`, null, true);
    if (kurang) return kurang;
    let total = 0;
    b.baris.forEach((x, n) => {
      const nilai = nilaiSebagian(x.total, x.jumlah, dariRibu(keRibu(x.balik ?? '0') + keRibu(jumlah[n]!))) - nilaiSebagian(x.total, x.jumlah, x.balik ?? '0');
      x.balik = dariRibu(keRibu(x.balik ?? '0') + keRibu(jumlah[n]!));
      total += nilai;
      /* Keluarnya pakai harga beli asalnya, jadi modal rata-rata yang tersisa ikut dibetulkan. */
      const y = i.d.barang.find((z) => z.id === x.barang_id);
      const awal = y && lama.get(y);
      if (y && awal && awal > keRibu(jumlah[n]!) && nilai > 0) { const modal = ratakanModal(y.modal ?? 0, awal, -nilai, -keRibu(jumlah[n]!)); if (modal > 0) y.modal = String(modal); lama.set(y, awal - keRibu(jumlah[n]!)); }
    });
    (b.retur ??= []).push({ waktu: sekarang(), alasan: rapi(alasan, 200), nilai: String(total), ringkas: ringkasBaris(b.baris.map((x, n) => ({ ...x, jumlah: jumlah[n]! })).filter((x) => lebihNol(x.jumlah))) });
    catat(i, `Balikin barang ke ${b.dari} senilai Rp${total.toLocaleString('id-ID')}`);
    return simpan(i.s, b);
  },
  async batalkanBelanja(cabangId, id, uangKembali) {
    await tunggu(250);
    const i = izin('pembelian', true, { cabangId });
    const b = i?.d.belanja.find((x) => x.id === id);
    if (!i || !b) return TANPA_IZIN();
    if (b.status !== 'dipesan' && b.status !== 'sebagian') return gagal('sudah_lewat', 'Yang udah datang nggak bisa dibatalin. Balikin ke pemasoknya, ya.');
    const h = hitungBelanja(b);
    const lebih = h.dibayar - (h.datang - h.balik);
    if (lebih > 0) {
      if (!uangKembali || uangKembali === 'nanti') return isianSalah({ uang_kembali: 'Udah ada yang dibayar. Uangnya balik lewat apa?' });
      if (uangKembali === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
      b.bayar!.push({ waktu: sekarang(), jumlah: String(-lebih), cara: uangKembali, oleh: pelaku(i) });
    }
    catat(i, `Batalin ${b.status === 'sebagian' ? 'sisa ' : ''}belanja dari ${b.dari}`);
    if (b.status === 'dipesan') b.status = 'dibatalkan';
    else {
      /* Sisanya nggak jadi datang, jadi pesanannya menyusut sebesar yang sudah diterima. */
      b.baris = b.baris.filter((x) => lebihNol(x.datang ?? '0')).map((x) => ({ ...x, total: String(nilaiSebagian(x.total, x.jumlah, x.datang!)), jumlah: x.datang! }));
      b.total = String(jumlahkan(b.baris.map((x) => Number(x.total)))); b.ringkas = ringkasBaris(b.baris); b.status = 'diterima';
    }
    return simpan(i.s, b);
  },
  async pemasok(bisnisId) {
    await tunggu();
    const i = izin('pembelian', false, { bisnisId });
    if (!i) return TANPA_IZIN();
    const semua = Object.values(i.r.cabang).flatMap((d) => d.belanja);
    return halaman((i.r.pemasok ?? []).map((p) => ({ ...p, tagihan: String(jumlahkan(semua.filter((b) => b.pemasok_id === p.id).map((b) => Math.max(hitungBelanja(b).sisa, 0)))) })));
  },
  async simpanPemasok(bisnisId, id, isi) {
    await tunggu(250);
    const i = izin('pembelian', true, { bisnisId });
    if (!i) return TANPA_IZIN();
    const wa = isi.nomor_wa ? rapikanWa(isi.nomor_wa) : null;
    const nama = rapi(isi.nama, 80);
    const daftar = i.r.pemasok ?? [];
    const isian: Record<string, string> = {};
    if (!nama) isian.nama = 'Namanya belum diisi.';
    else if (daftar.some((p) => p.id !== id && p.nama.toLowerCase() === nama.toLowerCase())) isian.nama = 'Nama ini udah ada.';
    if (isi.nomor_wa && !wa) isian.nomor_wa = 'Nomornya belum benar.';
    if (adaSalah(isian)) return isianSalah(isian);
    const lama = id ? daftar.find((p) => p.id === id) : undefined;
    if (id && !lama) return TANPA_IZIN();
    const baru: Pemasok = { id: lama?.id ?? idBaru(), nama, nomor_wa: wa, catatan: rapi(isi.catatan, 200) };
    if (lama && lama.nama !== nama) Object.values(i.r.cabang).forEach((d) => d.belanja.forEach((b) => { if (b.pemasok_id === lama.id) b.dari = nama; }));
    i.r.pemasok = lama ? daftar.map((p) => (p === lama ? baru : p)) : [...daftar, baru];
    return simpan(i.s, baru);
  },
  async hapusPemasok(bisnisId, id) {
    await tunggu(250);
    const i = izin('pembelian', true, { bisnisId });
    const p = i?.r.pemasok?.find((x) => x.id === id);
    if (!i || !p) return TANPA_IZIN();
    if (Object.values(i.r.cabang).some((d) => d.belanja.some((b) => b.pemasok_id === id && (hitungBelanja(b).sisa !== 0 || ['dipesan', 'sebagian'].includes(b.status))))) return gagal('masih_dipakai', 'Masih ada belanja atau tagihan yang jalan. Beresin dulu, ya.');
    buang(i, { jenis: 'pemasok', id, nama: p.nama, isi: p });
    i.r.pemasok = i.r.pemasok!.filter((x) => x.id !== id);
    return simpan(i.s, null);
  },

  async riwayatStok(cabangId, barangId) {
    await tunggu();
    const i = izin('stok', false, { cabangId });
    const lihat = i?.peran.khusus.includes('modal');
    return i ? halaman((i.d.mutasi ?? []).filter((m) => !barangId || m.barang_id === barangId).map((m) => (lihat ? m : { ...m, nilai: null }))) : TANPA_IZIN();
  },
  async catatRusak(cabangId, id, jumlah, alasan, batchId) {
    await tunggu(250);
    const i = izin('stok', true, { cabangId });
    const b = i?.d.barang.find((x) => x.id === id);
    if (!i || !b || b.stok === null) return TANPA_IZIN();
    const isian: Record<string, string> = {};
    if (!lebihNol(jumlah)) isian.jumlah = 'Isi angka, misalnya 2 atau 0,5.';
    else if (keRibu(jumlah) > keRibu(batchId ? batchnya(b).find((x) => x.id === batchId)?.jumlah ?? '0' : b.stok)) isian.jumlah = 'Lebih dari stoknya.';
    if (!alasan.trim()) isian.alasan = 'Kenapa rusak?';
    if (adaSalah(isian)) return isianSalah(isian);
    catatSusut(i, modalSekian(i, b, keRibu(jumlah)));
    gerakkan(i, b, -keRibu(jumlah), `Rusak: ${alasan}`, null, null, batchId ? ambilBatch(b, keRibu(jumlah), { dari: batchId }) : undefined);
    catat(i, `Catat rusak ${b.nama} ${jumlah.replace('.', ',')} ${b.satuan_dasar}`);
    return simpan(i.s, keluarkanBarang(i, b));
  },
  async aturBatch(cabangId, id, isi, alasan) {
    await tunggu(250);
    const i = izin('stok', true, { cabangId });
    const b = i?.d.barang.find((x) => x.id === id);
    if (!i || !b || b.stok === null) return TANPA_IZIN();
    const isian: Record<string, string> = {};
    const ada = batchnya(b);
    if (isi.length > 60) isian.batch = 'Paling banyak 60 tanggal.';
    isi.forEach((x, n) => { if (!jumlahBenar(x.jumlah) || (x.kedaluwarsa && !TANGGAL.test(x.kedaluwarsa)) || (x.id && x.id !== b.id && !ada.some((y) => y.id === x.id))) isian[`batch.${n}`] = 'Cek lagi tanggal sama jumlahnya.'; });
    if (!alasan.trim()) isian.alasan = 'Tulis alasannya biar gampang dicek nanti.';
    if (adaSalah(isian)) return isianSalah(isian);
    const baru = isi.map((x) => ({ id: x.id ?? idBaru(), kode: rapi(x.kode, 40), kedaluwarsa: x.kedaluwarsa || null, jumlah: dariRibu(keRibu(x.jumlah)) })).filter((x) => keRibu(x.jumlah) > 0);
    const beda = jumlahkan(baru.map((x) => keRibu(x.jumlah))) - keRibu(b.stok);
    if (beda < 0) catatSusut(i, modalSekian(i, b, -beda));
    gerakkan(i, b, beda, `Atur tanggal: ${alasan}`);
    b.batch = baru; b.kedaluwarsa = baru.flatMap((x) => x.kedaluwarsa ?? []).sort()[0] ?? null;
    catat(i, `Atur tanggal kedaluwarsa ${b.nama}: ${rapi(alasan, 80)}`);
    return simpan(i.s, keluarkanBarang(i, b));
  },
  async hitungFisik(cabangId, isi) {
    await tunggu(350);
    const i = izin('stok', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const cocok = isi.map((x) => ({ ...x, b: i.d.barang.find((y) => y.id === x.barang_id && y.stok !== null) }));
    const salah = cocok.find((x) => !x.b || !jumlahBenar(x.stok));
    if (!isi.length || salah) return isianSalah(salah ? { [salah.barang_id]: 'Isi angka, misalnya 12 atau 2,5.' } : { semua: 'Belum ada yang dihitung.' });
    const beda = cocok.filter((x) => keRibu(x.stok) !== keRibu(x.b!.stok!));
    catatSusut(i, jumlahkan(beda.map((x) => Math.sign(keRibu(x.b!.stok!) - keRibu(x.stok)) * modalSekian(i, x.b!, Math.abs(keRibu(x.b!.stok!) - keRibu(x.stok))))));
    beda.forEach((x) => gerakkan(i, x.b!, keRibu(x.stok) - keRibu(x.b!.stok!), 'Hitungan fisik'));
    catat(i, `Hitung stok ${isi.length} barang, ${beda.length} yang beda`);
    return simpan(i.s, { beda: beda.length });
  },
  async pindahan(cabangId) {
    await tunggu();
    const i = izin('stok', false, { cabangId });
    return i ? halaman((i.r.pindahan ?? []).filter((p) => p.dari === cabangId || p.ke === cabangId).map(tanpaModalPindah)) : TANPA_IZIN();
  },
  async kirimStok(cabangId, { ke, catatan, baris }) {
    await tunggu(300);
    const i = izin('stok', true, { cabangId });
    const tujuan = i?.bisnis.cabang.find((c) => c.id === ke && c.id !== cabangId);
    if (!i) return TANPA_IZIN();
    if (!tujuan) return isianSalah({ ke: 'Pilih cabang tujuannya.' });
    const pilih = baris.map((x) => ({ ...x, b: i.d.barang.find((y) => y.id === x.barang_id && y.stok !== null && !y.arsip) }));
    if (!pilih.length || pilih.some((x) => !x.b || !lebihNol(x.jumlah)) || new Set(pilih.map((x) => x.barang_id)).size !== pilih.length) return isianSalah({ baris: 'Pilih barang dan jumlahnya.' });
    const nomor = nomorBaru(i.d, 'K');
    const isi = pilih.map(({ b, jumlah }) => ({ barang_id: b!.id, nama: b!.nama, satuan: b!.satuan_dasar, jumlah: dariRibu(keRibu(jumlah)), diterima: null, modal: b!.modal ?? null }));
    const kurang = kurangiStok(i, new Map(pilih.map(({ b, jumlah }) => [b!, keRibu(jumlah)])), `Dikirim ke ${tujuan.nama}`, nomor);
    if (kurang) return kurang;
    /* Tanggalnya ikut pindah bareng barangnya. */
    for (const x of isi) { const t = i.d.batch_keluar?.[nomor]?.filter((y) => y.barang_id === x.barang_id).map(({ barang_id: _, ...y }) => y); if (t?.length) Object.assign(x, { batch: t }); }
    const baru: Pindahan = { id: idBaru(), nomor, waktu: sekarang(), oleh: pelaku(i), dari: cabangId, ke, nama_dari: i.bisnis.cabang.find((c) => c.id === cabangId)!.nama, nama_ke: tujuan.nama, status: 'jalan', catatan: rapi(catatan, 160), baris: isi, selisih: null };
    i.r.pindahan = [baru, ...(i.r.pindahan ?? [])];
    return simpan(i.s, tanpaModalPindah(baru));
  },
  async terimaStok(cabangId, id, { diterima, alasan }) {
    await tunggu(300);
    const i = izin('stok', true, { cabangId });
    const p = i?.r.pindahan?.find((x) => x.id === id && x.ke === cabangId);
    if (!i || !p) return TANPA_IZIN();
    if (p.status !== 'jalan') return gagal('sudah_lewat', 'Kiriman ini udah beres.');
    if (diterima.length !== p.baris.length || diterima.some((n, x) => !jumlahBenar(n) || keRibu(n) > keRibu(p.baris[x]!.jumlah))) return isianSalah({ diterima: 'Nggak boleh lebih dari yang dikirim.' });
    const beda = diterima.some((n, x) => keRibu(n) !== keRibu(p.baris[x]!.jumlah));
    if (beda && !alasan.trim()) return isianSalah({ alasan: 'Jumlahnya beda. Tulis kenapa.' });
    p.baris.forEach((x, n) => {
      x.diterima = dariRibu(keRibu(diterima[n]!));
      let b = i.d.barang.find((y) => !y.arsip && y.nama.toLowerCase() === x.nama.toLowerCase() && y.satuan_dasar === x.satuan);
      const asal = i.r.cabang[p.dari]?.barang.find((y) => y.id === x.barang_id);
      /* Cabang yang belum pernah jual barang ini dibuatkan catatannya, stoknya mulai dari nol. */
      if (!b) { b = { ...barangKosong(), ...structuredClone(asal ?? {}), id: idBaru(), nama: x.nama, satuan_dasar: x.satuan, stok: '0', modal: '0', resep: [], hpp: null, isi_paket: [], batch: undefined, kedaluwarsa: null }; i.d.barang.unshift(b); }
      if (keRibu(diterima[n]!) > 0) masukStok(i, b, keRibu(diterima[n]!), kaliModal(x.modal ?? '0', diterima[n]!), `Kiriman dari ${p.nama_dari}`, p.nomor, x.batch?.length ? ambilBatch({ id: b.id, stok: x.jumlah, kedaluwarsa: null, batch: x.batch }, keRibu(diterima[n]!)) : undefined);
    });
    catatSusut(i, jumlahkan(p.baris.map((x) => kaliModal(x.modal ?? '0', x.jumlah) - kaliModal(x.modal ?? '0', x.diterima!))));
    p.status = 'sampai'; p.selisih = beda ? rapi(alasan, 160) : null;
    if (beda) catat(i, `Kiriman ${p.nomor} beda jumlahnya: ${rapi(alasan, 120)}`);
    return simpan(i.s, tanpaModalPindah(p));
  },
  async batalkanPindahan(cabangId, id) {
    await tunggu(250);
    const i = izin('stok', true, { cabangId });
    const p = i?.r.pindahan?.find((x) => x.id === id && x.dari === cabangId);
    if (!i || !p) return TANPA_IZIN();
    if (p.status !== 'jalan') return gagal('sudah_lewat', 'Kiriman ini udah sampai.');
    p.baris.forEach((x) => { const b = i.d.barang.find((y) => y.id === x.barang_id); if (b) balikinStok(i, new Map([[b, keRibu(x.jumlah)]]), `Batal dikirim ke ${p.nama_ke}`, p.nomor); });
    p.status = 'dibatalkan';
    return simpan(i.s, tanpaModalPindah(p));
  },
  async imporBarang(cabangId, isi) {
    await tunggu(400);
    const i = izin('katalog', true, { cabangId });
    if (!i) return TANPA_IZIN();
    if (!isi.length || isi.length > 500) return gagal('isian_salah', isi.length ? 'Paling banyak 500 barang sekali masuk.' : 'Berkasnya kosong.');
    const ditolak: { nama: string; sebab: string }[] = [];
    let masuk = 0;
    for (const x of isi) {
      const salah = periksaBarang(i, x) ?? (x.stok !== null && !jumlahBenar(x.stok) ? isianSalah({ stok: 'Stoknya harus angka.' }) : null);
      if (salah) { ditolak.push({ nama: rapi(x.nama, 80) || 'Tanpa nama', sebab: Object.values(salah.galat.isian)[0] ?? salah.galat.pesan }); continue; }
      const b = barangKosong(); terapkanBarang(b, i, x); b.stok = x.stok; i.d.barang.push(b); masuk += 1;
    }
    if (masuk) catat(i, `Masukin ${masuk} barang dari berkas`);
    return simpan(i.s, { masuk, ditolak });
  },

  async biayaRutin(cabangId) { await tunggu(120); const i = izin('pengeluaran', false, { cabangId }); return i ? halaman(i.d.rutin ?? []) : TANPA_IZIN(); },
  async simpanRutin(cabangId, id, isi) {
    await tunggu(250);
    const i = izin('pengeluaran', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const isian: Record<string, string> = {};
    if (!isi.untuk.trim()) isian.untuk = 'Uangnya buat apa?';
    if (!angkaBenar(isi.jumlah) || Number(isi.jumlah) === 0) isian.jumlah = 'Isi jumlahnya pakai angka.';
    if (!TANGGAL.test(isi.berikutnya)) isian.berikutnya = 'Pilih tanggalnya.';
    if (adaSalah(isian)) return isianSalah(isian);
    const lama = id ? i.d.rutin?.find((x) => x.id === id) : undefined;
    if (id && !lama) return TANPA_IZIN();
    const baru: BiayaRutin = { id: lama?.id ?? idBaru(), untuk: rapi(isi.untuk, 100), kelompok: rapi(isi.kelompok, 40), jumlah: String(Number(isi.jumlah)), tiap: isi.tiap === 'minggu' ? 'minggu' : 'bulan', berikutnya: isi.berikutnya };
    i.d.rutin = lama ? i.d.rutin!.map((x) => (x === lama ? baru : x)) : [...(i.d.rutin ?? []), baru];
    return simpan(i.s, baru);
  },
  async hapusRutin(cabangId, id) {
    await tunggu(200);
    const i = izin('pengeluaran', true, { cabangId });
    const r = i?.d.rutin?.find((x) => x.id === id);
    if (!i || !r) return TANPA_IZIN();
    buang(i, { jenis: 'rutin', id, nama: r.untuk, isi: r, cabang_id: cabangId });
    i.d.rutin = i.d.rutin!.filter((x) => x.id !== id);
    return simpan(i.s, null);
  },
  async catatLaci(cabangId, { jenis, jumlah, alasan }) {
    await tunggu(250);
    const i = izin('kas', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const s = hitungShift(i.d);
    if (!s || s.ditutup) return BELUM_BUKA();
    const isian: Record<string, string> = {};
    if (!angkaBenar(jumlah) || Number(jumlah) === 0) isian.jumlah = 'Isi jumlahnya pakai angka.';
    else if (jenis === 'ambil' && Number(jumlah) > Number(s.seharusnya)) isian.jumlah = 'Lebih dari uang di laci.';
    if (!alasan.trim()) isian.alasan = 'Buat apa? Tulis dulu, ya.';
    if (adaSalah(isian)) return isianSalah(isian);
    i.d.laci = [{ id: idBaru(), waktu: sekarang(), jenis: jenis === 'setor' ? 'setor' as const : 'ambil' as const, jumlah: String(Number(jumlah)), alasan: rapi(alasan, 160), oleh: pelaku(i) }, ...(i.d.laci ?? [])].slice(0, 300);
    catat(i, `${jenis === 'setor' ? 'Tambah' : 'Ambil'} uang laci Rp${Number(jumlah).toLocaleString('id-ID')}: ${rapi(alasan, 100)}`);
    return simpan(i.s, hitungShift(i.d)!);
  },
  async aktivitas(bisnisId) {
    await tunggu();
    const i = izin('karyawan', false, { bisnisId });
    if (!i) return TANPA_IZIN();
    return halaman(i.r.aktivitas ?? []);
  },
  async riwayatPelanggan(bisnisId, id) {
    await tunggu();
    const i = izin('pelanggan', false, { bisnisId });
    const p = i?.r.pelanggan.find((x) => x.id === id);
    if (!i || !p) return TANPA_IZIN();
    const semua = Object.values(i.r.cabang);
    const milik = (x: { pelanggan: string | null; pelanggan_id?: string | null }) => (x.pelanggan_id ? x.pelanggan_id === p.id : x.pelanggan?.toLowerCase() === p.nama.toLowerCase());
    /* Yang cuma boleh melihat notanya sendiri tetap dibatasi di sini. */
    const hakNota = i.peran.hak.transaksi;
    const nota = !hakNota ? [] : semua.flatMap((d) => d.transaksi).filter((t) => milik(t) && t.jenis !== 'titipan' && (hakNota !== 'sendiri' || t.oleh === pelaku(i))).sort((a, b) => b.waktu.localeCompare(a.waktu));
    const kerjaan = semua.flatMap((d) => d.kerjaan).filter((k) => milik(k) && !!i.peran.hak[k.modul]);
    const beli = nota.filter((t) => t.jenis !== 'pelunasan');
    return ok({ pelanggan: p, kali: beli.filter((t) => t.jenis === 'jual').length, total: String(jumlahkan(beli.map((t) => Number(t.total)))), nota: nota.map(tanpaModal), kerjaan: kerjaan.map(tanpaModal) });
  },
  async aturCabang(bisnisId, cabangId, { zona_waktu, jam, perangkat }) {
    await tunggu(250);
    const i = izin('cabang', true, { bisnisId, cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const c = i.bisnis.cabang.find((x) => x.id === cabangId)!;
    const isian: Record<string, string> = {};
    if (!['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'].includes(zona_waktu)) isian.zona_waktu = 'Pilih zona waktunya.';
    if (jam && (!JAM.test(jam.buka) || !JAM.test(jam.tutup) || jam.buka === jam.tutup)) isian.jam = 'Isi jam buka dan tutupnya.';
    if (perangkat.length > 20 || perangkat.some((p) => !rapi(p.nama, 40))) isian.perangkat = 'Nama perangkatnya belum diisi.';
    if (adaSalah(isian)) return isianSalah(isian);
    const baru: Cabang = { ...c, zona_waktu, jam, perangkat: perangkat.map((p) => ({ id: c.perangkat?.find((x) => x.id === p.id)?.id ?? idBaru(), nama: rapi(p.nama, 40), printer: p.printer === '58' || p.printer === '80' ? p.printer : null, dicatat: c.perangkat?.find((x) => x.id === p.id)?.dicatat ?? sekarang() })) };
    Object.assign(c, baru);
    catat(i, `Ubah jam dan perangkat ${c.nama}`);
    return simpan(i.s, c);
  },
  async aturJeda(bisnisId, menit) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    if (!Number.isInteger(menit) || menit < 0 || menit > 120) return isianSalah({ jeda: 'Isi 0 sampai 120 menit.' });
    i.bisnis.jeda = menit;
    catat(i, `Jeda antar janji jadi ${menit} menit`);
    return simpan(i.s, i.bisnis);
  },
  async aturAlur(bisnisId, cabangId, pilih) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    if (cabangId && !i.bisnis.cabang.some((c) => c.id === cabangId)) return TIDAK_ADA();
    const alur = pilih && rapikanAlur(i.bisnis.subkategori, pilih);
    if (pilih ? !alur : !cabangId) return isianSalah({ alur: 'Pilih minimal satu cara.' });
    const lama = new Set([...(i.bisnis.alur ?? []), ...Object.values(i.bisnis.alur_cabang ?? {}).flat()]);
    for (const x of alur ?? []) { const g = lama.has(x) ? null : perluTambahan(i, cariAlur(x)!); if (g) return g; }
    for (const x of caraJalan(i.r)) {
      const punya = cabangId === x.cabang ? alur ?? i.bisnis.alur : i.bisnis.alur_cabang?.[x.cabang] ?? (cabangId ? i.bisnis.alur : alur);
      if (!punya?.includes(x.alur)) return gagal('masih_dipakai', `${cariAlur(x.alur)?.nama} masih ada yang jalan. Beresin dulu, baru caranya dilepas.`, { alur: 'Masih ada yang jalan.' });
    }
    const tempat = cabangId ? i.bisnis.cabang.find((c) => c.id === cabangId)!.nama : 'semua cabang';
    if (!cabangId) i.bisnis.alur = alur!;
    else if (alur) i.bisnis.alur_cabang = { ...i.bisnis.alur_cabang, [cabangId]: alur };
    else delete i.bisnis.alur_cabang?.[cabangId];
    catat(i, alur ? `Cara usaha ${tempat} jadi ${alur.map((k) => cariAlur(k)!.nama).join(' + ')}` : `Cara usaha ${tempat} balik ikut bawaan`);
    return simpan(i.s, i.bisnis);
  },
  async aturJamRamai(bisnisId, isi) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const isian: Record<string, string> = {};
    if (isi.length > 10) isian.ramai = 'Paling banyak 10 aturan.';
    isi.forEach((x, n) => { if (!hariBenar(x.hari) || !JAM.test(x.mulai) || !JAM.test(x.selesai) || x.selesai <= x.mulai) isian[`ramai.${n}`] = 'Pilih harinya, dan jam selesainya harus setelah mulai.'; else if (!angkaBenar(x.nilai) || Number(x.nilai) === 0 || (x.jenis === 'persen' && Number(x.nilai) > 300)) isian[`ramai.${n}`] = x.jenis === 'persen' ? 'Isi 1 sampai 300 persen.' : 'Isi tambahannya pakai angka.'; });
    if (adaSalah(isian)) return isianSalah(isian);
    i.bisnis.jam_ramai = isi.map((x) => ({ hari: [...new Set(x.hari)].sort(), mulai: x.mulai, selesai: x.selesai, jenis: x.jenis === 'persen' ? 'persen' : 'rupiah', nilai: String(Number(x.nilai)) }));
    catat(i, isi.length ? `Atur ${isi.length} jam ramai` : 'Matiin tarif jam ramai');
    return simpan(i.s, i.bisnis);
  },
  async aturWadah(bisnisId, isi) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const baru = isi.map((x) => ({ nama: rapi(x.nama, 30), jaminan: x.jaminan || '0' }));
    const isian: Record<string, string> = {};
    if (baru.length > 10 || baru.some((x) => !x.nama || !angkaBenar(x.jaminan)) || new Set(baru.map((x) => x.nama.toLowerCase())).size !== baru.length) isian.wadah = 'Isi nama yang beda-beda, jaminannya pakai angka.';
    const dibawa = i.r.pelanggan.flatMap((p) => hitungWadah(i.r.wadah, p.id)).find((w) => !baru.some((x) => x.nama === w.nama));
    if (!isian.wadah && dibawa) isian.wadah = `${dibawa.nama} masih ada di pelanggan, jadi belum bisa dihapus atau diganti namanya.`;
    if (adaSalah(isian)) return isianSalah(isian);
    i.bisnis.wadah = baru;
    catat(i, 'Atur wadah titipan');
    return simpan(i.s, i.bisnis);
  },
  async aturPoin(bisnisId, isi) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const salah = periksaPoin(isi);
    if (adaSalah(salah)) return isianSalah(salah);
    if (isi.nilai < (i.bisnis.poin ?? POIN_AWAL).nilai && dipegang(i) > 0) return isianSalah({ nilai: 'Masih ada pelanggan yang punya poin, jadi nilainya cuma bisa dinaikin.' });
    i.bisnis.poin = { belanja: isi.belanja, poin: isi.poin, nilai: isi.nilai, minimal: isi.minimal, bulan: isi.bulan };
    catat(i, 'Atur poin pelanggan');
    return simpan(i.s, i.bisnis);
  },
  async aturBiaya(bisnisId, isi) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const salah = periksaBiaya(isi);
    if (adaSalah(salah)) return isianSalah(salah);
    i.bisnis.biaya = { layanan: isi.layanan, pajak_nama: rapi(isi.pajak_nama, 30), pajak: isi.pajak, ongkir: isi.ongkir, bulat: isi.bulat, terdekat: isi.terdekat };
    catat(i, 'Atur biaya di nota');
    return simpan(i.s, i.bisnis);
  },
  async poinDipegang(bisnisId) {
    await tunggu(120);
    const i = izin('pengaturan', false, { bisnisId });
    return pemilikAja(i) ? ok({ poin: dipegang(i), nilai: String(dipegang(i) * (i.bisnis.poin ?? POIN_AWAL).nilai) }) : TANPA_IZIN();
  },
  async riwayatPoin(bisnisId, id) {
    await tunggu(120);
    const i = izin('pelanggan', false, { bisnisId });
    return i ? halaman((i.r.poin ?? []).filter((x) => x.pelanggan_id === id).reverse()) : TANPA_IZIN();
  },
  async aturanKomisi(bisnisId) {
    await tunggu(120);
    const i = izin('komisi', false, { bisnisId });
    if (!i || i.hak === 'sendiri' || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    return ok((i.r.komisi?.aturan ?? []).filter((a) => !a.tutup).map(({ mulai: _, tutup: __, ...a }) => ({ ...a, karyawan: a.karyawan_id && (i.r.karyawan.find((o) => o.id === a.karyawan_id)?.nama ?? a.karyawan), barang: a.barang_id && (Object.values(i.r.cabang).flatMap((d) => d.barang).find((b) => b.id === a.barang_id)?.nama ?? a.barang) })));
  },
  async aturKomisi(bisnisId, isi) {
    await tunggu(300);
    const i = izin('komisi', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const kunci = perluPaket(i, 'komisi');
    if (isi.length && kunci) return kunci;
    if (isi.length && !komisiNyala(i.r)) return gagal('belum_nyala', 'Komisi belum dinyalain di menu Fitur.');
    if (isi.length > MAKS_ATURAN) return isianSalah({ aturan: `Paling banyak ${MAKS_ATURAN} aturan.` });
    const salah = Object.entries(periksaAturan(isi))[0];
    if (salah) return isianSalah({ [`aturan.${salah[0]}`]: salah[1] });
    samakanKomisi(i.r);
    const m = i.r.komisi!;
    const lama = m.aturan.filter((a) => !a.tutup);
    const sama = (a: IsiAturanKomisi, b: IsiAturanKomisi) => a.dari === b.dari && (a.karyawan_id ?? null) === (b.karyawan_id ?? null) && (a.barang_id ?? null) === (b.barang_id ?? null) && a.jenis === b.jenis && (a.jenis === 'persen' ? perSepuluhRibu(a.nilai) === perSepuluhRibu(b.nilai) : Number(a.nilai) === Number(b.nilai));
    const baru: typeof lama = [];
    const waktu = sekarang();
    for (const a of isi.filter((x) => !lama.some((y) => sama(x, y)))) {
      const orang = a.karyawan_id ? i.r.karyawan.find((o) => o.id === a.karyawan_id) : null;
      const tempat = a.barang_id ? Object.entries(i.r.cabang).find(([, d]) => d.barang.some((b) => b.id === a.barang_id && !b.arsip && b.jenis !== 'bahan')) : null;
      if (orang === undefined) return isianSalah({ aturan: 'Karyawannya udah nggak ada.' });
      if (tempat === undefined) return isianSalah({ aturan: 'Barangnya udah nggak ada atau nggak dijual.' });
      baru.push({ id: idBaru(), dari: a.dari, karyawan_id: orang?.id ?? null, karyawan: orang?.nama ?? null, barang_id: a.barang_id ?? null, barang: tempat?.[1].barang.find((b) => b.id === a.barang_id)?.nama ?? null, cabang_id: tempat?.[0] ?? null, jenis: a.jenis, nilai: a.jenis === 'persen' ? String(perSepuluhRibu(a.nilai) / 100) : String(Number(a.nilai)), mulai: waktu, tutup: null });
    }
    for (const a of lama) if (!isi.some((x) => sama(x, a))) a.tutup = waktu;
    m.aturan.push(...baru);
    catat(i, 'Atur aturan komisi');
    return simpan(i.s, i.bisnis);
  },
  async komisi(cabangId) {
    await tunggu(150);
    const i = izin('komisi', false, { cabangId });
    if (!i || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    const kosong = i.hak === 'buat' || i.hak === 'kelola' ? Object.entries(i.r.komisi?.sumber ?? {}).filter(([, x]) => x.kerja && x.cabang_id === cabangId && !orangSumber(x).length) : [];
    return ok({ orang: daftarKomisi(i, cabangId), berhenti: !komisiNyala(i.r), belum_ada: kosong.flatMap(([id, x]) => { const k = i.d.kerjaan.find((y) => y.id === id); return k && beresKomisi(i.r, k) && Number(k.total) > 0 ? [{ id, nomor: k.nomor, judul: k.judul, total: k.total, selesai: x.waktu }] : []; }).reverse().slice(0, 50) });
  },
  async riwayatKomisi(cabangId, karyawanId) {
    await tunggu(120);
    const i = izin('komisi', false, { cabangId });
    if (!i || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    if (!daftarKomisi(i, cabangId).some((o) => o.id === karyawanId)) return TIDAK_ADA();
    return halaman(i.r.komisi!.catatan.filter((x) => x.cabang_id === cabangId && x.karyawan_id === karyawanId).reverse().slice(0, 200).map((x): GerakKomisi => {
      const [k, t, p] = [x.sumber && i.d.kerjaan.find((y) => y.id === x.sumber), x.sumber && i.d.transaksi.find((y) => y.id === x.sumber), x.pengeluaran && i.d.pengeluaran.find((y) => y.id === x.pengeluaran)];
      return { id: x.id, waktu: x.waktu, jenis: x.jenis, jumlah: String(x.jumlah), nomor: (k || t || null)?.nomor ?? null, judul: k ? k.judul : t ? t.ringkas : null, kerjaan_id: k ? k.id : null, cara: p ? p.cara ?? 'tunai' : null };
    }));
  },
  async kerjaanKomisi(cabangId, id) {
    await tunggu(120);
    const i = izin('komisi', false, { cabangId });
    if (!i || i.hak === 'sendiri' || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    const k = kerjaKomisi(i, cabangId, id);
    return k ? ok(k.isi) : TIDAK_ADA();
  },
  async bagiKomisi(cabangId, id, { orang, versi }) {
    await tunggu(250);
    const i = izin('komisi', true, { cabangId });
    if (!i || i.hak === 'sendiri' || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    const k = kerjaKomisi(i, cabangId, id);
    if (!k) return TIDAK_ADA();
    if (k.x.versi !== versi) return gagal('berubah', 'Datanya baru diubah orang lain. Muat ulang dulu, ya.');
    if (!orang.length || orang.some((o) => !Number.isInteger(o.persen) || o.persen < 1 || o.persen > 100)) return isianSalah({ orang: 'Bagian tiap orang antara 1 dan 100 persen.' });
    if (new Set(orang.map((o) => o.karyawan_id)).size !== orang.length) return isianSalah({ orang: 'Orangnya ada yang dobel.' });
    const [daftar, lama] = [daftarKomisi(i, cabangId), k.isi.orang.map((o) => o.karyawan_id)];
    if (orang.some((o) => !lama.includes(o.karyawan_id) && !daftar.some((x) => x.id === o.karyawan_id && x.kerja))) return isianSalah({ orang: 'Karyawannya udah nggak ada di cabang ini.' });
    if (jumlahkan(orang.map((o) => o.persen)) !== 100) return isianSalah({ orang: 'Jumlah semua bagiannya harus 100 persen.' });
    const aku = daftar.find((o) => o.aku)?.id;
    if (aku && i.peran.id !== PEMILIK && [...lama, ...orang.map((o) => o.karyawan_id)].includes(aku)) return BUKAN_KOMISIMU();
    k.x.bagi = orang.map((o) => ({ karyawan_id: o.karyawan_id, persen: o.persen }));
    k.x.versi += 1;
    catat(i, `Bagi komisi kerjaan ${k.isi.nomor}`);
    const h = simpan(i.s, null);
    return h.ok ? ok(kerjaKomisi(i, cabangId, id)!.isi) : h;
  },
  async cekKomisi(cabangId, karyawanId, sisa) {
    await tunggu(200);
    const i = izin('komisi', true, { cabangId });
    if (!i || i.hak === 'sendiri' || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    const o = daftarKomisi(i, cabangId).find((x) => x.id === karyawanId);
    if (!o) return TIDAK_ADA();
    if (o.aku) return gagal('tidak_diizinkan', 'Komisimu sendiri harus dicek orang lain.');
    if (o.sisa !== sisa) return KOMISI_BERUBAH();
    if (o.sisa === '0') return gagal('sudah_lewat', 'Belum ada komisi yang perlu dicek.');
    i.r.komisi!.cek[`${cabangId}|${karyawanId}`] = { waktu: sekarang(), oleh: pelaku(i), sisa: Number(sisa) };
    catat(i, `Cek komisi ${o.nama} Rp${Number(sisa).toLocaleString('id-ID')}`);
    return simpan(i.s, null);
  },
  async bayarKomisi(cabangId, karyawanId, { sisa, cara }) {
    await tunggu(300);
    const i = izin('komisi', true, { cabangId });
    if (!pemilikAja(i) || !aktifDi(i.r).has('komisi')) return TANPA_IZIN();
    if (cara === 'nanti') return isianSalah({ cara: 'Pilih cara bayarnya.' });
    const o = daftarKomisi(i, cabangId).find((x) => x.id === karyawanId);
    if (!o) return TIDAK_ADA();
    if (o.sisa !== sisa) return KOMISI_BERUBAH();
    if (Number(sisa) <= 0) return gagal('sudah_lewat', 'Nggak ada komisi yang perlu dibayar.');
    const kurang = cara === 'tunai' ? laciKurang(i, Number(sisa)) : null;
    if (kurang) return kurang;
    const p: Pengeluaran = { id: idBaru(), waktu: sekarang(), untuk: rapi(`Komisi ${o.nama}`, 100), kelompok: 'Gaji', jumlah: sisa, oleh: pelaku(i), dibatalkan: null, cara, kerjaan_id: null, rutin_id: null };
    i.d.pengeluaran.unshift(p);
    i.r.komisi!.catatan.push({ id: idBaru(), waktu: p.waktu, cabang_id: cabangId, karyawan_id: karyawanId, jenis: 'bayar', jumlah: -Number(sisa), sumber: null, pengeluaran: p.id });
    catat(i, `Bayar komisi ${o.nama} Rp${Number(sisa).toLocaleString('id-ID')}`);
    return simpan(i.s, null);
  },
  async catatWadah(cabangId, { pelanggan_id, nama, keluar, kembali, hilang, jaminan, cara }) {
    await tunggu(200);
    const i = izin('kasir', true, { cabangId }) ?? izin('pesanan', true, { cabangId }) ?? izin('pelanggan', true, { cabangId });
    const p = i?.r.pelanggan.find((x) => x.id === pelanggan_id);
    if (!i || !p) return TANPA_IZIN();
    if (!daftarWadah(i.bisnis).some((x) => x.nama === nama)) return isianSalah({ nama: 'Pilih wadahnya dari daftar.' });
    const isian: Record<string, string> = {};
    if ([keluar, kembali, hilang].some((n) => !Number.isInteger(n) || n < 0 || n > 9999)) isian.jumlah = 'Isi pakai angka bulat.';
    else if (!keluar && !kembali && !hilang) isian.jumlah = 'Isi dulu yang keluar atau yang balik.';
    if (!angkaBenar(jaminan || '0')) isian.jaminan = 'Isi angka aja.';
    if (adaSalah(isian)) return isianSalah(isian);
    /* Tukar satu lawan satu tidak mengubah titipan dan tidak menagih wadah. */
    const tukar = Math.min(keluar, kembali);
    const [pergi, pulang] = [keluar - tukar, kembali - tukar];
    const w = hitungWadah(i.r.wadah, p.id).find((x) => x.nama === nama) ?? { nama, sisa: 0, jaminan: 0 };
    if (pulang + hilang > w.sisa) return isianSalah({ jumlah: `${p.nama} cuma bawa ${w.sisa} ${nama.toLowerCase()}.` });
    const masuk = Number(jaminan || '0');
    if (masuk > 0 && !pergi) return isianSalah({ jaminan: tukar && !pulang && !hilang ? 'Cuma tukar, jadi nggak perlu jaminan.' : 'Jaminan cuma diisi kalau wadahnya nambah.' });
    const balik = bagianJaminan(w, pulang);
    const hangus = bagianJaminan({ ...w, sisa: w.sisa - pulang, jaminan: w.jaminan - balik }, hilang);
    if (masuk + balik + hangus > 0) {
      if (cara === 'nanti') return gagal('isian_salah', 'Pilih cara bayarnya dulu.');
      if (!izin('kas', true, { cabangId })) return isianSalah({ jaminan: 'Peranmu nggak pegang uang. Minta kasir yang catat.' });
      if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
      const kurang = cara === 'tunai' && balik > 0 ? laciKurang(i, balik) : null;
      if (kurang) return kurang;
    }
    const uang = (ringkas: string, total: number) => total && transaksiBaru(i, { jenis: 'titipan', ringkas: `${ringkas} ${p.nama}`, total: String(total), cara_bayar: cara, pelanggan: p.nama, pelanggan_id: p.id }, 'J');
    uang(`Jaminan ${nama} dari`, masuk); uang(`Jaminan ${nama} balik ke`, -balik);
    /* Wadah yang hilang diganti dari jaminannya. Uangnya baru dihitung masuk di sini. */
    if (hangus > 0) { uang(`Jaminan ${nama} dipakai`, -hangus); transaksiBaru(i, { ringkas: `Ganti ${hilang} ${nama} hilang`, total: String(hangus), cara_bayar: cara, pelanggan: p.nama, pelanggan_id: p.id }); }
    i.r.wadah = [...(i.r.wadah ?? []), { id: idBaru(), waktu: sekarang(), oleh: pelaku(i), cabang_id: cabangId, pelanggan_id: p.id, nama, keluar, kembali, hilang, jaminan: String(masuk - balik - hangus) }];
    p.terakhir = sekarang();
    return simpan(i.s, { ...p, wadah: hitungWadah(i.r.wadah, p.id) });
  },
  async riwayatWadah(bisnisId, id) {
    await tunggu(120);
    const i = izin('pelanggan', false, { bisnisId });
    return i ? halaman((i.r.wadah ?? []).filter((x) => x.pelanggan_id === id).reverse()) : TANPA_IZIN();
  },
  async pelanggan(bisnisId) { await tunggu(); const i = izin('pelanggan', false, { bisnisId }); return i ? halaman(i.r.pelanggan.map((p) => ({ ...p, jatuh_tempo: tempoTerdekat(i.r, p.id), sisa_pesanan: String(sisaPesanan(i.r, p)), wadah: hitungWadah(i.r.wadah, p.id) }))) : TANPA_IZIN(); },
  async tambahPelanggan(bisnisId, isi) {
    await tunggu(300);
    const i = izin('pelanggan', true, { bisnisId });
    if (!i) return TANPA_IZIN();
    const h = periksaPelanggan(i, isi);
    if ('ok' in h) return h;
    if (h.kelompok && !bolehAturHarga(i)) return isianSalah({ kelompok: 'Kelompok harga diatur sama yang boleh ganti harga, ya.' });
    const baru: Pelanggan = { id: idBaru(), ...h, terakhir: sekarang(), belum_bayar: '0' };
    i.r.pelanggan.unshift(baru);
    return simpan(i.s, baru);
  },
  async ubahPelanggan(bisnisId, id, isi) {
    await tunggu(300);
    const i = izin('pelanggan', true, { bisnisId });
    const p = i?.r.pelanggan.find((x) => x.id === id);
    if (!i || !p) return TANPA_IZIN();
    const h = periksaPelanggan(i, isi);
    if ('ok' in h) return h;
    /* Kasir boleh membetulkan nama dan nomor, tapi tidak boleh melonggarkan batas utang atau memberi harga khusus. */
    if (!bolehAturHarga(i) && (h.batas ?? null) !== (p.batas ?? null)) return isianSalah({ batas: 'Batas ini cuma bisa diubah yang boleh ganti harga.' });
    if (!bolehAturHarga(i) && h.kelompok !== undefined && h.kelompok !== (p.kelompok ?? null)) return isianSalah({ kelompok: 'Kelompok harga diatur sama yang boleh ganti harga, ya.' });
    if ((h.batas ?? null) !== (p.batas ?? null)) catat(i, `Ubah batas bayar nanti ${p.nama} jadi ${h.batas ? `Rp${Number(h.batas).toLocaleString('id-ID')}` : 'tanpa batas'}`);
    if (h.nama !== p.nama) for (const d of Object.values(i.r.cabang)) { d.transaksi.forEach((t) => { if (t.pelanggan === p.nama) t.pelanggan = h.nama; }); d.kerjaan.forEach((k) => { if (k.pelanggan === p.nama) k.pelanggan = h.nama; }); }
    Object.assign(p, h);
    return simpan(i.s, p);
  },
  async hapusPelanggan(bisnisId, id) {
    await tunggu(250);
    const i = izin('pelanggan', true, { bisnisId });
    const p = i?.r.pelanggan.find((x) => x.id === id);
    if (!i || !p) return TANPA_IZIN();
    if (Number(p.belum_bayar) > 0 || sisaPesanan(i.r, p) > 0) return gagal('masih_dipakai', 'Masih ada yang belum dibayar. Beresin dulu, baru bisa dihapus.');
    if (hitungWadah(i.r.wadah, id).length) return gagal('masih_dipakai', 'Masih bawa wadah atau jaminannya belum balik. Beresin dulu, ya.');
    if (Object.values(i.r.cabang).some((d) => adaBulanan(d, id))) return gagal('masih_dipakai', 'Masih punya langganan bulanan. Berhentiin dulu, ya.');
    if (Object.values(i.r.cabang).some((d) => adaBawaan(d, (x) => x.pelanggan_id === id))) return gagal('masih_dipakai', 'Masih ada barang yang dititip di sana. Cek dan beresin dulu, ya.');
    catat(i, `Hapus pelanggan ${p.nama}`);
    buang(i, { jenis: 'pelanggan', id, nama: p.nama, isi: p });
    i.r.pelanggan = i.r.pelanggan.filter((x) => x.id !== id);
    return simpan(i.s, null);
  },
  async bayarUtang(cabangId, id, jumlah, cara) {
    await tunggu(300);
    const i = izin('kas', true, { cabangId });
    const p = i?.r.pelanggan.find((x) => x.id === id);
    if (!i || !p) return TANPA_IZIN();
    if (!angkaBenar(jumlah) || Number(jumlah) === 0) return isianSalah({ jumlah: 'Isi jumlahnya pakai angka.' });
    if (Number(jumlah) > Number(p.belum_bayar)) return isianSalah({ jumlah: 'Lebih dari yang belum dibayar.' });
    if (cara === 'nanti') return gagal('isian_salah', 'Pilih cara bayarnya dulu.');
    if (cara === 'tunai' && !kasirBuka(i.d)) return BELUM_BUKA();
    bagiPelunasan(i, p, Number(jumlah));
    p.belum_bayar = String(Number(p.belum_bayar) - Number(jumlah)); p.terakhir = sekarang();
    transaksiBaru(i, { jenis: 'pelunasan', ringkas: `Pelunasan ${p.nama}`, total: String(Number(jumlah)), cara_bayar: cara, pelanggan: p.nama, pelanggan_id: p.id });
    return simpan(i.s, p);
  },

  async karyawan(bisnisId) {
    await tunggu();
    const i = izin('karyawan', false, { bisnisId });
    if (!i) return TANPA_IZIN();
    return halaman(i.r.karyawan);
  },
  async tambahKaryawan(bisnisId, isi) {
    await tunggu(350);
    const i = izin('karyawan', true, { bisnisId, cabangId: isi.cabang_id });
    const peran = i?.r.daftarPeran.find((p) => p.id === isi.peran);
    if (!i || !peran || !bolehMemberi(i.peran, peran)) return TANPA_IZIN();
    const isian = periksaOrang(isi);
    if (adaSalah(isian)) return isianSalah(isian);
    const penuh = jatahPenuh(i, 'karyawan');
    if (penuh) return penuh;
    const baru: Karyawan = { id: idBaru(), nama: rapi(isi.nama, 80), nomor_wa: rapikanWa(isi.nomor_wa), jabatan: rapi(isi.jabatan, 60), peran: isi.peran, cabang: i.bisnis.cabang.find((c) => c.id === isi.cabang_id)!.nama, aktif: true, gabung: null };
    i.r.karyawan.unshift(baru);
    catat(i, `Tambah karyawan ${baru.nama} sebagai ${peran.nama}`);
    return simpan(i.s, baru);
  },
  async ubahKaryawan(bisnisId, id, isi) {
    await tunggu(300);
    const o = aturOrang(bisnisId, id, isi.cabang_id);
    if ('ok' in o) return o;
    const isian = periksaOrang(isi);
    if (adaSalah(isian)) return isianSalah(isian);
    const penuh = isi.aktif && !o.k.aktif ? jatahPenuh(o.i, 'karyawan') : null;
    if (penuh) return penuh;
    if (isi.jam && (!isi.jam.hari.length || isi.jam.hari.some((h) => ![0, 1, 2, 3, 4, 5, 6].includes(h)) || !JAM.test(isi.jam.mulai) || !JAM.test(isi.jam.selesai) || isi.jam.selesai <= isi.jam.mulai)) return isianSalah({ jam: 'Pilih harinya, terus isi jam mulai dan selesai.' });
    const nama = rapi(isi.nama, 80);
    if (nama !== o.k.nama) o.i.bisnis.kelas?.forEach((x) => { if (x.pengajar === o.k.nama) x.pengajar = nama; });
    if (nama !== o.k.nama) for (const d of Object.values(o.i.r.cabang)) { d.kerjaan.forEach((k) => { if (k.petugas === o.k.nama) k.petugas = nama; }); d.transaksi.forEach((t) => { if (t.oleh === o.k.nama) t.oleh = nama; if (t.sales?.nama === o.k.nama) t.sales.nama = nama; }); }
    catat(o.i, `Ubah data karyawan ${nama}${o.k.aktif === isi.aktif ? '' : isi.aktif ? ', aktif lagi' : ', dinonaktifkan'}`);
    Object.assign(o.k, { nama, nomor_wa: rapikanWa(isi.nomor_wa), cabang: o.i.bisnis.cabang.find((c) => c.id === isi.cabang_id)!.nama, aktif: isi.aktif, ...(isi.jam !== undefined && { jam: isi.jam }) });
    return simpan(o.i.s, o.k);
  },
  async hapusKaryawan(bisnisId, id) {
    await tunggu(250);
    const o = aturOrang(bisnisId, id);
    if ('ok' in o) return o;
    catat(o.i, `Hapus karyawan ${o.k.nama}`);
    buang(o.i, { jenis: 'karyawan', id: o.k.id, nama: o.k.nama, isi: { ...o.k, undangan: null } });
    o.i.bisnis.kelas?.forEach((x) => { if (x.pengajar === o.k.nama) x.pengajar = null; });
    o.i.r.karyawan = o.i.r.karyawan.filter((x) => x.id !== id);
    return simpan(o.i.s, null);
  },
  async gantiPeranKaryawan(bisnisId, id, peranBaru) {
    await tunggu(300);
    const o = aturOrang(bisnisId, id);
    if ('ok' in o) return o;
    const peran = o.i.r.daftarPeran.find((p) => p.id === peranBaru);
    if (!peran || !bolehMemberi(o.i.peran, peran)) return TANPA_IZIN();
    catat(o.i, `Ganti peran ${o.k.nama} jadi ${peran.nama}`);
    o.k.peran = peran.id; o.k.jabatan = peran.nama;
    return simpan(o.i.s, o.k);
  },
  async daftarPeran(bisnisId) {
    await tunggu();
    const i = izin('karyawan', false, { bisnisId });
    if (!i) return TANPA_IZIN();
    return halaman(i.r.daftarPeran.map((p) => ({ ...p, dipakai: i.r.karyawan.filter((k) => k.peran === p.id).length })));
  },
  async simpanPeran(bisnisId, id, isi) {
    await tunggu(300);
    const i = izin('karyawan', true, { bisnisId });
    if (!pemilikAja(i) || id === PEMILIK) return TANPA_IZIN();
    const daftar = i.r.daftarPeran;
    const lama = id === null ? null : daftar.find((p) => p.id === id);
    if (lama === undefined) return gagal('tidak_ada', 'Perannya udah nggak ada.');
    /* Peran buatan yang udah ada tetap bisa diubah, cuma nggak bisa nambah. */
    const kunci = lama ? null : perluPaket(i, 'peran_sendiri');
    if (kunci) return kunci;
    const nama = isi.nama.trim();
    if (!nama || nama.length > 40) return isianSalah({ nama: nama ? 'Paling panjang 40 huruf.' : 'Namanya belum diisi.' });
    if (daftar.some((p) => p.id !== id && p.nama.toLowerCase() === nama.toLowerCase())) return isianSalah({ nama: 'Nama peran ini udah ada.' });
    const hakBenar = Object.entries(isi.hak).every(([m, h]) => m === 'ringkasan' || (cariModul(m)?.halaman && pilihanHak(m).includes(h)));
    if (!hakBenar || !isi.khusus.every((k) => IZIN_KHUSUS.some((x) => x.kunci === k))) return gagal('isian_salah', 'Pilihan aksesnya ada yang nggak dikenal.');
    if (isi.batas_diskon !== undefined && (!Number.isInteger(isi.batas_diskon) || isi.batas_diskon < 0 || isi.batas_diskon > 100)) return isianSalah({ batas_diskon: 'Isi 0 sampai 100.' });
    const hak = rapikanHak(isi.hak);
    const baru: PeranUsaha = { id: lama?.id ?? idBaru(), nama, keterangan: isi.keterangan.trim().slice(0, 120), bawaan: lama?.bawaan ?? false, hak, khusus: isi.khusus.filter((k) => k !== 'unduh' || hak.laporan), batas_diskon: isi.batas_diskon ?? lama?.batas_diskon ?? 0 };
    catat(i, `${lama ? 'Ubah' : 'Tambah'} peran ${nama}`);
    i.r.daftarPeran = lama ? daftar.map((p) => (p.id === lama.id ? baru : p)) : [...daftar, baru];
    return simpan(i.s, baru);
  },
  async hapusPeran(bisnisId, id) {
    await tunggu(300);
    const i = izin('karyawan', true, { bisnisId });
    const p = i?.r.daftarPeran.find((x) => x.id === id);
    if (!pemilikAja(i) || !p || p.bawaan) return TANPA_IZIN();
    const orang = i.r.karyawan.filter((k) => k.peran === id).length;
    if (orang) return gagal('masih_dipakai', `Masih dipakai ${orang} orang. Pindahin dulu ke peran lain.`);
    catat(i, `Hapus peran ${p.nama}`);
    buang(i, { jenis: 'peran', id: p.id, nama: p.nama, isi: p });
    i.r.daftarPeran = i.r.daftarPeran.filter((x) => x.id !== id);
    return simpan(i.s, null);
  },

  async shift(cabangId) { await tunggu(); const i = izin('kas', false, { cabangId }); return i ? ok(hitungShift(i.d)) : TANPA_IZIN(); },
  async riwayatShift(cabangId) { await tunggu(); const i = izin('kas', false, { cabangId }); return i ? halaman(i.d.shift_lama.filter((s) => i.hak !== 'sendiri' || s.oleh === pelaku(i))) : TANPA_IZIN(); },
  async bukaShift(cabangId, modalAwal) {
    await tunggu(300);
    const i = izin('kas', true, { cabangId });
    if (!i) return TANPA_IZIN();
    if (kasirBuka(i.d)) return gagal('shift_buka', 'Kasirnya udah kebuka.');
    if (!angkaBenar(modalAwal)) return isianSalah({ modal_awal: 'Isi uangnya pakai angka. Kosong? Tulis 0.' });
    if (i.d.shift) i.d.shift_lama = [i.d.shift, ...i.d.shift_lama].slice(0, 60);
    i.d.shift = { id: idBaru(), dibuka: sekarang(), oleh: pelaku(i), modal_awal: String(Number(modalAwal)), tunai_masuk: '0', tunai_keluar: '0', seharusnya: String(Number(modalAwal)), ditutup: null };
    return simpan(i.s, i.d.shift);
  },
  async tutupShift(cabangId, dihitung, alasan) {
    await tunggu(400);
    const i = izin('kas', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const s = hitungShift(i.d);
    if (!s || s.ditutup) return gagal('shift_tutup', 'Kasirnya udah ditutup.');
    if (!angkaBenar(dihitung)) return isianSalah({ dihitung: 'Isi uangnya pakai angka.' });
    if (Number(dihitung) !== Number(s.seharusnya) && !alasan?.trim()) return isianSalah({ alasan: 'Uangnya beda. Tulis alasannya dulu.' });
    catat(i, `Tutup kasir, seharusnya Rp${Number(s.seharusnya).toLocaleString('id-ID')}, dihitung Rp${Number(dihitung).toLocaleString('id-ID')}`);
    i.d.shift = { ...s, ditutup: { waktu: sekarang(), dihitung: String(Number(dihitung)), alasan: alasan?.trim() || null } };
    return simpan(i.s, i.d.shift);
  },

  async aturHarga(bisnisId, { kelompok, sales }) {
    await tunggu(300);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const nama = kelompok.map((k) => rapi(k.nama, 30));
    if (nama.some((n) => !n) || new Set(nama.map((n) => n.toLowerCase())).size !== nama.length || kelompok.length > 20) return isianSalah({ kelompok: 'Namanya nggak boleh kosong atau sama.' });
    if (!['usaha', 'sales', 'bagi'].includes(sales.cara) || !Number.isInteger(sales.persen) || sales.persen < 0 || sales.persen > 100) return isianSalah({ persen: 'Isi 0 sampai 100.' });
    const lama = i.bisnis.kelompok_harga ?? [];
    i.bisnis.kelompok_harga = kelompok.map((k, n) => ({ id: lama.find((x) => x.id === k.id)?.id ?? idBaru(), nama: nama[n]!, asal: k.asal }));
    /* Kelompok yang dihapus ikut dilepas dari barang dan pelanggan, supaya tidak ada harga yatim. */
    const ada = new Set(i.bisnis.kelompok_harga.map((k) => k.id));
    Object.values(i.r.cabang).forEach((d) => d.barang.forEach((b) => { if (b.harga_kelompok) b.harga_kelompok = Object.fromEntries(Object.entries(b.harga_kelompok).filter(([id]) => ada.has(id))); }));
    i.r.pelanggan.forEach((p) => { if (p.kelompok && !ada.has(p.kelompok)) p.kelompok = null; });
    i.bisnis.sales = sales;
    catat(i, 'Ubah kelompok harga dan aturan sales');
    return simpan(i.s, i.bisnis);
  },
  async ubahBisnis(bisnisId, { nama, nota }) {
    await tunggu(300);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    if (!nama.trim()) return isianSalah({ nama: 'Nama usahanya belum diisi.' });
    const punya = (i.r.tambahanku?.punya ?? []).some((p) => p.kunci === 'brand_receipt');
    const { hias, salah } = rapikanHias(nota.hias ?? i.bisnis.nota.hias ?? HIAS_POLOS);
    if (nota.hias && !punya) return isianSalah({ hias: 'Ini butuh Desain nota premium.' });
    if (Object.keys(salah).length) return isianSalah(salah);
    const gaya = nota.gaya ?? i.bisnis.nota.gaya ?? 'biasa';
    if (!['biasa', 'lembut', 'tebal', 'rapi', 'bingkai'].includes(gaya) || (nota.gaya && gaya !== 'biasa' && !punya)) return isianSalah({ gaya: 'Ini butuh Desain nota premium.' });
    i.bisnis.nama = rapi(nama, 80);
    i.bisnis.nota = { ...i.bisnis.nota, hias, alamat: rapi(nota.alamat, 120), telepon: rapi(nota.telepon, 30), penutup: rapi(nota.penutup, 80), gaya };
    return simpan(i.s, i.bisnis);
  },
  async logoUsaha(bisnisId) {
    const s = baca();
    const r = s.aktif ? s.ruang[s.aktif] : undefined;
    return r?.logo && r.sesi.bisnis.some((b) => b.id === bisnisId) ? ok(`data:image/jpeg;base64,${r.logo}`) : TIDAK_ADA();
  },
  async aturLogo(bisnisId, jpeg) {
    await tunggu(300);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    if (jpeg && !(i.r.tambahanku?.punya ?? []).some((p) => p.kunci === 'brand_receipt')) return isianSalah({ logo: 'Ini butuh Desain nota premium.' });
    if (jpeg && (jpeg.length > 60000 || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(jpeg))) return isianSalah({ logo: 'Gambarnya nggak kebaca. Coba gambar lain, ya.' });
    i.r.logo = jpeg ?? undefined;
    i.bisnis.nota.logo = jpeg ? idBaru().slice(0, 16) : '';
    return simpan(i.s, i.bisnis);
  },
  async aturFitur(bisnisId, modul, nyala) {
    await tunggu(200);
    const i = izin('fitur', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const sub = cariSub(i.bisnis.subkategori)!;
    if (![...sub.modul_tambahan, ...sub.modul_opsional, ...peta.modul_pilihan].includes(modul)) return gagal('isian_salah', 'Fitur ini nggak ada buat jenis usahamu.');
    const kunci = nyala ? perluPaket(i, modul) : null;
    if (kunci) return kunci;
    if (nyala && modul === 'absensi') i.bisnis.absensi = { ...i.bisnis.absensi, toleransi: i.bisnis.absensi?.toleransi ?? TOLERANSI_AWAL, sejak: tanggalDi(zonaDi(i.bisnis)) };
    if (!nyala && modulDariAlur(i.r).includes(modul)) return gagal('masih_dipakai', 'Fitur ini dibutuhin cara usahamu sekarang. Ganti dulu caranya di Pengaturan.');
    if (!nyala && modul === 'toko_online') {
      const dari = new Set(i.r.toko?.pesanan.flatMap((p) => p.order_id ?? []));
      if (Object.values(i.r.cabang).some((d) => d.kerjaan.some((k) => dari.has(k.id) && !k.dibatalkan && (k.status_bayar !== 'lunas' || k.tahap !== alurModul(i.bisnis.pola, 'pesanan')?.at(-1))))) return gagal('masih_dipakai', 'Masih ada pesanan toko online yang belum beres. Beresin dulu, baru dimatiin.');
    }
    if (!nyala && cariModul(modul)!.halaman && Object.values(i.r.cabang).some((d) => d.kerjaan.some((k) => k.modul === modul && !k.dibatalkan && k.tahap !== alurModul(i.bisnis.pola, modul)?.at(-1)))) return gagal('masih_dipakai', 'Masih ada yang jalan di menu ini. Beresin dulu, baru dimatiin.');
    catat(i, `${nyala ? 'Nyalain' : 'Matiin'} fitur ${cariModul(modul)!.nama}`);
    i.r.tambahan = nyala ? [...new Set([...i.r.tambahan, modul])] : i.r.tambahan.filter((m) => m !== modul);
    return simpan(i.s, null);
  },
  async tambahanUsaha(bisnisId) {
    await tunggu(180);
    const i = izin('fitur', false, { bisnisId });
    return pembeli(i) ? ok(i.r.tambahanku ?? { punya: [], tagihan: [] }) : TANPA_IZIN();
  },
  async tawarTambahan(bisnisId, isi) {
    await tunggu(120);
    const i = izin('fitur', false, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const h = tawar(i, isi);
    return h.ok ? ok({ ...h.tawaran, ...ongkosBayar(h.tawaran.total) }) : isianSalah(h.isian);
  },
  async aturPerpanjang(bisnisId, id, nyala) {
    await tunggu(200);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const p = i.r.tambahanku?.punya.find((x) => x.id === id);
    if (!p?.sampai || !masihJalan(p)) return gagal('tidak_ada', 'Fitur ini udah selesai masanya.');
    p.perpanjang = nyala;
    catat(i, `${nyala ? 'Nyalain' : 'Matiin'} pengingat ${katalogTambahan().find((x) => x.kunci === p.kunci)!.nama}`);
    return simpan(i.s, i.r.tambahanku!);
  },
  async paketKu(bisnisId) {
    await tunggu(180);
    const i = izin('fitur', false, { bisnisId });
    return pemilikAja(i) ? ok(paketKini(i)) : TANPA_IZIN();
  },
  async tawarPaket(bisnisId, isi) {
    await tunggu(120);
    const i = izin('fitur', false, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const h = tawarkanPaket(isi, i.r.sesi.langganan, jumlahPakai(i), i.r.tambahanku?.punya ?? []);
    return h.ok ? ok({ ...h.tawaran, ...ongkosBayar(h.tawaran.total) }) : isianSalah(h.isian);
  },
  async pembayaran(bisnisId) {
    await tunggu(180);
    const i = izin('fitur', false, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    segarkanBayar(i.r);
    return ok(i.r.pembayaran ?? []);
  },
  async mulaiBayar(bisnisId, isi) {
    await tunggu(400);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    segarkanBayar(i.r);
    const semua = (i.r.pembayaran ??= []);
    const sama = semua.find((x) => x.id === isi.id_kirim);
    if (sama) return ok(sama);
    if (!isi.id_kirim) return gagal('isian_salah', 'Kirimannya belum lengkap.');
    const h = rincianBayar(i, isi.untuk);
    if ('ok' in h) return h;
    if (isi.tagih !== h.total) return gagal('harga_berubah', 'Harganya barusan berubah. Cek lagi totalnya, ya.');
    /* Tagihan lama yang belum dibayar ditutup, supaya nggak kebayar dua kali. */
    semua.forEach((x) => { if (x.untuk.jenis === isi.untuk.jenis && x.status === 'menunggu') x.status = 'batal'; });
    const p: Pembayaran = { id: isi.id_kirim, nomor: `BU${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${String(semua.length + 1).padStart(3, '0')}`, dibuat: sekarang(), berlaku: new Date(Date.now() + JAM_BERLAKU * 3600000).toISOString(), judul: h.baris[0]!.judul, baris: h.baris, total: h.total, status: 'menunggu', cara: null, dibayar: null, untuk: structuredClone(isi.untuk), ...ongkosBayar(h.total) };
    if (!p.bisa_bayar) return gagal('dilarang', 'QRIS cuma bisa sampai Rp10 juta sekali bayar. Chat kami lewat menu Bantuan, nanti dibantu bayar pakai transfer.');
    kodeBaru(p);
    semua.unshift(p);
    catat(i, `Bikin tagihan ${p.nomor}, ${p.judul}`);
    return simpan(i.s, p);
  },
  async cekBayar(bisnisId, id) {
    await tunggu(250);
    const i = izin('fitur', false, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    segarkanBayar(i.r);
    const p = i.r.pembayaran?.find((x) => x.id === id);
    return p ? simpan(i.s, p) : TIDAK_ADA();
  },
  async simulasiBayar(bisnisId, id, lunas) { contoh.kabarBayar(bisnisId, id, lunas ? 'settlement' : 'deny'); return layananContoh.cekBayar(bisnisId, id); },
  async bukaBayar(bisnisId, id) {
    await tunggu(300);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    segarkanBayar(i.r);
    const p = i.r.pembayaran?.find((x) => x.id === id);
    if (!p) return TIDAK_ADA();
    if (p.status !== 'menunggu') return gagal('dilarang', 'Tagihan ini udah nggak bisa dibayar. Muat ulang halamannya, ya.');
    if (!kodeHidup(p)) kodeBaru(p);
    return simpan(i.s, p);
  },
  async tawarAlat(bisnisId, pesananId) {
    await tunggu(120);
    const i = izin('fitur', false, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const h = rincianBayar(i, { jenis: 'alat', pesanan: pesananId });
    return 'ok' in h ? h : ok({ baris: h.baris, total: h.total, berlaku: new Date(Date.now() + 15 * 60000).toISOString(), ...ongkosBayar(h.total) });
  },
  async batalBayar(bisnisId, id) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    segarkanBayar(i.r);
    const p = i.r.pembayaran?.find((x) => x.id === id);
    if (!p) return TIDAK_ADA();
    if (p.status !== 'menunggu') return gagal('dilarang', 'Tagihan ini udah nggak bisa dibatalin.');
    p.status = 'batal';
    catat(i, `Batalin tagihan ${p.nomor}`);
    return simpan(i.s, p);
  },
  async absensi(bisnisId, bulan) {
    await tunggu(200);
    const a = bukaAbsensi(bisnisId, false);
    if ('ok' in a) return a;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulan)) return gagal('isian_salah', 'Bulannya belum benar.');
    const { i, aku, toleransi, sejak } = a;
    const orang = i.r.karyawan.filter((k) => bolehLihatAbsen(a, k));
    const id = new Set(orang.map((k) => k.id));
    return ok({
      hari_ini: tanggalDi(zonaDi(i.bisnis, aku?.cabang)), toleransi, wajib_foto: !!i.bisnis.absensi?.wajib_foto, lama_foto: 30, setuju_foto: !!(aku && i.r.pinAbsen?.[aku.id]?.setuju), aku: aku?.id ?? null,
      orang: orang.map((k) => ({ id: k.id, nama: k.nama, jabatan: k.jabatan, cabang: k.cabang, pin: !!i.r.pinAbsen?.[k.id]?.pin, jam: k.jam ?? null, sejak })),
      isi: (i.r.absen ?? []).filter((x) => id.has(x.karyawan_id) && x.tanggal.startsWith(bulan)).map((x) => denganFoto(i.r, x)),
    });
  },
  async absenKerja(bisnisId, { aksi, pin, foto, setuju_foto, tanpa_foto }) {
    await tunggu(300);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    const { i, aku, toleransi } = a;
    if (!aku) return gagal('dilarang', 'Absen cuma buat karyawan.');
    const catatan = (i.r.pinAbsen ??= {})[aku.id];
    if (!catatan?.pin) return gagal('perlu_pin', 'Bikin PIN absen dulu, ya.');
    const wajib = !!i.bisnis.absensi?.wajib_foto;
    const alasan = wajib && !foto ? rapi(tanpa_foto ?? '', 200) : '';
    if (wajib && !foto && !alasan) return gagal('perlu_foto', 'Foto mukanya dulu, ya.');
    if (wajib && foto && !catatan.setuju && !setuju_foto) return gagal('perlu_setuju', 'Setujui dulu penyimpanan fotonya, ya.');
    if (catatan.pin !== pin) return gagal('pin_salah', 'PIN-nya belum cocok.', { pin: 'PIN-nya belum cocok.' });
    const simpanFoto = (id: string) => { if (!wajib || !foto) return; catatan.setuju = true; const semua = (i.r.fotoAbsen ??= []); semua.unshift({ id, saat: aksi, isi: foto }); semua.splice(12); };
    const c = i.bisnis.cabang.find((x) => x.nama === aku.cabang) ?? i.bisnis.cabang[0]!;
    const semua = (i.r.absen ??= []);
    const kini = sekarang();
    const buka = semua.find((x) => x.karyawan_id === aku.id && x.masuk && !x.pulang && x.status !== 'ditolak' && !lupaPulang(x));
    if (aksi === 'pulang') {
      if (!buka) return gagal('dilarang', 'Kamu belum absen masuk.');
      buka.pulang = kini;
      if (alasan) buka.tanpa_foto = { masuk: buka.tanpa_foto?.masuk ?? null, pulang: alasan };
      simpanFoto(buka.id);
      return simpan(i.s, denganFoto(i.r, buka));
    }
    if (buka) return gagal('sudah_absen', 'Kamu udah absen masuk.');
    const tanggal = tanggalDi(c.zona_waktu);
    const lama = semua.find((x) => x.karyawan_id === aku.id && x.tanggal === tanggal && x.status !== 'ditolak');
    if (lama) return gagal('sudah_absen', lama.jenis === 'hadir' ? 'Absen hari ini udah beres. Kalau salah, minta dibetulin.' : `Kamu udah ngajuin ${lama.jenis} buat hari ini.`);
    const x: Absen = { id: idBaru(), karyawan_id: aku.id, cabang_id: c.id, tanggal, jenis: 'hadir', masuk: kini, pulang: null, telat: hitungTelat(aku.jam, tanggal, kini, c.zona_waktu, toleransi), alasan: '', status: alasan ? 'menunggu' : 'sah', ...(alasan && { tanpa_foto: { masuk: alasan, pulang: null } }), ubahan: [] };
    semua.unshift(x);
    simpanFoto(x.id);
    return simpan(i.s, denganFoto(i.r, x));
  },
  async aturPinAbsen(bisnisId, { pin, lama }) {
    await tunggu(200);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    if (!a.aku) return gagal('dilarang', 'PIN absen cuma buat karyawan.');
    const semua = (a.i.r.pinAbsen ??= {});
    const ada = semua[a.aku.id];
    if (ada?.pin && ada.pin !== lama) return isianSalah({ lama: 'PIN yang sekarang belum cocok.' });
    if (!/^\d{6}$/.test(pin)) return isianSalah({ pin: 'PIN-nya 6 angka, ya.' });
    if (pinGampang(pin)) return isianSalah({ pin: KATA_PIN });
    semua[a.aku.id] = { pin, setuju: ada?.setuju ?? false };
    return simpan(a.i.s, null);
  },
  async hapusPinAbsen(bisnisId, karyawanId) {
    await tunggu(200);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    const k = a.i.r.karyawan.find((y) => y.id === karyawanId);
    if (!k || !bolehAturAbsen(a, k)) return TANPA_IZIN();
    const ada = a.i.r.pinAbsen?.[k.id];
    if (ada) ada.pin = '';
    catat(a.i, `Hapus PIN absen ${k.nama}`);
    return simpan(a.i.s, null);
  },
  async fotoAbsen(bisnisId, id, saat) {
    await tunggu(150);
    const a = bukaAbsensi(bisnisId, false);
    if ('ok' in a) return a;
    const k = a.i.r.karyawan.find((y) => y.id === a.i.r.absen?.find((x) => x.id === id)?.karyawan_id);
    const f = k && (k.id === a.aku?.id || bolehAturAbsen(a, k)) && a.i.r.fotoAbsen?.find((x) => x.id === id && x.saat === saat);
    return f ? ok(`data:image/jpeg;base64,${f.isi}`) : gagal('tidak_ada', 'Fotonya udah nggak ada.');
  },
  async ajukanIzin(bisnisId, isi) {
    await tunggu(300);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    const { i, aku } = a;
    if (!aku) return gagal('dilarang', 'Izin cuma buat karyawan.');
    const c = i.bisnis.cabang.find((x) => x.nama === aku.cabang) ?? i.bisnis.cabang[0]!;
    const kini = tanggalDi(c.zona_waktu);
    const isian: Record<string, string> = {};
    if (!['izin', 'sakit'].includes(isi.jenis)) isian.jenis = 'Pilih izin atau sakit.';
    if (!TANGGAL.test(isi.tanggal)) isian.tanggal = 'Pilih tanggalnya.';
    else if (isi.tanggal < tanggalDi(c.zona_waktu, Date.now() - 7 * HARI) || isi.tanggal > tanggalDi(c.zona_waktu, Date.now() + 60 * HARI)) isian.tanggal = 'Paling lama 7 hari lalu, paling jauh 60 hari lagi.';
    if (!rapi(isi.alasan, 200)) isian.alasan = 'Tulis alasannya, ya.';
    if (adaSalah(isian)) return isianSalah(isian);
    const semua = (i.r.absen ??= []);
    if (semua.some((x) => x.karyawan_id === aku.id && x.tanggal === isi.tanggal && x.status !== 'ditolak')) return isianSalah({ tanggal: isi.tanggal === kini ? 'Hari ini udah ada catatannya.' : 'Tanggal ini udah ada catatannya.' });
    const x: Absen = { id: idBaru(), karyawan_id: aku.id, cabang_id: c.id, tanggal: isi.tanggal, jenis: isi.jenis, masuk: null, pulang: null, telat: 0, alasan: rapi(isi.alasan, 200), status: 'menunggu', ubahan: [] };
    semua.unshift(x);
    return simpan(i.s, x);
  },
  async putuskanIzin(bisnisId, id, boleh) {
    await tunggu(250);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    const x = a.i.r.absen?.find((y) => y.id === id);
    const k = a.i.r.karyawan.find((y) => y.id === x?.karyawan_id);
    if (!x || !k || !bolehAturAbsen(a, k)) return TANPA_IZIN();
    if (x.status !== 'menunggu') return gagal('sudah_lewat', 'Yang ini udah diputusin.');
    x.status = boleh ? 'sah' : 'ditolak';
    catat(a.i, `${boleh ? 'Setujui' : 'Tolak'} ${x.jenis} ${k.nama} tanggal ${x.tanggal}`);
    return simpan(a.i.s, x);
  },
  async betulinAbsen(bisnisId, isi) {
    await tunggu(300);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    const { i, toleransi } = a;
    const k = i.r.karyawan.find((y) => y.id === isi.karyawan_id);
    if (!k || !bolehAturAbsen(a, k)) return TANPA_IZIN();
    const semua = (i.r.absen ??= []);
    const lama = semua.find((x) => x.karyawan_id === k.id && x.tanggal === isi.tanggal && x.status === 'sah');
    const c = i.bisnis.cabang.find((x) => x.id === lama?.cabang_id) ?? i.bisnis.cabang.find((x) => x.nama === k.cabang) ?? i.bisnis.cabang[0]!;
    const isian: Record<string, string> = {};
    if (!TANGGAL.test(isi.tanggal) || isi.tanggal > tanggalDi(c.zona_waktu)) isian.tanggal = 'Tanggalnya belum benar.';
    if (!JAM.test(isi.masuk)) isian.masuk = 'Isi jam masuknya.';
    if (isi.pulang && !JAM.test(isi.pulang)) isian.pulang = 'Jamnya belum benar.';
    if (!rapi(isi.alasan, 200)) isian.alasan = 'Tulis kenapa dibetulin.';
    if (adaSalah(isian)) return isianSalah(isian);
    const masuk = keWaktu(isi.tanggal, isi.masuk, c.zona_waktu);
    /* Jam pulang yang lebih kecil berarti kerjanya lewat tengah malam. */
    const pulang = isi.pulang ? new Date(+new Date(keWaktu(isi.tanggal, isi.pulang, c.zona_waktu)) + (isi.pulang <= isi.masuk ? HARI : 0)).toISOString() : null;
    if (+new Date(masuk) > Date.now() || (pulang && +new Date(pulang) > Date.now())) return isianSalah({ [pulang && +new Date(pulang) > Date.now() ? 'pulang' : 'masuk']: 'Jamnya belum lewat.' });
    const x: Absen = lama ?? { id: idBaru(), karyawan_id: k.id, cabang_id: c.id, tanggal: isi.tanggal, jenis: 'hadir', masuk: null, pulang: null, telat: 0, alasan: '', status: 'sah', ubahan: [] };
    if (!lama) semua.unshift(x);
    x.ubahan.push({ waktu: sekarang(), oleh: pelaku(i), alasan: rapi(isi.alasan, 200), masuk: x.masuk, pulang: x.pulang });
    Object.assign(x, { jenis: 'hadir', masuk, pulang, telat: hitungTelat(k.jam, isi.tanggal, masuk, c.zona_waktu, toleransi) });
    catat(i, `Betulin absen ${k.nama} tanggal ${isi.tanggal}, ${rapi(isi.alasan, 100)}`);
    return simpan(i.s, x);
  },
  async aturAbsensi(bisnisId, { toleransi, wajib_foto }) {
    await tunggu(200);
    const a = bukaAbsensi(bisnisId, true);
    if ('ok' in a) return a;
    if (!pemilikAja(a.i)) return TANPA_IZIN();
    if (!Number.isInteger(toleransi) || toleransi < 0 || toleransi > 120) return isianSalah({ toleransi: 'Isi 0 sampai 120 menit.' });
    a.i.bisnis.absensi = { sejak: a.sejak, toleransi, wajib_foto };
    catat(a.i, `Atur absensi: toleransi ${toleransi} menit, ${wajib_foto ? 'wajib foto muka' : 'cukup PIN'}`);
    return simpan(a.i.s, null);
  },
  async cobaPaket(bisnisId, paket) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const p = PENGATURAN.paket.find((x) => x.nama === paket);
    if (!p || i.r.sesi.langganan.status !== 'coba') return gagal('dilarang', 'Ganti paket gratis cuma bisa selama masa coba.');
    const lebih = kelebihan(p.nama, jumlahPakai(i), i.r.tambahanku?.punya ?? []);
    if (lebih) return isianSalah({ paket: lebih });
    i.r.sesi.langganan = { ...i.r.sesi.langganan, paket: p.nama };
    catat(i, `Coba paket ${p.nama}`);
    return simpan(i.s, paketKini(i));
  },
  async bantuan(bisnisId) {
    await tunggu(180);
    const i = izin('fitur', false, { bisnisId });
    return pemilikAja(i) ? ok(i.r.bantuan ?? []) : TANPA_IZIN();
  },
  async kirimBantuan(bisnisId, isi) {
    await tunggu(350);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const [judul, teks] = [rapi(isi.judul, 80), rapi(isi.isi, 2000)];
    const isian = { ...(!KELOMPOK_BANTUAN.includes(isi.kelompok) && { kelompok: 'Pilih soal apa.' }), ...(!judul && { judul: 'Tulis singkat aja soal apa.' }), ...(teks.length < 10 && { isi: 'Ceritain sedikit lagi, biar kami ngerti.' }) };
    return adaSalah(isian) ? isianSalah(isian) : simpan(i.s, Object.assign(tiketBaru(i, isi.kelompok, judul, teks), { mendesak: !!isi.mendesak }));
  },
  async balasBantuan(bisnisId, id, isi) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const t = i.r.bantuan?.find((x) => x.id === id);
    if (!t) return TIDAK_ADA();
    if (!rapi(isi, 2000)) return isianSalah({ isi: 'Tulis dulu pesannya.' });
    t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'pelanggan', oleh: i.r.sesi.pengguna.nama, isi: rapi(isi, 2000) });
    if (t.status !== 'baru') t.status = 'proses';
    return simpan(i.s, t);
  },
  async tutupBantuan(bisnisId, id) {
    await tunggu(200);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const t = i.r.bantuan?.find((x) => x.id === id);
    if (!t) return TIDAK_ADA();
    if (sesiKini(t.sesi)) return gagal('dilarang', 'Sesinya belum selesai, jadi obrolannya tetap dibuka.');
    t.status = 'selesai';
    return simpan(i.s, t);
  },
  async langkahSesi(bisnisId, tiketId, sesiId, isi) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const t = i.r.bantuan?.find((x) => x.id === tiketId), n = t?.sesi?.findIndex((x) => x.id === sesiId) ?? -1;
    if (!t?.sesi || n < 0) return TIDAK_ADA();
    if (t.sesi[n]!.versi !== isi.versi) return gagal('berubah', 'Datanya baru diubah orang lain. Muat ulang dulu.');
    if (sesiKini(t.sesi.slice(0, n))) return gagal('dilarang', 'Selesaiin dulu sesi yang sebelumnya, ya.');
    const h = langkahPelanggan(t.sesi[n]!, isi, Date.now());
    if ('salah' in h) return isianSalah(h.salah);
    if ('tolak' in h) return gagal('dilarang', h.tolak);
    t.sesi[n] = h.sesi;
    t.status = tiketSesudah(t.sesi, h.tiket!); t.mendesak ||= h.penting;
    t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'pelanggan', oleh: i.r.sesi.pengguna.nama, isi: h.teks });
    return simpan(i.s, t);
  },
  async jawabKhusus(bisnisId, tiketId, setuju) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const t = i.r.bantuan?.find((x) => x.id === tiketId);
    if (!t?.tawaran) return TIDAK_ADA();
    if (t.tawaran.status !== 'ditawarkan') return gagal('dilarang', 'Tawarannya udah dijawab.');
    if (setuju && t.tawaran.berlaku && Date.now() > +new Date(t.tawaran.berlaku)) return gagal('dilarang', 'Tawarannya udah lewat waktunya. Minta yang baru di obrolan ini, ya.');
    t.tawaran.status = setuju ? 'menunggu' : 'ditolak'; t.status = 'proses';
    t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'pelanggan', oleh: i.r.sesi.pengguna.nama, isi: setuju ? `Setuju. ${t.tawaran.nama}, sewanya Rp${Number(t.tawaran.sewa).toLocaleString('id-ID')} per bulan.` : 'Belum cocok sama tawarannya.' });
    catat(i, `${setuju ? 'Setuju' : 'Nolak'} tawaran ${KHUSUS} ${t.tawaran.nama}`);
    return simpan(i.s, t);
  },
  async langkahKhusus(bisnisId, tiketId, { apa, catatan = '' }) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const t = i.r.bantuan?.find((x) => x.id === tiketId), k = t?.tawaran;
    if (!t || !k) return TIDAK_ADA();
    const isi = (teks: string) => t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'pelanggan', oleh: i.r.sesi.pengguna.nama, isi: teks });
    if (k.status !== (apa === 'batal' ? 'menunggu' : 'dicoba')) return gagal('dilarang', 'Langkah ini udah nggak bisa dipakai. Muat ulang dulu, ya.');
    if (apa === 'batal') {
      if (i.r.pembayaran?.some((x) => x.untuk.jenis === 'khusus' && x.status === 'menunggu')) return gagal('dilarang', 'Tagihannya masih kebuka. Batalin dulu tagihannya, baru tawarannya.');
      k.status = 'ditolak'; isi('Nggak jadi dulu.');
    } else if (apa === 'belum_pas') {
      if (rapi(catatan, 500).length < 10) return isianSalah({ catatan: 'Tulis apa yang belum pas, minimal 10 huruf.' });
      k.status = 'dibuat'; k.dicoba_sampai = null; t.status = 'proses'; isi(`Belum pas. ${rapi(catatan, 500)}`);
    } else {
      if (i.r.balik?.daftar.some((x) => x.pembayaran === k.titipan && lagiJalan(x))) return gagal('dilarang', 'Kamu lagi ngajuin uang balik buat modul ini. Batalin dulu pengajuannya kalau mau lanjut.');
      const l = i.r.sesi.langganan, sisa = l.status === 'aktif' && l.paket !== KHUSUS ? Math.ceil((sisaNilai(l) * 30) / Math.max(1, Number(k.sewa))) : 0;
      const mulai = l.status === 'coba' ? new Date(l.berakhir) : new Date();
      const sampai = new Date(+geserBulan(mulai, 1, mulai.getDate()) + sisa * HARI).toISOString();
      i.r.sesi.langganan = { paket: KHUSUS, status: 'aktif', berakhir: sampai, nilai: { harga: k.sewa, mulai: mulai.toISOString() }, khusus: { nama: k.nama, sewa: k.sewa, cabang: k.cabang, karyawan: k.karyawan, tiket: t.id } };
      k.status = 'jalan'; t.status = 'selesai'; isi('Udah pas.');
    }
    return simpan(i.s, t);
  },
  async uangBalik(bisnisId) {
    await tunggu(180);
    const i = izin('fitur', false, { bisnisId });
    return pemilikAja(i) ? ok(uangKu(i.r)) : TANPA_IZIN();
  },
  async mintaBalik(bisnisId, { pembayaran, alasan, cerita, tujuan }) {
    await tunggu(350);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const p = i.r.pembayaran?.find((x) => x.id === pembayaran), u = uangKu(i.r);
    if (!p) return TIDAK_ADA();
    if (!alasanBisa(p).includes(alasan)) return isianSalah({ alasan: 'Pilih alasannya.' });
    if (!TANPA_CERITA.includes(alasan) && rapi(cerita, 1000).length < 10) return isianSalah({ cerita: 'Ceritain dulu masalahnya, minimal 10 huruf.' });
    if (tujuan === 'saldo' && !PENGATURAN.saldo.nyala) return isianSalah({ tujuan: 'Saldo belum dibuka. Pilih rekening dulu, ya.' });
    if (u.daftar.some((x) => x.pembayaran === p.id && lagiJalan(x))) return gagal('dilarang', 'Tagihan ini masih punya pengajuan yang jalan. Tunggu itu beres dulu, ya.');
    if (!bisaMintaBalik(p, u.daftar)) return gagal('dilarang', 'Nggak ada uang yang bisa dibalikin dari tagihan ini.');
    if (u.daftar.some((x) => x.pembayaran === p.id && x.alasan === alasan && x.status === 'ditolak')) return gagal('dilarang', 'Alasan ini udah pernah kami jawab. Kalau ada yang kelewat, minta cek ulang dari pengajuan yang lama.');
    u.daftar.unshift({ id: idBaru(), pembayaran: p.id, nomor: p.nomor, judul: p.judul, alasan, cerita: rapi(cerita, 1000), tujuan, status: 'diajukan', oleh_tim: false, dibuat: sekarang(), jumlah: null, potongan: '0', biarkan: false, jawaban: '', cara: '', bukti: '', dikirim: null, terkunci: false, gagal: null, bisa_ulang: false, catatan_ulang: '', versi: 1 });
    catat(i, `Ngajuin uang balik ${p.nomor}`);
    return simpan(i.s, u);
  },
  async langkahBalik(bisnisId, id, { apa, catatan = '', tujuan, versi }) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const u = uangKu(i.r), b = u.daftar.find((x) => x.id === id);
    if (!b) return TIDAK_ADA();
    if (b.versi !== versi) return gagal('berubah', 'Datanya baru diubah orang lain. Muat ulang dulu.');
    if (apa === 'batal') { if (!lagiJalan(b) || b.status === 'disetujui') return gagal('dilarang', 'Pengajuan ini udah nggak bisa dibatalin.'); b.status = 'dibatalin'; }
    else if (apa === 'ulang') {
      if (!b.bisa_ulang) return gagal('dilarang', 'Cek ulangnya cuma bisa sekali.');
      if (rapi(catatan, 500).length < 10) return isianSalah({ catatan: 'Tulis apa yang kelewat, minimal 10 huruf.' });
      Object.assign(b, { status: 'diajukan', bisa_ulang: false, catatan_ulang: rapi(catatan, 500) });
    } else {
      if (!lagiJalan(b) || b.terkunci) return gagal('dilarang', 'Uangnya udah mulai dikirim, jadi tujuannya nggak bisa diganti.');
      if (!tujuan || (tujuan === 'saldo' && !PENGATURAN.saldo.nyala)) return isianSalah({ tujuan: 'Saldo belum dibuka. Pilih rekening dulu, ya.' });
      b.tujuan = tujuan;
    }
    b.versi += 1;
    return simpan(i.s, u);
  },
  async aturRekening(bisnisId, { bank, nomor, pemilik, kata_sandi }) {
    await tunggu(300);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const angka = nomor.replace(/[ .-]/g, '');
    const salah = { ...(!BANK.some((b) => b.nilai === bank) && { bank: 'Pilih banknya dari daftar.' }), ...(!/^\d{6,20}$/.test(angka) && { nomor: 'Isi angkanya aja, 6 sampai 20 angka.' }), ...(!rapi(pemilik, 80) && { pemilik: 'Isi nama yang tertulis di rekeningnya.' }), ...(kata_sandi.length < 8 && { kata_sandi: 'Kata sandinya belum cocok.' }) };
    if (adaSalah(salah)) return isianSalah(salah);
    const u = uangKu(i.r);
    /* Nomor lengkapnya sengaja nggak disimpan di browser. */
    u.rekening = { bank, akhir: angka.slice(-4), siap: new Date(Date.now() + (u.rekening ? PENGATURAN.saldo.rekeningJam * 3600000 : 0)).toISOString() };
    catat(i, `Atur rekening buat terima uang, ${u.rekening.bank} ${u.rekening.akhir}`);
    return simpan(i.s, u);
  },
  async cairkan(bisnisId, { jumlah, kata_sandi, id_kirim }) {
    await tunggu(350);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const u = uangKu(i.r);
    if (u.cair.some((x) => x.id === id_kirim)) return ok(u);
    const salah = salahCair(jumlah, u.saldo);
    if (salah) return isianSalah({ jumlah: salah });
    if (kata_sandi.length < 8) return isianSalah({ kata_sandi: 'Kata sandinya belum cocok.' });
    if (!u.rekening) return gagal('dilarang', 'Isi rekeningnya dulu, ya.');
    if (!rekeningSiap(u.rekening)) return gagal('dilarang', 'Rekeningnya baru diganti. Demi keamanan, tunggu sebentar, ya.');
    if (u.cair.some((x) => x.status === 'diminta' || x.status === 'disetujui')) return gagal('dilarang', 'Masih ada pencairan yang jalan. Tunggu itu beres dulu, ya.');
    u.cair.unshift({ id: id_kirim, jumlah, status: 'diminta', bank: u.rekening.bank, akhir: u.rekening.akhir, dibuat: sekarang(), dikirim: null, cara: '', bukti: '', jawaban: '' });
    geserSaldo(u, 'cair', -Number(jumlah), `Ke ${u.rekening.bank} ${u.rekening.akhir}`);
    return simpan(i.s, u);
  },
  async batalCair(bisnisId, id) {
    await tunggu(250);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const u = uangKu(i.r), c = u.cair.find((x) => x.id === id);
    if (!c) return TIDAK_ADA();
    if (c.status !== 'diminta') return gagal('dilarang', 'Yang ini udah nggak bisa dibatalin.');
    c.status = 'dibatalin'; geserSaldo(u, 'balik', Number(c.jumlah), 'Pencairannya dibatalin');
    return simpan(i.s, u);
  },
  async bayarSaldo(bisnisId, id, tagih) {
    await tunggu(300);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    segarkanBayar(i.r);
    const p = i.r.pembayaran?.find((x) => x.id === id), u = uangKu(i.r);
    if (!p) return TIDAK_ADA();
    if (p.status !== 'menunggu') return gagal('dilarang', 'Tagihan ini udah nggak bisa dibayar. Muat ulang halamannya, ya.');
    if (tagih !== p.total) return gagal('harga_berubah', 'Harganya barusan berubah. Cek lagi totalnya, ya.');
    if (Number(u.saldo) < Number(p.total)) return gagal('dilarang', 'Saldonya belum cukup buat tagihan ini.');
    geserSaldo(u, 'bayar', -Number(p.total), p.nomor);
    const b = terimaKabar(i.s, i.r, id, { transaction_status: 'settlement', gross_amount: p.total, payment_type: 'saldo' });
    return b ? simpan(i.s, b) : TIDAK_ADA();
  },
  async tawarKhusus(bisnisId, tiketId) {
    await tunggu(120);
    const i = izin('fitur', false, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const h = hitungKhusus(i, tiketId);
    if ('galat' in h) return h;
    return h.ok ? ok({ ...h.tawaran, ...ongkosBayar(h.tawaran.total) }) : isianSalah(h.isian);
  },
  async pesananAlat(bisnisId) {
    await tunggu(180);
    const i = izin('fitur', false, { bisnisId });
    return pemilikAja(i) ? ok(i.r.pesananAlat ?? []) : TANPA_IZIN();
  },
  async pesanAlat(bisnisId, isi) {
    await tunggu(450);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const semua = (i.r.pesananAlat ??= []);
    const sama = semua.find((x) => x.id === isi.id_kirim);
    if (sama) return ok(sama);
    const bulat = (n: number) => Number.isInteger(n) && n > 0 && n <= 100;
    const baris = [...Object.entries(isi.set).map(([k, n]) => [cariSet(k)?.nama, n] as const), ...Object.entries(isi.barang).map(([k, n]) => [cariAlat(k)?.nama, n] as const)];
    if (!isi.id_kirim || !baris.length || baris.some(([nama, n]) => !nama || !bulat(n))) return isianSalah({ barang: 'Pilih alatnya dulu.' });
    const pecah = pecahAlat(isi);
    const beda = alatNggakCocok(pecah)[0];
    if (beda && !isi.yakin) return isianSalah({ yakin: `${beda.nama} cuma jalan sama ${beda.cocok.map((c) => cariAlat(c)?.nama ?? c).join(' atau ')}.` });
    if (rapi(isi.alamat, 300).length < 10) return isianSalah({ alamat: 'Tulis alamat lengkapnya, ya.' });
    const p: PesananAlat = { id: isi.id_kirim, nomor: `P-${String(semua.length + 1).padStart(4, '0')}`, dibuat: sekarang(), ...ALAT_KOSONG, baris: baris.map(([nama, jumlah]) => ({ nama: nama!, jumlah, harga: '0' })), isi: pecah, alamat: rapi(isi.alamat, 300), catatan: rapi(isi.catatan, 300), total: null, status: 'diminta', kurir: '', resi: '', garansi: [], klaim: [], riwayat: [{ waktu: sekarang(), status: 'diminta' }] };
    semua.unshift(p);
    catat(i, `Pesan alat kasir ${p.nomor}`);
    return simpan(i.s, p);
  },
  async ubahPesananAlat(bisnisId, id, aksi) {
    await tunggu(300);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const p = i.r.pesananAlat?.find((x) => x.id === id);
    if (!p) return TIDAK_ADA();
    const jadi = { batal: 'batal', terima: 'diterima', tes_cetak: 'selesai' }[aksi] as PesananAlat['status'] | undefined;
    const dari: Record<string, PesananAlat['status'][]> = { batal: ['diminta', 'menunggu'], terima: ['dikirim'], tes_cetak: ['diterima'] };
    if (!jadi || !dari[aksi]!.includes(p.status)) return gagal('dilarang', aksi === 'batal' ? 'Pesanannya udah dibayar. Buat batalin, hubungi tim lewat menu Bantuan.' : 'Pesanannya belum sampai di langkah itu.');
    p.status = jadi; p.riwayat.push({ waktu: sekarang(), status: jadi });
    /* Garansi mulai dihitung sejak alatnya terbukti jalan. */
    if (jadi === 'selesai') p.garansi = Object.keys(p.isi).flatMap((k) => { const a = cariAlat(k); return a?.garansi_bulan ? [{ alat: k, sampai: geserBulan(new Date(), a.garansi_bulan, new Date().getDate()).toLocaleDateString('sv') }] : []; });
    catat(i, `Pesanan alat ${p.nomor} ${jadi}`);
    return simpan(i.s, p);
  },
  async langkahLapor(bisnisId, id, klaimId, { apa, kurir = '', resi = '', catatan = '' }) {
    await tunggu(300);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const p = i.r.pesananAlat?.find((x) => x.id === id), k = p?.klaim.find((x) => x.id === klaimId);
    if (!p || !k) return TIDAK_ADA();
    const boleh = { kirim: ['kirim'], jalan: ['jauh', 'diperbaiki', 'diganti'], ulang: ['ditolak'] }[apa] as string[] | undefined;
    if (!boleh?.includes(k.status) || (apa === 'ulang' && !k.bisa_ulang)) return gagal('dilarang', apa === 'ulang' ? 'Cek ulangnya cuma bisa sekali.' : 'Langkah ini udah nggak bisa dipakai. Muat ulang dulu, ya.');
    if (apa === 'kirim') {
      const salah = { ...(!rapi(kurir, 40) && { kurir: 'Isi kurirnya.' }), ...(!rapi(resi, 60) && { resi: 'Isi nomor resinya.' }) };
      if (adaSalah(salah)) return isianSalah(salah);
      Object.assign(k, { kurir_pergi: rapi(kurir, 40), resi_pergi: rapi(resi, 60) });
    } else if (apa === 'jalan') k.status = 'selesai';
    else { if (rapi(catatan, 500).length < 10) return isianSalah({ catatan: 'Tulis apa yang kelewat, minimal 10 huruf.' }); Object.assign(k, { status: 'dicek', bisa_ulang: false }); }
    return simpan(i.s, p);
  },
  async klaimAlat(bisnisId, id, isi) {
    await tunggu(300);
    const i = izin('fitur', true, { bisnisId });
    if (!pembeli(i)) return TANPA_IZIN();
    const p = i.r.pesananAlat?.find((x) => x.id === id);
    if (!p) return TIDAK_ADA();
    const { jenis = 'garansi', rusaknya = 'rusak', seri = '' } = isi;
    if (jenis === 'datang') {
      const sampai = p.riwayat.find((x) => x.status === 'diterima');
      if (!sampai || Date.now() > +new Date(sampai.waktu) + PENGATURAN.alat.laporHari * HARI) return isianSalah({ jenis: `Laporan barang datang paling lama ${PENGATURAN.alat.laporHari} hari sejak sampai.` });
      if (!p.isi[isi.alat]) return isianSalah({ alat: 'Pilih alatnya.' });
    } else { const g = p.garansi.find((x) => x.alat === isi.alat); if (!g || g.sampai < hariIniTeks()) return isianSalah({ alat: 'Garansinya nggak ada atau udah habis.' }); }
    if (p.klaim.some((x) => x.alat === isi.alat && !['ditolak', 'selesai', 'uang'].includes(x.status))) return isianSalah({ alat: 'Yang ini lagi dicek tim.' });
    if (rapi(isi.masalah, 500).length < 10) return isianSalah({ masalah: 'Ceritain rusaknya kayak gimana.' });
    p.klaim.unshift({ id: idBaru(), waktu: sekarang(), alat: isi.alat, masalah: rapi(isi.masalah, 500), seri, seri_baru: '', jenis, rusaknya, status: 'dicek', jawaban: '', kurir_pergi: '', resi_pergi: '', kurir_pulang: '', resi_pulang: '', bisa_ulang: false });
    return simpan(i.s, p);
  },
  async undang(bisnisId, karyawanId) {
    await tunggu(250);
    const o = aturOrang(bisnisId, karyawanId);
    if ('ok' in o) return o;
    if (!o.k.aktif) return gagal('dilarang', 'Dia lagi dinonaktifkan. Aktifin dulu, baru diundang.');
    if (o.k.gabung !== null) return gagal('dilarang', `${o.k.nama} udah gabung.`);
    const acak = crypto.getRandomValues(new Uint8Array(10));
    o.k.undangan = { kode: [...acak].map((n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join(''), sampai: new Date(Date.now() + 3 * HARI).toISOString() };
    catat(o.i, `Bikin undangan buat ${o.k.nama}`);
    return simpan(o.i.s, o.k.undangan);
  },
  async lihatUndangan(kode) {
    await tunggu(250);
    const u = cariUndangan(baca(), kode);
    if (!u) return UNDANGAN_MATI();
    const p = u.r.daftarPeran.find((x) => x.id === u.k.peran);
    return ok({ usaha: u.r.sesi.bisnis[0]!.nama, cabang: u.k.cabang, nama: u.k.nama, peran: u.k.jabatan, keterangan: p?.keterangan ?? '' });
  },
  async terimaUndangan(kode, kataSandi) {
    await tunggu(600);
    const s = baca();
    const u = cariUndangan(s, kode);
    if (!u) return UNDANGAN_MATI();
    const salah = periksaSandi(kataSandi);
    if (salah) return isianSalah({ kata_sandi: salah });
    u.k.undangan = null; u.k.gabung = sekarang();
    u.r.aktivitas = [{ id: idBaru(), waktu: sekarang(), oleh: u.k.nama, teks: 'Gabung lewat undangan' }, ...(u.r.aktivitas ?? [])].slice(0, 300);
    s.aktif = u.r.sesi.bisnis[0]!.id; s.peran = u.k.peran; s.orang = u.k.id;
    if (!tulis(s)) return gagal('penuh', 'Browsernya nolak nyimpen data. Coba kosongin sedikit tempatnya.');
    return layananContoh.sesi();
  },
  async bagikanNota(cabangId, jenis, id) {
    await tunggu(150);
    const dari = (modul: string) => izin(modul, false, { cabangId });
    const k = jenis === 'kerjaan' ? dari('ringkasan')?.d.kerjaan.find((x) => x.id === id) : null;
    const i = jenis === 'kerjaan' ? k && dari(k.modul) : dari('transaksi') ?? dari('kasir');
    if (!i || (k && i.hak === 'sendiri' && k.petugas && k.petugas !== pelaku(i)) || (jenis === 'transaksi' && !i.d.transaksi.some((t) => t.id === id && t.jenis !== 'titipan'))) return TANPA_IZIN();
    const lama = (i.r.tautan ??= []).find((x) => x.id === id && x.jenis === jenis);
    if (lama) return ok({ kode: lama.kode });
    const kode = kodeAcak();
    i.r.tautan.push({ kode, cabang_id: cabangId, jenis, id });
    return simpan(i.s, { kode });
  },
  async cabutNota(cabangId, jenis, id) {
    await tunggu(150);
    const i = izin(jenis === 'transaksi' ? 'transaksi' : 'ringkasan', false, { cabangId }) ?? (jenis === 'transaksi' ? izin('kasir', false, { cabangId }) : null);
    if (!i) return TANPA_IZIN();
    i.r.tautan = i.r.tautan?.filter((x) => x.id !== id || x.jenis !== jenis || x.cabang_id !== cabangId);
    return simpan(i.s, null);
  },
  async menuMeja(kode) {
    await tunggu(250);
    const x = cariMeja(kode);
    if ('ok' in x) return x;
    const menu = x.i.d.barang.filter((b) => b.jenis !== 'bahan' && !b.arsip).flatMap((b) => {
      const satuan = b.satuan.flatMap((s) => { const h = susunKeranjang(x.i, { isi: [{ barang_id: b.id, satuan_id: s.id, jumlah: '1' }] }); return 'ok' in h || !cukupStok(x.i, h.baris) ? [] : [{ id: s.id, nama: s.nama, harga: String(h.total) }]; });
      return satuan.length ? [{ id: b.id, nama: b.nama, kelompok: b.kelompok ?? '', satuan }] : [];
    }).sort((a, b) => a.kelompok.localeCompare(b.kelompok) || a.nama.localeCompare(b.nama));
    return ok({ usaha: x.i.bisnis.nama, cabang: x.i.bisnis.cabang.find((c) => c.id === x.cabang)!.nama, meja: x.meja, biaya: x.i.bisnis.biaya ?? TANPA_ATURAN, menu });
  },
  async pesanMeja({ kode, id, baris, total }) {
    await tunggu(300);
    if (!baris.length || baris.length > 30) return isianSalah({ baris: 'Pilih menunya dulu, paling banyak 30 macam.' });
    if (baris.some((b) => !Number.isInteger(b.jumlah) || b.jumlah < 1 || b.jumlah > 99)) return isianSalah({ baris: 'Jumlahnya 1 sampai 99.' });
    const x = cariMeja(kode);
    if ('ok' in x) return x;
    const { i } = x;
    const semua = i.r.mintaMeja ?? [];
    const ada = semua.find((m) => m.id === id && m.cabang_id === x.cabang && m.meja === x.meja);
    if (ada) return ok(kePesananMeja(ada));
    const h = susunKeranjang(i, { isi: keKeranjang(baris) });
    if ('ok' in h) return h;
    if (tagihanMeja(i, h.total) !== total) return HARGA_MEJA();
    if (!cukupStok(i, h.baris)) return gagal('stok_kurang', 'Stoknya nggak cukup buat sebanyak itu. Kurangi dulu, ya.');
    const nunggu = semua.filter((m) => m.cabang_id === x.cabang && m.status === 'menunggu' && !lewatMeja(m.waktu));
    if (nunggu.length >= 100 || nunggu.filter((m) => m.meja === x.meja).length >= 5) return gagal('penuh', 'Pesanan dari meja ini masih banyak yang nunggu. Tunggu dijawab dulu, ya.');
    const baru = { id, cabang_id: x.cabang, meja: x.meja, status: 'menunggu' as const, waktu: sekarang(), total, alasan: null, pemutus: null, baris: baris.map((b, n) => ({ ...b, catatan: rapi(b.catatan, 100), nama: h.baris[n]!.nama, satuan: h.baris[n]!.satuan, total: h.baris[n]!.total })) };
    i.r.mintaMeja = [baru, ...semua];
    return simpan(i.s, kePesananMeja(baru));
  },
  async pesananMeja(kode, id) {
    await tunggu(100);
    const x = cariMeja(kode, true);
    if ('ok' in x) return x;
    const m = x.i.r.mintaMeja?.find((y) => y.id === id && y.cabang_id === x.cabang && y.meja === x.meja);
    return m ? ok(kePesananMeja(m)) : TIDAK_ADA();
  },
  async permintaanMeja(cabangId) {
    await tunggu(120);
    const i = penerima(cabangId, false);
    if (!i || !pakaiMejaDi(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'pesan_meja');
    if (kurang) return kurang;
    const isi = (i.r.mintaMeja ?? []).filter((m) => m.cabang_id === cabangId && (m.status === 'menunggu' ? !lewatMeja(m.waktu) : Date.now() - +new Date(m.waktu) < HARI));
    const nunggu = isi.filter((m) => m.status === 'menunggu').sort((a, b) => a.waktu.localeCompare(b.waktu));
    return ok({ buka: !!i.r.bukaMeja?.[cabangId], siap: Object.keys(i.r.kodeMeja ?? {}).some((k) => k.startsWith(cabangId)), isi: [...nunggu, ...isi.filter((m) => m.status !== 'menunggu')].map(({ cabang_id: _, baris, ...m }) => {
      const h = m.status === 'menunggu' ? susunKeranjang(i, { isi: keKeranjang(baris) }) : null;
      return { ...m, area: areaDari(areaCabang(i.bisnis, cabangId), m.meja) ?? '', total_kini: h && !('ok' in h) ? tagihanMeja(i, h.total) : null, baris: baris.map(({ barang_id: _b, satuan_id: _s, ...b }) => b) };
    }) });
  },
  async bukaPesanMeja(cabangId, buka) {
    await tunggu(150);
    const i = penerima(cabangId, true);
    if (!i || (buka && !pakaiMejaDi(i))) return TANPA_IZIN();
    const kurang = buka ? perluPaket(i, 'pesan_meja') : null;
    if (kurang) return kurang;
    (i.r.bukaMeja ??= {})[cabangId] = buka;
    catat(i, buka ? 'Terima pesanan dari meja' : 'Tutup pesanan dari meja');
    return simpan(i.s, null);
  },
  async terimaMeja(cabangId, id, total) {
    await tunggu(150);
    const i = penerima(cabangId, true);
    if (!i || !pakaiMejaDi(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'pesan_meja');
    if (kurang) return kurang;
    const m = i.r.mintaMeja?.find((x) => x.id === id && x.cabang_id === cabangId);
    if (!m) return TIDAK_ADA();
    if (m.status !== 'menunggu') return gagal('sudah_lewat', 'Permintaan ini udah dijawab.');
    if (lewatMeja(m.waktu)) return gagal('kelamaan', 'Udah lewat 2 jam, jadi nggak bisa disetujui. Tanya lagi pembelinya, ya.');
    const isi = keKeranjang(m.baris), nama = `Meja ${m.meja}`;
    const h = susunKeranjang(i, { isi });
    if ('ok' in h) return h;
    if (tagihanMeja(i, h.total) !== total) return HARGA_MEJA();
    const cara = alurKasir(i.bisnis, cabangId), belakangan = cara.some(bolehBelakangan) || !alurCabang(i.bisnis, cabangId).length;
    const ada = belakangan ? i.d.kerjaan.find((k) => k.modul === 'dapur' && nomorMeja(k) === m.meja && !k.dibatalkan && k.tahap !== alurModul('fnb', 'dapur')!.at(-1) && !i.d.transaksi.some((t) => t.nomor === k.nomor)) : undefined;
    const rincian = { meja: nama };
    const jadi = !belakangan ? await layananContoh.tahan(cabangId, { nama, isi, rincian, diskon: null, pelanggan_id: null, asal_harga: null }) : ada ? await layananContoh.tambahPesanan(cabangId, ada.id, isi) : await layananContoh.pesan(cabangId, { isi, rincian });
    if (!jadi.ok) return jadi;
    const j = penerima(cabangId, true)!;
    Object.assign(j.r.mintaMeja!.find((x) => x.id === id)!, { status: 'diterima', pemutus: pelaku(j) });
    catat(j, `Setujui pesanan dari ${nama}`);
    return simpan(j.s, { ke: belakangan ? 'dapur' as const : 'kasir' as const });
  },
  async tolakMeja(cabangId, id, alasan) {
    await tunggu(150);
    const i = penerima(cabangId, true);
    if (!i || !pakaiMejaDi(i)) return TANPA_IZIN();
    if (!rapi(alasan, 160)) return isianSalah({ alasan: 'Kasih tahu alasannya, pembelinya bakal baca.' });
    const m = i.r.mintaMeja?.find((x) => x.id === id && x.cabang_id === cabangId);
    if (!m) return TIDAK_ADA();
    if (m.status !== 'menunggu') return gagal('sudah_lewat', 'Permintaan ini udah dijawab.');
    Object.assign(m, { status: 'ditolak', alasan: rapi(alasan, 160), pemutus: pelaku(i) });
    catat(i, `Tolak pesanan dari Meja ${m.meja}: ${rapi(alasan, 80)}`);
    return simpan(i.s, null);
  },
  async kodeMeja(cabangId) {
    await tunggu();
    const i = izin('kasir', true, { cabangId });
    if (!i || i.hak === 'sendiri' || !pakaiMejaDi(i)) return TANPA_IZIN();
    return perluPaket(i, 'pesan_meja') ?? ok(daftarKodeMeja(i, cabangId));
  },
  async gantiKodeMeja(cabangId, meja) {
    await tunggu(250);
    const i = izin('kasir', true, { cabangId });
    if (!i || i.hak === 'sendiri' || !pakaiMejaDi(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'pesan_meja');
    if (kurang) return kurang;
    const ada = semuaMeja(areaCabang(i.bisnis, cabangId));
    if (!meja.length || meja.some((n) => !ada.includes(n))) return isianSalah({ meja: 'Pilih meja yang ada di denahmu.' });
    for (const n of new Set(meja)) (i.r.kodeMeja ??= {})[`${cabangId}|${n}`] = kodeAcak();
    catat(i, `Bikin kode baru buat ${new Set(meja).size} meja`);
    return simpan(i.s, daftarKodeMeja(i, cabangId));
  },
  async halamanBooking(kode) {
    await tunggu(250);
    const x = cariBooking(kode);
    if ('ok' in x) return x;
    const layanan = x.b.aturan.layanan.flatMap((l) => { const h = hargaBooking(x.i, l.barang_id, l.satuan_id); return h ? [{ ...l, nama: h.nama, satuan: h.satuan, harga: h.harga }] : []; });
    const c = x.i.bisnis.cabang.find((y) => y.id === x.cabang)!;
    return ok({ usaha: x.i.bisnis.nama, cabang: c.nama, zona_waktu: c.zona_waktu, aturan: x.b.aturan.aturan, ...(x.i.bisnis.biaya?.pajak && { pajak_nama: x.i.bisnis.biaya.pajak_nama }), hari: daftarHari(x.b.aturan, x.b.tutup), layanan });
  },
  async jamBooking(kode, barangId, satuanId, hari) {
    await tunggu(150);
    const x = cariBooking(kode);
    if ('ok' in x) return x;
    const l = x.b.aturan.layanan.find((y) => y.barang_id === barangId && y.satuan_id === satuanId);
    if (!l || !hargaBooking(x.i, barangId, satuanId)) return LAYANAN_TUTUP();
    const isi = jamKeisi(x.i, x.b);
    return ok(jamDitawarkan(x.b.aturan, x.b.tutup, hari, l.menit).map((waktu) => ({ waktu, kosong: !penuh(x.b.aturan, x.i.bisnis.jeda ?? 0, isi, waktu, l.menit), harga: hargaBooking(x.i, barangId, satuanId, waktu, l.menit)!.harga })));
  },
  async kirimBooking(k) {
    await tunggu(300);
    const isian: Record<string, string> = {};
    const [nama, wa] = [rapi(k.nama, 60), rapikanWa(k.nomor_wa)];
    if (!nama) isian.nama = 'Isi dulu namamu.';
    if (!wa) isian.nomor_wa = 'Nomor WA-nya belum benar.';
    if (adaSalah(isian)) return isianSalah(isian);
    const x = cariBooking(k.kode);
    if ('ok' in x) return x;
    const ada = x.b.minta.find((m) => m.id === k.id);
    if (ada) return ok(keKeadaan(x.i, ada));
    const l = x.b.aturan.layanan.find((y) => y.barang_id === k.barang_id && y.satuan_id === k.satuan_id);
    const h = l && hargaBooking(x.i, l.barang_id, l.satuan_id, k.mulai, l.menit);
    if (!l || !h) return LAYANAN_TUTUP();
    if (h.harga !== k.total) return HARGA_MEJA();
    if (!jamSah(x.b.aturan, x.b.tutup, k.mulai, l.menit) || penuh(x.b.aturan, x.i.bisnis.jeda ?? 0, jamKeisi(x.i, x.b), k.mulai, l.menit)) return JAM_PENUH();
    const nunggu = x.b.minta.filter((m) => m.status === 'menunggu' && !lewatMeja(m.waktu));
    if (nunggu.filter((m) => m.nomor_wa === wa).length >= 2) return gagal('penuh', 'Nomor ini masih punya 2 permintaan yang nunggu. Tunggu dijawab dulu, ya.');
    if (nunggu.length >= 40) return gagal('penuh', 'Permintaannya lagi banyak banget. Coba lagi nanti, ya.');
    const baru = { id: k.id, status: 'menunggu' as const, barang_id: l.barang_id, satuan_id: l.satuan_id, layanan: h.nama, nama, nomor_wa: wa, catatan: rapi(k.catatan, 200), mulai: new Date(k.mulai).toISOString(), selesai: new Date(+new Date(k.mulai) + l.menit * 60000).toISOString(), total: h.harga, waktu: sekarang(), alasan: null, pemutus: null, kerjaan_id: null };
    x.b.minta = [baru, ...x.b.minta];
    return simpan(x.i.s, keKeadaan(x.i, baru));
  },
  async keadaanBooking(kode, id) {
    await tunggu(100);
    const x = cariBooking(kode, true);
    if ('ok' in x) return x;
    const m = x.b.minta.find((y) => y.id === id);
    return m ? ok(keKeadaan(x.i, m)) : TIDAK_ADA();
  },
  async booking(cabangId) {
    await tunggu(120);
    const i = penjawab(cabangId, false);
    if ('ok' in i) return i;
    return ok(bookingDi(i, cabangId));
  },
  async aturBooking(cabangId, a) {
    await tunggu(250);
    const i = izin('jadwal', true, { cabangId });
    if (!i || i.hak !== 'kelola' || !bisaBooking(i, cabangId)) return TANPA_IZIN();
    const kurang = a.buka ? perluPaket(i, 'booking') : null;
    if (kurang) return kurang;
    const isian: Record<string, string> = {};
    const bulat = (n: number, a: number, z: number) => Number.isInteger(n) && n >= a && n <= z;
    const panjang = a.mulai && a.selesai ? (Number(a.selesai.slice(0, 2)) - Number(a.mulai.slice(0, 2))) * 60 + Number(a.selesai.slice(3)) - Number(a.mulai.slice(3)) : 0;
    if (!a.hari.length || panjang <= 0) isian.mulai = 'Pilih harinya, terus isi jam buka dan tutupnya.';
    if (!bulat(a.bareng, 1, 50)) isian.bareng = 'Isi 1 sampai 50 orang.';
    if (!bulat(a.mepet, 0, 72)) isian.mepet = 'Isi 0 sampai 72 jam.';
    if (!bulat(a.jauh, 1, 60)) isian.jauh = 'Isi 1 sampai 60 hari.';
    if (a.buka && !a.layanan.length) isian.layanan = 'Pilih minimal satu layanan.';
    else if (a.layanan.some((l) => !bulat(l.menit, 10, 720) || (panjang > 0 && l.menit > panjang))) isian.layanan = 'Lamanya 10 sampai 720 menit, dan nggak boleh lebih dari jam bukanya.';
    else if (a.layanan.some((l) => { const b = i.d.barang.find((x) => x.id === l.barang_id && !x.arsip); return b?.jenis !== 'jasa' || !b.satuan.some((s) => s.id === l.satuan_id); })) isian.layanan = 'Pilih jasa yang masih dijual di cabang ini.';
    if (adaSalah(isian)) return isianSalah(isian);
    const lama = i.r.booking?.[cabangId];
    if ((lama?.aturan.versi ?? 0) !== a.versi) return gagal('berubah', 'Barusan diubah orang lain. Muat ulang dulu, ya.');
    (i.r.booking ??= {})[cabangId] = { kode: kodeAcak(), tutup: [], minta: [], ...lama, aturan: { ...structuredClone(a), aturan: rapi(a.aturan, 300), versi: a.versi + 1 } };
    catat(i, 'Atur booking online');
    return simpan(i.s, bookingDi(i, cabangId));
  },
  async gantiTautanBooking(cabangId) {
    await tunggu(200);
    const i = penjawab(cabangId, true);
    if ('ok' in i) return i;
    if (i.hak !== 'kelola') return TANPA_IZIN();
    const b = i.r.booking?.[cabangId];
    if (!b) return gagal('belum_siap', 'Atur dulu jam dan layanannya, baru ada tautannya.');
    b.kode = kodeAcak();
    catat(i, 'Bikin tautan booking baru');
    return simpan(i.s, bookingDi(i, cabangId));
  },
  async terimaBooking(cabangId, id, { total, petugas, ruangan }) {
    await tunggu(150);
    const i = penjawab(cabangId, true);
    if ('ok' in i) return i;
    const b = i.r.booking?.[cabangId], m = b?.minta.find((x) => x.id === id);
    if (!b || !m) return TIDAK_ADA();
    if (m.status !== 'menunggu') return gagal('sudah_lewat', 'Permintaan ini udah dijawab.');
    if (lewatMeja(m.waktu)) return gagal('kelamaan', 'Udah lewat 2 jam, jadi jamnya udah dilepas. Hubungi pelanggannya, terus catat sendiri di kalender.');
    if (m.mulai < sekarang()) return gagal('kelamaan', 'Jamnya udah lewat. Tolak aja, terus kabari pelanggannya.');
    const menit = (+new Date(m.selesai) - +new Date(m.mulai)) / 60000;
    if (penuh(b.aturan, i.bisnis.jeda ?? 0, jamKeisi(i, b, id), m.mulai, menit)) return gagal('jam_penuh', 'Jam itu udah keisi jadwal lain. Geser jadwalnya dulu, atau tolak permintaan ini.');
    const harga = hargaBooking(i, m.barang_id, m.satuan_id, m.mulai, menit);
    if (harga?.harga !== total) return HARGA_MEJA();
    const alur = alurCabang(i.bisnis, cabangId).find(janjiBiasa)?.kunci;
    const jadi = await layananContoh.tambahKerjaan(cabangId, 'jadwal', { judul: rapi(m.catatan ? `${m.layanan} (${m.catatan})` : m.layanan, 120), pelanggan: m.nama, petugas, mulai: m.mulai, tenggat: m.selesai, barang: [{ barang_id: m.barang_id, satuan_id: m.satuan_id, jumlah: '1' }], total: harga.polos, dibayar: '0', rincian: ruangan ? { ruangan } : {}, ...(alur && { alur }) });
    if (!jadi.ok) return jadi;
    const j = penjawab(cabangId, true) as Izin;
    Object.assign(j.r.booking![cabangId]!.minta.find((x) => x.id === id)!, { status: 'diterima', pemutus: pelaku(j), kerjaan_id: jadi.data.id });
    catat(j, `Setujui booking ${m.nama}`);
    return simpan(j.s, null);
  },
  async tolakBooking(cabangId, id, alasan) {
    await tunggu(150);
    const i = penjawab(cabangId, true);
    if ('ok' in i) return i;
    if (!rapi(alasan, 160)) return isianSalah({ alasan: 'Kasih tahu alasannya, pelanggannya bakal baca.' });
    const m = i.r.booking?.[cabangId]?.minta.find((x) => x.id === id);
    if (!m) return TIDAK_ADA();
    if (m.status !== 'menunggu') return gagal('sudah_lewat', 'Permintaan ini udah dijawab.');
    Object.assign(m, { status: 'ditolak', alasan: rapi(alasan, 160), pemutus: pelaku(i) });
    catat(i, `Tolak booking ${m.nama}: ${rapi(alasan, 80)}`);
    return simpan(i.s, null);
  },
  async tutupHari(cabangId, { hari, tutup, alasan }) {
    await tunggu(250);
    const i = penjawab(cabangId, true);
    if ('ok' in i) return i;
    if (i.hak !== 'kelola') return TANPA_IZIN();
    const b = i.r.booking?.[cabangId];
    if (!TANGGAL.test(hari)) return isianSalah({ hari: 'Pilih harinya dulu.' });
    if (hari < hariIniTeks()) return isianSalah({ hari: 'Harinya udah lewat.' });
    if (!b) return gagal('belum_siap', 'Atur dulu jam dan layanannya, baru bisa tutup satu hari.');
    b.tutup = [...b.tutup.filter((h) => h !== hari), ...(tutup ? [hari] : [])].sort();
    if (!tutup) { catat(i, `Buka lagi booking tanggal ${hari}`); return simpan(i.s, []); }
    const sebab = rapi(alasan, 160) || 'Tempatnya tutup di hari itu.';
    const kabar: KabarBooking[] = [];
    for (const m of b.minta.filter((x) => x.status === 'menunggu' && !lewatMeja(x.waktu) && hariIniTeks(x.mulai) === hari).sort((x, y) => x.mulai.localeCompare(y.mulai))) {
      Object.assign(m, { status: 'ditolak', alasan: sebab, pemutus: pelaku(i) });
      kabar.push({ nama: m.nama, nomor_wa: m.nomor_wa, judul: m.layanan, mulai: m.mulai, dibatalin: true });
    }
    for (const k of i.d.kerjaan.filter((x) => x.modul === 'jadwal' && !x.dibatalkan && x.tahap !== 'Selesai' && x.mulai && hariIniTeks(x.mulai) === hari).sort((x, y) => x.mulai!.localeCompare(y.mulai!))) {
      /* Yang udah bayar, udah datang, kelas, dan paket kunjungan diberesin orangnya sendiri, supaya uang dan jatahnya nggak salah. */
      const batal = !Number(k.dibayar) && !k.kelas_id && !cariAlur(k.alur)?.paket && k.tahap !== 'Hadir';
      if (batal) k.dibatalkan = { waktu: sekarang(), oleh: pelaku(i), alasan: sebab };
      kabar.push({ nama: k.pelanggan ?? '', nomor_wa: b.minta.find((m) => m.kerjaan_id === k.id)?.nomor_wa ?? cariPelanggan(i, k.pelanggan)?.nomor_wa ?? null, judul: k.judul, mulai: k.mulai!, dibatalin: batal });
    }
    catat(i, `Tutup booking tanggal ${hari}: ${rapi(sebab, 80)}`);
    return simpan(i.s, kabar);
  },
  async gajiCabang(cabangId, bulan) {
    await tunggu();
    const i = izin('karyawan', false, { cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    if (!bulanBoleh(i, cabangId, bulan)) return isianSalah({ bulan: 'Pilih bulan ini sampai setahun ke belakang.' });
    const kurang = perluPaket(i, 'gaji');
    if (kurang && !i.r.slip?.length) return kurang;
    return ok({ bulan, orang: orangGaji(i, cabangId, bulan), slip: slipUmum((i.r.slip ?? []).filter((x) => x.bulan === bulan)), berhenti: !!kurang });
  },
  async aturGaji(cabangId, karyawanId, { jenis, jumlah }) {
    await tunggu(200);
    const i = izin('karyawan', true, { cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'gaji');
    if (kurang) return kurang;
    if (!angkaBenar(jumlah) || Number(jumlah) < 1) return isianSalah({ jumlah: 'Isi gajinya.' });
    if (Number(jumlah) > GAJI_MAKS) return isianSalah({ jumlah: 'Paling banyak Rp1.000.000.000.' });
    const o = orangGaji(i, cabangId, tanggalDi(zonaGaji(i, cabangId)).slice(0, 7)).find((x) => x.id === karyawanId);
    if (!o) return TIDAK_ADA();
    (i.r.gaji ??= {})[karyawanId] = { jenis, jumlah: String(Number(jumlah)) };
    catat(i, `Atur gaji ${o.nama} Rp${Number(jumlah).toLocaleString('id-ID')}`);
    return simpan(i.s, null);
  },
  async bayarGaji(cabangId, karyawanId, isi) {
    await tunggu(300);
    const i = izin('karyawan', true, { cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'gaji');
    if (kurang) return kurang;
    if (!bulanBoleh(i, cabangId, isi.bulan)) return isianSalah({ bulan: 'Pilih bulan ini sampai setahun ke belakang.' });
    const o = orangGaji(i, cabangId, isi.bulan).find((x) => x.id === karyawanId);
    if (!o?.gaji) return TIDAK_ADA();
    if (i.r.slip?.some((x) => x.karyawan_id === karyawanId && x.bulan === isi.bulan && !x.batal)) return gagal('sudah_lewat', 'Gaji bulan ini udah dibayar.');
    if (isi.cara === 'nanti') return isianSalah({ cara: 'Pilih cara bayarnya.' });
    const hari = o.gaji.jenis === 'harian' ? isi.hari ?? o.hari : null;
    if (o.gaji.jenis === 'harian' && (hari === null || !Number.isInteger(hari) || hari < 0 || hari > hariSebulan(isi.bulan))) return isianSalah({ hari: 'Isi hari masuknya, sesuai jumlah hari di bulan itu.' });
    if (isi.baris.length > 10) return isianSalah({ baris: 'Paling banyak 10 baris.' });
    if (isi.baris.some((x) => !rapi(x.nama, 60) || !angkaBenar(x.jumlah) || Number(x.jumlah) < 1)) return isianSalah({ baris: 'Isi nama dan jumlahnya.' });
    if (isi.baris.some((x) => Number(x.jumlah) > GAJI_MAKS)) return isianSalah({ baris: 'Jumlahnya kebesaran.' });
    const h = hitungGaji({ gaji: o.gaji, hari, komisi: o.komisi, baris: isi.baris });
    if (h.total <= 0) return isianSalah({ baris: 'Potongannya kebesaran, nggak ada yang bisa dibayar.' });
    if (String(h.total) !== isi.total) return gagal('sudah_lewat', 'Hitungannya barusan berubah. Cek lagi angkanya, ya.');
    const laci = isi.cara === 'tunai' ? laciKurang(i, h.total) : null;
    if (laci) return laci;
    const p: Pengeluaran = { id: idBaru(), waktu: sekarang(), untuk: `Gaji karyawan ${namaBulan(isi.bulan)}`, kelompok: 'Gaji', jumlah: String(h.total), oleh: pelaku(i), dibatalkan: null, cara: isi.cara, kerjaan_id: null, rutin_id: null };
    i.d.pengeluaran.unshift(p);
    if (h.komisi > 0) i.r.komisi!.catatan.push({ id: idBaru(), waktu: p.waktu, cabang_id: cabangId, karyawan_id: karyawanId, jenis: 'bayar', jumlah: -h.komisi, sumber: null, pengeluaran: p.id });
    const slip = { id: idBaru(), karyawan_id: karyawanId, nama: o.nama, cabang: i.bisnis.cabang.find((c) => c.id === cabangId)!.nama, bulan: isi.bulan, jenis: o.gaji.jenis, tarif: o.gaji.jumlah, hari, hari_absen: o.hari, pokok: String(h.pokok), komisi: String(h.komisi), baris: isi.baris.map((x) => ({ nama: rapi(x.nama, 60), jumlah: String(x.potong ? -Number(x.jumlah) : Number(x.jumlah)) })), total: String(h.total), cara: isi.cara, waktu: p.waktu, batal: false, pengeluaran: p.id };
    i.r.slip = [slip, ...(i.r.slip ?? [])];
    catat(i, `Bayar gaji ${o.nama} Rp${h.total.toLocaleString('id-ID')}`);
    return simpan(i.s, slipUmum([slip])[0]!);
  },
  async slipku(bisnisId) {
    await tunggu();
    const s = baca(); const r = s.aktif ? s.ruang[s.aktif] : undefined;
    const i = r?.sesi.bisnis.some((b) => b.id === bisnisId) ? r : null;
    if (!i) return TANPA_IZIN();
    const peran = i.daftarPeran.find((p) => p.id === s.peran);
    const aku = peran && !s.bantuan ? orangnya(i, peran, s.orang)?.id : undefined;
    return ok(slipUmum((i.slip ?? []).filter((x) => x.karyawan_id === aku)));
  },
  async rencanaBeli(cabangId) {
    await tunggu();
    const i = izin('stok', false, { cabangId });
    if (!i) return TANPA_IZIN();
    const kurang = perluPaket(i, 'stok_lanjutan');
    if (kurang) return kurang;
    const sini = lajuCabang(i.r, cabangId, i.d);
    const lain = i.bisnis.cabang.filter((c) => c.id !== cabangId && izin('stok', true, { cabangId: c.id })).flatMap((c) => { const d = i.r.cabang[c.id]; return d ? lajuCabang(i.r, c.id, d).map((x) => ({ ...x, c })) : []; });
    const lihat = i.peran.khusus.includes('modal');
    const saran = sini.flatMap(({ b, x, s }): SaranBeli[] => {
      const n = saranBeli(x);
      if (!n) return [];
      const lebih = lain.filter((y) => y.b.nama.toLowerCase() === b.nama.toLowerCase() && y.b.satuan_dasar === b.satuan_dasar).map((y) => ({ c: y.c, n: lebihnya(y.x) })).sort((p, q) => q.n - p.n)[0];
      const modal = lihat ? Number(b.modal ?? 0) : 0;
      return [{ barang_id: b.id, nama: b.nama, satuan: b.satuan_dasar, stok: b.stok!, datang: dariRibu(x.datang), batas: dariRibu(x.batas), sehari: dariRibu(Math.ceil(x.terpakai / x.hari)), cukup: cukupHari(x), lama_kirim: x.kirim, jumlah: dariRibu(n), satuan_beli: s.nama, jumlah_beli: dariRibu((n / x.faktor) * 1000),
        ...(modal > 0 && { perkiraan: String(kaliModal(modal, dariRibu(n))) }), pemasok: i.d.belanja.find((y) => y.status !== 'dibatalkan' && y.baris.some((z) => z.barang_id === b.id))?.dari ?? '', ...(lebih && lebih.n > 0 && { pindah: { cabang_id: lebih.c.id, nama: lebih.c.nama, jumlah: dariRibu(Math.min(lebih.n, n)) } }) }];
    }).sort((p, q) => p.cukup - q.cukup);
    return ok({ saran, aturan: i.d.aturanBeli ?? [], pengajuan: urutPengajuan(i.d.pengajuanBeli ?? []).map((p) => ({ ...p, punyaku: p.oleh === pelaku(i) })) });
  },
  async aturBeli(cabangId, barangId, { batas, satuan_id, lama_kirim }) {
    await tunggu(200);
    const i = izin('stok', true, { cabangId }) ?? izin('pembelian', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const kurang = perluPaket(i, 'stok_lanjutan');
    if (kurang) return kurang;
    const b = i.d.barang.find((x) => x.id === barangId && !x.arsip && x.stok !== null);
    if (!b) return TIDAK_ADA();
    const isian: Record<string, string> = {};
    if (!jumlahBenar(batas)) isian.batas = 'Isi angkanya. 0 berarti nggak pakai batas.';
    if (!Number.isInteger(lama_kirim) || lama_kirim < 0 || lama_kirim > 60) isian.lama_kirim = 'Isi 0 sampai 60 hari.';
    if (!b.satuan.some((s) => s.id === satuan_id)) isian.satuan_id = 'Satuannya udah nggak ada. Pilih lagi.';
    if (adaSalah(isian)) return isianSalah(isian);
    b.batas_menipis = lebihNol(batas) ? dariRibu(keRibu(batas)) : null;
    i.d.aturanBeli = [...(i.d.aturanBeli ?? []).filter((x) => x.barang_id !== b.id), { barang_id: b.id, satuan_id, lama_kirim }];
    catat(i, `Atur rencana beli ${b.nama}`);
    return simpan(i.s, null);
  },
  async ajukanBeli(cabangId, { catatan, baris }) {
    await tunggu(250);
    const i = izin('stok', true, { cabangId }) ?? izin('pembelian', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const kurang = perluPaket(i, 'stok_lanjutan');
    if (kurang) return kurang;
    const pilih = baris.map((x) => ({ ...x, b: i.d.barang.find((y) => y.id === x.barang_id && y.stok !== null && !y.arsip) }));
    if (!pilih.length || pilih.length > 200 || pilih.some((x) => !x.b || !lebihNol(x.jumlah)) || new Set(pilih.map((x) => x.barang_id)).size !== pilih.length) return isianSalah({ baris: 'Pilih barang dan jumlahnya.' });
    const semua = i.d.pengajuanBeli ?? [];
    if (semua.filter((x) => x.status === 'menunggu').length >= 20) return gagal('penuh', 'Udah ada 20 pengajuan yang nunggu. Beresin dulu yang lama.');
    const baru = { id: idBaru(), status: 'menunggu' as const, catatan: rapi(catatan, 160), oleh: pelaku(i), waktu: sekarang(), pemutus: null, alasan: null, baris: pilih.map(({ b, jumlah }) => ({ barang_id: b!.id, nama: b!.nama, satuan: b!.satuan_dasar, jumlah: dariRibu(keRibu(jumlah)) })) };
    i.d.pengajuanBeli = [baru, ...semua];
    catat(i, `Ajukan beli ${baru.baris.length} barang`);
    return simpan(i.s, { ...baru, punyaku: true });
  },
  async setujuiBeli(cabangId, id, isi) {
    await tunggu(150);
    const i = izin('pembelian', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const kurang = perluPaket(i, 'stok_lanjutan');
    if (kurang) return kurang;
    const p = i.d.pengajuanBeli?.find((x) => x.id === id);
    if (!p) return TIDAK_ADA();
    if (p.status !== 'menunggu') return gagal('sudah_lewat', 'Pengajuan ini udah diputusin.');
    if (p.oleh === pelaku(i) && i.peran.id !== PEMILIK) return gagal('dilarang', 'Pengajuanmu harus disetujui orang lain.');
    if (isi.baris.some((x, n) => !p.baris.some((y) => y.barang_id === x.barang_id) || isi.baris.findIndex((y) => y.barang_id === x.barang_id) !== n)) return isianSalah({ baris: 'Cuma barang yang diajuin yang bisa dibeli di sini.' });
    const h = await layananContoh.tambahBelanja(cabangId, isi);
    if (!h.ok) return h;
    const j = izin('pembelian', true, { cabangId })!;
    Object.assign(j.d.pengajuanBeli!.find((x) => x.id === id)!, { status: 'disetujui', pemutus: pelaku(j) });
    catat(j, 'Setujui pengajuan beli');
    return simpan(j.s, h.data);
  },
  async tolakBeli(cabangId, id, alasan) {
    await tunggu(150);
    const i = izin('stok', true, { cabangId }) ?? izin('pembelian', true, { cabangId });
    if (!i) return TANPA_IZIN();
    if (!rapi(alasan, 160)) return isianSalah({ alasan: 'Kasih tahu alasannya.' });
    const p = i.d.pengajuanBeli?.find((x) => x.id === id);
    if (!p) return TIDAK_ADA();
    if (p.status !== 'menunggu') return gagal('sudah_lewat', 'Pengajuan ini udah diputusin.');
    if (p.oleh !== pelaku(i) && !izin('pembelian', true, { cabangId })) return TANPA_IZIN();
    Object.assign(p, { status: 'ditolak', pemutus: pelaku(i), alasan: rapi(alasan, 160) });
    catat(i, `Tolak pengajuan beli: ${rapi(alasan, 100)}`);
    return simpan(i.s, null);
  },
  async dokumen(cabangId, kerjaanId) {
    await tunggu();
    const k = izin('ringkasan', false, { cabangId })?.d.kerjaan.find((x) => x.id === kerjaanId);
    const i = k && izin(k.modul, false, { cabangId });
    if (!i || (i.hak === 'sendiri' && k.petugas && k.petugas !== pelaku(i))) return TIDAK_ADA();
    return ok({ isi: dokumenDari(i.r, k.id).map(keDokumen), syarat: i.r.aturanDokumen?.syarat ?? '' });
  },
  async buatDokumen(cabangId, kerjaanId, { jenis, versi, ...isi }) {
    await tunggu(250);
    const c = cariKerjaan(cabangId, kerjaanId);
    if (!c) return TIDAK_ADA();
    const { i, k } = c;
    const isian: Record<string, string> = {};
    const [catatan, syarat] = [barisRapi(isi.catatan), barisRapi(isi.syarat)];
    if (catatan.length > 1000) isian.catatan = 'Paling panjang 1000 huruf.';
    if (syarat.length > 1000) isian.syarat = 'Paling panjang 1000 huruf.';
    const zona = zonaDi(i.bisnis, cabangId);
    const berlaku = jenis === 'penawaran' ? isi.berlaku : null;
    if (jenis === 'penawaran' && !berlaku) isian.berlaku = 'Isi berlaku sampai kapan.';
    else if (berlaku && !TANGGAL.test(berlaku)) isian.berlaku = 'Tanggalnya belum pas.';
    else if (berlaku && (berlaku < tanggalDi(zona) || berlaku > tanggalDi(zona, Date.now() + 365 * HARI))) isian.berlaku = 'Pilih dari hari ini sampai setahun ke depan.';
    if (adaSalah(isian)) return isianSalah(isian);
    const kurang = perluPaket(i, 'dokumen');
    if (kurang) return kurang;
    if (k.modul === 'dapur' || k.modul === 'produksi') return TANPA_IZIN();
    if (k.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
    if (k.izin_harga?.status === 'menunggu') return gagal('nunggu_persetujuan', 'Harganya masih nunggu disetujui. Dokumennya nyusul, ya.');
    if (jenis === 'penawaran' && !Number(k.total)) return gagal('belum_harga', 'Isi dulu harganya di pesanan, baru bikin penawaran.');
    const semua = (i.r.dokumen ??= []);
    const lama = dokumenDari(i.r, k.id, jenis)[0];
    if ((lama?.versi ?? 0) !== versi) return DOKUMEN_BARU();
    if (versi >= 50) return gagal('penuh', 'Dokumen ini udah 50 versi. Bikin pesanan baru aja, ya.');
    const nomor = lama?.nomor ?? `${AWALAN[jenis]}-${String(Math.max(0, ...semua.filter((d) => d.jenis === jenis).map((d) => Number(d.nomor.slice(3)))) + 1).padStart(4, '0')}`;
    const { baris, potongan, lain } = rincianNota(k.barang, hargaKerja(k));
    const lebih = k.tambahan?.filter((y) => y.jumlah !== '0') ?? [];
    const b = i.bisnis;
    const barang = jenis === 'serah_terima';
    const d = {
      id: idBaru(), cabang_id: cabangId, kerjaan_id: k.id, jenis, nomor, versi: versi + 1, berlaku, dibuat: sekarang(), oleh: pelaku(i), disetujui: null,
      isi: { usaha: b.nama, tempat: [b.cabang.length > 1 ? b.cabang.find((x) => x.id === cabangId)?.nama : '', b.nota.alamat].filter(Boolean).join(', '), telepon: b.nota.telepon, ...(k.pelanggan && { penerima: k.pelanggan }), nomor_pesanan: k.nomor, judul: k.judul,
        baris: barang ? baris.map(({ nama, ket }) => ({ nama, ket, nilai: '0' })) : baris, ...(!barang && potongan > 0 && { potongan: String(potongan) }), ...(!barang && lain > 0 && { lain: String(lain) }), ...(!barang && lebih.length > 0 && { tambahan: lebih }), total: barang ? '0' : k.total, catatan, syarat, penanda: i.r.aturanDokumen?.penanda ?? '' },
    };
    semua.push(d);
    catat(i, `Bikin dokumen ${nomor} versi ${d.versi}`);
    return simpan(i.s, keDokumen(d));
  },
  async bagikanDokumen(cabangId, kerjaanId, id) {
    await tunggu(150);
    const c = cariKerjaan(cabangId, kerjaanId);
    const d = c?.i.r.dokumen?.find((x) => x.id === id && x.kerjaan_id === kerjaanId);
    if (!c || !d) return TIDAK_ADA();
    const kurang = perluPaket(c.i, 'dokumen');
    if (kurang) return kurang;
    if (!d.kode) { d.kode = kodeAcak(); catat(c.i, 'Bikin tautan dokumen'); }
    return simpan(c.i.s, { kode: d.kode });
  },
  async cabutDokumen(cabangId, kerjaanId, id) {
    await tunggu(150);
    const c = cariKerjaan(cabangId, kerjaanId);
    const d = c?.i.r.dokumen?.find((x) => x.id === id && x.kerjaan_id === kerjaanId);
    if (!c || !d) return TIDAK_ADA();
    if (d.kode) { delete d.kode; catat(c.i, 'Cabut tautan dokumen'); }
    return simpan(c.i.s, null);
  },
  async aturanDokumen(bisnisId) {
    await tunggu();
    const i = izin('pengaturan', false, { bisnisId });
    return pemilikAja(i) ? ok(i.r.aturanDokumen ?? { syarat: '', penanda: '', versi: 0 }) : TANPA_IZIN();
  },
  async aturDokumen(bisnisId, { syarat, penanda, versi }) {
    await tunggu(200);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'dokumen');
    if (kurang) return kurang;
    const s = barisRapi(syarat);
    if (s.length > 1000) return isianSalah({ syarat: 'Paling panjang 1000 huruf.' });
    if (rapi(penanda, 200).length > 60) return isianSalah({ penanda: 'Paling panjang 60 huruf.' });
    if ((i.r.aturanDokumen?.versi ?? 0) !== versi) return gagal('berubah', 'Datanya baru diubah orang lain. Muat ulang dulu.');
    i.r.aturanDokumen = { syarat: s, penanda: rapi(penanda, 60), versi: versi + 1 };
    catat(i, 'Atur isi dokumen');
    return simpan(i.s, i.r.aturanDokumen);
  },
  async dokumenPublik(kode) {
    await tunggu(250);
    const x = cariDokumen(baca(), kode);
    return x ? ok(dokumenUmum(x)) : TANPA_DOKUMEN();
  },
  async setujuiDokumen(kode) {
    await tunggu(250);
    const s = baca();
    const x = cariDokumen(s, kode);
    if (!x || x.d.jenis !== 'penawaran') return TANPA_DOKUMEN();
    const u = dokumenUmum(x);
    if (!u.terbaru) return DOKUMEN_BARU();
    if (u.batal) return gagal('sudah_lewat', 'Pesanan ini udah dibatalin penjualnya.');
    if (!u.disetujui) {
      if (u.lewat) return gagal('dokumen_lewat', 'Penawarannya udah lewat masa berlaku. Minta yang baru ke penjualnya, ya.');
      x.d.disetujui = sekarang();
    }
    return simpan(s, dokumenUmum(x));
  },
  async layarDapur(cabangId) {
    await tunggu();
    const i = izin('dapur', false, { cabangId });
    return pemilikAja(i) ? ok((i.r.layar ?? []).filter((x) => x.cabang_id === cabangId).map(({ cabang_id: _c, ...x }) => x)) : TANPA_IZIN();
  },
  async pasangLayar(cabangId, { kode, nama }) {
    await tunggu(300);
    const i = izin('dapur', true, { cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const kurang = perluPaket(i, 'layar_dapur');
    if (kurang) return kurang;
    const angka = kode.replace(/\D/g, '');
    const isian: Record<string, string> = {};
    if (!rapi(nama, 40)) isian.nama = 'Kasih nama, misalnya: Dapur depan.';
    if (angka.length !== 6) isian.kode = 'Isi 6 angka yang tampil di tabletnya.';
    if (adaSalah(isian)) return isianSalah(isian);
    const punya = (i.r.layar ??= []);
    if (punya.filter((x) => x.cabang_id === cabangId).length >= 5) return gagal('penuh', 'Satu cabang paling banyak 5 layar. Cabut dulu yang nggak dipakai.');
    const t = i.s.tablet;
    if (!t || t.layar || t.kode !== angka || +new Date(t.sampai) < Date.now()) return isianSalah({ kode: 'Kodenya nggak cocok atau udah lewat 10 menit. Lihat lagi di tabletnya.' });
    const baru = { id: idBaru(), nama: rapi(nama, 40), dipasang: sekarang(), terlihat: null };
    punya.push({ ...baru, cabang_id: cabangId }); t.layar = baru.id;
    catat(i, `Pasang layar dapur ${baru.nama}`);
    return simpan(i.s, baru);
  },
  async cabutLayar(cabangId, id) {
    await tunggu(200);
    const i = izin('dapur', false, { cabangId });
    const x = i?.r.layar?.find((y) => y.id === id && y.cabang_id === cabangId);
    if (!pemilikAja(i) || !x) return TANPA_IZIN();
    i.r.layar = i.r.layar!.filter((y) => y !== x);
    catat(i, `Cabut layar dapur ${x.nama}`);
    return simpan(i.s, null);
  },
  async mintaKodeLayar() {
    await tunggu(150);
    const s = baca();
    const kode = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1000000).padStart(6, '0'), sampai = new Date(Date.now() + 600000).toISOString();
    s.tablet = { kode, sampai };
    return simpan(s, { kode, sampai });
  },
  /* Data contohnya di browser, jadi yang mengabari tab lain juga browsernya. */
  dengar(_cabang, kabar) {
    kabar.sambung(true);
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {};
    const f = (e: StorageEvent) => { if (e.key === null || e.key === KUNCI) kabar.berubah('*'); };
    window.addEventListener('storage', f);
    return () => window.removeEventListener('storage', f);
  },
  async isiLayar() {
    await tunggu(80);
    const t = layarIni();
    if (!t) return TANPA_LAYAR();
    if (t === 'nunggu') return ok({ terpasang: false, nama: '', usaha: '', cabang: '', zona_waktu: '', kelompok: [], tiket: [], bagian: {} });
    const kurang = perluPaket(t.i, 'layar_dapur');
    if (kurang) return kurang;
    const c = t.i.bisnis.cabang.find((x) => x.id === t.x.cabang_id)!;
    const tiket = t.i.d.kerjaan.filter((k) => k.modul === 'dapur' && !k.dibatalkan && TAHAP_LAYAR.includes(k.tahap));
    const jenis = new Map(t.i.d.barang.map((b) => [b.id, b.kelompok]));
    t.x.terlihat = sekarang();
    return simpan(t.i.s, { terpasang: true, nama: t.x.nama, usaha: t.i.bisnis.nama, cabang: c.nama, zona_waktu: c.zona_waktu, kelompok: [...new Set(t.i.d.barang.filter((b) => !b.arsip && b.jenis !== 'bahan').flatMap((b) => b.kelompok || []))].sort(),
      tiket: tiket.map(({ id, cabang_id, modul, nomor, tahap, alur, rincian, centang, jejak, dibuat, barang }) => ({ id, cabang_id, modul, nomor, tahap, alur, centang, jejak, dibuat, judul: '', pelanggan: null, mulai: null, tenggat: null, petugas: null, total: '0', dibayar: '0', status_bayar: 'belum' as const, stok_keluar: false, stok_masuk: false, dibatalkan: null,
        rincian: Object.fromEntries(['meja', AREA_MEJA, PESANAN_APP].flatMap((n) => (rincian[n] ? [[n, rincian[n]]] : []))), barang: barang.map(({ barang_id, nama, jumlah, satuan, faktor, catatan }) => ({ barang_id, nama, jumlah, satuan, faktor, catatan, harga: '0', total: '0', kembali: '0' })) })),
      bagian: Object.fromEntries(tiket.map((k) => [k.id, k.barang.map((b) => (b.barang_id ? jenis.get(b.barang_id) ?? null : null))])) });
  },
  async geserTiket(id, isi) {
    await tunggu(80);
    const t = layarIni();
    if (!t || t === 'nunggu') return TANPA_LAYAR();
    const kurang = perluPaket(t.i, 'layar_dapur');
    if (kurang) return kurang;
    const k = t.i.d.kerjaan.find((x) => x.id === id && x.modul === 'dapur' && TAHAP_LAYAR.includes(x.tahap));
    if (!k) return TANPA_LAYAR();
    if (k.dibatalkan) return gagal('sudah_lewat', 'Kerjaan ini udah dibatalin.');
    if ('centang' in isi) {
      if (isi.centang.some((x) => !/^\d+$/.test(x) || Number(x) >= k.barang.length)) return isianSalah({ centang: 'Isinya udah berubah. Muat ulang dulu.' });
      k.centang = centangRapi(isi.centang);
      return simpan(t.i.s, null);
    }
    if (!TAHAP_LAYAR.includes(isi.tahap)) return isianSalah({ tahap: 'Tahap ini nggak bisa dari layar dapur.' });
    return langkah({ i: t.i, k }, isi.tahap) ?? simpan(t.i.s, null);
  },
  async notaPublik(kode) {
    await tunggu(250);
    for (const r of Object.values(baca().ruang)) {
      const x = r.tautan?.find((t) => t.kode === kode.trim().toUpperCase());
      const d = x && r.cabang[x.cabang_id];
      if (!x || !d) continue;
      const b = r.sesi.bisnis[0]!;
      const t = x.jenis === 'transaksi' ? d.transaksi.find((y) => y.id === x.id) : null;
      const k = x.jenis === 'kerjaan' ? d.kerjaan.find((y) => y.id === x.id) : null;
      const isi = t ?? k;
      if (!isi) break;
      const barang = t ? t.baris : k!.barang;
      const alur = k ? alurModul(b.pola, k.modul) ?? [] : [];
      const jalan = k ? tahapKerja(b.pola, k) : [];
      const total = Number(isi.total);
      const polos = t?.jenis === 'retur' || t?.jenis === 'pelunasan';
      const poin = Number(t?.poin ?? 0);
      const { baris, potongan, lain } = rincianNota(barang, total - jumlahTambahan(isi.tambahan), poin, polos);
      const lebih = isi.tambahan?.filter((y) => y.jumlah !== '0') ?? [];
      return ok({
        usaha: b.nama, tempat: [b.cabang.length > 1 ? b.cabang.find((c) => c.id === x.cabang_id)?.nama : '', b.nota.alamat].filter(Boolean).join(', '), telepon: b.nota.telepon, penutup: b.nota.penutup, gaya: b.nota.gaya, hias: b.nota.hias, logo: r.logo && `data:image/jpeg;base64,${r.logo}`,
        nomor: isi.nomor, zona_waktu: (b.cabang.find((c) => c.id === x.cabang_id) ?? b.cabang[0]!).zona_waktu, waktu: t ? t.waktu : k!.dibuat ?? sekarang(), judul: t ? t.ringkas : k!.judul,
        baris, ...(potongan > 0 && { potongan: String(potongan) }), ...(lain > 0 && { lain: String(lain) }), ...(lebih.length > 0 && { tambahan: lebih }), ...(poin > 0 && { poin: String(poin) }), ...(t && { bayar: bagianBayar(t).filter((y) => y.cara !== 'nanti') }), total: String(total),
        dibayar: t ? String(total - Number(t.utang ?? (t.cara_bayar === 'nanti' ? total : 0))) : k!.dibayar,
        tahap: k && !k.dibatalkan ? jalan.map((nama) => ({ nama, lewat: alur.indexOf(nama) <= alur.indexOf(k.tahap) })) : [], tenggat: k?.tenggat ?? null, batal: !!k?.dibatalkan || t?.status === 'dikembalikan',
      });
    }
    return gagal('nota_tidak_ada', 'Notanya nggak ketemu. Minta tautan yang baru ke penjualnya, ya.');
  },
  async pratinjauJenis(bisnisId, subkategori) {
    await tunggu(200);
    const i = izin('pengaturan', false, { bisnisId });
    return pemilikAja(i) ? ok(lihatJenis(i, subkategori)) : TANPA_IZIN();
  },
  async gantiJenis(bisnisId, subkategori) {
    await tunggu(500);
    const i = izin('pengaturan', true, { bisnisId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const h = lihatJenis(i, subkategori);
    if (h.halangan) return gagal('dilarang', h.halangan);
    const sub = cariSub(subkategori)!;
    catat(i, `Ganti jenis usaha dari ${cariSub(i.bisnis.subkategori)?.nama} jadi ${sub.nama}`);
    i.r.tambahan = [...new Set([...i.r.tambahan.filter((m) => [...sub.modul_tambahan, ...sub.modul_opsional, ...peta.modul_pilihan].includes(m)), ...sub.modul_tambahan])];
    Object.assign(i.bisnis, { subkategori, pola: sub.pola });
    /* Cara yang masih cocok dibiarkan. Sisanya kembali ke saran buat jenis usaha yang baru. */
    if (i.bisnis.alur) i.bisnis.alur = rapikanAlur(subkategori, i.bisnis.alur.filter((k) => alurSub(subkategori).some((a) => a.kunci === k))) ?? alurSub(subkategori).slice(0, 1).map((a) => a.kunci);
    delete i.bisnis.alur_cabang;
    return simpan(i.s, i.bisnis);
  },
  async istirahatkanCabang(bisnisId, cabangId, istirahat) {
    await tunggu(300);
    const i = izin('cabang', true, { bisnisId, cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const c = i.bisnis.cabang.find((x) => x.id === cabangId)!;
    if (!!c.istirahat === istirahat) return ok(c);
    if (istirahat) {
      if (i.bisnis.cabang.filter((x) => !x.istirahat).length === 1) return gagal('masih_dipakai', 'Ini satu-satunya cabang yang buka.');
      if (kasirBuka(i.d)) return gagal('masih_dipakai', 'Kasirnya masih kebuka. Tutup kasirnya dulu, ya.');
      if (i.d.kerjaan.some((k) => !k.dibatalkan && k.tahap !== alurModul(i.bisnis.pola, k.modul)?.at(-1))) return gagal('masih_dipakai', 'Masih ada kerjaan yang belum beres di cabang ini.');
      if (adaBulanan(i.d)) return gagal('masih_dipakai', 'Masih ada langganan bulanan di cabang ini. Berhentiin dulu, ya.');
      if (adaBawaan(i.d)) return gagal('masih_dipakai', 'Masih ada barang cabang ini yang dibawa sales atau dititip. Beresin dulu, ya.');
      if (i.r.karyawan.some((k) => k.aktif && k.cabang === c.nama)) return gagal('masih_dipakai', 'Masih ada karyawan di cabang ini. Pindahin atau nonaktifin dulu, ya.');
    } else { const penuh = jatahPenuh(i, 'cabang'); if (penuh) return penuh; }
    c.istirahat = istirahat;
    catat(i, `${istirahat ? 'Istirahatin' : 'Buka lagi'} cabang ${c.nama}`);
    return simpan(i.s, c);
  },
  async kabarTim(bisnisId) {
    const i = izin('ringkasan', false, { bisnisId });
    if (!i) return TANPA_IZIN();
    return ok(pemilikAja(i) ? [{ id: 'percobaan', judul: 'Kamu lagi pakai versi percobaan', isi: 'Catatanmu cuma ada di perangkat ini. Kabar dari tim nanti muncul di sini.', nada: 'biasa' }] : []);
  },
  async tambahCabang(bisnisId, isi) {
    await tunggu(350);
    const i = izin('cabang', true, { bisnisId, cabangId: isi.salin });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const nama = rapi(isi.nama, 60);
    if (!nama) return isianSalah({ nama: 'Nama cabangnya belum diisi.' });
    if (i.bisnis.cabang.some((c) => c.nama.toLowerCase() === nama.toLowerCase())) return isianSalah({ nama: 'Nama cabang ini udah ada.' });
    const penuh = jatahPenuh(i, 'cabang');
    if (penuh) return penuh;
    const c = { id: idBaru(), bisnis_id: i.bisnis.id, nama, jenis: 'cabang' as const, zona_waktu: i.bisnis.cabang[0]!.zona_waktu };
    const baru = cabangKosong(i.d.bagianModal);
    if (isi.salin) {
      const id = new Map(i.d.barang.map((b) => [b.id, idBaru()]));
      baru.barang = structuredClone(i.d.barang.filter((b) => !b.arsip)).map((b) => ({ ...b, id: id.get(b.id)!, stok: b.stok === null ? null : '0', batch: undefined, kedaluwarsa: null, satuan: b.satuan.map((s) => ({ ...s, id: idBaru() })), resep: b.resep.map((r) => ({ ...r, barang_id: id.get(r.barang_id) ?? r.barang_id })), ...(b.isi_paket && { isi_paket: b.isi_paket.map((r) => ({ ...r, barang_id: id.get(r.barang_id) ?? r.barang_id })) }) }));
    }
    i.bisnis.cabang.push(c); i.r.cabang[c.id] = baru;
    catat(i, `Tambah cabang ${nama}`);
    return simpan(i.s, c);
  },
  async ubahCabang(bisnisId, cabangId, nama) {
    await tunggu(250);
    const i = izin('cabang', true, { bisnisId, cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const c = i.bisnis.cabang.find((x) => x.id === cabangId)!;
    const baru = rapi(nama, 60);
    if (!baru) return isianSalah({ nama: 'Nama cabangnya belum diisi.' });
    if (i.bisnis.cabang.some((x) => x !== c && x.nama.toLowerCase() === baru.toLowerCase())) return isianSalah({ nama: 'Nama cabang ini udah ada.' });
    i.r.karyawan.forEach((k) => { if (k.cabang === c.nama) k.cabang = baru; });
    i.r.sampah?.forEach((x) => { if (x.jenis === 'karyawan' && x.isi.cabang === c.nama) x.isi.cabang = baru; });
    catat(i, `Ganti nama cabang ${c.nama} jadi ${baru}`);
    c.nama = baru;
    return simpan(i.s, c);
  },
  async hapusCabang(bisnisId, cabangId) {
    await tunggu(300);
    const i = izin('cabang', true, { bisnisId, cabangId });
    if (!pemilikAja(i)) return TANPA_IZIN();
    const c = i.bisnis.cabang.find((x) => x.id === cabangId)!;
    if (i.bisnis.cabang.length === 1) return gagal('masih_dipakai', 'Ini cabang satu-satunya, jadi nggak bisa dihapus.');
    if (i.d.transaksi.length || i.d.kerjaan.length || i.d.pengeluaran.length || i.d.belanja.length) return gagal('ada_riwayat', 'Cabang ini udah punya catatan, jadi nggak bisa dihapus.');
    if (i.r.karyawan.some((k) => k.cabang === c.nama)) return gagal('masih_dipakai', 'Masih ada karyawan di cabang ini. Pindahin dulu, ya.');
    if (i.r.wadah?.some((x) => x.cabang_id === cabangId)) return gagal('ada_riwayat', 'Cabang ini punya catatan wadah, jadi nggak bisa dihapus.');
    i.bisnis.kelas = i.bisnis.kelas?.filter((x) => x.cabang_id !== cabangId);
    i.bisnis.cabang = i.bisnis.cabang.filter((x) => x.id !== cabangId);
    buang(i, { jenis: 'cabang', id: c.id, nama: c.nama, isi: c, data: i.d });
    delete i.r.cabang[cabangId];
    catat(i, `Hapus cabang ${c.nama}`);
    return simpan(i.s, null);
  },
  async sampah(bisnisId, jenis) {
    await tunggu();
    const mau = (j: JenisSampah) => !jenis || jenis.includes(j);
    const i = izin('karyawan', false, { bisnisId });
    const tim = i?.hak === 'kelola' && (['karyawan', 'peran', 'cabang'] as const).some(mau) ? i : null;
    const toko = (Object.keys(MODUL_SAMPAH) as (keyof typeof MODUL_SAMPAH)[]).filter(mau).flatMap((j) => { const x = izin(modulSampah(j, bisnisId), true, { bisnisId }); return x && bolehBuang(j, x) ? [{ j, x }] : []; });
    const s = tim ?? toko[0]?.x;
    if (!s) return TANPA_IZIN();
    const boleh = new Set([...(tim ? isiSampah(tim).filter((x) => !(x.jenis in MODUL_SAMPAH)) : []), ...(s.r.sampah ?? []).filter((x) => toko.some((t) => t.j === x.jenis && (x.jenis !== 'kerjaan' || t.x.peran.hak[x.isi.modul]) && (!('cabang_id' in x) || !t.x.tugas || t.x.tugas === x.cabang_id)))]);
    return ok((s.r.sampah ?? []).filter((x) => boleh.has(x)).map((x) => ({ jenis: x.jenis, id: x.id, nama: x.nama, dihapus: x.dihapus, oleh: x.oleh, ...('cabang_id' in x && { cabang: s.bisnis.cabang.find((c) => c.id === x.cabang_id)?.nama }) })));
  },
  async pulihkan(bisnisId, jenis, id) {
    await tunggu(300);
    const b = bukaBuangan(bisnisId, jenis, id);
    if ('ok' in b) return b;
    const { i, x } = b;
    const kembar = (nama: string) => gagal('nama_dipakai', `Udah ada ${jenis} lain yang namanya ${nama}. Ganti dulu nama yang itu, ya.`);
    if (x.jenis === 'karyawan') {
      if (!i.bisnis.cabang.some((c) => c.nama === x.isi.cabang)) return gagal('pulihkan_dulu', 'Cabangnya juga ada di Sampah. Pulihin cabangnya dulu, ya.');
      if (!i.r.daftarPeran.some((p) => p.id === x.isi.peran)) return gagal('pulihkan_dulu', 'Perannya juga ada di Sampah. Pulihin perannya dulu, ya.');
      /* Akses lamanya nggak boleh hidup sendiri. */
      i.r.karyawan.unshift({ ...x.isi, aktif: false });
    } else if (x.jenis === 'peran') {
      if (i.r.daftarPeran.some((p) => p.nama.toLowerCase() === x.nama.toLowerCase())) return kembar(x.nama);
      i.r.daftarPeran.push(x.isi);
    } else if (x.jenis === 'barang') {
      if (i.d.barang.some((b) => b.id !== x.id && !b.arsip && b.nama.toLowerCase() === x.nama.toLowerCase())) return kembar(x.nama);
      const lama = i.d.barang.find((b) => b.id === x.id);
      if (lama) lama.arsip = false; else i.d.barang.unshift(x.isi);
    } else if (x.jenis === 'pelanggan') i.r.pelanggan.unshift(x.isi);
    else if (x.jenis === 'pemasok') {
      if (i.r.pemasok?.some((p) => p.nama.toLowerCase() === x.nama.toLowerCase())) return kembar(x.nama);
      (i.r.pemasok ??= []).unshift(x.isi);
    } else if (x.jenis === 'rutin') (i.d.rutin ??= []).unshift(x.isi);
    else if (x.jenis === 'tahanan') (i.d.tahan ??= []).unshift(x.isi);
    else if (x.jenis === 'kelas') {
      if (kelasDi(i).some((k) => k.nama.toLowerCase() === x.nama.toLowerCase())) return kembar(x.nama);
      const tabrak = x.isi.pengajar && (i.bisnis.kelas ?? []).find((k) => k.pengajar === x.isi.pengajar && k.hari.some((h) => x.isi.hari.includes(h)) && jamBeririsan(k, x.isi));
      if (tabrak) return gagal('sudah_lewat', `${x.isi.pengajar} udah ngajar ${tabrak.nama} di jam itu.`);
      (i.bisnis.kelas ??= []).push(x.isi);
    } else if (x.jenis === 'kerjaan') {
      /* Jam, kursi, dan unitnya bisa jadi sudah dipakai orang lain selama catatannya di Sampah. */
      const kelas = x.isi.kelas_id ? kelasDi(i).find((k) => k.id === x.isi.kelas_id) : undefined;
      if (x.isi.kelas_id && !kelas) return gagal('pulihkan_dulu', 'Kelasnya udah nggak ada. Pulihin kelasnya dulu, ya.');
      if (kelas && pesertaKelas(i.d.kerjaan, kelas.id).length >= kelas.kapasitas) return gagal('penuh', `${kelas.nama} udah penuh.`);
      const kembaran = x.isi.tahap !== alurModul(i.bisnis.pola, x.isi.modul)?.at(-1) && sudahDicatat(i, x.isi.rincian, x.isi.asal_harga, x.id);
      const tabrak = (kembaran && Object.values(kembaran.galat.isian)[0]) || Object.values(bentrok(i, x.isi.modul, x.isi, x.id))[0];
      if (tabrak) return gagal('sudah_lewat', tabrak);
      i.d.kerjaan.unshift(x.isi);
    }
    else {
      if (i.bisnis.cabang.some((c) => c.nama.toLowerCase() === x.nama.toLowerCase())) return kembar(x.nama);
      i.bisnis.cabang.push({ ...x.isi, istirahat: true });
      i.r.cabang[x.id] = x.data;
    }
    i.r.sampah = i.r.sampah!.filter((y) => y !== x);
    catat(i, `Pulihkan ${jenis} ${x.nama} dari Sampah`);
    return simpan(i.s, null);
  },
  async hapusPermanen(bisnisId, jenis, id) {
    await tunggu(300);
    const b = bukaBuangan(bisnisId, jenis, id);
    if ('ok' in b) return b;
    const { i, x } = b;
    if (x.jenis in MODUL_SAMPAH && !pemilikAja(i)) return TANPA_IZIN();
    if (i.r.sampah!.some((y) => y.jenis === 'karyawan' && ((x.jenis === 'peran' && y.isi.peran === x.id) || (x.jenis === 'cabang' && y.isi.cabang === x.nama)))) return gagal('masih_dipakai', `Masih ada karyawan di Sampah yang pakai ${jenis} ini. Pulihin atau hapus permanen orangnya dulu.`);
    i.r.sampah = i.r.sampah!.filter((y) => y !== x);
    if (i.r.dokumen) i.r.dokumen = i.r.dokumen.filter((d) => d.kerjaan_id !== x.id);
    catat(i, `Hapus permanen ${jenis} ${x.nama}`);
    return simpan(i.s, null);
  },
  async notifikasi(bisnisId, pilihan) {
    const n = notifKu(bisnisId);
    if (!n) return TANPA_IZIN();
    return ok({ isi: pilihan?.belum ? n.isi.filter((x) => !x.dibaca) : n.isi, belum: n.isi.filter((x) => !x.dibaca).length, lanjut: null });
  },
  async notifBelum(bisnisId) { const n = notifKu(bisnisId); return n ? ok(belumKu(bisnisId, n.isi)) : TANPA_IZIN(); },
  async bacaNotif(bisnisId, { id, sampai, menu }) {
    const n = notifKu(bisnisId);
    if (!n) return TANPA_IZIN();
    notifikasiContoh.tandai(n.isi.filter((x) => id?.includes(x.id) || (sampai && x.waktu <= sampai) || (menu && x.buka?.modul === menu)).map((x) => x.id));
    return ok(belumKu(bisnisId, notifKu(bisnisId)!.isi));
  },
  async hapusNotif(bisnisId, { id, dibaca }) {
    const n = notifKu(bisnisId);
    if (!n) return TANPA_IZIN();
    notifikasiContoh.hapus(n.isi.filter((x) => id?.includes(x.id) || (dibaca && x.dibaca)).map((x) => x.id));
    return ok(belumKu(bisnisId, notifKu(bisnisId)!.isi));
  },
  async aturanNotif(bisnisId) {
    const n = notifKu(bisnisId);
    if (!n) return TANPA_IZIN();
    const mati = notifikasiContoh.mati(n.siapa);
    return ok({ isi: notifikasiContoh.jenis(n.lihat).map((j) => ({ kunci: j.kunci, nama: j.nama, nyala: !mati.includes(j.kunci) })), perangkat_ini: false, kiriman: false, biaya_besar: n.lihat.peran === PEMILIK ? notifikasiContoh.batas() : null });
  },
  async aturNotif(bisnisId, isi) {
    const n = notifKu(bisnisId);
    if (!n || (isi.biaya_besar !== undefined && n.lihat.peran !== PEMILIK)) return TANPA_IZIN();
    if (isi.biaya_besar !== undefined && !/^[1-9]\d{0,11}$/.test(isi.biaya_besar)) return isianSalah({ biaya_besar: 'Isi angkanya dulu, ya.' });
    notifikasiContoh.atur(n.siapa, isi.mati, isi.biaya_besar);
    return layananContoh.aturanNotif(bisnisId);
  },
  async daftarkanPerangkat() { return ok(null); },
  async cabutPerangkat() { return ok(null); },
  async cariNotif() { return gagal('tidak_ada', 'Notifikasinya udah nggak ada.'); },
  async hpMasuk() { return ok([]); },
  async keluarkanHp() { return ok(null); },
  async bacaTutup() {
    const s = baca(), r = s.aktif ? s.ruang[s.aktif] : undefined;
    if (!r) return gagal('belum_masuk', 'Masuk dulu, ya.');
    if (s.peran !== PEMILIK) return ok([]);
    const b = r.sesi.bisnis[0]!;
    return ok([{ id: b.id, nama: b.nama, hapus_pada: r.tutup ?? null, kasir_buka: Object.values(r.cabang).filter(kasirBuka).length, ada_uang: false, bayar_sampai: r.sesi.langganan.berakhir }]);
  },
  async tutupAkun({ usaha_id, nama, kata_sandi }) {
    await tunggu(500);
    const s = baca(), r = s.aktif ? s.ruang[s.aktif] : undefined;
    if (!r) return gagal('belum_masuk', 'Masuk dulu, ya.');
    if (!usaha_id) {
      if (s.peran === PEMILIK) return gagal('punya_usaha', 'Kamu masih punya usaha di sini. Tutup usahanya dulu, nanti akunmu ikut ditutup.');
      if (kata_sandi.length < 8) return isianSalah({ kata_sandi: 'Kata sandinya nggak cocok.' });
      s.aktif = null;
      return simpan(s, null);
    }
    if (s.peran !== PEMILIK) return gagal('tidak_diizinkan', 'Cuma pemilik yang bisa nutup usaha ini.');
    if (r.tutup) return ok(null);
    const rata = (x: string) => x.trim().split(/\s+/).join(' ').toLowerCase(), b = r.sesi.bisnis[0]!;
    if (rata(nama) !== rata(b.nama)) return isianSalah({ nama: `Namanya belum sama. Tulis persis: ${b.nama}` });
    if (Object.values(r.cabang).some(kasirBuka)) return gagal('kasir_buka', 'Kasirnya masih ada yang buka. Tutup dulu, ya.');
    if (kata_sandi.length < 8) return isianSalah({ kata_sandi: 'Kata sandinya nggak cocok.' });
    r.tutup = new Date(Date.now() + 30 * 86400000).toISOString();
    return simpan(s, null);
  },
  async batalTutup() {
    const s = baca(), r = s.aktif ? s.ruang[s.aktif] : undefined;
    if (!r || s.peran !== PEMILIK) return gagal('tidak_diizinkan', 'Cuma pemilik yang bisa nutup usaha ini.');
    r.tutup = null;
    return simpan(s, null);
  },
  async izinPutus(cabangId) {
    const i = izin('kasir', true, { cabangId });
    if (!i) return TANPA_IZIN();
    const s = i.d.shift;
    return s && !s.ditutup ? ok({ id: idBaru(), kunci: idBaru(), shift_id: s.id, terbit: sekarang(), habis: new Date(Date.now() + 8 * 3600000).toISOString(), maks_nota: 100, maks_total: '5000000' }) : gagal('shift_tutup', 'Kasirnya belum dibuka.');
  },
  async kirimPutus(cabangId, { isi }) {
    const s = await layananContoh.sesi();
    if (!s.ok) return s;
    const jadi: HasilPutus[] = [];
    for (const n of isi) {
      const h = await layananContoh.jual(cabangId, { isi: n.baris.map((x) => ({ barang_id: x.barang_id, satuan_id: x.satuan_id, jumlah: x.jumlah })), cara_bayar: 'tunai', diterima: n.diterima, tagih: n.total, id_kirim: n.id, putus: { waktu: n.waktu, oleh: s.data.pengguna.nama } });
      jadi.push({ id: n.id, status: h.ok ? 'masuk' : 'bentrok', nomor: h.ok ? h.data.nomor : null, kode: h.ok ? null : h.galat.kode, pesan: h.ok ? null : h.galat.pesan });
    }
    return ok(jadi);
  },
};
function notifKu(bisnisId: string) {
  const i = izin('ringkasan', false, { bisnisId });
  if (!i) return null;
  const aktif = new Set<string>(aktifDi(i.r));
  const lihat: LihatNotif = { peran: i.peran.id, papan: cariPola(i.bisnis.pola).papan ?? null, hak: (m) => (aktif.has(m) ? i.peran.hak[m] ?? null : null) };
  const siapa = `${bisnisId}|${i.peran.id}`, mati = notifikasiContoh.mati(siapa);
  return { siapa, lihat, isi: notifikasiContoh.daftar(siapa, i.bisnis.cabang.find((c) => !i.tugas || c.id === i.tugas)?.nama ?? i.bisnis.nama, lihat).filter((x) => !mati.includes(x.jenis)) };
}
function belumKu(bisnisId: string, isi: Notifikasi[]): BelumNotif {
  const belum = isi.filter((x) => !x.dibaca), i = izin('ringkasan', false, { bisnisId })!, menu: Record<string, number> = {};
  for (const x of belum) if (x.buka) menu[x.buka.modul] = (menu[x.buka.modul] ?? 0) + 1;
  const urus = ['buat', 'kelola'].includes(i.peran.hak.toko_online ?? '') && aktifDi(i.r).has('toko_online'), t = urus ? i.r.toko : undefined;
  const toko = { pesanan: t?.pesanan.filter((p) => p.status === 'pending').length ?? 0, chat: t?.chat.filter((c) => c.belum && !c.blokir).length ?? 0, proses: t?.pesanan.filter((p) => { const k = p.status === 'accepted' && i.d.kerjaan.find((x) => x.id === p.order_id); return k && !k.dibatalkan && k.tahap === tahapKerja(i.bisnis.pola, k)[0]; }).length ?? 0, cek: t?.pesanan.filter((p) => { const k = p.status === 'accepted' && i.d.kerjaan.find((x) => x.id === p.order_id); return k && !k.dibatalkan && k.tahap === 'Diterima' && k.status_bayar !== 'lunas'; }).length ?? 0 };
  if (toko.proses > (menu.pesanan ?? 0)) menu.pesanan = toko.proses;
  delete menu.toko_online;
  if (toko.pesanan + toko.chat + toko.cek) menu.toko_online = toko.pesanan + toko.chat + toko.cek;
  return { jumlah: belum.length, menu, toko };
}
let emailBaru = '';
type Isi<T> = T extends unknown ? Omit<T, 'dihapus' | 'oleh'> : never;
const keluarkan = (i: Izin, jenis: JenisSampah, id: string) => { i.r.sampah = i.r.sampah?.filter((x) => x.jenis !== jenis || x.id !== id); };
/** Barang toko di Sampah ikut izin orang yang boleh menghapusnya. */
const MODUL_SAMPAH = { barang: 'katalog', pelanggan: 'pelanggan', pemasok: 'pembelian', rutin: 'pengeluaran', tahanan: 'kasir', kelas: 'jadwal', kerjaan: '' } as const;
/** Kerjaan ikut izin papannya sendiri. */
function modulSampah(jenis: keyof typeof MODUL_SAMPAH, bisnisId: string, id?: string): string {
  if (jenis !== 'kerjaan') return MODUL_SAMPAH[jenis];
  const s = baca();
  const r = s.aktif ? s.ruang[s.aktif] : undefined;
  const x = r?.sampah?.find((y) => y.jenis === 'kerjaan' && y.id === id);
  return x?.jenis === 'kerjaan' ? x.isi.modul : cariPola(r?.sesi.bisnis.find((b) => b.id === bisnisId)?.pola ?? 'retail').papan ?? 'pesanan';
}
const bolehBuang = (jenis: string, i: Izin) => (jenis === 'kelas' ? i.hak === 'kelola' : jenis !== 'kerjaan' || i.hak !== 'sendiri');
const buang = (i: Izin, x: Isi<Buangan>) => { i.r.sampah = [{ ...structuredClone(x), dihapus: sekarang(), oleh: pelaku(i) } as Buangan, ...(i.r.sampah ?? [])]; };
/** Peran dan cabang cuma urusan pemilik. Karyawan ikut aturan "nggak boleh ngatur yang aksesnya melebihi miliknya". */
const isiSampah = (i: Izin) => (i.r.sampah ?? []).filter((x) => {
  if (i.peran.id === PEMILIK) return true;
  const peran = x.jenis === 'karyawan' && i.r.daftarPeran.find((p) => p.id === x.isi.peran);
  return peran && bolehMemberi(i.peran, peran);
});
function bukaBuangan(bisnisId: string, jenis: Buangan['jenis'], id: string): { i: Izin; x: Buangan } | Gagal {
  if (jenis in MODUL_SAMPAH) {
    const modul = modulSampah(jenis as keyof typeof MODUL_SAMPAH, bisnisId, id);
    const awal = izin(modul, true, { bisnisId });
    const x = awal?.r.sampah?.find((y) => y.jenis === jenis && y.id === id);
    if (!awal || !bolehBuang(jenis, awal)) return TANPA_IZIN();
    if (!x) return TIDAK_ADA();
    if (!('cabang_id' in x)) return { i: awal, x };
    if (!awal.bisnis.cabang.some((c) => c.id === x.cabang_id)) return gagal('pulihkan_dulu', 'Cabangnya juga ada di Sampah. Pulihin cabangnya dulu, ya.');
    const i = izin(modul, true, { bisnisId, cabangId: x.cabang_id });
    const isi = i?.r.sampah?.find((y) => y.jenis === jenis && y.id === id);
    return i && isi ? { i, x: isi } : TANPA_IZIN();
  }
  const i = izin('karyawan', true, { bisnisId });
  if (!i || i.hak !== 'kelola') return TANPA_IZIN();
  const x = isiSampah(i).find((y) => y.jenis === jenis && y.id === id);
  return x ? { i, x } : TIDAK_ADA();
}
function lihatJenis(i: Izin, tujuan: string): PratinjauJenis {
  const [lama, baru] = [cariSub(i.bisnis.subkategori)!, cariSub(tujuan)];
  const kosong: PratinjauJenis = { masuk: [], hilang: [], berhenti: [], halangan: null, bantuan: false };
  if (!baru || tujuan === i.bisnis.subkategori) return { ...kosong, halangan: 'Pilih jenis usaha yang lain.' };
  const menu = (m: Iterable<string>) => [...m].filter((k) => cariModul(k)?.halaman);
  const kini = new Set(menu(aktifDi(i.r)));
  const nanti = new Set(menu(modulAktif({ pola: baru.pola, modul_tambahan: [] }, [...i.r.tambahan.filter((m) => [...baru.modul_tambahan, ...baru.modul_opsional, ...peta.modul_pilihan].includes(m)), ...baru.modul_tambahan])));
  const nama = (k: string) => cariModul(k)!.nama;
  const katalog = katalogTambahan();
  if (caraJalan(i.r).length) return { ...kosong, halangan: 'Masih ada langganan yang jalan, atau barang yang dibawa atau dititip. Beresin dulu, ya.' };
  const isi = { ...kosong, masuk: [...nanti].filter((k) => !kini.has(k)).map(nama), hilang: [...kini].filter((k) => !nanti.has(k)).map(nama), berhenti: (i.r.tambahanku?.punya ?? []).filter((p) => masihJalan(p)).map((p) => katalog.find((t) => t.kunci === p.kunci)!).filter((t) => t && !cocokBuat(t, baru)).map((t) => t.nama) };
  if (baru.pola === lama.pola) return isi;
  const terbuka = kerjaTerbuka(i);
  if (terbuka) return { ...isi, halangan: `Masih ada ${terbuka} kerjaan yang belum beres. Selesaiin atau batalin dulu, ya.` };
  /* Catatan lama mengikuti urutan kerja yang lama, jadi pindahnya perlu dibantu supaya riwayatnya tetap kebaca. */
  if (Object.values(i.r.cabang).some((d) => d.kerjaan.length)) return { ...isi, halangan: 'Riwayat pesananmu masih pakai cara kerja yang sekarang. Biar aman, pindahnya dibantu tim kami.', bantuan: true };
  return isi;
}
/** Areanya selalu dari pengaturan meja, bukan dari layar. */
function denganArea(b: Bisnis, cabangId: string, rincian: Record<string, string>): Record<string, string> {
  const { [AREA_MEJA]: _, ...sisa } = rincian;
  const area = areaDari(areaCabang(b, cabangId), nomorDari(sisa.meja ?? ''));
  return area ? { ...sisa, [AREA_MEJA]: area } : sisa;
}
function kerjaDapur(b: Bisnis, cabangId: string, nomor: string, t: Pick<Transaksi, 'ringkas' | 'total' | 'baris' | 'rincian'>, dibayar: number): Kerjaan {
  return { id: idBaru(), cabang_id: cabangId, modul: 'dapur', nomor, judul: t.ringkas, pelanggan: t.rincian.meja ?? 'Bungkus', tahap: cariPola('fnb').alur[1]!, mulai: null, tenggat: null, petugas: null, barang: structuredClone(t.baris), rincian: denganArea(b, cabangId, t.rincian), total: t.total, dibuat: sekarang(), dibayar: String(dibayar), status_bayar: statusBayar(dibayar, Number(t.total)), stok_keluar: false, stok_masuk: false, dibatalkan: null };
}
const bolehAturHarga = (i: Izin) => i.peran.id === PEMILIK || i.peran.khusus.includes('harga');
function periksaPelanggan(i: Izin, isi: Pick<Pelanggan, 'nama' | 'nomor_wa'> & Partial<Pick<Pelanggan, 'batas' | 'kelompok' | 'alamat' | 'catatan'>>): Pick<Pelanggan, 'nama' | 'nomor_wa' | 'batas'> & Partial<Pelanggan> | Gagal {
  const wa = isi.nomor_wa ? rapikanWa(isi.nomor_wa) : null;
  const isian: Record<string, string> = {};
  if (!isi.nama.trim()) isian.nama = 'Namanya belum diisi.';
  if (isi.nomor_wa && !wa) isian.nomor_wa = 'Nomornya belum benar.';
  if (isi.batas && !angkaBenar(isi.batas)) isian.batas = 'Isi pakai angka.';
  if (isi.kelompok && !i.bisnis.kelompok_harga?.some((k) => k.id === isi.kelompok && !k.asal)) isian.kelompok = 'Pilih dari daftar kelompok harga.';
  return adaSalah(isian) ? isianSalah(isian) : { nama: rapi(isi.nama, 80), nomor_wa: wa, batas: isi.batas && Number(isi.batas) > 0 ? isi.batas : null, ...(isi.kelompok !== undefined && { kelompok: isi.kelompok || null }), ...(isi.alamat !== undefined && { alamat: rapi(isi.alamat, 200) }), ...(isi.catatan !== undefined && { catatan: rapi(isi.catatan, 200) }) };
}
function periksaOrang(isi: { nama: string; nomor_wa: string }) {
  const isian: Record<string, string> = {};
  if (!isi.nama.trim()) isian.nama = 'Namanya belum diisi.';
  if (!rapikanWa(isi.nomor_wa)) isian.nomor_wa = 'Nomornya belum benar.';
  return isian;
}
/** Tidak boleh mengatur orang yang aksesnya melebihi akses sendiri. */
function aturOrang(bisnisId: string, id: string, cabangId?: string): { i: Izin; k: Karyawan } | Gagal {
  const i = izin('karyawan', true, { bisnisId, cabangId });
  const k = i?.r.karyawan.find((x) => x.id === id);
  const peran = k && i?.r.daftarPeran.find((p) => p.id === k.peran);
  if (!i || !k || (peran && !bolehMemberi(i.peran, peran))) return TANPA_IZIN();
  return { i, k };
}

/* Alat uji coba. Dihapus sebelum rilis, lihat docs/project/SEBELUM_RILIS.md. */
export const KODE_CONTOH = '123456';
/** Nomornya sengaja kosong, supaya percobaan nggak pernah ngirim pesan ke orang beneran. */
const PESAN_WA = { nomor: '', pesan: 'Minta kode BantuUMKM: CONTOH23', menit: 10 };
export const contoh = {
  usaha: DAFTAR_CONTOH,
  buka: bukaContoh,
  /** Usaha kosong dari jenis apa pun, tanpa mendaftar. Yang sudah pernah dibuka dilanjutkan, bukan dibuat lagi. false berarti browser menolak menyimpan atau jenisnya tidak ada. */
  bukaJenis(kunci: string): boolean {
    const sub = cariSub(kunci);
    if (!sub) return false;
    const s = baca();
    const wa = `+628120000${String(semuaSub.findIndex((x) => x.kunci === kunci)).padStart(4, '0')}`;
    let r = Object.values(s.ruang).find((x) => !x.contoh && x.sesi.pengguna.nomor_wa === wa && x.sesi.bisnis[0]!.subkategori === kunci);
    if (!r) {
      const b = susunBisnis(0, `Contoh ${sub.nama}`, kunci, [`Contoh ${sub.nama}`]);
      r = ruangBaru('Pemilik Contoh', wa, null, b, [...sub.modul_tambahan]);
      s.ruang[b.id] = r;
    }
    s.aktif = r.sesi.bisnis[0]!.id; s.peran = PEMILIK; delete s.orang;
    return tulis(s);
  },
  aturJeda(kali: number) { kaliTunggu = kali; },
  /** Kunci usaha contoh yang sedang dibuka, atau null kalau ini usaha hasil daftar sendiri. */
  dibuka: () => { const s = baca(); return (s.aktif && s.ruang[s.aktif]?.contoh) || null; },
  ulangi: ulangiContoh,
  hapusSemua,
  daftarPeran: () => { const s = baca(); return (s.aktif && s.ruang[s.aktif]?.daftarPeran) || peranAwal(); },
  gantiPeran(peran: string) { const s = baca(); s.peran = peran; delete s.orang; tulis(s); },
  /** Pura-pura jadi penyedia bayar yang ngirim kabar. Di versi jadi, ini datang ke server dan tanda tangannya dicek dulu. */
  kabarBayar(bisnisId: string, id: string, status: 'settlement' | 'expire' | 'deny' | 'refund' | 'pending' | 'cancel', cara = 'qris', nominal?: string): Pembayaran | null {
    const s = baca(); const r = Object.values(s.ruang).find((x) => x.sesi.bisnis.some((b) => b.id === bisnisId));
    const b = r && terimaKabar(s, r, id, { transaction_status: status, gross_amount: nominal ?? r.pembayaran?.find((x) => x.id === id)?.total ?? '0', payment_type: cara });
    return b && tulis(s) ? b : null;
  },
  /** Pura-pura tim BantuUMKM ngasih tawaran, terus nyiapin modulnya. Di versi jadi, ini datang dari admin. */
  majukanKhusus(bisnisId: string, tiketId: string): Bantuan | null {
    const s = baca(); const r = Object.values(s.ruang).find((x) => x.sesi.bisnis.some((b) => b.id === bisnisId));
    const t = r?.bantuan?.find((x) => x.id === tiketId && x.kelompok === 'Modul khusus');
    if (!r || !t) return null;
    const bilang = (isi: string) => t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'tim', oleh: 'Contoh', isi });
    if (!t.tawaran || t.tawaran.status === 'ditolak') {
      const b = r.sesi.bisnis[0]!;
      t.tawaran = { ...KHUSUS_KOSONG, alur: 'Pelanggan datang, dicatat, dikerjain, terus dibayar.', tidak_termasuk: ['Alat atau barang apa pun'], tanggal_jadi: new Date(Date.now() + 21 * HARI).toLocaleDateString('sv'), berlaku: new Date(Date.now() + PENGATURAN.khusus.tawarHari * HARI).toISOString(), min_bulan: PENGATURAN.khusus.minBulan, nama: t.judul, isi: ['Alur sesuai ceritamu', 'Ikut kehitung di kas dan laporan'], sewa: String(PENGATURAN.khusus.dari), cabang: Math.max(1, b.cabang.filter((c) => !c.istirahat).length), karyawan: Math.max(3, r.karyawan.filter((k) => k.aktif).length), status: 'ditawarkan' };
      t.status = 'tunggu'; bilang('Udah kami pelajari. Ini tawarannya, cek dulu ya.');
    } else if (t.tawaran.status === 'dibuat') { Object.assign(t.tawaran, { status: 'dicoba', jadi: t.tawaran.isi.map((_, n) => n), kabar: 'Semuanya udah jadi, tinggal kamu coba.', kabar_pada: sekarang(), dicoba_sampai: new Date(Date.now() + PENGATURAN.khusus.cobaHari * HARI).toISOString() }); t.status = 'tunggu'; bilang('Modulnya udah bisa dicoba. Kabarin kalau udah pas, ya.'); } else return null;
    return tulis(s) ? t : null;
  },
  /** Pura-pura tim BantuUMKM ngambil jadwalnya, terus ngejalanin sesinya. Di versi jadi, ini datang dari admin. */
  majukanSesi(bisnisId: string, tiketId: string): Bantuan | null {
    const s = baca(); const r = Object.values(s.ruang).find((x) => x.sesi.bisnis.some((b) => b.id === bisnisId));
    const t = r?.bantuan?.find((x) => x.id === tiketId), x = sesiKini(t?.sesi);
    if (!t?.sesi || !x || (x.status !== 'nunggu' && x.status !== 'terjadwal')) return null;
    const semua: AturSesi[] = x.status === 'nunggu' ? [{ apa: 'ambil', waktu: [x.pilihan[0]!], versi: 0 }] : [{ apa: 'mulai', versi: 0 }, { apa: 'beres', beres: LANGKAH_ATUR.map((l) => l.kunci), versi: 0 }];
    for (const isi of semua) {
      const n = t.sesi.findIndex((y) => y.id === x.id), h = langkahTim(t.sesi[n]!, isi, 'Contoh', isi.apa === 'mulai' ? +new Date(x.mulai!) : Date.now());
      if (!('sesi' in h)) return null;
      t.sesi[n] = h.sesi; t.status = h.tiket ?? t.status;
      if (h.teks) t.pesan.push({ id: idBaru(), waktu: sekarang(), dari: 'tim', oleh: 'Contoh', isi: h.teks });
    }
    return tulis(s) ? t : null;
  },
  /** Pura-pura tim BantuUMKM ngecek uang balik atau pencairan, terus ngirim. Di versi jadi, ini datang dari admin. */
  majukanBalik(bisnisId: string, id: string, tolak = false): UangBalikKu | null {
    const s = baca(); const r = Object.values(s.ruang).find((x) => x.sesi.bisnis.some((b) => b.id === bisnisId));
    const u = r?.balik, b = u?.daftar.find((x) => x.id === id), c = u?.cair.find((x) => x.id === id), p = r?.pembayaran?.find((x) => x.id === b?.pembayaran);
    if (c && u) {
      if (c.status === 'diminta') c.status = tolak ? 'ditolak' : 'disetujui'; else if (c.status === 'disetujui') Object.assign(c, { status: 'dikirim', dikirim: sekarang(), cara: `Transfer ${c.bank}`, bukti: 'CONTOH-CAIR' }); else return null;
      if (c.status === 'ditolak') geserSaldo(u, 'balik', Number(c.jumlah), 'Pencairannya nggak disetujui');
    } else if (b && u && p) {
      if (b.status === 'diajukan') b.status = 'dicek';
      else if (b.status === 'dicek' && tolak) Object.assign(b, { status: 'ditolak', jawaban: 'Udah lewat batas harinya.', bisa_ulang: !b.catatan_ulang });
      else if (b.status === 'dicek') { b.status = 'disetujui'; b.jumlah = p.total; p.balik = [{ jumlah: p.total, status: 'proses', cara: '', bukti: '', dibuat: sekarang(), dikirim: null }]; }
      else if (b.status === 'disetujui' && (b.tujuan === 'saldo' || rekeningSiap(u.rekening))) {
        const kirim = b.tujuan === 'saldo' ? { cara: 'Saldo', bukti: b.nomor } : { cara: `Transfer ${u.rekening!.bank}`, bukti: 'CONTOH-BALIK' };
        Object.assign(b, { status: 'dikirim', dikirim: sekarang(), ...kirim }); p.status = 'dikembalikan'; Object.assign(p.balik![0]!, { status: 'dikirim', dikirim: sekarang(), ...kirim });
        if (b.tujuan === 'saldo') geserSaldo(u, 'masuk', Number(b.jumlah), b.nomor);
      } else return null;
      b.versi += 1;
    } else return null;
    return tulis(s) ? u! : null;
  },
  /** Pura-pura tim BantuUMKM udah ngerjain langkah berikutnya. Di versi jadi, ini datang dari admin. */
  majukanAlat(bisnisId: string, id: string): PesananAlat | null {
    const s = baca(); const p = Object.values(s.ruang).find((r) => r.sesi.bisnis.some((b) => b.id === bisnisId))?.pesananAlat?.find((x) => x.id === id);
    if (p?.status === 'menunggu' && p.total) return null;
    const maju: Partial<Record<PesananAlat['status'], PesananAlat['status']>> = { diminta: 'menunggu', menunggu: 'dibayar', dibayar: 'dibeli', dibeli: 'disiapkan', disiapkan: 'dikirim' };
    const lanjut = p && maju[p.status];
    if (!p || !lanjut) return null;
    p.status = lanjut; p.riwayat.push({ waktu: sekarang(), status: lanjut });
    const hari = (n: number) => new Date(Date.now() + n * HARI).toLocaleDateString('sv');
    if (lanjut === 'dibeli') Object.assign(p, { datang: hari(3), perkiraan: hari(7) });
    if (lanjut === 'disiapkan') p.uji = Object.keys(p.isi).flatMap((k) => (ISI_ALAT[k]?.uji ?? []).map((teks, n) => ({ alat: k, teks, beres: n === 0 })));
    if (lanjut === 'dikirim') { p.uji.forEach((x) => { x.beres = true; }); Object.assign(p, { kurir: 'Kurir contoh', resi: 'CONTOH-0001' }); }
    return tulis(s) ? p : null;
  },
};
