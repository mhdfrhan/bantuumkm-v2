// Isi bawaan yang bisa diubah dari admin, disalin dari packages/data buat server. Tulis ulang dengan: node contracts/bawaan-admin.mjs --tulis
import { readFileSync, writeFileSync } from 'node:fs';
await import('../packages/data/src/uji-muat.mjs');
const { isiAwal } = await import('../packages/data/src/admin-awal.ts');
const { BISA_TAMBAH } = await import('../packages/data/src/admin-periksa.ts');
const { MENU_ADMIN, MENU_KOLEKSI } = await import('../packages/data/src/admin-izin.ts');
const isi = isiAwal([]);
const pakai = ['fitur_paket', 'kategori', 'jenis', 'pola', 'modul', 'tambahan', 'perangkat', 'set', 'promo', 'tulisan', 'tanya', 'bahan', 'poster', 'pesan', 'sistem', 'sambungan', 'insiden', 'peran'];
const baris = (x) => `[\n${x.map((y) => `  ${JSON.stringify(y)}`).join(',\n')}\n]`;
const teks = `{\n"menu": ${JSON.stringify(MENU_ADMIN.map((m) => m.kunci))},\n"menu_koleksi": ${JSON.stringify(MENU_KOLEKSI)},\n"bisa_tambah": ${JSON.stringify([...BISA_TAMBAH])},\n"isi": {\n${pakai.map((k) => `"${k}": ${isi[k].length ? baris(isi[k]) : '[]'}`).join(',\n')}\n}\n}\n`;
const tujuan = new URL('../apps/api/internal/settings/bawaan.json', import.meta.url);
if (process.argv.includes('--tulis')) writeFileSync(tujuan, teks);
if (readFileSync(tujuan, 'utf8') !== teks) { console.log('Isi bawaan admin beda dengan server. Jalankan lagi dengan --tulis.'); process.exit(1); }
console.log(`Isi bawaan admin: ${pakai.length} kelompok, sama dengan layar`);
