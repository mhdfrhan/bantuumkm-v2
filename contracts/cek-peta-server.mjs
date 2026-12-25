// Memastikan semua fungsi yang dipakai tampilan sudah punya fase di docs/project/PETA_SERVER.md, tepat satu kali, dan isian khasnya sama dengan server.
import { readFileSync } from 'node:fs';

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
process.exit(salah);
