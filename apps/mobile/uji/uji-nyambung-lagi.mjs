// Internetnya putus waktu mau masuk atau waktu usahanya lagi dibuka, lalu balik. Aplikasinya harus jalan lagi tanpa ditutup.
// Jalankan dari apps/mobile: node uji/uji-nyambung-lagi.mjs. Servernya tiruan, jadi nggak butuh apa-apa.
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let masuk = 0;
const server = createServer((q, r) => { if (q.url === '/readyz') { r.writeHead(204); return r.end(); } if (q.url.startsWith('/v1/auth/login')) masuk += 1; r.writeHead(401, { 'Content-Type': 'application/json' }); r.end(JSON.stringify({ code: 'BAD_LOGIN', message: 'Salah', request_id: 'uji' })); });
await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
process.env.EXPO_PUBLIC_ALAMAT_API = `http://127.0.0.1:${server.address().port}`;
const { bukaAplikasi, buatSimpananHp } = await import('./hp-tiruan.mjs');
let n = 0, gagal = 0;
const cek = (nama, dapat, harap) => { n += 1; if (JSON.stringify(dapat) !== JSON.stringify(harap)) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(dapat)} seharusnya ${JSON.stringify(harap)}`); } };
const jeda = (ms) => new Promise((r) => { setTimeout(r, ms); });
const map = mkdtempSync(join(tmpdir(), 'bantu-sambung-')), A = await bukaAplikasi(buatSimpananHp(map));
const coba = () => A.layanan.masuk('081200000000', 'sandi yang panjang');

A.H.jaring = 'putus';
const h = await coba(); cek('waktu putus', [h.ok, h.galat.kode, A.antrean.baca().putus, masuk], [false, 'jaringan', true, 0]);
/* Tombolnya ditekan lagi sesudah nyambung: langsung sampai ke server, nggak ditolak dulu dari HP. */
A.H.jaring = 'sambung';
cek('tekan sekali langsung sampai', [(await coba()).galat.kode !== 'tanpa_internet', masuk, A.antrean.baca().putus], [true, 1, false]);
/* Tanpa ditekan: tahu sendiri begitu nyambung. */
A.H.jaring = 'putus'; await coba();
let tahu = null; void A.tungguSambungan(() => true).then((ya) => { tahu = ya; });
await jeda(4500); cek('masih putus, belum lanjut', tahu, null);
A.H.jaring = 'sambung'; await jeda(3000); cek('nyambung, lanjut sendiri', tahu, true);
/* Ditinggal atau dibatalkan: nggak pernah lanjut. */
A.H.jaring = 'putus'; let mau = true, akhir = null; void A.tungguSambungan(() => mau).then((ya) => { akhir = ya; });
await jeda(500); mau = false; A.H.jaring = 'sambung'; await jeda(2500); cek('dibatalkan, nggak lanjut', akhir, false);
/* Cuma kedip: permintaannya gagal tapi servernya ada. Dulu layarnya berhenti di sini. */
A.H.jaring = (url) => (url.endsWith('/readyz') ? 'sambung' : 'putus');
const k = await coba(); cek('kedip tetap dianggap jaringan', [k.galat.kode, A.antrean.baca().putus], ['jaringan', false]);
A.H.jaring = 'sambung'; cek('sesudah kedip', await A.tungguSambungan(() => true), true);

A.tutupPaksa(); server.close(); server.closeAllConnections(); rmSync(map, { recursive: true, force: true });
console.log(gagal ? `${gagal} dari ${n} gagal` : `Lulus, ${n} cek`); process.exit(gagal ? 1 : 0);
