// Layar menunggu dikabari. Diuji dengan aliran buatan dan jam palsu.
import { mock } from 'node:test';
import { buatPusat, dengarAliran, tanyaMelar } from './pendengar.ts';

let n = 0;
const cek = (ya, nama) => { n += 1; if (!ya) { console.error('GAGAL', nama); process.exit(1); } };
mock.timers.enable({ apis: ['setTimeout', 'Date'] });
const lega = async () => { for (let i = 0; i < 30; i += 1) await Promise.resolve(); await new Promise((r) => setImmediate(r)); for (let i = 0; i < 30; i += 1) await Promise.resolve(); };
const maju = async (ms) => { mock.timers.tick(ms); await lega(); };
const waktu = { jam: () => Date.now(), acak: () => 0.5 };
function alat(status = () => 200) {
  const x = { buka: 0, kabar: [], sambung: [], alur: null, dilihat: true, f: null };
  x.buka1 = async (batal) => {
    x.buka += 1;
    const s = status(x.buka);
    if (s === 'putus') throw new Error('putus');
    if (s !== 200) return { status: s, isi: null };
    const isi = new ReadableStream({ start(c) { x.alur = c; batal.addEventListener('abort', () => { try { c.error(new Error('batal')); } catch { /* sudah tutup */ } }); } });
    return { status: 200, isi };
  };
  x.kata = (t) => x.alur.enqueue(new TextEncoder().encode(t));
  x.lepas = dengarAliran(x.buka1, { berubah: (b) => x.kabar.push(b), sambung: (y) => x.sambung.push(y) }, { dilihat: () => x.dilihat, pantau: (f) => { x.f = f; return () => { x.f = null; }; } }, waktu);
  return x;
}
const ambil = (x) => x.kabar.splice(0).join();

{
  const x = alat(); await lega();
  cek(x.buka === 1 && ambil(x) === '*' && x.sambung.join() === 'true', 'begitu nyambung isinya diambil sekali');
  for (let i = 0; i < 40; i += 1) { x.kata(': ada\n\n'); await maju(25000); }
  cek(x.buka === 1 && ambil(x) === '', 'layar diam 16 menit tidak bertanya sama sekali');
  x.kata('data: dapur,meja\n\n'); await lega(); cek(ambil(x) === 'dapur,meja', 'dua bagian');
  x.kata('data: da'); await lega(); cek(ambil(x) === '', 'kabar yang kepotong ditunggu'); x.kata('pur\n\n'); await lega(); cek(ambil(x) === 'dapur', 'lalu disambung');
  x.kata('data: dapur\n\ndata: dapur\n\n'); await lega(); cek(ambil(x) === 'dapur', 'yang dobel diambil sekali');
  x.alur.close(); await lega(); cek(x.buka === 1 && x.sambung.join() === 'true', 'ganti sambungan nggak langsung dibilang putus');
  await maju(1000); cek(x.buka === 2 && ambil(x) === '*', 'sambung ulang lalu ambil sekali');
  await maju(66000); await maju(1000); cek(x.buka === 3, 'yang sunyi dianggap mati'); ambil(x);
  x.lepas(); await maju(600000); cek(x.buka === 3 && ambil(x) === '', 'yang dilepas berhenti');
}
{
  const x = alat(() => 'putus'); await lega();
  await maju(1000); cek(x.sambung.join() === 'false', 'percobaan kedua gagal berarti terputus');
  for (let i = 0; i < 600; i += 1) await maju(1000);
  cek(x.buka >= 10 && x.buka <= 18, `sepuluh menit putus cuma mencoba ${x.buka} kali`);
  const k = x.kabar.length; cek(k >= 8 && k <= 11, `cadangannya sekali semenit, ${k} kali`);
  x.lepas();
}
for (const s of [404, 429]) {
  const x = alat(() => s); await lega();
  for (let i = 0; i < 300; i += 1) await maju(1000);
  cek(x.buka <= 6 && x.kabar.length <= 5, `ditolak ${s}: ${x.buka} percobaan dalam lima menit`);
  x.lepas();
}
{
  const x = alat(); await lega(); ambil(x);
  x.dilihat = false; x.f(); await maju(5000); x.dilihat = true; x.f(); await maju(40000); cek(x.buka === 1, 'pindah tab sebentar tetap nyambung');
  x.kata(': ada\n\n'); await lega();
  x.dilihat = false; x.f(); await maju(21000); await maju(3600000); cek(x.buka === 1 && ambil(x) === '', 'yang nggak dilihat sejam nggak menyambung');
  x.dilihat = true; x.f(); await lega(); cek(x.buka === 2 && ambil(x) === '*', 'dibuka lagi langsung ambil yang baru');
  x.lepas();
}
{
  let buka = 0, tutup = 0, kabar;
  const p = buatPusat((_, k) => { buka += 1; kabar = k; return () => { tutup += 1; }; });
  const dengar = { dapur: 0, meja: 0 };
  const a = p.ikut('c1', 'dapur', () => { dengar.dapur += 1; }), b = p.ikut('c1', 'meja', () => { dengar.meja += 1; });
  kabar.berubah('dapur'); cek(buka === 1 && dengar.dapur === 1 && dengar.meja === 0, 'cuma yang bersangkutan');
  kabar.berubah('*'); cek(dengar.dapur === 2 && dengar.meja === 1, 'semua');
  a(); b(); const c = p.ikut('c1', 'jadwal', () => {}); await maju(10000); cek(buka === 1 && tutup === 0, 'pindah menu tetap satu sambungan');
  kabar.sambung(false); cek(p.putus('c1') && !p.putus('c2'), 'putus'); kabar.sambung(true); cek(!p.putus('c1'), 'nyambung');
  c(); await maju(5000); cek(tutup === 1, 'nggak ada yang butuh, sambungannya ditutup');
}
{
  let k = 0, dilihat = true, f;
  const lepas = tanyaMelar(() => { k += 1; }, 4000, 30000, { dilihat: () => dilihat, pantau: (g) => { f = g; return () => {}; } });
  await maju(4000); cek(k === 1, 'tanya pertama 4 detik');
  for (let i = 0; i < 600; i += 1) await maju(1000);
  cek(k >= 20 && k <= 27, `sepuluh menit cuma ${k} tanya, bukan 150`);
  dilihat = false; f(); k = 0; await maju(3600000); cek(k === 0, 'nggak dilihat, nggak tanya');
  dilihat = true; f(); cek(k === 1, 'dilihat lagi langsung tanya'); lepas(); await maju(60000); cek(k === 1, 'berhenti');
}
console.log(`Lolos: ${n} pemeriksaan pendengar`);
process.exit(0);
