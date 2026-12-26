// Uji sesi Bantuan atur usaha: aturannya, data contoh pelanggan, dan data contoh admin. Jalankan: node src/uji-atur-usaha.mjs
import './uji-muat.mjs';
import { readFileSync } from 'node:fs';
const kotak = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = kotak(); globalThis.sessionStorage = kotak();
const T = await import('./atur-usaha.ts');
let [salah, jumlah] = [0, 0];
const cek = (dapat, harap, teks) => { jumlah += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { salah += 1; console.log(`GAGAL ${teks}: ${a} seharusnya ${b}`); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const isi = (h) => { if (!h.ok) throw new Error(JSON.stringify(h.galat)); return h.data; };
const JAM = 3600000;

/* Aturan waktu, dari satu Senin jam 10 WIB. */
const kini = +new Date('2026-12-28T03:00:00Z'), w = (t) => new Date(t).toISOString();
const j = T.jadwalTim(kini, T.JEDA_PELANGGAN);
cek(j[0].hari, '2026-12-29', 'hari ini udah mepet'); cek(j.some((x) => new Date(`${x.hari}T00:00:00Z`).getUTCDay() === 0), false, 'tanpa Minggu'); cek(j[0].jam.length, 9, 'sembilan jam'); cek(T.kapanSesi(j[0].jam[0]), 'Selasa 29/12 jam 09.00 WIB', 'tulisannya');
cek(j.flatMap((x) => x.jam).every((x) => !T.salahWaktu([x], kini, T.JEDA_PELANGGAN)), true, 'yang ditawarkan semuanya sah');
cek(j.at(-1).hari, '2027-01-11', 'paling jauh'); cek(j.at(-1).jam.length, 2, 'hari terakhir kepotong');
const semua = j.flatMap((x) => x.jam);
for (const [n, x] of Object.entries({ kembar: [semua[0], semua[0]], minggu: ['2027-01-03T03:00:00Z'], malam: ['2026-12-29T15:00:00Z'], 'setengah jam': ['2026-12-29T03:30:00Z'], lampau: ['2026-12-26T03:00:00Z'], jauh: ['2027-01-20T03:00:00Z'], ngawur: ['besok'] })) cek(!!T.salahWaktu(x, kini, T.JEDA_PELANGGAN), true, n);
/* Daftar centangnya sama dengan server. */
const go = readFileSync(new URL('../../../apps/api/internal/support/setup.go', import.meta.url), 'utf8');
cek(T.LANGKAH_ATUR.map((x) => x.kunci), [...go.match(/SetupSteps = \[\]string\{(.+)\}/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]), 'sama dengan server');

/* Pelanggan */
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { baca, tulis } = await import('./simpanan.ts');
const h = isi(await L.daftar({ usaha: { nama_usaha: 'Uji atur', subkategori: 'kelontong', modul_tambahan: [], kota: null, jumlah_cabang: 1, jumlah_karyawan: 1 }, pengajuan: null, nama: 'Uji', nomor_wa: '081234600884', kata_sandi: 'kebun raya 77' }));
const b = h.bisnis[0];
const { katalogTambahan } = await import('./tambahan.ts');
const minta = { kunci: 'setup', cabang: [], jumlah: 2, perpanjang: false, punya: null };
const tw = isi(await L.tawarTambahan(b.id, minta)); const byr = isi(await L.mulaiBayar(b.id, { untuk: { jenis: 'tambahan', ...minta }, id_kirim: crypto.randomUUID(), tagih: tw.total }));
cek(Number(tw.baris.find((x) => x.judul === 'Bantuan atur usaha').jumlah), 2 * katalogTambahan().find((x) => x.kunci === 'setup').harga, 'harga dua sesi');
contoh.kabarBayar(b.id, byr.id, 'settlement'); contoh.kabarBayar(b.id, byr.id, 'settlement');
const tiket = async () => isi(await L.bantuan(b.id)).find((x) => x.sesi);
let t = await tiket(); cek([isi(await L.bantuan(b.id)).filter((x) => x.sesi).length, t.sesi.map((x) => x.status)], [1, ['pilih', 'pilih']], 'dua sesi satu obrolan');
const ambil = T.jadwalTim(Date.now(), T.JEDA_PELANGGAN).flatMap((x) => x.jam);
const langkah = async (apa, x = {}, n = 0) => { t = await tiket(); const y = await L.langkahSesi(b.id, t.id, t.sesi[n].id, { apa, versi: t.sesi[n].versi, ...x }); t = await tiket(); return y; };
const ubah = (f) => { const s = baca(); f(s.ruang[s.aktif].bantuan.find((x) => x.sesi).sesi); tulis(s); };
cek(kode(await L.tutupBantuan(b.id, t.id)), 'dilarang', 'ditutup duluan'); cek(kode(await langkah('usul', { waktu: ambil.slice(0, 3) }, 1)), 'dilarang', 'sesi kedua duluan');
cek(kode(await langkah('usul', { waktu: ambil.slice(0, 2) })), 'isian_salah', 'cuma dua'); for (const a of ['pilih', 'ganti', 'jadwal_lagi', 'minta_balik', 'beres', 'belum']) cek(kode(await langkah(a, { catatan: 'x' })), 'dilarang', `lompat ke ${a}`);
cek(kode(await langkah('usul', { waktu: ambil.slice(0, 3), versi: 9 })), 'berubah', 'versi basi');
isi(await langkah('usul', { waktu: ambil.slice(0, 3) })); cek([t.sesi[0].status, t.status], ['nunggu', 'proses'], 'diusulin');
contoh.majukanSesi(b.id, t.id); t = await tiket(); cek([t.sesi[0].status, t.sesi[0].mulai], ['terjadwal', ambil[0]], 'diambil tim');
isi(await langkah('ganti')); cek([t.sesi[0].status, t.sesi[0].ganti], ['pilih', 0], 'ganti gratis'); isi(await langkah('usul', { waktu: ambil.slice(3, 6) })); contoh.majukanSesi(b.id, t.id); cek(kode(await langkah('ganti')), 'dilarang', 'ganti kedua');
cek(kode(await langkah('minta_balik')), 'dilarang', 'belum telat'); ubah((s) => { s[0].mulai = w(Date.now() - 20 * 60000); }); isi(await langkah('minta_balik')); cek([t.sesi[0].minta_balik, t.mendesak], [true, true], 'minta balik'); isi(await langkah('jadwal_lagi')); cek([t.sesi[0].status, t.sesi[0].minta_balik], ['pilih', false], 'pilih lagi');
isi(await langkah('usul', { waktu: ambil.slice(0, 3) })); contoh.majukanSesi(b.id, t.id); contoh.majukanSesi(b.id, t.id); t = await tiket(); cek([t.sesi[0].status, t.sesi[0].beres.length], ['periksa', 8], 'sesi jalan');
cek(kode(await langkah('belum')), 'isian_salah', 'belum tanpa alasan'); isi(await langkah('belum', { catatan: 'Stoknya' })); cek(t.sesi[0].status, 'pilih', 'lanjutan gratis'); ubah((s) => { s[0].status = 'periksa'; }); isi(await langkah('belum', { catatan: 'Lagi' })); cek(t.sesi[0].status, 'periksa', 'nggak lanjut terus');
isi(await langkah('beres')); cek([t.sesi[0].status, t.status], ['selesai', 'tunggu'], 'masih ada sesi kedua');
contoh.kabarBayar(b.id, byr.id, 'refund'); t = await tiket(); cek(t.sesi.map((x) => x.status), ['selesai', 'batal'], 'uang balik'); cek(kode(await langkah('usul', { waktu: ambil.slice(0, 3) }, 1)), 'dilarang', 'sesi batal'); cek(kode(await L.tutupBantuan(b.id, t.id)), 'ok', 'sekarang boleh ditutup');

/* Tim */
const { layananAdminContoh: A } = await import('./admin-contoh.ts');
await A.masuk('raka@contoh.test', 'sandi-uji-coba'); await A.kodeMasuk('123456');
const us = isi(await A.daftarUsaha()).filter((x) => x.status === 'aktif'); const buka = isi(await A.simpan('tambahan', 'setup', { rilis: 'umum', dijual: true })); cek(!!buka, true, 'dibuka');
for (const u of us.slice(0, 2)) isi(await A.pasangTambahan(u.id, { tambahan: 'setup', cabang: [], jumlah: 1, hari: null, alasan: 'Uji' }));
const punyaSesi = async () => isi(await A.semua('tiket')).filter((x) => x.sesi?.length);
let [p, q] = await punyaSesi(); const waktu = T.jadwalTim(Date.now(), T.JEDA_TIM).flatMap((x) => x.jam);
const atur = async (x, apa, y = {}) => { const s = (await punyaSesi()).find((z) => z.id === x.id).sesi[0]; return A.aturSesi(s.id, { apa, versi: s.versi, ...y }); };
cek([p.sesi[0].dibayar, kode(await atur(p, 'mulai')), kode(await atur(p, 'tawar', { waktu: [] }))], [false, 'dilarang', 'isian_salah'], 'langkah awal tim');
isi(await atur(p, 'tawar', { waktu: waktu.slice(0, 2) })); cek(kode(await atur(p, 'tawar', { waktu: waktu.slice(0, 2) })), 'dilarang', 'nawarin dua kali');
cek(kode(await A.simpan('tiket', p.id, { status: 'selesai' })), 'isian_salah', 'tutup yang belum selesai'); await A.simpan('tiket', p.id, { sesi: [], judul: 'Ganti judul' }); cek((await punyaSesi()).length, 2, 'sesi nggak bisa dihapus lewat simpan');
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan sesi atur usaha`); process.exit(salah ? 1 : 0);
