// Uji struk printer thermal 58 mm dan 80 mm. Jalankan: node src/uji-cetak.mjs
import './uji-muat.mjs';
const { susunStruk, keEscPos, hurufCetak, KOLOM, LOGO_CETAK, logoCetak, labelKerja } = await import('./cetak.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const isi = {
  nama: 'Toko Bu Sari Sembako Lengkap Murah Meriah', ket: ['Jl. Pasar Baru No. 12, Kelurahan Suka Maju', '0812-0000-0000', 'Pasar, 24 Desember 2026 12.18', 'Nota A009'],
  baris: [
    { judul: 'Mi goreng', ket: '1 bungkus x Rp3.500', nilai: 'Rp3.500' },
    { judul: 'Beras premium pandan wangi cap ayam jago kemasan karung', ket: '1.250,5 kg x Rp16.000', nilai: 'Rp20.008.000' },
    { judul: 'SuperkalifragilistikekspialidosiusTanpaSpasiSamaSekali', ket: '1 dus x Rp999.999.999.999', nilai: 'Rp999.999.999.999' },
    { judul: 'Kopi sachet 1 sachet', nilai: '' },
  ],
  total: [['Sebelum diskon', 'Rp20.012.500'], ['Diskon', '-Rp1.000'], ['Total', 'Rp20.011.500'], ['Dibayar pakai', 'Tunai'], ['Kembalian', 'Rp0']],
  bawah: [['Pelanggan', 'Bu Wati']], penutup: 'Makasih, datang lagi ya', tagline: 'Sembako lengkap buat sekampung, harga selalu bersahabat', kaki: ['Instagram @tokobusari', 'Web tokobusari.com'],
};
for (const kertas of ['58', '80']) {
  const b = susunStruk(isi, kertas);
  cek(b.every((x) => x.teks.length <= KOLOM[kertas]), `${kertas}: ada baris kelebihan`);
  const semua = b.map((x) => x.teks).join('\n');
  for (const n of [...isi.baris, ...isi.total.map(([, nilai]) => ({ nilai })), { nilai: 'Bu Wati' }]) if (n.nilai) cek(semua.includes(n.nilai), `${kertas}: ${n.nilai} kepotong`);
  cek(b.some((x) => x.tebal && x.tinggi && x.teks.startsWith('Total') && x.teks.endsWith('Rp20.011.500') && x.teks.length === KOLOM[kertas]), `${kertas}: total`);
  for (const n of ['Sembako lengkap', 'Instagram @tokobusari', 'Web tokobusari.com']) cek(b.some((x) => x.tengah && x.teks.startsWith(n)), `${kertas}: ${n} nggak ada`);
  cek(susunStruk({ ...isi, tagline: undefined, kaki: undefined }, kertas).every((x) => x.teks !== undefined), `${kertas}: tanpa hiasan`);
  const byte = keEscPos(b, kertas);
  cek(byte[0] === 0x1b && byte[1] === 0x40, `${kertas}: printer disetel ulang dulu`);
  cek(byte.filter((x) => x === 0x0a).length === b.length, `${kertas}: jumlah baris`);
  cek(byte.every((x) => x < 0x7f), `${kertas}: ada huruf yang printernya nggak kenal`);
  cek((byte.at(-4) === 0x1d && byte.at(-3) === 0x56) === (kertas === '80'), `${kertas}: potong kertas`);
}
cek(KOLOM[58] * 12 === 384 && KOLOM[80] * 12 === 576, 'lebar titik');
cek(hurufCetak('Café “Ibu” – 2×3…') === 'Cafe "Ibu" - 2x3...', 'huruf khusus');
cek(hurufCetak('Rp\u00a012.000') === 'Rp 12.000', 'spasi khusus');
/* Nama barang yang isinya perintah printer nggak boleh lolos, misalnya buat buka laci. */
const jahat = keEscPos(susunStruk({ ...isi, baris: [{ judul: 'Gula\x1bp\x00\x19\xfa\x1d', nilai: 'Rp1' }] }, '58'), '58');
cek(!jahat.some((x, i) => x === 0x1b && jahat[i + 1] === 0x70), 'nama barang bisa buka laci');
/* Logo: perintahnya harus menyebut ukuran yang persis sama dengan isinya. Salah satu titik saja, sisa notanya jadi huruf acak. */
{
  const L = LOGO_CETAK.lebar, abu = new Uint8Array(L * LOGO_CETAK.tinggi).fill(255);
  for (let y = 0; y < 40; y += 1) for (let x = 0; x < 8; x += 1) abu[y * L + x] = 0;
  const g = logoCetak(abu, L);
  cek(g.length === 8 + (L / 8) * 40 && g[4] === L / 8 && g[5] === 0 && g[6] + g[7] * 256 === 40, 'ukuran logo');
  cek(g[8] === 0xff && g[9] === 0, 'titik logo');
  cek(logoCetak(new Uint8Array(L * 10).fill(255), L).length === 0, 'logo putih semua');
  cek(logoCetak(new Uint8Array(L * 10 + 1), L).length === 0 && logoCetak(new Uint8Array(190 * 10), 190).length === 0, 'ukuran logo ngawur');
  const kelabu = logoCetak(new Uint8Array(L * 64).fill(128), L); let hitam = 0; for (const b of kelabu.subarray(8)) for (let i = b; i; i &= i - 1) hitam += 1;
  cek(Math.abs(hitam / (L * 64) - 0.5) < 0.03, 'abu-abu jadi setengah hitam');
  const baris = susunStruk(isi, '58'), tanpa = keEscPos(baris, '58'), pakai = keEscPos(baris, '58', g);
  cek(pakai.length === tanpa.length + g.length + 4 && pakai.slice(2, 5).join() === '27,97,1' && pakai.slice(-20).join() === tanpa.slice(-20).join(), 'nota sesudah logo tetap sama');
  cek(keEscPos(baris, '58', new Uint8Array()).join() === tanpa.join(), 'logo gagal, nota tetap kecetak');
}
/* Label kerjaan: nomornya jadi kode batang, harganya nggak ikut, dan nomor ngawur nggak pernah dikirim ke printer. */
{
  const l = labelKerja({ nomor: '31-012', pelanggan: 'Bu Ani', judul: 'Cuci kiloan', barang: [{ nama: 'Kiloan', jumlah: '10.000', satuan: 'kg', harga: '7000' }], total: '70000', tenggat: '2027-01-02T10:00' });
  const b = susunStruk(l, '58'), byte = [...keEscPos(b, '58')].join();
  cek(b.filter((x) => x.kode).length === 1 && byte.includes([0x1d, 0x6b, 73, 8, 0x7b, 0x42, ...[...'31-012'].map((h) => h.charCodeAt(0)), 0x0a].join()), 'kode batang label');
  cek(b.some((x) => /Kiloan +10 kg/.test(x.teks)) && !b.some((x) => /Rp|7\.?000/.test(x.teks)), 'jumlah utuh, harga nggak ikut');
  cek(b.some((x) => /Selesai +02\/01\/2027 10\.00/.test(x.teks)), 'janji pakai tanggal');
  cek(!susunStruk({ ...l, kode: '1\x1bp' }, '58').some((x) => x.kode), 'nomor ngawur ditolak');
}
if (salah) { console.log(`${salah} dari ${jumlah} gagal`); process.exit(1); }
console.log(`Lolos: ${jumlah} pemeriksaan struk cetak`);
if (process.argv.includes('lihat')) console.log(susunStruk(isi, '58').map((x) => `|${x.tengah ? x.teks.padStart((32 + x.teks.length) >> 1).padEnd(32) : x.teks.padEnd(32)}|`).join('\n'));
