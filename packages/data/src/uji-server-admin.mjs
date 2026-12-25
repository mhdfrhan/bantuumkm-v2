// Memanggil semua fungsi admin lewat penerjemah yang sama dengan layar, ke server admin percobaan yang lagi jalan. Bentuk jawabannya dicocokin sama data contoh.
// Jalankan: ALAMAT_ADMIN=http://127.0.0.1:8081 ALAMAT_UJI=http://127.0.0.1:8080 ASAL_ADMIN=http://localhost:3002 ASAL_UJI=http://localhost:3001 UNDANGAN=<kode dari admin buat> node src/uji-server-admin.mjs
import './uji-muat.mjs';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
const { ALAMAT_ADMIN, ALAMAT_UJI, ASAL_ADMIN = 'http://localhost:3002', ASAL_UJI = 'http://localhost:3000', UNDANGAN } = process.env;
if (!ALAMAT_ADMIN || !ALAMAT_UJI || !UNDANGAN) { console.log('Dilewati: isi ALAMAT_ADMIN, ALAMAT_UJI, dan UNDANGAN'); process.exit(0); }
for (const a of [ALAMAT_ADMIN, ALAMAT_UJI]) if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(a)) { console.log('Cuma boleh ke server di laptop sendiri'); process.exit(1); }
const kotak = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = kotak(); globalThis.sessionStorage = kotak();
const { buatLayananAdminServer } = await import('./layanan-admin-server.ts');
const { buatLayananServer } = await import('./layanan-server.ts');
const { layananAdminContoh: C, bukaDataUsaha: _b, aturJedaAdmin } = await import('./admin-contoh.ts');
aturJedaAdmin(0);
const asli = globalThis.fetch;
/** Tiap orang punya cookie dan alamat asal sendiri, seperti di browser. */
const orang = (Origin) => { const jar = new Map(); return async (url, o) => { const r = await asli(url, { ...o, headers: { ...o.headers, Origin, Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }); for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar.set(k, v.join('=')); } return r; }; };
const pakai = (f, isi) => new Proxy(isi, { get: (t, k) => (typeof t[k] === 'function' ? async (...x) => { globalThis.fetch = f; return t[k](...x); } : t[k]) });
let [n, gagal] = [0, 0];
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a?.slice(0, 500)} seharusnya ${b?.slice(0, 300)}`); } };
const isi = (nama, h) => { n += 1; if (!h.ok) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(h.galat)}`); } return h.data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
/* Bentuk: jenis tiap kolom, digabung dari semua baris. */
const jenis = (x) => (x === null || x === undefined ? 'kosong' : Array.isArray(x) ? 'daftar' : typeof x);
function samaBentuk(nama, server, contoh, jalur = '') {
  if (Array.isArray(server) && Array.isArray(contoh)) { if (server.length && contoh.length) samaBentuk(nama, gabung(server), gabung(contoh), `${jalur}[]`); return; }
  const [a, b] = [jenis(server), jenis(contoh)];
  if (a === 'kosong' || b === 'kosong') return;
  if (a !== b) { cek(`${nama}${jalur} jenisnya`, a, b); return; }
  if (a !== 'object' || /\.(uang|barang|dapat|isi)$/.test(jalur)) return;
  for (const k of new Set([...Object.keys(server), ...Object.keys(contoh)])) {
    if (!(k in server)) { if (!contoh.__longgar?.has(k)) cek(`${nama}${jalur}.${k} ada di server`, false); continue; }
    if (k in contoh) samaBentuk(nama, server[k], contoh[k], `${jalur}.${k}`);
  }
}
function gabung(baris) {
  if (jenis(baris[0]) !== 'object') return baris[0];
  const jadi = {}; const longgar = new Set();
  // Yang isinya beda tiap baris (dapat, barang, uang, isi) nggak dicocokin sampai dalam.
  for (const x of baris) for (const [k, v] of Object.entries(x)) if (jadi[k] === undefined || jadi[k] === null || (Array.isArray(jadi[k]) && !jadi[k].length)) jadi[k] = v;
  for (const k of Object.keys(jadi)) if (baris.some((x) => !(k in x))) longgar.add(k);
  Object.defineProperty(jadi, '__longgar', { value: longgar, enumerable: false });
  return jadi;
}
const HURUF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let jamKode = 0;
/** Tiap kode cuma laku sekali. Servernya nerima selisih satu langkah, jadi yang berikutnya boleh dipakai duluan. */
async function totp(kunci) {
  while (Math.floor(Date.now() / 30000) + 1 <= jamKode) await new Promise((r) => setTimeout(r, 500));
  jamKode = Math.max(Math.floor(Date.now() / 30000), jamKode + 1);
  const bit = [...kunci.replace(/\s/g, '')].map((c) => HURUF.indexOf(c).toString(2).padStart(5, '0')).join('');
  const h = createHmac('sha1', Buffer.from(bit.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(Buffer.from(jamKode.toString(16).padStart(16, '0'), 'hex')).digest();
  const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const mulai = Date.now();
const [orangRaka, polos] = [orang(ASAL_ADMIN), buatLayananAdminServer(ALAMAT_ADMIN)];
const A = pakai(orangRaka, polos);
/* Pintu masuk */
cek('belum masuk', kode(await A.beranda()), 'belum_masuk');
const und = isi('buka undangan', await A.bukaUndangan(UNDANGAN));
const siap = isi('siapkan akun', await A.siapkanAkun(UNDANGAN, 'lampu taman di sudut kota', await totp(und.kunci)));
cek('undangan sekali pakai', kode(await A.bukaUndangan(UNDANGAN)) !== 'ok');
cek('sandi salah', kode(await A.masuk(und.email, 'salah salah salah')) !== 'ok');
isi('masuk', await A.masuk(und.email, 'lampu taman di sudut kota'));
cek('belum pakai kode', kode(await A.beranda()) !== 'ok');
const sesi = isi('kode cadangan', await A.kodeMasuk(siap.cadangan[0]));
isi('masuk contoh', await C.masuk('raka@contoh.test', 'sandi-uji-coba')); const sesiC = isi('kode contoh', await C.kodeMasuk('123456'));
samaBentuk('sesi', sesi, sesiC); isi('sentuh', await A.sentuh());
/* Pelanggan sungguhan supaya ada datanya */
const orangToko = orang(ASAL_UJI);
const L = pakai(orangToko, buatLayananServer(ALAMAT_UJI));
const wa = '0812' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
const s = isi('daftar', await L.daftar({ nama: 'Pemilik Uji', nomor_wa: wa, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true, usaha: { nama_usaha: `Toko Admin ${wa.slice(-4)}`, subkategori: 'kelontong', jumlah_cabang: 1, modul_dipilih: [] } }));
const [b, c] = [s.bisnis[0], s.bisnis[0].cabang[0].id];
const beras = isi('barang', await L.tambahBarang(c, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '14000', stok: '50', modal: '12000', kelompok: 'Sembako', batas_menipis: '5' }));
/* Semua yang dibaca layar */
const BACA = [['beranda'], ['catatan'], ['antrean'], ['sampah'], ['daftarUsaha'], ['pantauTambahan'], ['pendapatan'], ['daftarArtikel'], ['keadaanServer'], ['daftarCadangan'], ['daftarPerawatan']];
for (const [f] of BACA) samaBentuk(f, isi(f, await A[f]()), f === 'keadaanServer' ? undefined : isi(`contoh ${f}`, await C[f]()));
const KOLEKSI = ['kategori', 'jenis', 'pola', 'modul', 'paket', 'fitur_paket', 'tambahan', 'perangkat', 'set', 'promo', 'tulisan', 'tanya', 'pengumuman', 'sistem', 'sambungan', 'insiden', 'tagihan', 'tiket', 'pengajuan', 'khusus', 'pesanan', 'punya', 'peran', 'anggota'];
for (const k of KOLEKSI) samaBentuk(`semua ${k}`, isi(`semua ${k}`, await A.semua(k)), isi(`contoh ${k}`, await C.semua(k)));
/* Usaha: cari, bantu, lalu balik */
const u = (await A.daftarUsaha()).data.find((x) => x.profil.nama === `Toko Admin ${wa.slice(-4)}`);
cek('usaha baru kelihatan', !!u);
const kodeKini = async () => isi('kode baru', await A.kodeBaru(await totp(und.kunci)));
await kodeKini();
const jalankan = async (nama, f) => { let h = await f(); if (kode(h) === 'perlu_kode') { await kodeKini(); h = await f(); } return isi(nama, h); };
const sebelum = +new Date(u.berakhir);
const p = await jalankan('perpanjang', () => A.perpanjang(u.profil.id, 7, 'Uji perpanjang')); cek('tambah tujuh hari', Math.round((+new Date(p.berakhir) - sebelum) / 86400000), 7);
cek('pindah paket', (await jalankan('pindah paket', () => A.pindahPaket(u.profil.id, 'tumbuh', '1', 'Uji pindah'))).paket, 'tumbuh');
await jalankan('hentikan', () => A.hentikan(u.profil.id, 'Uji henti')); cek('pelanggan tertahan', kode(await L.tambahBarang(c, { jenis: 'barang', nama: 'Gula', satuan_dasar: 'kg', harga: '1', stok: null })) !== 'ok');
await jalankan('lanjutkan', () => A.lanjutkan(u.profil.id)); isi('pelanggan jalan lagi', await L.modul(b.id, c));
/* Data usahanya */
const D = pakai(orangRaka, polos.data(u.profil.id));
const db = (await jalankan('sesi bantu', () => D.sesi())).bisnis[0]; cek('usahanya sama', db.id, b.id);
const barang = await jalankan('barang di usaha', () => D.barang(c)); cek('beras kelihatan', (barang.isi ?? barang.barang).some((x) => x.id === beras.id));
const bb = await jalankan('tambah barang dibantu', () => D.tambahBarang(c, { jenis: 'barang', nama: 'Gula', satuan_dasar: 'kg', harga: '17000', stok: '10', modal: '15000' }));
cek('pelanggan lihat hasilnya', isi('barang pelanggan', await L.barang(c)).isi.some((x) => x.id === bb.id));
cek('tercatat', (await A.catatan()).data.some((x) => JSON.stringify(x).includes(u.profil.id) || JSON.stringify(x).includes(u.profil.nama)));
/* Tagihan sampai lunas */
const besok = new Date(Date.now() + 86400000).toLocaleDateString('sv');
const tg = await jalankan('terbitkan', () => A.terbitkan({ usaha_id: u.profil.id, jatuh_tempo: besok, promo: '', jenis: 'paket', paket: 'tumbuh', siklus: '1' }));
if (tg) { samaBentuk('tagihan', tg, (await C.semua('tagihan')).data[0]); cek('lunas', (await jalankan('lunasi', () => A.lunasi(tg.id, 'Transfer bank'))).status, 'lunas'); cek('uang balik jadi catatan lawan', (await jalankan('batalkan', () => A.batalkanTagihan(tg.id, 'Uji batal', true))).lawan, tg.id); }
/* Setelan langsung kepakai di situs dan aplikasi */
const setelan = async () => (await asli(`${ALAMAT_UJI}/v1/config`)).json();
const tunggu = async (nama, f) => { for (let i = 0; i < 40; i += 1) { if (f(await setelan())) { cek(nama, true); return; } await new Promise((r) => setTimeout(r, 500)); } cek(nama, false); };
const lama = (await A.semua('sistem')).data.find((x) => x.id === 'trial_hari').nilai; const baru = lama === '21' ? '20' : '21';
await jalankan('ubah masa coba', () => A.simpan('sistem', 'trial_hari', { nilai: baru }, { alasan: 'Uji' })); await tunggu('masa coba di situs', (x) => x.settings.trial_hari === baru);
await jalankan('balikin masa coba', () => A.simpan('sistem', 'trial_hari', { nilai: lama }, { alasan: 'Uji' }));
await jalankan('sembunyikan jenis', () => A.simpan('jenis', 'kelontong', { tampil: false })); await tunggu('jenis hilang dari situs', (x) => (x.changes.jenis ?? []).some((y) => y.id === 'kelontong' && y.tampil === false));
await jalankan('tampilkan jenis', () => A.simpan('jenis', 'kelontong', { tampil: true }));
/* Yang dihapus masuk Sampah dulu */
const q = await jalankan('tanya baru', () => A.simpan('tanya', null, { halaman: 'Harga', kelompok: 'Soal bayar', tanya: `Uji ${wa}?`, jawab: 'Iya.', urut: 99 })); const idTanya = (await A.semua('tanya')).data.find((x) => x.tanya === `Uji ${wa}?`)?.id; cek('tanya ada', !!q && !!idTanya);
await jalankan('hapus tanya', () => A.hapus('tanya', idTanya)); cek('di sampah', (await A.sampah()).data.some((x) => x.id === idTanya)); samaBentuk('sampah', (await A.sampah()).data, [{ koleksi: 'tanya', id: 'x', judul: 'x', dihapus: 'x', oleh: 'x' }].map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k === 'koleksi' || k === 'id'))));
await jalankan('pulihkan', () => A.pulihkan('tanya', idTanya)); await jalankan('hapus lagi', () => A.hapus('tanya', idTanya)); await jalankan('buang', () => A.buang('tanya', idTanya)); cek('hilang selamanya', !(await A.sampah()).data.some((x) => x.id === idTanya));
/* Artikel */
const jpeg = process.env.GAMBAR_UJI ? readFileSync(process.env.GAMBAR_UJI).toString('base64') : null;
const gb = jpeg && await jalankan('unggah gambar', () => A.unggahGambar(jpeg));
const naskah = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Isi uji yang cukup panjang supaya lolos pemeriksaan sebelum terbit, jadi ditulis beberapa kalimat supaya jumlah katanya lebih dari dua puluh dan boleh tampil di situs. ' }, { type: 'text', text: 'tebal', marks: [{ type: 'bold' }] }] }, ...(gb ? [{ type: 'image', attrs: { src: gb.id, alt: 'Uji', width: gb.lebar, height: gb.tinggi } }] : [])] };
const ar = await jalankan('artikel baru', () => A.simpanArtikel(null, { judul: `Uji ${wa}`, ringkas: 'Ringkasan uji.', topik: 'Stok', alamat: `uji-${wa}`, sampul: gb?.id ?? null, sampul_teks: 'Uji', isi: naskah, versi: null }));
if (ar) {
  samaBentuk('artikel', ar, (await C.bukaArtikel((await C.daftarArtikel()).data[0].id)).data);
  const publik = (j) => asli(`${ALAMAT_UJI}${j}`); cek('draf belum kelihatan', (await publik(`/v1/articles/${ar.alamat}`)).status, 404);
  await jalankan('terbitkan artikel', () => A.aturArtikel(ar.id, 'terbit')); const r = await publik(`/v1/articles/${ar.alamat}`); cek('artikel tampil', r.status, 200); const urut = (x) => (Array.isArray(x) ? x.map(urut) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, urut(v)])) : x); cek('isinya sama', urut((await r.json()).body), urut(naskah));
  if (gb) cek('gambarnya tampil', [(await publik(`/v1/article-images/${gb.id}`)).status, (await publik(`/v1/article-images/${gb.id}`)).headers.get('content-type')], [200, 'image/jpeg']);
  if (!process.env.SISAKAN) { await jalankan('tarik', () => A.aturArtikel(ar.id, 'tarik')); cek('ditarik hilang', (await publik(`/v1/articles/${ar.alamat}`)).status, 404); }
}
/* Server */
const cd = await jalankan('buat cadangan', () => A.buatCadangan()); if (cd) { samaBentuk('cadangan', cd, (await C.daftarCadangan()).data[0]); const h = await jalankan('cek cadangan', () => A.cekCadangan(cd.id)); cek('cadangan terbaca', [h?.status, !!h?.dicek, h?.masalah], ['jadi', true, '']); }
await jalankan('rawat', () => A.rawatSekarang());
/* Peran lain cuma bisa bagiannya */
const pr = isi('peran', await A.semua('peran')); const penulis = pr.find((x) => /penulis/i.test(x.nama) || x.id === 'penulis'); const email = `sinta${wa}@uji.test`;
await jalankan('anggota baru', () => A.simpan('anggota', null, { nama: 'Sinta', email, peran: penulis.id, aktif: true })); const ang = (await A.semua('anggota')).data.find((x) => x.email === email); samaBentuk('anggota', ang, (await C.semua('anggota')).data[0]);
const tk = await jalankan('undang', () => A.undang(ang.id));
const orangSinta = orang(ASAL_ADMIN); const W = pakai(orangSinta, buatLayananAdminServer(ALAMAT_ADMIN)); const wu = isi('undangan penulis', await W.bukaUndangan(tk.kode)); jamKode = 0; const wc = isi('akun penulis', await W.siapkanAkun(tk.kode, 'perahu kertas di sungai', await totp(wu.kunci))); isi('penulis masuk', await W.masuk(email, 'perahu kertas di sungai')); isi('kode penulis', await W.kodeMasuk(wc.cadangan[0]));
cek('penulis lihat artikel', kode(await W.daftarArtikel()), 'ok'); for (const f of ['daftarUsaha', 'pendapatan', 'keadaanServer', 'pantauTambahan', 'daftarCadangan']) cek(`penulis dilarang ${f}`, kode(await W[f]()), 'tidak_diizinkan');
cek('penulis dilarang untung', kode(await W.untung(1)), 'tidak_diizinkan'); cek('penulis dilarang tim', kode(await W.semua('anggota')), 'tidak_diizinkan'); cek('penulis dilarang data usaha', kode(await pakai(orangSinta, polos.data(u.profil.id)).barang(c)) !== 'ok');
isi('keluar', await A.keluar()); cek('habis keluar', kode(await A.beranda()), 'belum_masuk');
console.log(`${n} pemeriksaan, ${gagal} gagal, ${Date.now() - mulai} ms`); process.exit(gagal ? 1 : 0);
