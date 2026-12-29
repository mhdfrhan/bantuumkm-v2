// Memastikan semua fungsi yang dipakai tampilan sudah punya fase di docs/project/PETA_SERVER.md, tepat satu kali, dan isian khasnya sama dengan server.
import { readFileSync, writeFileSync } from 'node:fs';

const baca = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r/g, '');
const fungsi = (berkas, nama) => {
  const isi = baca(berkas).split(`export interface ${nama} {\n`)[1].split('\n}')[0];
  return [...isi.matchAll(/^ {2}(\w+)(?:<[^>]*>)?\(/gm)].map((m) => m[1]);
};
const [, tampilan, admin] = baca('../docs/project/PETA_SERVER.md').split(/^### (?:Dashboard dan aplikasi|Admin)$/m);
let salah = 0;
for (const [nama, ada, bagian] of [['Layanan', fungsi('data-tampilan.ts', 'Layanan'), tampilan], ['LayananAdmin', fungsi('data-admin.ts', 'LayananAdmin'), admin]]) {
  const ditulis = bagian.split('\n').filter((b) => /^\| \d/.test(b)).flatMap((b) => [...b.matchAll(/`(\w+)`/g)].map((m) => m[1]));
  const kurang = ada.filter((f) => !ditulis.includes(f)), lebih = ditulis.filter((f) => !ada.includes(f)), dobel = ditulis.filter((f, n) => ditulis.indexOf(f) !== n);
  if (!ada.length || kurang.length || lebih.length || dobel.length) { salah = 1; console.log(`${nama}:`, { kurang, lebih, dobel }); } else console.log(`${nama}: ${ada.length} fungsi, semua punya fase`);
}
/* Isian khas tiap jenis usaha di server harus sama dengan yang ditanya layar, supaya nggak ada isian yang diam-diam dibuang. */
await import('../packages/data/src/uji-muat.mjs');
const { khas } = await import('../packages/data/src/khas.ts');
const peta = JSON.parse(baca('peta-usaha.json')).kategori.flatMap((k) => k.subkategori.map((s) => s.kunci));
const layar = Object.fromEntries(peta.flatMap((s) => { const i = khas(s).isian ?? []; return i.length ? [[s, Object.fromEntries(i.map((m) => [m.kunci, m.jenis ?? 'teks']))]] : []; }));
const server = JSON.parse(baca('../apps/api/internal/catalog/khas.json'));
const beda = [...new Set([...Object.keys(layar), ...Object.keys(server)])].filter((s) => JSON.stringify(Object.entries(layar[s] ?? {}).sort()) !== JSON.stringify(Object.entries(server[s] ?? {}).sort()));
if (beda.length) { salah = 1; console.log('Isian khas beda:', beda.map((s) => ({ jenis: s, layar: layar[s], server: server[s] }))); } else console.log(`Isian khas: ${Object.keys(server).length} jenis usaha, sama dengan layar`);
/* Alur usaha di server adalah salinan packages/data/src/alur.ts. Tulis ulang dengan --tulis. */
const { alurSub, semuaAlur } = await import('../packages/data/src/alur.ts');
const alur = semuaAlur.map(({ kunci, pola, nama, papan, lewati, lunas, muka, harga, setuju, modul, wajib, isian, kapan, ambil, langsung, kelas, sopir, paket, bulanan, bawa, titipan, tambahan }) => ({ kunci, pola, nama, papan: papan ?? '', lewati, lunas, muka, harga, setuju, modul, wajib, isian: isian && Object.fromEntries(isian.map((i) => [i.kunci, i.jenis ?? 'teks'])), kapan: kapan?.kolom, ambil, langsung, kelas, sopir, paket, bulanan, bawa, titipan, tambahan }));
const teks = `{"alur": [\n${alur.map((a) => `  ${JSON.stringify(a)}`).join(',\n')}\n], "cocok": {\n${peta.map((s) => `  ${JSON.stringify(s)}: ${JSON.stringify(alurSub(s).map((a) => a.kunci))}`).join(',\n')}\n}}\n`;
if (process.argv.includes('--tulis')) writeFileSync(new URL('../apps/api/internal/catalog/cara-usaha.json', import.meta.url), teks);
if (baca('../apps/api/internal/catalog/cara-usaha.json') !== teks) { salah = 1; console.log('Alur usaha beda dengan server. Jalankan lagi dengan --tulis.'); } else console.log(`Alur usaha: ${alur.length} cara, sama dengan layar`);
/* Harga di layar harus sama dengan yang ditagih server. Harga server tersimpan di migrasi, dan nanti diubah lewat versi baru. */
const { PENGATURAN } = await import('../packages/data/src/pengaturan.ts');
const { katalogTambahan } = await import('../packages/data/src/tambahan.ts');
const tagihan = ['00013_billing', '00033_flexible_addons'].map((m) => baca(`../apps/api/migrations/${m}.sql`)).join('\n');
const naik = Object.fromEntries([...baca('../apps/api/migrations/00053_addon_prices.sql').matchAll(/^ {2}\('(\w+)', (\d+)\)/gm)].map(([, k, h]) => [k, +h]));
const bandingkan = (nama, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { salah = 1; console.log(`${nama} beda:`, a.filter((x) => !b.some((y) => JSON.stringify(y) === JSON.stringify(x))), b.filter((x) => !a.some((y) => JSON.stringify(y) === JSON.stringify(x)))); } else console.log(`${nama}: ${a.length}, sama dengan server`); };
bandingkan('Harga paket', PENGATURAN.paket.map((p) => [p.kunci, p.harga[1], p.harga[6], p.harga[12]]), [...tagihan.matchAll(/price_1 = (\d+), price_6 = (\d+), price_12 = (\d+) WHERE id = '(\w+)-1'/g)].map(([, a, b, c, k]) => [k, +a, +b, +c]));
const CARA = { month: 'bulan', once: 'sekali', credit: 'kredit', service: 'jasa' }, LINGKUP = { business: 'usaha', outlet: 'cabang', tenant: 'ruang' };
const urutkan = (x) => x.sort((a, b) => (a[0] < b[0] ? -1 : 1));
bandingkan('Harga fitur tambahan', urutkan(katalogTambahan().map((t) => [t.kunci, t.nama, t.tagihan, t.harga, t.lingkup, t.isi])), urutkan([...tagihan.matchAll(/\('\w+-1', '(\w+)', 1, '([^']+)', '(\w+)', (\d+), '(\w+)', '[^']+', (\d+),/g)].map(([, k, n, c, h, l, i]) => [k, n, CARA[c], naik[k] ?? +h, LINGKUP[l], +i])));
for (const [a, b] of [['peta-usaha.json', 'catalog/peta-usaha.json'], ['modal-awal.json', 'backoffice/modal-awal.json']]) if (baca(a) !== baca(`../apps/api/internal/${b}`)) { salah = 1; console.log(`${a} beda dengan salinan server`); }
process.exit(salah);
