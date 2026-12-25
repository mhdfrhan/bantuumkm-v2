// Uji kode QR. Sidiknya diambil 24 Des 2026 dari hasil yang sudah sama kotak demi kotak dengan toqr 0.1.1. Jalankan: node src/uji-qr.mjs
import './uji-muat.mjs';
import { createHash } from 'node:crypto';
const { buatQr, jalurQr, muatQr } = await import('./qr.ts');
const teks = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + ((i * 7 + n) % 26))).join('');
const sidik = (n, t) => createHash('sha256').update(buatQr(teks(n), t).flat().map(Number).join('')).digest('hex').slice(0, 16);
const HARUS = {"14|2":"95c45111e9a51992","26|5":"6f5c4c6ce31161a6","42|3":"713964f836853257","62|6":"b68ea5cbeb6dcc80","84|7":"ed5c563f54275501","106|2":"bbcf09ce94c4cec5","122|5":"75b791c28df7f983","152|2":"58617f3762105d62","153|4":"bffca9ed0e24de6c","213|2":"f80b7586f94cde26","251|2":"bab6f47d212e3437","287|2":"062510ff716b07f0","331|6":"5de4f9f87dd5ae9c","362|2":"3f245b301f99e7d0","412|2":"bc49fabf9ee9d41d","450|2":"4983f28ebcefaa1c","504|2":"da766506a9e0153b","560|2":"ef6b490fece8dee7"};
let [salah, jumlah] = [0, 0];
const cek = (benar, t) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', t); } };
for (const [k, v] of Object.entries(HARUS)) { const [n, t] = k.split('|').map(Number); cek(sidik(n, t) === v, `isi ${n} topeng ${t}`); }
cek(buatQr(teks(561)) === null && !muatQr(teks(561)) && muatQr(teks(560)), 'yang kepanjangan ditolak');
cek(muatQr(teks(512)), 'QRIS paling panjang tetap muat');
cek(buatQr('a').length === 21 && jalurQr(buatQr('a')).startsWith('M0 0h1v1h-1z'), 'ukuran dan jalur');
console.log(`${jumlah} pemeriksaan, ${salah} gagal`);
process.exit(salah ? 1 : 0);
