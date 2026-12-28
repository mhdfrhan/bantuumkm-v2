// Uji membaca berkas barang dan isian AI yang dipakai web dan HP. Jalankan: node src/uji-impor.mjs
import './uji-muat.mjs';
const { bacaImpor, CONTOH_IMPOR, MAKS_IMPOR } = await import('./impor-barang.ts');
const { tulisCsv } = await import('./csv.ts');
const { barisBarangAI, belanjaAI, kirimBarangAI, periksaBarangAI } = await import('./isi-ai.ts');
let [salah, jumlah] = [0, 0];
const cek = (teks, a, b) => { jumlah += 1; if (JSON.stringify(a) !== JSON.stringify(b)) { salah += 1; console.log(`GAGAL ${teks}: ${JSON.stringify(a)} seharusnya ${JSON.stringify(b)}`); } };
const contoh = bacaImpor(tulisCsv(CONTOH_IMPOR), true);
cek('contohnya sendiri terbaca', contoh.map((x) => [x.isi.nama, x.isi.harga, x.isi.stok, x.isi.modal, x.salah]), [['Beras', '16000', '12.5', '14200', null], ['Sabun cuci', '5500', '24', '4700', null]]);
cek('tanpa izin modal', 'modal' in bacaImpor(tulisCsv(CONTOH_IMPOR), false)[0].isi, false);
cek('alasannya', bacaImpor('nama,harga,stok\nGula,17000,1\ngula,1,1\n,500,\nTeh,abc,\nKopi,0,\nMi,3000,1x', false).map((x) => x.salah), [null, 'Namanya dobel di berkas ini', 'Namanya kosong', 'Harganya belum benar', 'Harganya belum benar', 'Stoknya belum benar']);
for (const [t, x] of [['tanpa judul', 'Gula,17000'], ['kosong', ''], ['cuma judul', 'nama,harga'], ['kebanyakan', `nama,harga\n${Array.from({ length: MAKS_IMPOR + 1 }, (_, i) => `B${i},1`).join('\n')}`]]) cek(t, typeof bacaImpor(x, false), 'string');
const baris = (x) => ({ nama: '', satuan: '', kelompok: '', harga: null, modal: null, jumlah: null, total: null, tingkat: [], cek: [], ...x });
const isi = barisBarangAI({ baris: [baris({ nama: 'Gula', harga: '17000', jumlah: '2.5', cek: ['harga'] }), baris({ nama: 'gula ', harga: '1' }), baris({ nama: 'Teh' })] }, 'pcs');
const p = periksaBarangAI(isi, [{ nama: 'Teh' }]);
cek('kurangnya', p.map((x) => x.kurang), [false, true, true]);
cek('angka karangan ditandai sampai disentuh', [!!p[0].harga, !!periksaBarangAI([{ ...isi[0], harga: '16500' }], [])[0].harga], [true, false]);
cek('jasa yang punya stok jadi barang', kirimBarangAI(isi, 'jasa', { modal: false, grosir: false }).map((x) => [x.jenis, x.stok, 'modal' in x]), [['barang', '2.5', false], ['jasa', null, false], ['jasa', null, false]]);
const gula = { id: 'g', nama: 'Gula pasir', satuan: [{ nama: 'kg', faktor: '1' }, { nama: 'karung', faktor: '50' }] };
const b = belanjaAI({ baris: [baris({ nama: 'gula pasir', jumlah: '2', satuan: 'karung', total: '1500000' }), baris({ nama: 'Gula pasir', jumlah: '1' }), baris({ nama: 'Batu' })] }, [gula]);
cek('belanja', [b.masuk.map((x) => [x.barang_id, x.jumlah, x.total]), b.lewat.length], [[['g', '100', '1500000']], 2]);
if (salah) { console.log(`${salah} dari ${jumlah} gagal`); process.exit(1); }
console.log(`Lolos: ${jumlah} pemeriksaan impor dan isian AI`);
