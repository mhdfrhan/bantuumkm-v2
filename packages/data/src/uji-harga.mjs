// Uji mesin harga dengan contoh hitungan di docs/rancangan. Jalankan: node src/uji-harga.mjs
import './uji-muat.mjs';
const H = await import('./harga.ts');
let [salah, jumlah] = [0, 0];
const sama = (dapat, harap, teks) => { jumlah += 1; if (JSON.stringify(dapat) !== JSON.stringify(harap)) { salah += 1; console.log('GAGAL', teks, 'dapat', JSON.stringify(dapat), 'harusnya', JSON.stringify(harap)); } };
const baris = (harga, jumlah, lebih = {}) => ({ barang_id: 'x', nama: 'X', jumlah, satuan: 'pcs', faktor: '1', harga: String(harga), total: '0', kembali: '0', ...lebih });
const rp = (nilai) => ({ jenis: 'rupiah', nilai: String(nilai) });
const ps = (nilai) => ({ jenis: 'persen', nilai: String(nilai) });
const totalnya = (h) => h.baris.map((b) => b.total);

// Dua diskon: A 35.000 lalu 3.500, B 15.000 lalu 1.500.
const dua = H.hitungNota([baris(20000, '2', { diskon: rp(5000) }), baris(15000, '1')], ps(10));
sama([dua.total, dua.potongNota, totalnya(dua), dua.baris.map((b) => b.potong_nota)], [45000, 5000, ['31500', '13500'], ['3500', '1500']], 'dua diskon');
sama(H.hitungNota(dua.baris, ps(10)).total, 45000, 'dihitung ulang tidak berubah');
sama(H.hitungNota(dua.baris, null).total, 50000, 'diskon nota dilepas');
// Sisa pembulatan: jumlah baris selalu sama dengan total.
sama(H.bagiRata(100, [1, 1, 1]), [34, 33, 33], 'sisa pembulatan jatuh ke atas');
for (let n = 1; n <= 400; n += 1) {
  const bobot = [n * 37 % 9973, n * 911 % 12007, n * 13 % 401, 1];
  const semua = bobot.reduce((a, b) => a + b, 0);
  const potong = n * 7919 % (semua + 1);
  const b = H.bagiRata(potong, bobot);
  if (b.reduce((a, x) => a + x, 0) !== potong || b.some((x, i) => x < 0 || x > bobot[i])) sama(b, potong, `bagi rata ke-${n}`);
}
// Diskon melewati harga dan isian aneh ditolak.
for (const p of [rp(16001), ps(101), ps('-1'), ps('abc'), rp('1.5'), rp(-5)]) sama(H.hitungNota([baris(16000, '1', { diskon: p })]).salah, 'baris', `diskon ${p.nilai} ${p.jenis}`);
sama(H.hitungNota([baris(16000, '1')], rp(16001)).salah, 'nota', 'diskon nota lewat total');
sama(H.hitungNota([baris(16000, '1')], ps(100)).total, 0, 'gratis boleh nol');
// Beras: seperempat kilo 4.000 untung 500, sepuluh ribu dapat 625 gram.
sama(H.hitungNota([baris(16000, '0.25')]).total, 4000, 'seperempat kilo');
sama(H.untungBaris({ ...baris(16000, '0.25', { modal: '14000' }), total: '4000' }), 500, 'untung seperempat kilo');
sama(H.jumlahSenilai('16000', '10000'), '0.625', 'beras sepuluh ribu');
sama(H.hitungNota([baris(15000, H.jumlahSenilai('15000', '10000'), { senilai: '10000' })]).total, 10000, 'senilai uangnya pas');
// Harga termurah yang berlaku, kecuali harga aplikasi.
const kopi = { grosir: [{ min: '10', harga: '17000' }], promo: { harga: '16500', mulai: '2026-12-01', selesai: '2026-12-31' }, harga_kelompok: { member: '16000', antar: '22000' } };
const s = { id: 's', nama: 'cup', faktor: '1', harga: '18000', kode: null };
const harga = (n, cara) => { const h = H.hargaBerlaku(kopi, s, n, { bertingkat: true, hariIni: '2026-12-23', ...cara }); return `${h.jenis} ${h.harga}`; };
sama([harga('1', { hariIni: '2027-01-01' }), harga('10', { hariIni: '2027-01-01' }), harga('10', {}), harga('1', { kelompok: 'member' }), harga('1', { kelompok: 'member', asal: 'antar' }), harga('10', { bertingkat: false, hariIni: '2026-11-30' })],
  ['jual 18000', 'grosir 17000', 'promo 16500', 'kelompok 16000', 'aplikasi 22000', 'jual 18000'], 'harga berlaku');
// Retur sedikit-sedikit dari baris berdiskon jumlahnya tetap pas.
const b3 = { ...baris(3333, '3'), total: '10000' };
const r = []; for (let n = 0; n < 3; n += 1) { r.push(H.nilaiRetur(b3, '1')); b3.kembali = String(n + 1); }
sama([r.reduce((a, x) => a + x, 0), r], [10000, [3333, 3334, 3333]], 'retur satu-satu');
// HPP kopi susu 7.812, untung 10.188.
const bahan = (id, modal, lebih = {}) => ({ id, nama: id, modal: String(modal), stok: '1000', resep: [], ...lebih });
const semua = [bahan('susu', 27), bahan('kopi', 160)];
const kopsus = { id: 'k', nama: 'k', stok: null, modal: '0', resep: [{ barang_id: 'susu', jumlah: '120' }, { barang_id: 'kopi', jumlah: '15' }], hpp: { biaya: [{ jenis: 'bahan', nama: 'gula', biaya: '700' }, { jenis: 'kemasan', nama: 'cup', biaya: '1100' }], susut: '5', hasil: '1' } };
const h = H.hitungHpp(kopsus, semua);
sama([h.bahan, h.kemasan, h.susut, h.total], [5640, 1100, 372, 7812], 'HPP kopi susu');
sama([H.bagianUntung(18000, 7812), 16200 - 7812], [566, 8388], 'bagian untung kopi susu');
sama(H.hitungHpp({ ...kopsus, hpp: { ...kopsus.hpp, hasil: '24', susut: '0' } }, semua).total, 310, 'dibagi hasil 24');
sama([H.hitungHpp(kopsus, [semua[0], bahan('kopi', 0)]).total, H.hitungHpp(kopsus, [semua[0], bahan('kopi', 0)]).belum], [null, ['kopi']], 'modal bahan kosong');
// Setengah jadi dihitung sampai bawah, yang memutar ketahuan dan tidak membuat macet.
const sirup = { ...bahan('sirup', 0), stok: null, resep: [{ barang_id: 'susu', jumlah: '10' }], hpp: { biaya: [], susut: '0', hasil: '1' } };
sama(H.modalBarang({ ...bahan('es', 0), stok: null, resep: [{ barang_id: 'sirup', jumlah: '2' }], hpp: { biaya: [], susut: '0', hasil: '1' } }, [...semua, sirup]), 540, 'setengah jadi');
sama([H.memutar('susu', ['sirup'], [...semua, sirup]), H.memutar('kopi', ['sirup'], [...semua, sirup])], [true, false], 'rincian memutar');
const putar = { ...sirup, resep: [{ barang_id: 'sirup', jumlah: '1' }] };
sama(H.modalBarang(putar, [putar]), null, 'rincian memutar tidak macet');
sama(H.modalBarang({ ...bahan('p', 0), stok: null, isi_paket: [{ barang_id: 'susu', jumlah: '2' }, { barang_id: 'kopi', jumlah: '1' }] }, semua), 214, 'modal paket dari isinya');
// Sales: 100.000 dijual 115.000, selisih 15.000. Dijual 90.000 itu diskon.
const tawar = (h2) => H.hitungNota([baris(h2, '1', { harga_awal: '100000' })]).baris;
sama([H.selisihSales(tawar(115000)), H.selisihSales(tawar(90000)), H.potonganBaris(tawar(90000)[0]), H.tambahanBaris(tawar(115000)[0]), H.persenPotongan(tawar(90000))], [15000, 0, 10000, 15000, 10], 'selisih sales');
sama([H.hakSales(15000, { cara: 'usaha', persen: 0 }), H.hakSales(15000, { cara: 'sales', persen: 0 }), H.hakSales(15000, { cara: 'bagi', persen: 60 })], [0, 15000, 9000], 'hak sales');
const nota = { total: '115000', utang: '115000', baris: tawar(115000), sales: { nama: 'A', selisih: '15000', hak: '15000' } };
sama([H.hakCair(nota), H.hakCair({ ...nota, utang: '0' }), H.hakCair({ ...nota, utang: '0', baris: [{ ...nota.baris[0], kembali: '1' }] })], [0, 15000, 0], 'hak sales cair');
sama([H.hargaDariModal(14000, ps(15)), H.hargaDariModal(14000, rp(2000)), H.naikDariModal(16000, 14000), H.bagianUntung(16000, 14000)], [16100, 16000, 143, 125], 'harga dari modal');
sama(H.persenPotongan(H.hitungNota([baris(16000, '1', { diskon: rp(1601) })]).baris), 10.01, 'batas 10 persen tidak bocor');
const campur = { total: '50000', cara_bayar: 'tunai', bayar: [{ cara: 'tunai', jumlah: '30000' }, { cara: 'nanti', jumlah: '20000' }] };
sama([H.uangLewat(campur, 'tunai'), H.uangDiterima(campur)], [30000, 30000], 'bayar campur');
// Contoh pemilik: mi goreng satuan 3.500, beli 3 satunya 3.200, beli 5 satunya 3.000.
const mi = { grosir: [{ min: '3', harga: '3200' }, { min: '5', harga: '3000' }], satuan: [{ id: 'a', nama: 'bungkus', faktor: '1', harga: '3500' }], promo: null, harga_kelompok: {} };
const beli = (n) => { const x = H.hargaBerlaku(mi, mi.satuan[0], n, { bertingkat: true }); return H.hitungNota([baris(x.harga, n)]).total; };
sama(['1', '2', '3', '4', '5', '6', '12'].map(beli), [3500, 7000, 9600, 12800, 15000, 18000, 36000], 'harga bertingkat mi goreng');
sama(H.hargaBerlaku(mi, mi.satuan[0], '5', { bertingkat: false }).harga, '3500', 'fiturnya mati, harga biasa');
console.log(`${jumlah - salah} dari ${jumlah} uji harga lolos`);
process.exit(salah ? 1 : 0);
