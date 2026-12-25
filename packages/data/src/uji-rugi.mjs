// Uji celah yang bisa bikin toko rugi atau catatannya selisih, dan batas akses karyawan. Jalankan: node src/uji-rugi.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { hargaRugi, hitungBelanja, untungLaporan } = await import('./harga.ts');
const { keRibu, dariRibu } = await import('./hitung.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const peran = (p) => contoh.gantiPeran(p);
const data = () => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); return s.ruang[s.aktif]; };
const tugaskan = (nama) => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); s.ruang[s.aktif].karyawan.forEach((k) => { k.cabang = nama; }); gudang.set('bantuumkm-contoh', JSON.stringify(s)); };
contoh.buka('warung'); peran('pemilik');
const b = (await L.sesi()).data.bisnis[0];
const [c, c2] = b.cabang.map((x) => x.id);
tugaskan(b.cabang[0].nama);
const isi = async (di = c) => (await L.barang(di, '')).data.isi;
const barang = await isi();
const cari = (n) => barang.find((x) => x.nama === n);
const stok = async (n, di = c) => (await isi(di)).find((x) => x.nama === n).stok;
const pilih = (n, j, lebih = {}) => ({ barang_id: cari(n).id, satuan_id: cari(n).satuan[0].id, jumlah: j, ...lebih });
const jual = (x, lebih = {}) => L.jual(c, { isi: x, cara_bayar: 'tunai', diterima: '9999999', ...lebih });
const laci = async () => Number((await L.shift(c)).data.seharusnya);
const lapor = async (di = c) => (await L.laporan(b.id, di, 'hari')).data;
const ubahan = (x, lebih) => ({ jenis: x.jenis, nama: x.nama, satuan_dasar: x.satuan_dasar, harga: x.satuan[0].harga, grosir: x.grosir, kelompok: x.kelompok, satuan_lain: x.satuan.slice(1), ...lebih });
const [beras, telur] = ['Beras', 'Telur ayam'];

// Dikirim ulang karena sinyal jelek atau tombolnya ketekan dua kali: tetap satu nota, satu kali potong stok, satu kali uang.
const id = '11111111-1111-4111-8111-111111111111';
let [s0, l0, n0] = [keRibu(await stok(beras)), await laci(), data().cabang[c].transaksi.length];
const satu = await jual([pilih(beras, '2')], { id_kirim: id, tagih: '32000', diterima: '50000' });
const [dua, tiga] = await Promise.all([1, 2].map(() => jual([pilih(beras, '2')], { id_kirim: id, tagih: '32000', diterima: '50000' })));
cek(satu.ok && dua.data?.id === satu.data.id && tiga.data?.id === satu.data.id && dua.data.kembalian === '18000', 'kirim ulang membuat nota kedua');
cek(s0 - keRibu(await stok(beras)) === 2000 && await laci() - l0 === 32000 && data().cabang[c].transaksi.length === n0 + 1, 'kirim ulang memotong stok atau uang dua kali');
cek(!('modal' in dua.data.baris[0]), 'kirim ulang membocorkan modal');
const bareng = await Promise.all([1, 2, 3].map(() => jual([pilih(beras, '1')], { id_kirim: '22222222-2222-4222-8222-222222222222' })));
cek(new Set(bareng.map((x) => x.data.id)).size === 1, 'tiga kiriman bersamaan jadi tiga nota');

// Harga berubah sesudah uangnya diterima.
await L.ubahBarang(c, cari(beras).id, ubahan(cari(beras), { harga: '17000' }));
[s0, l0] = [keRibu(await stok(beras)), await laci()];
peran('kasir');
const putus = { waktu: new Date().toISOString(), oleh: 'Rina' };
cek(kode(await jual([pilih(beras, '2')], { tagih: '32000', putus })) === 'harga_berubah' && await laci() === l0 && keRibu(await stok(beras)) === s0, 'nota dicatat dengan angka yang beda dari uangnya');
const terkunci = [pilih(beras, '2', { harga: '16000', alasan: 'Harga waktu dijual' })];
cek(kode(await jual(terkunci, { tagih: '32000', putus })) === 'tidak_diizinkan', 'kasir memaksa harga lama sendiri');
peran('manajer');
const beres = await jual(terkunci, { tagih: '32000', putus });
cek(beres.data?.total === '32000' && beres.data.oleh === 'Rina' && beres.data.catatan.includes('internet putus') && await laci() - l0 === 32000, 'manajer membereskan nota yang tertahan');
peran('kasir');
cek((await jual([pilih(beras, '1')], { putus: { ...putus, oleh: 'Dodi' } })).data?.oleh === 'Rina', 'kasir memakai nama orang lain');
peran('pemilik');

// Barang rusak, hilang, dan balik tapi nggak layak: modalnya harus ngurangin untung.
const modal = async (n) => Number((await isi()).find((x) => x.nama === n).modal);
let u0 = untungLaporan(await lapor());
const mt = await modal(telur);
await L.catatRusak(c, cari(telur).id, '2', 'pecah');
cek(u0 - untungLaporan(await lapor()) === mt * 2, 'barang rusak nggak ngurangin untung');
await L.hitungFisik(c, [{ barang_id: cari(telur).id, stok: dariRibu(keRibu(await stok(telur)) - 1500) }]);
cek(u0 - untungLaporan(await lapor()) === mt * 2 + Math.round(mt * 1.5), 'stok hilang waktu dihitung nggak ngurangin untung');
await L.hitungFisik(c, [{ barang_id: cari(telur).id, stok: dariRibu(keRibu(await stok(telur)) + 1500) }]);
cek(u0 - untungLaporan(await lapor()) === mt * 2, 'salah hitung yang dibetulin nggak balik');
u0 = untungLaporan(await lapor());
const nota = (await jual([pilih(telur, '1')])).data;
await L.kembalikan(c, nota.id, { baris: null, layak: false, alasan: 'pecah' });
cek(u0 - untungLaporan(await lapor()) === mt, 'retur yang nggak layak jual harus rugi sebesar modalnya');
u0 = untungLaporan(await lapor());
const nota2 = (await jual([pilih(telur, '1')])).data;
await L.kembalikan(c, nota2.id, { baris: null, layak: true, alasan: 'salah ambil' });
cek(u0 === untungLaporan(await lapor()), 'retur yang layak jual harusnya impas');
peran('manajer');
cek((await lapor()).susut === null && (await lapor()).modal === null, 'nilai susut bocor ke yang nggak boleh lihat modal');
peran('pemilik');
const kirim = (await L.kirimStok(c, { ke: c2, catatan: '', baris: [{ barang_id: cari(telur).id, jumlah: '3' }] })).data;
cek(kode(await L.hapusBarang(c, cari(telur).id)) === 'ok' && data().cabang[c].barang.some((x) => x.id === cari(telur).id && x.arsip), 'barang yang lagi di jalan terhapus');
await L.pulihkanBarang(c, cari(telur).id);
u0 = untungLaporan(await lapor(c2));
await L.terimaStok(c2, kirim.id, { diterima: ['2'], alasan: 'pecah di jalan' });
cek(u0 - untungLaporan(await lapor(c2)) === mt, 'yang hilang di jalan nggak ngurangin untung');

// Uang di pemasok: dibayar lunas, barangnya dibalikin, uangnya harus bisa dicatat balik.
await L.catatLaci(c, { jenis: 'setor', jumlah: '500000', alasan: 'modal' });
const beli = (await L.tambahBelanja(c, { dari: 'Agen Uji', baris: [{ barang_id: cari(telur).id, jumlah: '10', total: '270000' }] })).data;
await L.terimaBelanja(c, beli.id); await L.bayarBelanja(c, beli.id, '270000', 'tunai');
cek(kode(await L.uangBalikPemasok(c, beli.id, '1', 'tunai')) === 'isian_salah', 'uang balik padahal nggak ada kelebihan');
await L.returBelanja(c, beli.id, { jumlah: ['2'], alasan: 'busuk' });
const punya = async () => (await L.belanja(c)).data.isi.find((x) => x.id === beli.id);
cek(hitungBelanja(await punya()).sisa === -54000, 'kelebihan bayar ke pemasok');
l0 = await laci();
const k0 = Number((await lapor()).uang_keluar);
cek(kode(await L.uangBalikPemasok(c, beli.id, '54001', 'tunai')) === 'isian_salah' && kode(await L.uangBalikPemasok(c, beli.id, '54000', 'tunai')) === 'ok', 'terima uang balik');
cek(hitungBelanja(await punya()).sisa === 0 && await laci() - l0 === 54000 && k0 - Number((await lapor()).uang_keluar) === 54000, 'uang balik nggak nyambung ke laci dan laporan');
const rinci = (await L.shift(c)).data;
cek(Number(rinci.tunai_masuk) >= 54000 && Number(rinci.tunai_keluar) >= 0, 'uang balik pemasok kecatat sebagai keluar minus');
peran('stok');
cek(kode(await L.uangBalikPemasok(c, beli.id, '1', 'tunai')) === 'tidak_diizinkan', 'penjaga stok memegang uang pemasok');
peran('pemilik');

// Laci nggak bisa minus.
const lebih = String(await laci() + 1);
cek(kode(await L.catatPengeluaran(c, { untuk: 'x', kelompok: 'Lainnya', jumlah: lebih, cara: 'tunai' })) === 'laci_kurang', 'pengeluaran melebihi laci');
cek(kode(await L.catatPengeluaran(c, { untuk: 'x', kelompok: 'Lainnya', jumlah: lebih, cara: 'transfer' })) === 'ok', 'transfer nggak ikut laci');
const besar = (await L.tambahBelanja(c, { dari: 'Agen Uji', baris: [{ barang_id: cari(beras).id, jumlah: '1000', total: '14000000' }] })).data;
cek(kode(await L.bayarBelanja(c, besar.id, '14000000', 'tunai')) === 'laci_kurang' && await laci() >= 0, 'bayar pemasok melebihi laci');
await L.batalkanBelanja(c, besar.id);

// Batas utang dan harga khusus cuma diatur yang berhak.
const joko = (await L.pelanggan(b.id)).data.isi.find((p) => p.nama === 'Pak Joko');
await L.aturHarga(b.id, { kelompok: [{ id: '', nama: 'Member', asal: false }], sales: { cara: 'usaha', persen: 0 } });
const member = (await L.sesi()).data.bisnis[0].kelompok_harga[0].id;
await L.ubahPelanggan(b.id, joko.id, { nama: joko.nama, nomor_wa: joko.nomor_wa, batas: '50000' });
peran('kasir');
for (const [n, x] of Object.entries({ naik: { batas: '9000000' }, lepas: { batas: null }, kelompok: { batas: '50000', kelompok: member } })) cek(kode(await L.ubahPelanggan(b.id, joko.id, { nama: joko.nama, nomor_wa: joko.nomor_wa, ...x })) === 'isian_salah', `kasir melonggarkan pelanggan: ${n}`);
cek(kode(await L.ubahPelanggan(b.id, joko.id, { nama: 'Pak Joko', nomor_wa: '081234567899', batas: '50000', kelompok: null })) === 'ok', 'kasir membetulkan nomor');
cek(kode(await L.tambahPelanggan(b.id, { nama: 'Teman kasir', nomor_wa: null, kelompok: member })) === 'isian_salah', 'kasir bikin pelanggan harga khusus');

// Karyawan cuma di cabang tugasnya.
for (const p of ['kasir', 'manajer', 'stok']) {
  peran(p);
  const tolak = [L.barang(c2, ''), L.transaksi(c2), L.shift(c2), L.jual(c2, { isi: [], cara_bayar: 'tunai', diterima: '0' }), L.pengeluaran(c2), L.belanja(c2), L.kirimStok(c2, { ke: c, catatan: '', baris: [] }), L.tahanan(c2), L.permintaan(c2), L.ringkasan(b.id, c2, 'hari'), L.laporan(b.id, c2, 'hari')];
  for (const [n, h] of (await Promise.all(tolak)).entries()) cek(kode(h) === 'tidak_diizinkan', `${p} masuk cabang lain lewat jalur ke-${n}`);
  cek((await L.sesi()).data.penugasan[0].cabang_id === c, `${p} nggak tahu cabang tugasnya`);
}
peran('manajer');
cek((await L.laporan(b.id, null, 'hari')).data.cabang.length === 1, 'manajer melihat gabungan semua cabang');
peran('pemilik');
cek((await L.laporan(b.id, null, 'hari')).data.cabang.length === 2 && (await L.sesi()).data.penugasan[0].cabang_id === null, 'pemilik ikut terbatas');

// Harga yang diam-diam diganti lalu dibalikin tetap ada jejaknya.
await L.aktifkanMfa('123456');
const jejak = async () => (await L.aktivitas(b.id)).data.isi.length;
const [mi, j0] = [(await isi()).find((x) => x.nama === 'Mi goreng'), await jejak()];
await L.ubahBarang(c, mi.id, ubahan(mi, { promo: { harga: '1', mulai: '2026-01-01', selesai: '2099-01-01' } }));
await L.ubahBarang(c, mi.id, ubahan(mi, { promo: null }));
cek(await jejak() - j0 === 2, 'ganti promo nggak kecatat');
cek(JSON.stringify(hargaRugi(3000, { satuan: [{ nama: 'pcs', faktor: '1', harga: '3500' }, { nama: 'dus', faktor: '40', harga: '100000' }], grosir: ['2900'], promo: '3100' })) === '["harga dus","harga grosir"]', 'peringatan jual rugi');

// Angka aneh ditolak di semua pintu uang dan stok.
for (const x of ['-1', '1.5', '1e9', 'NaN', '', ' ', '9999999999999']) {
  cek(kode(await L.catatPengeluaran(c, { untuk: 'x', kelompok: 'x', jumlah: x, cara: 'transfer' })) === 'isian_salah', `pengeluaran ${x}`);
  cek(kode(await L.bayarUtang(c, joko.id, x, 'transfer')) === 'isian_salah', `pelunasan ${x}`);
  cek(kode(await L.catatLaci(c, { jenis: 'setor', jumlah: x, alasan: 'x' })) === 'isian_salah', `laci ${x}`);
  cek(kode(await jual([pilih(beras, '1')], { diterima: x })) !== 'ok' || x === '9999999999999', `uang diterima ${x}`);
}
for (const x of ['-1', '0', '0.0001', '1e3', 'NaN', '', '1,5']) {
  cek(kode(await jual([pilih(beras, x)])) === 'isian_salah', `jual jumlah ${x}`);
  cek(kode(await L.catatRusak(c, cari(beras).id, x, 'x')) === 'isian_salah', `rusak ${x}`);
}
cek(kode(await jual([pilih(beras, '999999')], { diterima: '99999999999' })) === 'stok_kurang', 'jual melebihi stok');

// Sehari penuh, dijumlah tangan: laci dan stok harus sama persis dengan semua catatannya.
const d = data().cabang[c];
const kas = Number(d.shift.modal_awal) + d.transaksi.filter((t) => t.waktu >= d.shift.dibuka).flatMap((t) => t.bayar ?? [{ cara: t.cara_bayar, jumlah: t.total }]).filter((x) => x.cara === 'tunai').reduce((a, x) => a + Number(x.jumlah), 0)
  - d.pengeluaran.filter((p) => !p.dibatalkan && (p.cara ?? 'tunai') === 'tunai' && p.waktu >= d.shift.dibuka).reduce((a, p) => a + Number(p.jumlah), 0) - d.belanja.flatMap((x) => x.bayar ?? []).filter((x) => x.cara === 'tunai' && x.waktu >= d.shift.dibuka).reduce((a, x) => a + Number(x.jumlah), 0)
  + d.laci.reduce((a, x) => a + (x.jenis === 'setor' ? 1 : -1) * Number(x.jumlah), 0);
cek(await laci() === kas, `laci beda dari catatannya ${await laci()} ${kas}`);
cek(kode(await L.tutupShift(c, String(kas - 5000), '')) === 'isian_salah' && kode(await L.tutupShift(c, `0${kas}`, null)) === 'ok', 'tutup kasir');
cek(kode(await jual([pilih(beras, '1')])) === 'shift_tutup' && (await jual([pilih(beras, '2')], { id_kirim: id })).data?.id === satu.data.id, 'sesudah tutup');
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan rugi dan akses`);
process.exitCode = salah ? 1 : 0;
