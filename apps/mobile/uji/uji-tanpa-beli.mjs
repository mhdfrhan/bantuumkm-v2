// Aplikasi HP nggak boleh menjual paket atau fitur tambahan, dan nggak boleh nunjukin tempat belinya. Aturan Play Store, lihat src/lib/paket.ts.
// Jalankan dari apps/mobile: node uji/uji-tanpa-beli.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
let n = 0, gagal = 0;
const cek = (nama, dapat, harap) => { n += 1; if (JSON.stringify(dapat) !== JSON.stringify(harap)) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(dapat)} seharusnya ${JSON.stringify(harap)}`); } };
const berkas = readdirSync('src', { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.tsx?$/.test(f));
const isi = Object.fromEntries(berkas.map((f) => [f, readFileSync(join('src', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '')]));
const kena = (pola, boleh = []) => berkas.filter((f) => pola.test(isi[f]) && !boleh.includes(f));
cek('berkasnya kebaca', berkas.length > 80, true);
cek('nggak ada yang minta harga paket, fitur, atau modul khusus', kena(/tawar(Paket|Tambahan|Khusus)\b/), []);
cek('nggak ada tawaran khusus yang disetujui di sini', kena(/jawabKhusus\([^)]*,\s*(true|setuju)/), []);
cek('harga paket dan fitur nggak ditulis', kena(/harga-naik|satuanHarga|katalogTambahan\(\)[^;]*harga|\.harga\[|khusus\.dari|LISENSI\.harga|\.sewa\)/), []);
cek('layar bayar cuma dipakai alat kasir', kena(/<(MulaiBayar|BayarTagihan)\b/), ['halaman/alat.tsx']);
cek('yang boleh dibayar cuma alat', /MulaiBayar\(\{[^)]*Extract<UntukBayar, \{ jenis: 'alat' \}>/.test(isi['komponen/bayar-tagihan.tsx']), true);
cek('nggak ada tombol atau ajakan beli', kena(/['"`>](Perpanjang|Naik ke|Pindah ke \$\{p|Beli lagi|Isi kuota|Lanjut beli|Lihat harganya|Bayar paket|Tambah sebulan)/, ['lib/paket.ts']), []);
cek('nggak nyebut harga atau tempat beli di web', kena(/\/(harga|tambahan|modul-khusus)['"`?#](?! as never)[^@]*web|ALAMAT\.(web|dashboard)\}\/(harga|paket|tambahan|modul-khusus)|(beli|bayar|perpanjang)[^.'"`]{0,40}(lewat|di) (web|situs|browser|dashboard)/i), []);
/* Kalimat dari server yang nyuruh beli dibuang sebelum tampil. */
const badan = readFileSync('src/lib/paket.ts', 'utf8').match(/teks as string\)(\.replace[\s\S]*?)\.trim\(\)/)[1];
const bersih = new Function('t', `return t${badan}.trim() || t`);
const contoh = [
  ['Bagian ini ada di paket Maju. Naik paket dulu buat pakai ini.', 'Bagian ini ada di paket Maju.'],
  ['Paket Rintis cuma buat 3 karyawan. Ganti paketnya dulu di menu Paket dan tagihan.', 'Paket Rintis cuma buat 3 karyawan.'],
  ['Kuotanya habis. Isi lagi di menu Fitur tambahan.', 'Kuotanya habis.'],
  ['Tinggal 2 hari lagi. Perpanjang di menu Fitur tambahan kalau masih mau dipakai.', 'Tinggal 2 hari lagi.'],
  ['Catatanmu aman dan masih bisa dilihat atau diunduh. Perpanjang buat nyatet lagi.', 'Catatanmu aman dan masih bisa dilihat atau diunduh.'],
  ['Perpanjang biar bisa tetap nyatet', 'Buka buat lihat rinciannya'],
  ['Kasirnya belum dibuka. Buka dulu di menu Kas, ya.', 'Kasirnya belum dibuka. Buka dulu di menu Kas, ya.'],
];
for (const [a, b] of contoh) cek(`"${a.slice(0, 40)}"`, bersih(a), b);
/* Kalimat baru di server yang belum dikenal langsung ketahuan di sini. */
const go = (d) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.name.endsWith('.go') && !/_test|gen|sql\.go/.test(f.name)).map((f) => readFileSync(join(f.parentPath, f.name), 'utf8')).join('\n');
const server = ['notify', 'plan', 'staff', 'storefront', 'support', 'tenant', 'workspace'].map((x) => go(join('../api/internal', x))).join('\n');
const kalimat = [...server.matchAll(/"((?:[^"\\\n]|\\.)*(?:[Pp]erpanjang|[Nn]aik paket|Ganti paketnya)(?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]);
cek('ada kalimat server yang diperiksa', kalimat.length >= 5, true);
for (const k of kalimat) cek(`server: "${k.slice(0, 50)}"`, /perpanjang|naik paket|ganti paketnya/i.test(bersih(k)), false);
console.log(`${n - gagal} lolos, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
