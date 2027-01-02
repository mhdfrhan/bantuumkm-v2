import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import * as percobaan from '@bantu/data/layanan-contoh';
import { buatPusat } from '@bantu/data/pendengar';
import { ALAMAT } from '@bantu/data/pengaturan';
import { BATAS_JAM, buatPutus, hitungPutus, keTransaksi, kurangiStok, pakaiStok, sebabNggakBisa, stokKurang, type AntreNota, type HasilSimpan, type Kotak, type SiapaPutus } from '@bantu/data/putus';
import { batasTunggu } from '@bantu/data/sesi-hp';
import type { Barang, Bisnis, Hasil, KirimJual, Layanan, ModulEfektif, Sesi, Shift, Transaksi } from '@bantu/data/tipe';
import type { PrinterHp } from './alat-hp';
import { bukaKotak } from './kotak';
import { kotakContoh } from './kotak-contoh';
import { buatSimpanan } from './simpan';
import { contoh, DARI_SERVER, hp, inti, simulasi } from './sumber';

export { BATAS_JAM, contoh, DARI_SERVER, keTransaksi, stokKurang, type AntreNota };

/** Pengaturan perangkat ini saja. Kunci otomatis mati dari awal supaya kasir yang ditinggal sebentar tetap bisa langsung melayani. */
export const perangkat = buatSimpanan<{ printer: '58' | '80' | null; kunciSetelah: number; /** Alamat printer Bluetooth. */ alamat?: PrinterHp | null; /** Nota yang barusan dibayar langsung dicetak. */ otomatis?: boolean; /** HP ini dipakai sebagai perangkat yang mana di tiap cabang. */ sebagai?: Record<string, string> }>('perangkat', { printer: null, kunciSetelah: 0 });

const galat = (pesan: string, kode = 'tanpa_internet'): Hasil<never> => ({ ok: false, galat: { kode, pesan, request_id: '', isian: {} } });
const BUTUH = 'Bagian ini butuh internet. Sambungin dulu, ya.';

/* Server atau data contoh. Data contoh bisa pura-pura putus, jadi jalur di bawahnya sama persis. */
const asal: Layanan = inti ? inti.layanan : new Proxy(percobaan.layananContoh, { get: (a, k: keyof Layanan) => (simulasi.baca().putus ? async () => galat('Koneksinya lagi bermasalah.', 'jaringan') : a[k]) }) as Layanan;
const mesin = buatPutus({ kirim: asal });

/* Keadaan sambungan dan antrean. Isi aslinya di database terkunci, ini cuma buat ditampilkan. */
type Keadaan = { putus: boolean; sejak: string | null; isi: AntreNota[]; hasil: HasilSimpan[]; /** Kenapa jualan tanpa internetnya belum siap. Null berarti siap. */ halangan: string | null; /** Kenapa antreannya nggak bisa dikirim, misalnya masa paketnya habis. */ macet: string | null };
let keadaan: Keadaan = { putus: false, sejak: null, isi: [], hasil: [], halangan: null, macet: null };
const pendengar = new Set<() => void>();
const atur = (baru: Partial<Keadaan>) => { keadaan = { ...keadaan, ...baru }; pendengar.forEach((f) => f()); };
const pantau = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
export const antrean = { baca: () => keadaan, usePakai: () => useSyncExternalStore(pantau, antrean.baca, antrean.baca) };

/* Tempat yang lagi dibuka */
type Tempat = SiapaPutus & { cabangnya: string[]; perangkat: { id: string; nama: string }[]; kasir: boolean; bertingkat: boolean; biaya?: Bisnis['biaya'] };
let tempat: Tempat | null = null;
const kotak = new Map<string, Kotak>();
/** Dibaca waktu aplikasinya baru dibuka dan internetnya mati, sebelum tahu usahanya yang mana. */
const terakhir = buatSimpanan<{ user: string; cabang: string }>('tempat', { user: '', cabang: '' });
async function ambilKotak(cabang: string): Promise<Kotak | null> {
  const ada = kotak.get(cabang);
  if (ada) return ada;
  const k = DARI_SERVER ? await bukaKotak(cabang) : kotakContoh(cabang);
  if (k) kotak.set(cabang, k);
  return k;
}
const siapaKini = () => tempat?.user ?? (hp ? hp.keadaan().aktif?.user : terakhir.baca().user) ?? '';
function segarkanKeadaan(macet = keadaan.macet) {
  if (!tempat) { atur({ isi: [], hasil: [], halangan: null, macet: null }); return; }
  const t = tempat, k = kotak.get(t.cabang) ?? null;
  const semua = t.cabangnya.flatMap((c) => { const x = kotak.get(c); return x ? [x] : []; });
  const isi = semua.flatMap((x) => mesin.nota(x));
  atur({ isi, hasil: semua.flatMap((x) => mesin.hasil(x, t.user)), halangan: mesin.halangan(k, t.user), macet: isi.length ? macet : null });
}
/** Dipanggil PenyediaRuang tiap usaha, cabang, atau orangnya berganti. */
export async function pakaiTempat({ sesi, modul }: { sesi: Sesi; modul: ModulEfektif[] }, b: Bisnis, cabang: string, siapa: { user: string; nama: string }, kasir: boolean) {
  const bertingkat = modul.some((m) => m.kunci === 'harga_bertingkat');
  const t: Tempat = { ...siapa, bisnis: b.id, cabang, cabangnya: b.cabang.map((c) => c.id), perangkat: b.cabang.find((c) => c.id === cabang)?.perangkat ?? [], kasir, bertingkat, biaya: b.biaya };
  tempat = t;
  terakhir.ubah(() => ({ user: siapa.user, cabang }));
  void hp?.kenali({ cabang });
  const k = await ambilKotak(cabang);
  if (tempat !== t) return;
  /* Waktu pertama masuk, tempat simpannya belum ada. Dicatat di sini supaya bisa dibuka lagi tanpa internet. */
  try { if (k && !keadaan.putus) { mesin.simpanSalinan(k, kunciSalin('sesi', []), sesi); mesin.simpanSalinan(k, kunciSalin('modul', [b.id, null]), modul); } } catch { /* Memorinya penuh. Yang lagi dibuka tetap jalan. */ }
  segarkanKeadaan();
  await rawat();
}
export function lepasTempat() { tempat = null; segarkanKeadaan(); inti?.kosongkan(); }

/* Sambungan */
/** Server dan databasenya dua-duanya harus hidup. */
async function hidup(): Promise<boolean> {
  if (!DARI_SERVER) return !simulasi.baca().putus;
  try { return (await fetch(`${ALAMAT.api}/readyz`, { method: 'GET', cache: 'no-store', credentials: 'omit', signal: batasTunggu(4000) })).status === 204; } catch { return false; }
}
let cekJalan: Promise<boolean> | null = null;
let jeda: ReturnType<typeof setTimeout> | undefined;
let gagalKe = 0;
/** Mengecek sekarang juga, lalu mengulang sendiri dengan jeda yang makin panjang dan diacak. */
export function cekSambungan(): Promise<boolean> {
  return (cekJalan ??= hidup().then((ya) => {
    clearTimeout(jeda);
    if (ya) { gagalKe = 0; if (keadaan.putus) { atur({ putus: false, sejak: null }); void rawat(); } }
    else {
      gagalKe += 1;
      if (!keadaan.putus) atur({ putus: true, sejak: new Date().toISOString() });
      jeda = setTimeout(() => void cekSambungan(), Math.min(3000 * 2 ** Math.min(gagalKe - 1, 5), 60000) * (0.7 + Math.random() * 0.6));
    }
    return ya;
  }).finally(() => { cekJalan = null; }));
}
/** Menunggu sampai servernya kejawab lagi, buat yang tadi gagal karena internet. Berhenti sendiri begitu `masih` bilang nggak perlu. */
export async function tungguSambungan(masih: () => boolean): Promise<boolean> {
  while (masih()) {
    await tunda(2000);
    if (masih() && AppState.currentState === 'active' && (await cekSambungan())) return masih();
  }
  return false;
}
AppState.addEventListener('change', (s) => { if (s === 'active' && (keadaan.putus || keadaan.isi.length)) void cekSambungan().then((ya) => { if (ya) void rawat(); }); });

/* Yang tersimpan buat dipakai waktu putus. Kuncinya memuat orangnya, jadi data pemilik nggak kebaca karyawan. */
const SIMPAN: Partial<Record<keyof Layanan, (args: unknown[]) => boolean>> = { sesi: () => true, modul: () => true, petaUsaha: () => true, shift: () => true, petugas: () => true, barang: (a) => !a[1] && !a[2], transaksi: (a) => !a[1] };
const kunciSalin = (nama: string, args: unknown[]) => `${siapaKini()}|${nama}|${args.filter((x) => x !== undefined && x !== null && x !== '').join('|')}`;
/** Sebelum tempatnya kebuka, kotaknya dari yang terakhir dipakai orang yang sama. */
async function kotakSalin(): Promise<Kotak | null> {
  if (tempat) return ambilKotak(tempat.cabang);
  const cabang = hp ? hp.keadaan().aktif?.cabang : terakhir.baca().cabang;
  return cabang && siapaKini() ? ambilKotak(cabang) : null;
}
async function salinan(nama: keyof Layanan, args: unknown[]): Promise<Hasil<unknown> | null> {
  await hp?.siap();
  const k = await kotakSalin();
  if (!k) return null;
  if (nama === 'barang') {
    const semua = mesin.ambilSalinan<{ isi: Barang[]; berikutnya: string | null }>(k, kunciSalin('barang', [args[0]]));
    const cari = String(args[1] ?? '').trim().toLowerCase();
    return semua && { ok: true, data: { ...semua, isi: cari ? semua.isi.filter((b) => b.nama.toLowerCase().includes(cari) || b.satuan.some((s) => s.kode === cari)) : semua.isi } };
  }
  if (!SIMPAN[nama]) return null;
  const isi = k.baca(`salin:${kunciSalin(nama, args)}`);
  return isi === null ? null : { ok: true, data: JSON.parse(isi) as unknown };
}
async function taruhSalinan(siapa: string, nama: keyof Layanan, args: unknown[], data: unknown) {
  /* Orangnya keburu ganti waktu jawabannya datang. Jangan sampai kesimpan atas nama yang lain. */
  if (!siapa || siapa !== siapaKini() || !SIMPAN[nama]?.(args) || data === undefined) return;
  const kunci = kunciSalin(nama, args);
  const k = await kotakSalin().catch(() => null);
  /* Memori penuh nggak boleh menggagalkan yang lagi dibuka orangnya. */
  try { if (k) mesin.simpanSalinan(k, kunci, data); } catch { /* Salinan lama tetap ada. */ }
}
/** Stok di layar ikut dikurangi yang masih di antrean, supaya tidak kejual dua kali. */
function kurangiAntrean(cabang: string, isi: Barang[]): Barang[] {
  const antre = keadaan.isi.filter((x) => x.cabang === cabang);
  return antre.length ? kurangiStok(isi, pakaiStok(isi, antre.flatMap((x) => x.rinci))) : isi;
}
const tunda = (ms: number) => new Promise<null>((r) => { setTimeout(() => r(null), ms); });
const LAMA = 3500;
async function panggil(nama: keyof Layanan, args: unknown[]): Promise<Hasil<unknown>> {
  const jalankan = asal[nama] as (...a: unknown[]) => Promise<Hasil<unknown>>;
  const siapa = siapaKini();
  const boleh = nama in SIMPAN || nama === 'hitungKeranjang';
  if (keadaan.putus) {
    const ada = boleh ? (nama === 'hitungKeranjang' ? await hitungSendiri(args) : await salinan(nama, args)) : null;
    if (ada) return ada;
    if (tempat) { if (!boleh) void cekSambungan(); return galat(BUTUH); }
    /* Belum ada usaha yang kebuka, misalnya lagi masuk. Dicek dulu, siapa tahu udah nyambung. */
    if (!(await cekSambungan())) return galat(BUTUH);
  }
  const jawab = jalankan(...args);
  let h = boleh ? await Promise.race([jawab, tunda(LAMA)]) : await jawab;
  /* Kelamaan. Kalau servernya memang mati, pakai yang tersimpan, jangan bikin pembeli nunggu. */
  if (h === null) h = (await cekSambungan()) ? await jawab : galat(BUTUH, 'jaringan');
  if (h.ok) { void taruhSalinan(siapa, nama, args, h.data); return h; }
  if (h.galat.kode !== 'jaringan' || (await cekSambungan())) return h;
  if (!boleh) return h;
  return (nama === 'hitungKeranjang' ? await hitungSendiri(args) : await salinan(nama, args)) ?? h;
}
async function hitungSendiri(args: unknown[]): Promise<Hasil<unknown> | null> {
  const [cabang, isi] = args as [string, KirimJual];
  const semua = await salinan('barang', [cabang, '']);
  if (!semua?.ok) return null;
  const sebab = sebabNggakBisa({ ...isi, cara_bayar: 'tunai', diterima: '0' });
  if (sebab) return galat(sebab);
  const h = hitungPutus((semua.data as { isi: Barang[] }).isi, isi.isi, tempat?.bertingkat ?? false);
  return h.ok ? { ok: true, data: { baris: h.data.baris, awal: String(h.data.total), total: String(h.data.total), persen: 0, perlu_izin: false } } : h;
}

/* Jualan */
/**
 * Satu nota satu nomor. Lewat internet dulu, dan kalau jawabannya nggak datang, dicatat di HP dengan nomor yang sama.
 * `ragu` diisi kalau nota ini pernah dikirim tapi nasibnya belum jelas. `belum_pasti` berarti keranjangnya nggak boleh diubah dulu.
 */
export async function jualKasir(cabang: string, isi: KirimJual & { id_kirim: string }, ragu = false): Promise<Hasil<Transaksi & { kembalian: string }>> {
  const k = await ambilKotak(cabang);
  const t = tempat;
  if (!t) return galat('Usahanya lagi dibuka. Coba lagi sebentar.');
  const siapa: SiapaPutus = { user: t.user, nama: t.nama, bisnis: t.bisnis, cabang };
  const diHp = async (mungkinMasuk: boolean): Promise<Hasil<Transaksi & { kembalian: string }>> => {
    const semua = await salinan('barang', [cabang, '']);
    const barang = semua?.ok ? kurangiAntrean(cabang, (semua.data as { isi: Barang[] }).isi) : [];
    const h = mesin.jual(k, siapa, isi, barang, t.bertingkat, mungkinMasuk, t.biaya);
    if (h.ok) { segarkanKeadaan(null); if (!keadaan.putus) jadwalkanKirim(); return h; }
    return mungkinMasuk && h.galat.kode !== 'sudah_ada' ? galat(`Belum ada jawaban dari server, jadi belum pasti kecatat. ${h.galat.pesan}`, 'belum_pasti') : h;
  };
  if (k && mesin.nota(k).some((x) => x.id === isi.id_kirim)) return diHp(false);
  if (keadaan.putus) return diHp(ragu);
  const h = await asal.jual(cabang, isi);
  if (h.ok) { if (k) void kurangiSalinan(k, cabang, h.data); return h; }
  if (h.galat.kode !== 'jaringan') return h;
  void cekSambungan();
  return diHp(true);
}
/**
 * Nota yang sudah dikirim tapi jawabannya belum jelas. Ditulis sebelum dikirim, jadi aplikasi yang mati di tengah jalan tetap ingat.
 * Isinya nggak pernah diubah dan nomornya tetap, jadi dikirim lagi berapa kali pun tetap satu nota.
 */
export type Ragu = { isi: KirimJual & { id_kirim: string }; cabang: string; user: string; waktu: string; ringkas: string; total: string; /** Terisi kalau server sudah memastikan notanya ditolak. */ ditolak?: string };
const simpanRagu = buatSimpanan<{ isi: Ragu[] }>('ragu', { isi: [] });
const buangRagu = (id: string) => { simpanRagu.ubah((s) => ({ isi: s.isi.filter((x) => x.isi.id_kirim !== id) })); };
const dikirim = new Set<string>();
const MENGGANTUNG = new Set(['belum_pasti', 'jaringan', 'tanpa_internet', 'belum_masuk', 'terkunci', 'kebanyakan', 'gagal_simpan']);
export const ragu = { baca: () => simpanRagu.baca().isi, usePakai: () => simpanRagu.usePakai().isi, buang: buangRagu };
export async function bayarKasir(cabang: string, isi: KirimJual & { id_kirim: string }, ket: { ringkas: string; total: string }): Promise<Hasil<Transaksi & { kembalian: string }>> {
  const id = isi.id_kirim, t = tempat;
  if (!t) return galat('Usahanya lagi dibuka. Coba lagi sebentar.');
  const pernah = simpanRagu.baca().isi.some((x) => x.isi.id_kirim === id && !x.ditolak);
  if (!pernah && !simpanRagu.ubah((s) => ({ isi: [...s.isi.filter((x) => x.isi.id_kirim !== id), { isi, cabang, user: t.user, waktu: new Date().toISOString(), ...ket }] }))) return galat('Memori HP penuh, jadi notanya belum kesimpen. Jangan serahin barangnya dulu.', 'gagal_simpan');
  dikirim.add(id);
  try {
    const h = await jualKasir(cabang, isi, pernah);
    /* Yang pernah menggantung cuma boleh dilepas kalau servernya sudah memastikan. */
    if (!h.ok && pernah && MENGGANTUNG.has(h.galat.kode)) return { ok: false, galat: { ...h.galat, kode: 'belum_pasti' } };
    if (h.ok || h.galat.kode !== 'belum_pasti') buangRagu(id);
    return h;
  } finally { dikirim.delete(id); }
}
/** Dikirim ulang begitu nyambung lagi, atau waktu orangnya menekan "Cek lagi". */
export async function cekRagu(): Promise<{ masuk: number; ditolak: number; sisa: number }> {
  const h = { masuk: 0, ditolak: 0, sisa: 0 };
  for (const x of simpanRagu.baca().isi) {
    if (x.user !== tempat?.user || x.ditolak || dikirim.has(x.isi.id_kirim) || !tempat.cabangnya.includes(x.cabang)) continue;
    dikirim.add(x.isi.id_kirim);
    const j = await jualKasir(x.cabang, x.isi, true).finally(() => dikirim.delete(x.isi.id_kirim));
    if (j.ok) { buangRagu(x.isi.id_kirim); h.masuk += 1; }
    else if (MENGGANTUNG.has(j.galat.kode)) h.sisa += 1;
    else { const pesan = Object.values(j.galat.isian)[0] ?? j.galat.pesan; simpanRagu.ubah((s) => ({ isi: s.isi.map((y) => (y.isi.id_kirim === x.isi.id_kirim ? { ...y, ditolak: pesan } : y)) })); h.ditolak += 1; }
  }
  return h;
}
async function kurangiSalinan(k: Kotak, cabang: string, t: Transaksi) {
  const kunci = kunciSalin('barang', [cabang]), semua = mesin.ambilSalinan<{ isi: Barang[] }>(k, kunci);
  try { if (semua) mesin.simpanSalinan(k, kunci, { ...semua, isi: kurangiStok(semua.isi, pakaiStok(semua.isi, t.baris)) }); } catch { /* Diperbarui waktu daftarnya diambil lagi. */ }
}

/* Mengirim antrean */
let kirimJalan: Promise<{ terkirim: number; periksa: number; dicek: number }> | null = null;
let ulangi: ReturnType<typeof setTimeout> | undefined;
let macetKe = 0;
function jadwalkanKirim(ms = 1500) { clearTimeout(ulangi); ulangi = setTimeout(() => void kirimAntrean(), ms); }
/** Cuma nota milik orang yang lagi masuk. `lain` buat pemilik yang menyelamatkan nota orang yang udah nggak bisa masuk. */
export function kirimAntrean(lain = false): Promise<{ terkirim: number; periksa: number; dicek: number }> {
  return (kirimJalan ??= (async () => {
    const jadi = { terkirim: 0, periksa: 0, dicek: 0 };
    const t = tempat;
    if (!t || keadaan.putus) return jadi;
    let macet: string | null = null;
    for (const c of t.cabangnya) {
      const k = await ambilKotakBerisi(c);
      if (!k || !mesin.nota(k).some((x) => (lain ? x.user !== t.user : x.user === t.user) && x.status !== 'periksa')) continue;
      const h = await mesin.kirim(k, { user: t.user, nama: t.nama, bisnis: t.bisnis, cabang: c }, lain);
      jadi.terkirim += h.masuk.length; jadi.periksa += h.periksa; jadi.dicek += h.dicek;
      /* Keranjang yang disimpan dibuang belakangan, karena waktu jualan servernya nggak bisa dihubungi. */
      for (const n of h.masuk) { await kurangiSalinan(k, c, keTransaksi(n)); if (n.tahan) void asal.hapusTahanan(c, n.tahan); }
      if (h.macet) {
        if (h.macet.kode === 'jaringan') { macetKe += 1; void cekSambungan(); jadwalkanKirim(Math.min(15000 * 2 ** Math.min(macetKe, 4), 300000) * (0.7 + Math.random() * 0.6)); } else macet = h.macet.pesan;
        break;
      }
      macetKe = 0;
    }
    if (tempat === t) segarkanKeadaan(macet);
    if (jadi.terkirim) setTimeout(() => void rawat(), 500);
    return jadi;
  })().catch(() => ({ terkirim: 0, periksa: 0, dicek: 0 })).finally(() => { kirimJalan = null; }));
}
/** Cabang yang belum pernah dibuka di HP ini nggak usah dibikinin database. */
const berisi = buatSimpanan<{ cabang: string[] }>('kotak', { cabang: [] });
const ambilKotakBerisi = async (c: string) => (kotak.has(c) || berisi.baca().cabang.includes(c) ? ambilKotak(c) : null);
export function cobaLagi() { const t = tempat; if (t) for (const c of t.cabangnya) { const k = kotak.get(c); if (k) mesin.cobaLagi(k, t.user); } segarkanKeadaan(null); return kirimAntrean(); }

/* Izin jualan tanpa internet, diperbarui selama masih tersambung */
let rawatJalan: Promise<void> | null = null;
let dirawat: Tempat | null = null;
export function rawat(): Promise<void> {
  /* Tempatnya keburu ganti, jadi yang baru dikerjakan sesudah yang lama selesai. */
  if (rawatJalan && dirawat !== tempat) return rawatJalan.then(rawat);
  return (rawatJalan ??= (async () => {
    const t = dirawat = tempat;
    if (!t || keadaan.putus) return;
    if (!berisi.baca().cabang.includes(t.cabang)) berisi.ubah((s) => ({ cabang: [...s.cabang, t.cabang] }));
    for (const c of t.cabangnya) await ambilKotakBerisi(c);
    segarkanKeadaan();
    if (keadaan.isi.some((x) => x.user === t.user && x.status !== 'periksa')) await kirimAntrean();
    const k = kotak.get(t.cabang);
    if (!k || !t.kasir || tempat !== t) return;
    const s = await layanan.shift(t.cabang) as Hasil<Shift | null>;
    if (!s.ok || !mesin.perluIzin(k, t.user, s.data)) { segarkanKeadaan(); return; }
    const id = perangkatKini(t.cabang, t.perangkat);
    if (!id) { atur({ halangan: t.perangkat.length ? 'Pilih dulu HP ini dipakai sebagai apa.' : 'Cabang ini belum punya perangkat. Tambahin dulu di menu Cabang.' }); return; }
    const h = await mesin.mintaIzin(k, { user: t.user, nama: t.nama, bisnis: t.bisnis, cabang: t.cabang }, id);
    if (tempat !== t) return;
    segarkanKeadaan();
    if (!h.ok && h.galat.kode !== 'jaringan' && keadaan.halangan) atur({ halangan: Object.values(h.galat.isian)[0] ?? h.galat.pesan });
    /* Katalognya harus sudah ada di HP sebelum internetnya mati. */
    if (!(await salinan('barang', [t.cabang, '']))) await layanan.barang(t.cabang, '');
  })().catch(() => undefined).finally(() => { rawatJalan = null; }));
}
setInterval(() => { if (tempat && AppState.currentState === 'active') void rawat(); }, 10 * 60000);
/** Alat uji coba, cuma ada di data contoh. */
export const aturPutus = DARI_SERVER ? null : (putus: boolean) => { simulasi.ubah(() => ({ putus })); void cekSambungan(); };
export const perangkatKini = (cabang: string, semua: { id: string }[]) => { const p = perangkat.baca().sebagai?.[cabang]; return semua.some((x) => x.id === p) ? p! : semua.length === 1 ? semua[0]!.id : null; };

/* Pintu data */
const TAHAN = new Set<keyof Layanan>(['keluar', 'tutupShift', 'pilihUsaha']);
/** Satu-satunya pintu data aplikasi. */
export const layanan = new Proxy({} as Layanan, {
  get(_, nama: keyof Layanan) {
    if (nama === 'dengar') return asal.dengar;
    if (nama === 'jual') return (cabang: string, isi: KirimJual) => jualKasir(cabang, { ...isi, id_kirim: isi.id_kirim ?? globalThis.crypto.randomUUID() });
    return async (...args: unknown[]) => {
      if (TAHAN.has(nama)) {
        /* Yang nyangkut nggak ikut menahan. Notanya tetap tersimpan di HP ini. */
        const antre = keadaan.isi.filter((x) => x.status !== 'periksa' && (nama === 'tutupShift' ? x.cabang === args[0] : x.user === tempat?.user));
        const lain = antre.length && antre.every((x) => x.user !== tempat?.user) ? antre[0]!.oleh : null;
        const gantung = simpanRagu.baca().isi.filter((x) => !x.ditolak && (nama === 'tutupShift' ? x.cabang === args[0] : x.user === tempat?.user)).length;
        if (gantung) return galat(`Ada ${gantung} nota yang belum jelas kecatat. Cek dulu di Kasir, ya.`, 'masih_antre');
        if (antre.length) return galat(lain ? `Masih ada nota ${lain} yang belum terkirim. Minta ${lain} masuk sebentar di HP ini, ya.` : `Masih ada ${antre.length} nota yang belum terkirim. Kirim dulu biar nggak hilang.`, 'masih_antre');
      }
      const h = await panggil(nama, args);
      if (nama === 'barang' && h.ok) { const d = h.data as { isi: Barang[] }; return { ok: true, data: { ...d, isi: kurangiAntrean(args[0] as string, d.isi) } }; }
      if (h.ok && nama === 'bukaShift') void rawat();
      if (h.ok && nama === 'tutupShift') { const k = kotak.get(args[0] as string); if (k) { mesin.buangIzin(k); segarkanKeadaan(); } }
      return h;
    };
  },
}) as Layanan;
/** Satu sambungan pendengar buat semua menu yang terbuka. */
export const pusat = buatPusat((cabang, kabar) => layanan.dengar(cabang, kabar));
