// Membuat contoh hitungan dari mesin hitung tampilan, lalu server Go wajib mendapat angka yang sama.
// Jalankan: node src/uji-hitungan-server.mjs. Tambah --tulis kalau aturannya memang diubah, lalu jalankan go test ./internal/money.
import './uji-muat.mjs';
import { readFileSync, writeFileSync } from 'node:fs';

const { kaliRupiah, dariRibu } = await import('./hitung.ts');
const { hitungNota, nilaiRetur } = await import('./harga.ts');
const berkas = new URL('../../../contracts/hitungan.json', import.meta.url);

let benih = 20261224;
const acak = (sampai) => { benih = (benih * 48271) % 2147483647; return benih % sampai; };
const pilih = (isi) => isi[acak(isi.length)];
const hargaAcak = () => String(pilih([acak(100), acak(2000) * 25, acak(200) * 500, acak(5_000_000)]));
const jumlahAcak = () => dariRibu(pilih([1 + acak(20), 1 + acak(999), (1 + acak(40)) * 250, (1 + acak(60)) * 1000, 1 + acak(500_000)]));
const diskonAcak = () => pilih([null, null, { jenis: 'persen', nilai: String(acak(101)) }, { jenis: 'persen', nilai: `${acak(100)}.${1 + acak(99)}` }, { jenis: 'rupiah', nilai: String(acak(20_000)) }, { jenis: 'rupiah', nilai: '0' }, { jenis: 'persen', nilai: '' }]);

const kali = [['16000', '0.25'], ['3', '0.5'], ['1', '0.499'], ['5', '0.1'], ['999999999999', '1'], ['987654321', '98765.432'], ['999999999', '999999.999'], ...Array.from({ length: 243 }, () => [hargaAcak(), jumlahAcak()])]
  .map(([harga, jumlah]) => ({ harga, jumlah, hasil: String(kaliRupiah(harga, jumlah)) }));

const nota = [
  { baris: [{ harga: '20000', jumlah: '2', diskon: { jenis: 'rupiah', nilai: '5000' } }, { harga: '15000', jumlah: '1' }], diskon: { jenis: 'persen', nilai: '10' } },
  { baris: [{ harga: '1', jumlah: '1' }, { harga: '1', jumlah: '1' }, { harga: '1', jumlah: '1' }], diskon: { jenis: 'rupiah', nilai: '1' } },
  { baris: [{ harga: '16000', jumlah: '1' }], diskon: { jenis: 'persen', nilai: '100' } },
  { baris: [{ harga: '16000', jumlah: '1' }], diskon: { jenis: 'persen', nilai: '100.01' } },
  { baris: [{ harga: '16000', jumlah: '1' }], diskon: { jenis: 'rupiah', nilai: '16001' } },
  { baris: [{ harga: '16000', jumlah: '1', diskon: { jenis: 'persen', nilai: '-1' } }] },
  { baris: [{ harga: '15000', jumlah: '0.667', senilai: '10000' }, { harga: '0', jumlah: '3' }], diskon: { jenis: 'persen', nilai: '12.5' } },
  ...Array.from({ length: 293 }, () => ({
    baris: Array.from({ length: 1 + acak(7) }, () => ({ harga: hargaAcak(), jumlah: jumlahAcak(), diskon: diskonAcak(), ...(acak(9) === 0 && { senilai: String(500 * (1 + acak(60))) }) })),
    diskon: diskonAcak(),
  })),
].map((n) => {
  const h = hitungNota(n.baris.map((b) => ({ barang_id: 'x', nama: 'x', satuan: 'pcs', faktor: '1', total: '0', kembali: '0', ...b })), n.diskon);
  return { ...n, hasil: 'salah' in h ? null : { total: String(h.total), potongNota: String(h.potongNota), baris: h.baris.map((b) => [b.total, b.potong_nota ?? '0']) } };
});

const retur = Array.from({ length: 150 }, () => {
  const bagian = Array.from({ length: 1 + acak(5) }, () => pilih([1, 1 + acak(900), 1000 * (1 + acak(5))]));
  const [total, jumlah] = [hargaAcak(), dariRibu(bagian.reduce((a, b) => a + b, 0))];
  let sudah = 0;
  return { total, jumlah, langkah: bagian.map(dariRibu), hasil: bagian.map((b) => { const n = nilaiRetur({ total, jumlah, kembali: dariRibu(sudah) }, dariRibu(b)); sudah += b; return String(n); }) };
});

const isi = `{\n${Object.entries({ kali, nota, retur }).map(([k, v]) => `"${k}": [\n${v.map((x) => JSON.stringify(x)).join(',\n')}\n]`).join(',\n')}\n}\n`;
if (process.argv.includes('--tulis')) writeFileSync(berkas, isi);
const sama = readFileSync(berkas, 'utf8').replace(/\r/g, '') === isi;
console.log(sama ? `${kali.length + nota.length + retur.length} hitungan sama dengan contracts/hitungan.json` : 'GAGAL hitungan tampilan berubah dari contracts/hitungan.json');
process.exit(sama ? 0 : 1);
