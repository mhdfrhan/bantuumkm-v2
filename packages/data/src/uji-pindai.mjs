// Uji pembaca barcode: pemindai dikenali, ketikan orang tidak. Jalankan: node src/uji-pindai.mjs
import './uji-muat.mjs';
const { pembacaKode, cariKode, pakaiKode } = await import('./pindai.ts');
let [salah, jumlah] = [0, 0];
const sama = (dapat, harap, teks) => { jumlah += 1; if (JSON.stringify(dapat) !== JSON.stringify(harap)) { salah += 1; console.log('GAGAL', teks, 'dapat', JSON.stringify(dapat), 'harusnya', JSON.stringify(harap)); } };
/** Menekan tombol satu-satu dengan jeda tertentu, lalu memberi tahu kode yang kebaca. */
const ketik = (baca, teks, jeda, { akhir = 'Enter', mulai = 1000 } = {}) => {
  let t = mulai; const dapat = [];
  for (const k of [...teks, ...(akhir ? [akhir] : [])]) { const { kode } = baca.tekan(k, t); if (kode) dapat.push(kode); t += jeda; }
  const sisa = akhir ? null : baca.selesai();
  return sisa ? [...dapat, sisa] : dapat;
};
const INDOMIE = '089686010947';
sama(ketik(pembacaKode(), INDOMIE, 8), [INDOMIE], 'pemindai kabel');
sama(ketik(pembacaKode(), INDOMIE, 35), [INDOMIE], 'pemindai Bluetooth yang lebih lambat');
sama(ketik(pembacaKode(), INDOMIE, 8, { akhir: 'Tab' }), [INDOMIE], 'ditutup Tab');
sama(ketik(pembacaKode(), INDOMIE, 8, { akhir: '' }), [INDOMIE], 'tanpa penutup');
sama(ketik(pembacaKode(), 'BRG-0012', 10), ['BRG-0012'], 'kode bikinan toko');
sama(ketik(pembacaKode(), 'kopi susu', 120), [], 'orang ngetik biasa');
sama(ketik(pembacaKode(), '15000000', 60), [], 'orang ngetik angka cepat');
sama(ketik(pembacaKode(), '15000', 5), [], 'terlalu pendek buat barcode');
sama(ketik(pembacaKode(), '1234567', 5, { akhir: '' }), [], 'pendek tanpa penutup');
sama(ketik(pembacaKode(), 'kopi susu', 8), [], 'tempelan yang ada spasinya');
{ const b = pembacaKode(); const dapat = []; for (let i = 0; i < 20; i += 1) { const { kode } = b.tekan('0', 1000 + i * 30, i > 0); if (kode) dapat.push(kode); } b.tekan('Enter', 1700); sama([dapat, b.selesai()], [[], null], 'tombol ditahan'); }
{ const b = pembacaKode(); const dapat = [...ketik(b, INDOMIE, 8), ...ketik(b, '8991002101234', 8, { mulai: 1400 }), ...ketik(b, INDOMIE, 8, { mulai: 1800 })]; sama(dapat, [INDOMIE, '8991002101234', INDOMIE], 'banyak barang berurutan'); }
{ const b = pembacaKode(); b.tekan('4', 100); b.tekan('2', 300); sama(ketik(b, INDOMIE, 8, { mulai: 900 }), [INDOMIE], 'ketikan sebelumnya nggak ikut kebawa'); }
{ const b = pembacaKode(); let t = 0; const dapat = []; for (const k of ['Shift', 'A', 'Shift', 'B', '1', '2', '3', '4', 'Enter']) { const { kode } = b.tekan(k, t += 6); if (kode) dapat.push(kode); } sama(dapat, ['AB1234'], 'huruf besar'); }
const barang = [{ id: 'a', nama: 'Air', arsip: false, satuan: [{ id: 'a1', kode: '111111', faktor: '1' }, { id: 'a6', kode: '666666', faktor: '6' }] }, { id: 'b', nama: 'Lama', arsip: true, satuan: [{ id: 'b1', kode: '222222', faktor: '1' }] }];
sama([cariKode(barang, '666666')?.satuan, cariKode(barang, '222222'), cariKode(barang, '333333')], ['a6', null, null], 'pak ketemu paknya, arsip nggak ikut');
const pakai = (pola, subkategori) => pakaiKode({ pola, subkategori });
sama([pakai('retail', 'kelontong'), pakai('retail', 'buah'), pakai('wholesale', 'b2b'), pakai('repair', 'motor'), pakai('production', 'bottle')], [true, false, true, true, true], 'usaha yang pakai kode');
sama([pakai('fnb', 'cafe'), pakai('booking', 'barber'), pakai('project', 'event'), pakai('digital', 'pulsa'), pakai('work', 'laundry_kg'), pakai('rental', 'alat')], [false, false, false, false, false, false], 'usaha yang nggak perlu');
console.log(`${jumlah - salah} dari ${jumlah} uji pindai lolos`);
process.exit(salah ? 1 : 0);
