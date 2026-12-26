// Uji label harga: kode batangnya bisa dibaca ulang, posisinya pas di kertas, dan kodenya nggak pernah kembar. Jalankan: node src/uji-label.mjs
import './uji-muat.mjs';
const { garisKode, jalurKode, lebarKode, muatKode, lembarLabel, besarLabel, UKURAN_LABEL, A4, TEPI_LABEL } = await import('./label.ts');
const { pembacaKode, cariKode } = await import('./pindai.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };

/* Pembaca yang ditulis terpisah: garisnya dibaca dari gambar, bukan dari hasil perantaranya. Tabelnya disusun ulang dari aturan Code 128. */
const NILAI = new Map();
{ /* Angka dua-dua memetakan 0 sampai 99, huruf memetakan 0 sampai 94. Keduanya harus sepakat. */
  for (let n = 0; n < 100; n += 1) { const g = garisKode(String(n).padStart(2, '0') + '00'); NILAI.set(g.slice(6, 12).join(''), n); }
  for (let n = 0; n < 95; n += 1) { const g = garisKode(String.fromCharCode(n + 32) + 'a'); const k = g.slice(6, 12).join(''); cek(NILAI.get(k) === n, `tabel huruf dan angka beda di ${n}`); }
}
const AWAL_B = '211214', AWAL_C = '211232', SELESAI = '2331112', KE_B = '114131', KE_C = '113141';
function baca(jalur, lebar) {
  const titik = Array(lebar).fill(0);
  for (const [, x, w] of jalur.matchAll(/M(\d+) 0h(\d+)v1/g)) for (let i = 0; i < Number(w); i += 1) titik[Number(x) + i] = 1;
  if (titik.slice(0, 10).some(Boolean) || titik.slice(-10).some(Boolean)) return 'pinggirnya nggak putih';
  const garis = []; let kini = null;
  for (const t of titik.slice(10, -10)) { if (t === kini) garis[garis.length - 1] += 1; else { garis.push(1); kini = t; } }
  const isi = garis.join('');
  if (!isi.endsWith(SELESAI)) return 'tanpa penutup';
  const blok = isi.slice(0, -7).match(/.{6}/g);
  if (blok.some((b) => [...b].reduce((a, n) => a + Number(n), 0) !== 11 || (Number(b[0]) + Number(b[2]) + Number(b[4])) % 2)) return 'lebarnya salah';
  const nilai = blok.map((b) => ({ [AWAL_B]: 104, [AWAL_C]: 105, [KE_B]: 100, [KE_C]: 99, 311141: 101, 411131: 102 })[b] ?? NILAI.get(b));
  if (nilai.includes(undefined)) return 'blok nggak dikenal';
  const periksa = nilai.pop();
  if (nilai.reduce((a, n, i) => a + n * (i || 1), 0) % 103 !== periksa) return 'angka ceknya salah';
  let c = nilai[0] === 105, teks = '';
  for (const n of nilai.slice(1)) { if (c && n === 100) c = false; else if (!c && n === 99) c = true; else teks += c ? String(n).padStart(2, '0') : String.fromCharCode(n + 32); }
  return teks;
}
/* Contoh di acuan Code 128: PJJ123C angka ceknya 54 kalau dibuka huruf A. Kita membukanya dengan huruf B, jadi lebih satu. */
{ const g = garisKode('PJJ123C').join('').slice(0, -7).match(/.{6}/g); cek(NILAI.get(g.at(-1)) === 55, 'angka cek contoh acuan'); }
const contoh = ['089686010947', '8991002101234', 'BRG-0012', '2', '12', '123', '1234', 'A1234', 'A12345', '1234A', 'AB12CD345678', '~ !"#', 'a'.repeat(40), '9'.repeat(39)];
for (let i = 0; i < 400; i += 1) contoh.push(`2${String(Math.floor(Math.random() * 1e11)).padStart(11, '0')}`);
for (let i = 0; i < 400; i += 1) contoh.push(Array.from({ length: 1 + (i % 40) }, () => (Math.random() < 0.6 ? String(Math.floor(Math.random() * 10)) : String.fromCharCode(32 + Math.floor(Math.random() * 95)))).join(''));
for (const k of contoh) { const g = garisKode(k); const hasil = baca(jalurKode(g), lebarKode(g)); cek(hasil === k, `${k} kebaca ${hasil}`); }
cek(garisKode('') === null && garisKode('kopi é') === null && garisKode('x'.repeat(41)) === null, 'yang nggak bisa digambar ditolak');

/* Kode buatan kita muat di semua ukuran, kode panjang ditolak di stiker kecil. */
for (const u of Object.keys(UKURAN_LABEL)) {
  cek(muatKode('212345678901', u) && muatKode('8991002101234', u), `kode 12 dan 13 angka di ${u}`);
  const { lebar, tinggi } = besarLabel(u); const { kolom, baris } = UKURAN_LABEL[u];
  cek(Math.abs(lebar * kolom - A4.lebar) < 1e-6 && Math.abs(tinggi * baris - A4.tinggi) < 1e-6 && lebar > TEPI_LABEL * 2, `${u} pas satu kertas`);
}
cek(!muatKode('Kode panjang sekali buat stiker', '5x13') && muatKode('Kode panjang sekali', '3x8'), 'kode panjang');

/* Pembaginya, dan isi labelnya dari barang asli. */
const barang = { id: 'b', nama: 'Beras', stok: '10', arsip: false, satuan: [{ id: 's', nama: 'kg', faktor: '1', harga: '16000', kode: '212345678901' }, { id: 'k', nama: 'karung', faktor: '25', harga: '390000', kode: null }], batch: [{ id: '1', kode: '', kedaluwarsa: '2020-01-01', jumlah: '1' }, { id: '2', kode: '', kedaluwarsa: '2099-01-01', jumlah: '1' }] };
const l = lembarLabel([{ barang, satuan_id: 's', jumlah: 25 }, { barang, satuan_id: 'k', jumlah: 1 }], '3x8');
cek(l.length === 2 && l[0].length === 24 && l[1].length === 2 && l[1][1].harga === '390000' && l[0][0].kode === '212345678901', 'dibagi per lembar');
cek(l[0][0].kedaluwarsa === '2099-01-01', 'yang udah lewat tanggal nggak ditulis');

/* Dipindai alat yang sama dengan kasir. */
const pindai = pembacaKode(); let kebaca = null, t = 1000;
for (const h of [...baca(jalurKode(garisKode('212345678901')), lebarKode(garisKode('212345678901'))), 'Enter']) { kebaca = pindai.tekan(h, t).kode ?? kebaca; t += 8; }
cek(cariKode([barang], kebaca)?.satuan === 's', 'label dipindai ketemu barangnya');

/* Membuat kodenya, dan siapa yang boleh. */
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh: atur } = await import('./layanan-contoh.ts');
const h = await L.daftar({ usaha: { nama_usaha: 'Uji label', subkategori: 'kelontong', modul_tambahan: [], kota: null, jumlah_cabang: 1, jumlah_karyawan: 1 }, pengajuan: null, nama: 'Uji', nomor_wa: '081234600001', kata_sandi: 'kebun raya 77' });
if (!h.ok) throw new Error(JSON.stringify(h.galat));
const c = h.data.bisnis[0].cabang[0].id;
const baru = async (nama, lain = {}) => (await L.tambahBarang(c, { jenis: 'barang', nama, satuan_dasar: 'pcs', harga: '5000', stok: '5', ...lain })).data;
const beras = await baru('Beras', { satuan_lain: [{ nama: 'karung', faktor: '25', harga: '390000' }] }), sabun = await baru('Sabun', { kode: '899100210' });
const minta = [beras.satuan[0].id, beras.satuan[1].id, sabun.satuan[0].id];
const dapat = await L.buatKode(c, minta);
cek(dapat.ok && dapat.data.every((x, i) => (i === 2 ? x.kode === '899100210' : /^2\d{11}$/.test(x.kode))) && new Set(dapat.data.map((x) => x.kode)).size === 3, 'kode dibuatkan, yang punya tetap');
cek(JSON.stringify((await L.buatKode(c, minta)).data) === JSON.stringify(dapat.data), 'diminta lagi kodenya tetap');
cek((await L.barang(c, 'Beras')).data.isi[0].satuan[1].kode === dapat.data[1].kode, 'tersimpan di barangnya');
cek(!(await L.buatKode(c, ['nggak-ada'])).ok && !(await L.buatKode(c, [])).ok, 'satuan yang nggak ada ditolak');
atur.gantiPeran('kasir'); cek((await L.buatKode(c, minta)).galat?.kode === 'tidak_diizinkan', 'kasir nggak bisa bikin kode'); atur.gantiPeran('pemilik');
console.log(salah ? `${salah} dari ${jumlah} GAGAL` : `${jumlah} cek label lolos`);
process.exit(salah ? 1 : 0);
