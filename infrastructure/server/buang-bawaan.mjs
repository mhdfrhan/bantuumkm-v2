// Halaman yang isinya dari server dibuat waktu server datanya belum ada, jadi isinya cuma bawaan.
// Dibuang dari kemasan, supaya pengunjung pertama dibuatkan halaman baru, bukan dikasih bawaan itu.
// Pakai: node buang-bawaan.mjs <folder .next di kemasan>
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
const { routes } = JSON.parse(readFileSync(join(folder, 'prerender-manifest.json'), 'utf8'));
const berubah = Object.keys(routes).filter((r) => routes[r].initialRevalidateSeconds !== false);
let banyak = 0;
for (const r of berubah) {
  const html = join(folder, 'server/app', `${r === '/' ? '/index' : r}.html`);
  if (!existsSync(html)) continue;
  rmSync(html);
  banyak += 1;
}
// Kalau susunan Next berubah, lebih baik gagal di sini daripada diam-diam balik ke halaman bawaan.
if (banyak !== berubah.filter((r) => routes[r].dataRoute).length) throw new Error(`Cuma ${banyak} dari ${berubah.length} halaman bawaan yang ketemu`);
console.log(`${banyak} halaman bawaan dibuang`);
