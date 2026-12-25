// Uji struk printer thermal 58 mm dan 80 mm. Jalankan: node src/uji-cetak.mjs
import './uji-muat.mjs';
const { susunStruk, keEscPos, hurufCetak, KOLOM } = await import('./cetak.ts');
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
if (salah) { console.log(`${salah} dari ${jumlah} gagal`); process.exit(1); }
console.log(`Lolos: ${jumlah} pemeriksaan struk cetak`);
if (process.argv.includes('lihat')) console.log(susunStruk(isi, '58').map((x) => `|${x.tengah ? x.teks.padStart((32 + x.teks.length) >> 1).padEnd(32) : x.teks.padEnd(32)}|`).join('\n'));
