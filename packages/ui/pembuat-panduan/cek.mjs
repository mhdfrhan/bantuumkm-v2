// Memeriksa isi panduan: panjang, bahasa, gambar, dan kelengkapan. Jalankan: node packages/ui/pembuat-panduan/cek.mjs [--lengkap]
import '../../data/src/uji-muat.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const akar = path.resolve(import.meta.dirname, '../../..'), gambar = path.join(akar, 'apps/web/public/panduan');
const { UMUM, POLA, KHAS, TAMBAHAN } = await import('../../data/src/panduan-isi.ts');
const { semuaSub, peta } = await import('../../data/src/peta.ts');
const DIJUAL = ['storefront', 'staff5', 'outlet1', 'brand_receipt', 'setup'];
const UMUM_WAJIB = ['barang', 'tutup-kasir', 'pengeluaran', 'karyawan', 'laporan', 'bantuan'];
/* Panduan tiap kategori: kunci, lalu jenis usaha yang memakainya. Jangan diubah, ini pembagian yang sudah disetujui. */
const RENCANA = {
  retail: { jual: 'kelontong minimarket buah kain bangunan fashion kosmetik elektronik frozen parfum petshop pertanian', pesanan: 'online' },
  fnb: { 'bayar-dulu': 'kafe', 'makan-dulu': 'restoran', langsung: 'gerobak bakery depot', tanggal: 'katering', aplikasi: 'cloud_kitchen' },
  work: { titip: 'laundry laundry_item shoes tailor', tunggu: 'print wash' },
  booking: { antre: 'barber', janji: 'salon', 'bayar-awal': 'studio sport', dititip: 'groom', kelas: 'course' },
  repair: { cepat: 'moto', cek: 'car phone computer', datang: 'appliance' },
  rental: { sewa: 'vehicle camera camp costume', acara: 'event' },
  wholesale: { kirim: 'grocery_wh drink b2b distributor' },
  production: { stok: 'bread craft bottle', pesanan: 'garment' },
  project: { penawaran: 'design webdev', acara: 'photo', datang: 'clean', sesi: 'consult' },
  digital: { isi: 'pulsa', voucher: 'voucher' },
};
const pakaiSub = {}; for (const isi of Object.values(RENCANA)) for (const [k, sub] of Object.entries(isi)) for (const s of sub.split(' ')) pakaiSub[s] = k;

const bab = {};
for (const p of UMUM) bab[`umum/${p.kunci}`] = p.langkah;
for (const [k, isi] of Object.entries(POLA)) for (const p of isi) bab[`${k}/${p.kunci}`] = p.langkah;
for (const t of TAMBAHAN) { bab[`tambahan/${t.kunci}-beli`] = t.langkah; bab[`tambahan/${t.kunci}-sesudah`] = t.sesudah; }
if (process.argv.includes('--isi')) { console.log(JSON.stringify(bab)); process.exit(0); }

const salah = [];
const cek = (benar, di, pesan) => { if (!benar) salah.push(`${di}: ${pesan}`); };
const kata = (t) => t.split(/\s+/).filter(Boolean).length;
/* Yang tidak dipakai di layar BantuUMKM. Kanan yang benar. */
const GANTI = { anda: 'kamu', tidak: 'nggak', klik: 'tekan', ketuk: 'tekan', tap: 'tekan', sudah: 'udah', silakan: '(hapus)', silahkan: '(hapus)', submit: 'simpan', input: 'isi', inventory: 'stok barang', inventori: 'stok barang', hpp: 'modal', margin: 'untung', customer: 'pembeli atau pelanggan', konsumen: 'pembeli atau pelanggan', user: 'kamu', dashboard: '(sebut nama menunya)', fitur2: 'fitur', transaksi: 'jualan', piutang: 'bayar nanti', tenant: 'usaha', outlet: 'cabang', produk: 'barang', navigasi: 'menu', halaman: '(sebut nama menunya)', opsi: 'pilihan', mudah: '(hapus)', praktis: '(hapus)', otomatis: 'sendiri', optimal: '(hapus)', solusi: '(hapus)', gampang: '(hapus)', anggap: '(jangan sebut tombol simulasi)' };
function bahasa(t, di) {
  const polos = t.replace(/\*\*.+?\*\*/g, ' ').toLowerCase();
  for (const [k, v] of Object.entries(GANTI)) cek(!new RegExp(`(^|[^a-z])${k}([^a-z]|$)`).test(polos), di, `kata "${k}", ganti jadi ${v}`);
  cek(!/[!—–;]|\p{Extended_Pictographic}/u.test(t), di, 'jangan pakai tanda seru, garis panjang, titik koma, atau emoji');
  cek(!/Rp\s?\d/.test(polos), di, 'jangan tulis harga di isi panduan');
  cek((t.match(/\*\*/g) ?? []).length % 2 === 0, di, 'tanda ** harus berpasangan');
  cek(/[.?]$/.test(t.trim()), di, 'akhiri dengan titik atau tanda tanya');
}
function langkah(isi, di, paling = 5) {
  cek(isi.length >= 2 && isi.length <= paling, di, `langkahnya ${isi.length}, harus 2 sampai ${paling}`);
  cek(new Set(isi.map((l) => l.gambar).filter(Boolean)).size === isi.filter((l) => l.gambar).length, di, 'nama gambar dobel');
  isi.forEach((l, n) => {
    const x = `${di} langkah ${n + 1}`;
    for (const t of [l.teks, l.laptop].filter(Boolean)) { bahasa(t, x); cek(kata(t) <= 18, x, `${kata(t)} kata, paling banyak 18`); cek((t.match(/\*\*/g) ?? []).length <= 4, x, 'paling banyak dua nama tombol'); }
    if (!l.gambar) return;
    cek(/^[a-z][a-z-]*$/.test(l.gambar), x, 'nama gambar cuma huruf kecil dan tanda hubung');
    for (const a of ['hp', 'laptop']) {
      const f = path.join(gambar, `${di}-${l.gambar}-${a}.webp`);
      cek(existsSync(f), x, `gambar ${a} belum diambil`);
      if (existsSync(f)) cek(statSync(f).size < 220_000, x, `gambar ${a} lebih dari 220 KB`);
    }
  });
}
function panduan(p, di, ringkas = 12) {
  cek(/^[a-z][a-z-]*$/.test(p.kunci), di, 'kunci cuma huruf kecil dan tanda hubung');
  cek(kata(p.judul) <= 5 && !/[.!]$/.test(p.judul), di, 'judul paling banyak 5 kata, tanpa titik');
  bahasa(p.ringkas, `${di} ringkas`); cek(kata(p.ringkas) <= ringkas, `${di} ringkas`, `paling banyak ${ringkas} kata`);
  if (p.tahu) { bahasa(p.tahu, `${di} tahu`); cek(kata(p.tahu) <= 22, `${di} tahu`, 'paling banyak 22 kata'); }
}
for (const p of UMUM) { cek(UMUM_WAJIB.includes(p.kunci), `umum/${p.kunci}`, 'tidak ada di pembagian panduan'); panduan(p, `umum/${p.kunci}`); langkah(p.langkah, `umum/${p.kunci}`); }
for (const [k, isi] of Object.entries(POLA)) {
  cek(peta.pola.some((x) => x.kunci === k), k, 'pola tidak dikenal'); for (const p of isi) cek(RENCANA[k]?.[p.kunci], `${k}/${p.kunci}`, 'tidak ada di pembagian panduan');
  for (const p of isi) { panduan(p, `${k}/${p.kunci}`); langkah(p.langkah, `${k}/${p.kunci}`); }
}
for (const [k, x] of Object.entries(KHAS)) {
  const s = semuaSub.find((y) => y.kunci === k), di = `khas ${k}`;
  cek(s, di, 'jenis usaha tidak dikenal'); if (!s) continue;
  bahasa(x.buka, di); cek(kata(x.buka) >= 12 && kata(x.buka) <= 28, di, `pembuka ${kata(x.buka)} kata, harus 12 sampai 28`);
  cek(x.mulai.length === 3 && x.mulai.every((t) => kata(t) <= 6 && !/Rp/.test(t)), di, 'mulai harus tiga isi, paling banyak 6 kata, tanpa harga');
  if (x.pakai || Object.keys(RENCANA[s.pola]).length > 1) cek(x.pakai?.length === 1 && x.pakai[0] === pakaiSub[k], di, `pakai harus ['${pakaiSub[k]}']`);
  cek(POLA[s.pola]?.some((p) => p.kunci === pakaiSub[k]), di, `panduan ${s.pola}/${pakaiSub[k]} belum ada, tulis itu dulu`);
}
for (const s of semuaSub) if (!pakaiSub[s.kunci]) cek(false, `khas ${s.kunci}`, 'belum ada di pembagian');
/* Yang sudah jadi dan contoh gayanya tidak boleh berubah. Dibuat ulang dengan --kunci, cuma sama yang memeriksa. */
const berkasKunci = path.join(import.meta.dirname, 'kunci.json'), sidik = (t) => createHash('sha256').update(t.replaceAll('\r', '')).digest('hex').slice(0, 16);
const TERKUNCI = ['packages/data/src/panduan.ts', 'apps/web/komponen/panduan.tsx', 'apps/web/app/halaman.css', 'apps/web/app/(situs)/panduan/page.tsx', 'apps/web/app/(situs)/panduan/[usaha]/page.tsx', 'apps/web/app/(situs)/panduan/tambahan/[fitur]/page.tsx', 'packages/ui/pembuat-panduan/potret.py', 'packages/ui/pembuat-panduan/cek.mjs', 'docs/panduan-kerja/ATURAN.md'];
const kini = { ...Object.fromEntries(TERKUNCI.map((f) => [f, sidik(readFileSync(path.join(akar, f), 'utf8'))])), contoh: sidik(JSON.stringify([UMUM.find((p) => p.kunci === 'barang'), POLA.retail?.find((p) => p.kunci === 'jual'), KHAS.kelontong, TAMBAHAN.find((t) => t.sku === 'storefront')])) };
if (process.argv.includes('--kunci')) { writeFileSync(berkasKunci, JSON.stringify(kini, null, 2) + '\n'); console.log('Kunci dibuat ulang.'); process.exit(0); }
const lama = existsSync(berkasKunci) ? JSON.parse(readFileSync(berkasKunci, 'utf8')) : {};
for (const [k, v] of Object.entries(kini)) cek(lama[k] === v, k, 'berkas atau contoh terkunci berubah, kembalikan');
/* Cuma berkas isi yang boleh berubah. */
/* Berkas aplikasi di baris pertama dibetulkan Claude 1 Jan 2027 (tulisan keluar dari kotaknya), jangan dikembalikan. */
const BOLEH = /^(packages\/ui\/src\/components\/(panel|isian-cari|checkbox)\.tsx|apps\/dashboard\/komponen\/toko\/tampilan\.tsx|apps\/(dashboard|mobile\/src)\/halaman\/kerja\/(proyek|kelas|pengerjaan|produksi|servis)\.tsx|apps\/(web|dashboard)\/next-env\.d\.ts|packages\/data\/src\/panduan-isi\.ts|packages\/ui\/pembuat-panduan\/(adegan\.py|kunci\.json|__pycache__.*)|apps\/web\/public\/panduan\/.*|docs\/panduan-kerja\/.*|docs\/promosi\/.*|docs\/project\/EXTERNAL_SETUP\.md|docs\/rancangan\/rencana-panduan-dan-tur\.md)$/;
for (const b of execFileSync('git', ['-c', 'core.quotepath=false', 'status', '--porcelain', '-uall'], { cwd: akar, encoding: 'utf8' }).split('\n').filter(Boolean)) { const f = b.slice(3).replaceAll('"', ''); cek(BOLEH.test(f) || TERKUNCI.includes(f), f, 'di luar batas kerja, kembalikan seperti semula'); }
const buka = Object.values(KHAS).map((x) => x.buka); cek(new Set(buka).size === buka.length, 'khas', 'ada pembuka yang sama persis');
for (const t of TAMBAHAN) {
  const di = `tambahan/${t.kunci}`;
  cek(DIJUAL.includes(t.sku), di, `"${t.sku}" belum dijual, jadi tidak boleh ada panduannya`);
  panduan(t, di, 14); bahasa(t.cocok, `${di} cocok`); bahasa(t.habis, `${di} habis`); cek(kata(t.cocok) <= 24, `${di} cocok`, 'paling banyak 24 kata'); cek(kata(t.habis) <= 24, `${di} habis`, 'paling banyak 24 kata');
  langkah(t.langkah, `${di}-beli`); langkah(t.sesudah, `${di}-sesudah`);
}
const dipakai = new Set(Object.entries(bab).flatMap(([k, isi]) => isi.filter((l) => l.gambar).flatMap((l) => ['hp', 'laptop'].map((a) => `${k}-${l.gambar}-${a}.webp`))));
for (const f of existsSync(gambar) ? readdirSync(gambar, { recursive: true }) : []) { const n = String(f).replaceAll('\\', '/'); if (/\.\w+$/.test(n)) cek(dipakai.has(n), n, 'gambar tidak dipakai, hapus'); }
const adegan = readFileSync(path.join(import.meta.dirname, 'adegan.py'), 'utf8');
for (const [k, isi] of Object.entries(bab)) if (isi.some((l) => l.gambar)) cek(adegan.includes(`"${k}"`), k, 'belum ada di adegan.py');
const sisa = [...Object.entries(RENCANA).flatMap(([k, isi]) => Object.keys(isi).filter((p) => !POLA[k]?.some((x) => x.kunci === p)).map((p) => `${k}/${p}`)), ...semuaSub.filter((s) => !KHAS[s.kunci]).map((s) => `khas ${s.kunci}`), ...DIJUAL.filter((k) => !TAMBAHAN.some((t) => t.sku === k)).map((k) => `tambahan ${k}`), ...UMUM_WAJIB.filter((k) => !UMUM.some((p) => p.kunci === k)).map((k) => `umum/${k}`)];
if (process.argv.includes('--lengkap')) for (const s of sisa) cek(false, s, 'belum dibuat'); else console.log(`Belum dibuat (${sisa.length}): ${sisa.join(', ')}`);
if (salah.length) { console.log(salah.join('\n')); console.log(`\nGAGAL, ${salah.length} yang harus dibetulkan.`); process.exit(1); }
console.log('LOLOS. Isi panduan sesuai aturan.');
