// Memastikan semua fungsi yang dipakai tampilan sudah punya fase di docs/project/PETA_SERVER.md, tepat satu kali.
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
process.exit(salah);
