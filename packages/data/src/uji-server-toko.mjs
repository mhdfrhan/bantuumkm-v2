// Memanggil semua fungsi toko lewat penerjemah yang sama dengan layar, ke server percobaan yang lagi jalan. Bikin usaha uji baru, jadi jangan diarahkan ke server asli.
// Jalankan: ALAMAT_UJI=http://127.0.0.1:8080 ASAL_UJI=http://localhost:3004 node src/uji-server-toko.mjs kelontong
// PERINTAH_SQL diisi program yang menjalankan satu perintah SQL, supaya paketnya bisa dinaikkan dan pindah stok antar cabang ikut diuji.
import './uji-muat.mjs';
const { ALAMAT_UJI, ASAL_UJI = 'http://localhost:3000', PERINTAH_SQL } = process.env;
if (!ALAMAT_UJI) { console.log('Dilewati: isi ALAMAT_UJI dengan alamat server percobaan'); process.exit(0); }
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(ALAMAT_UJI)) { console.log('Cuma boleh ke server di laptop sendiri'); process.exit(1); }
const { buatLayananServer } = await import('./layanan-server.ts');
const asli = globalThis.fetch;
const orang = () => { const jar = new Map(); return async (url, o) => { await new Promise((r) => setTimeout(r, 70)); return asli(url, { ...o, headers: { ...o.headers, Origin: ASAL_UJI, Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }).then((r) => { for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar.set(k, v.join('=')); } return r; }); }; };
let n = 0, gagal = 0;
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a?.slice(0, 400)} seharusnya ${b}`); } };
const isi = (nama, h) => { n += 1; if (!h.ok) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(h.galat)}`); } return h.data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const buat = async (subkategori, modul = []) => {
  globalThis.fetch = orang();
  const L = buatLayananServer(ALAMAT_UJI);
  const wa = '0812' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  const s = isi('daftar', await L.daftar({ nama: 'Pemilik Uji', nomor_wa: wa, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true, usaha: { nama_usaha: 'Toko Uji', subkategori, jumlah_cabang: 1, modul_tambahan: modul }, pengajuan: null }));
  return { L, s, b: s.bisnis[0], c: s.bisnis[0].cabang[0].id };
};
const mulai = Date.now();
const { L, b, c } = await buat(process.argv[2] ?? 'kelontong', ['satuan', 'harga_bertingkat', 'bayar_nanti', 'kedaluwarsa', 'resep']);
for (const f of ['satuan', 'harga_bertingkat', 'bayar_nanti', 'kedaluwarsa', 'resep', 'pindah_stok', 'wadah']) { const h = await L.aturFitur(b.id, f, true); if (!h.ok) console.log('fitur', f, h.galat.kode, h.galat.pesan); }
isi('modul', await L.modul(b.id, c));
// Barang
const beras = isi('tambah beras', await L.tambahBarang(c, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '14000', stok: '50', modal: '12000', kelompok: 'Sembako', batas_menipis: '5', kode: '8991', satuan_lain: [{ nama: 'karung', faktor: '25', harga: '340000', kode: '8992' }], grosir: [{ min: '25', harga: '13200' }, { min: '10', harga: '13500' }] }));
cek('beras', [beras.stok, beras.modal, beras.satuan.map((x) => [x.nama, x.faktor, x.harga, x.kode]), beras.grosir, beras.kelompok], ['50', '12000', [['kg', '1', '14000', '8991'], ['karung', '25', '340000', '8992']], [{ min: '10', harga: '13500' }, { min: '25', harga: '13200' }], 'Sembako']);
const ubah = isi('ubah beras', await L.ubahBarang(c, beras.id, { jenis: 'barang', nama: 'Beras Ramos', satuan_dasar: 'kg', harga: '14500', kelompok: 'Sembako', batas_menipis: '5', satuan_lain: [{ nama: 'karung', faktor: '25', harga: '345000' }], grosir: beras.grosir }));
cek('kode lama tetap', [ubah.satuan[0].kode, ubah.satuan[1].kode, ubah.modal, ubah.satuan[0].id === beras.satuan[0].id], ['8991', '8992', '12000', true]);
cek('nama kembar', (await L.tambahBarang(c, { jenis: 'barang', nama: 'beras ramos', satuan_dasar: 'kg', harga: '1', stok: null })).galat?.isian, { nama: 'Nama ini udah ada.' });
const telur = isi('telur', await L.tambahBarang(c, { jenis: 'barang', nama: 'Telur', satuan_dasar: 'butir', harga: '2500', stok: '100', modal: '2000', kedaluwarsa: '2030-01-31' }));
const varian = isi('varian', await L.tambahBarang(c, { jenis: 'barang', nama: 'Kaos', satuan_dasar: 'pcs', harga: '50000', stok: '3', varian: ['S', 'M'] }));
cek('nama varian', varian.nama, 'Kaos, S');
const imp = isi('impor', await L.imporBarang(c, [{ jenis: 'barang', nama: 'Gula', satuan_dasar: 'kg', harga: '17000', stok: '20', modal: '15000' }, { jenis: 'barang', nama: 'Telur', satuan_dasar: 'butir', harga: '1', stok: '1' }]));
cek('hasil impor', [imp.masuk, imp.ditolak.map((x) => x.nama)], [1, ['Telur']]);
cek('daftar barang', isi('barang', await L.barang(c, '')).isi.length, 5);
cek('cari', isi('cari', await L.barang(c, 'ramos')).isi.map((x) => x.nama), ['Beras Ramos']);
// Kas
cek('belum buka', isi('shift', await L.shift(c)), null);
const kg = beras.satuan[0].id;
const beli = (x = {}) => ({ isi: [{ barang_id: beras.id, satuan_id: kg, jumlah: '2.5' }], cara_bayar: 'tunai', diterima: '50000', ...x });
cek('jual sebelum buka', kode(await L.jual(c, beli())), 'shift_tutup');
isi('buka', await L.bukaShift(c, '100000'));
cek('buka dua kali', kode(await L.bukaShift(c, '1')), 'shift_buka');
// Kasir
const hit = isi('hitung', await L.hitungKeranjang(c, beli()));
cek('hitungan', [hit.awal, hit.total, hit.persen, hit.perlu_izin], ['36250', '36250', 0, false]);
const id_kirim = crypto.randomUUID();
const nota = isi('jual', await L.jual(c, beli({ id_kirim, tagih: '36250' })));
const lagi = isi('jual ulang', await L.jual(c, beli({ id_kirim, tagih: '36250' })));
cek('nota', [nota.total, nota.kembalian, nota.id === lagi.id, nota.baris[0].jumlah, nota.jenis, nota.status, nota.cara_bayar], ['36250', '13750', true, '2.5', 'jual', 'selesai', 'tunai']);
cek('harga berubah', kode(await L.jual(c, beli({ tagih: '1000' }))), 'harga_berubah');
cek('uang kurang', kode(await L.jual(c, beli({ diterima: '10' }))), 'uang_kurang');
cek('stok kurang', kode(await L.jual(c, beli({ isi: [{ barang_id: beras.id, satuan_id: kg, jumlah: '900' }], diterima: '99999999' }))), 'stok_kurang');
const dagang = isi('petugas', await L.petugas(c));
const camp = isi('bayar campur, sales, diskon', await L.jual(c, { ...beli(), isi: [{ barang_id: beras.id, satuan_id: kg, jumlah: '2', diskon: { jenis: 'persen', nilai: '10' } }], diskon: { jenis: 'rupiah', nilai: '1100' }, bayar: [{ cara: 'tunai', jumlah: '5000' }, { cara: 'qris', jumlah: '20000' }], diterima: '5000', sales: dagang[0] ?? null }));
cek('campur', [camp?.total, camp?.bayar.toSorted((x, y) => x.jumlah.length - y.jumlah.length), camp?.diskon, camp?.baris[0].potong_nota, camp?.baris[0].diskon], ['25000', [{ cara: 'tunai', jumlah: '5000' }, { cara: 'qris', jumlah: '20000' }], { jenis: 'rupiah', nilai: '1100' }, '1100', { jenis: 'persen', nilai: '10' }]);
const nego = isi('harga ditawar', await L.jual(c, { ...beli(), isi: [{ barang_id: beras.id, satuan_id: kg, jumlah: '1', harga: '14000', alasan: 'Langganan' }] }));
cek('nego', [nego.baris[0].harga, nego.baris[0].harga_awal, nego.baris[0].alasan], ['14000', '14500', 'Langganan']);
const senilai = isi('senilai', await L.jual(c, { ...beli(), isi: [{ barang_id: beras.id, satuan_id: kg, jumlah: '1', senilai: '10000' }] }));
cek('dibeli senilai', [senilai?.total, senilai?.baris[0].jumlah], ['10000', '0.69']);
// Tahan
const th = isi('tahan', await L.tahan(c, { nama: 'Bu Wati', isi: beli().isi, diskon: null, pelanggan_id: null, asal_harga: null, rincian: {} }));
cek('tahanan', isi('daftar tahan', await L.tahanan(c)).isi.map((x) => [x.nama, x.total, x.izin, x.isi.length]), [['Bu Wati', '36250', null, 1]]);
isi('hapus tahan', await L.hapusTahanan(c, th.id));
cek('sampah tahan', isi('sampah', await L.sampah(b.id, ['tahanan'])).map((x) => [x.jenis, x.id === th.id, x.nama]), [['tahanan', true, 'Bu Wati']]);
cek('sampah tim minta kode', kode(await L.sampah(b.id, ['karyawan', 'peran'])), 'perlu_mfa');
isi('pulihkan tahan', await L.pulihkan(b.id, 'tahanan', th.id));
isi('bayar tahanan', await L.jual(c, beli({ tahan_id: th.id })));
cek('tahanan habis', isi('t', await L.tahanan(c)).isi, []);
cek('permintaan', isi('permintaan', await L.permintaan(c)).isi, []);
// Pelanggan dan utang
const p = isi('pelanggan', await L.tambahPelanggan(b.id, { nama: 'Bu Tini', nomor_wa: '081234567890', batas: '100000', alamat: 'Jl. Mawar', catatan: 'Tetangga' }));
cek('isi pelanggan', [p.nomor_wa, p.batas, p.alamat, p.catatan, p.belum_bayar], ['081234567890', '100000', 'Jl. Mawar', 'Tetangga', '0']);
const utang = isi('utang', await L.jual(c, beli({ cara_bayar: 'nanti', diterima: '0', pelanggan_id: p.id })));
cek('nota utang', [utang.utang, utang.cara_bayar, utang.pelanggan], ['36250', 'nanti', 'Bu Tini']);
cek('lewat batas', Object.keys((await L.jual(c, beli({ cara_bayar: 'nanti', diterima: '0', pelanggan_id: p.id, isi: [{ barang_id: beras.id, satuan_id: kg, jumlah: '9' }] }))).galat?.isian ?? {}), ['pelanggan_id']);
cek('hapus yang utang', kode(await L.hapusPelanggan(b.id, p.id)), 'masih_dipakai');
cek('bayar utang', isi('bayar utang', await L.bayarUtang(c, p.id, '6250', 'tunai')).belum_bayar, '30000');
isi('ubah pelanggan', await L.ubahPelanggan(b.id, p.id, { nama: 'Bu Tini', nomor_wa: '081234567890', batas: null, kelompok: null, alamat: '', catatan: '' }));
const rw = isi('riwayat pelanggan', await L.riwayatPelanggan(b.id, p.id));
cek('riwayat', [rw.kali, rw.total, rw.nota.map((x) => x.jenis)], [1, '36250', ['pelunasan', 'jual']]);
// Retur dan nota
const ret = isi('retur', await L.kembalikan(c, nota.id, { baris: [{ urutan: 0, jumlah: '0.5' }], layak: true, alasan: 'Kelebihan', cara: 'tunai' }));
cek('nilai retur', [ret.total, ret.jenis, ret.asal], ['-7250', 'retur', nota.nomor]);
const { kode: tautan } = isi('bagikan', await L.bagikanNota(c, 'transaksi', nota.id));
cek('tautan sama', isi('b', await L.bagikanNota(c, 'transaksi', nota.id)).kode, tautan);
const pub = isi('nota publik', await L.notaPublik(tautan.toLowerCase()));
cek('isi publik', [pub.usaha, pub.nomor, pub.total, pub.dibayar, pub.batal], ['Toko Uji', nota.nomor, '36250', '36250', false]);
isi('cabut', await L.cabutNota(c, 'transaksi', nota.id));
cek('tautan mati', kode(await L.notaPublik(tautan)), 'nota_tidak_ada');
const semua = isi('transaksi', await L.transaksi(c)).isi;
cek('jenis transaksi', semua.map((t) => t.jenis).toSorted().join(), 'jual,jual,jual,jual,jual,jual,pelunasan,retur');
// Belanja
const blj = isi('belanja', await L.tambahBelanja(c, { dari: 'Toko Agen', jatuh_tempo: '2030-02-01', baris: [{ barang_id: telur.id, jumlah: '30', total: '66000' }] }));
cek('isi belanja', [blj.status, blj.total, blj.jatuh_tempo, blj.baris[0].datang], ['dipesan', '66000', '2030-02-01', '0']);
cek('datang sebagian', isi('terima', await L.terimaBelanja(c, blj.id, ['10'], [{ kode: 'B1', kedaluwarsa: '2030-03-01' }])).status, 'sebagian');
cek('datang semua', isi('terima', await L.terimaBelanja(c, blj.id)).status, 'diterima');
isi('bayar belanja', await L.bayarBelanja(c, blj.id, '66000', 'transfer'));
cek('retur belanja', isi('retur belanja', await L.returBelanja(c, blj.id, { jumlah: ['5'], alasan: 'Pecah' })).retur[0].nilai, '11000');
cek('uang balik', isi('uang balik', await L.uangBalikPemasok(c, blj.id, '11000', 'tunai')).bayar.map((x) => x.jumlah).toSorted(), ['-11000', '66000']);
const bl2 = isi('belanja 2', await L.tambahBelanja(c, { dari: 'toko agen', baris: [{ barang_id: telur.id, jumlah: '1', total: '2000' }] }));
cek('batal belanja', isi('batal', await L.batalkanBelanja(c, bl2.id)).status, 'dibatalkan');
cek('daftar belanja', isi('belanja', await L.belanja(c)).isi.length, 2);
const [ag] = isi('pemasok', await L.pemasok(b.id)).isi;
cek('pemasok', [ag.nama, ag.tagihan], ['Toko Agen', '0']);
isi('ubah pemasok', await L.simpanPemasok(b.id, ag.id, { nama: 'Toko Agen', nomor_wa: '081200000001', catatan: 'Buka pagi' }));
const pm = isi('pemasok baru', await L.simpanPemasok(b.id, null, { nama: 'Lain', nomor_wa: null, catatan: '' }));
isi('hapus pemasok', await L.hapusPemasok(b.id, pm.id));
cek('hapus permanen minta kode', kode(await L.hapusPermanen(b.id, 'pemasok', pm.id)), 'perlu_mfa');
// Stok
cek('batch telur', isi('barang', await L.barang(c, 'telur')).isi[0].batch.map((x) => [x.kode, x.jumlah]).length >= 2, true);
cek('stok basi ditolak', kode(await L.ubahStok(c, beras.id, '40', 'Hitungan fisik')), 'stok_berubah');
await L.barang(c, '');
isi('ubah stok', await L.ubahStok(c, beras.id, '40', 'Hitungan fisik'));
const rusak = isi('rusak', await L.catatRusak(c, beras.id, '1.5', 'Basah'));
cek('stok habis rusak', rusak.stok, '38.5');
cek('rusak kebanyakan', kode(await L.catatRusak(c, beras.id, '900', 'Basah')), 'isian_salah');
cek('fisik', isi('fisik', await L.hitungFisik(c, [{ barang_id: beras.id, stok: '38' }, { barang_id: varian.id, stok: '3' }])).beda, 1);
const tl = isi('barang', await L.barang(c, 'telur')).isi[0];
isi('atur batch', await L.aturBatch(c, telur.id, tl.batch.map((x) => ({ ...x, kode: 'Z' })), 'Salah tulis'));
const mut = isi('riwayat stok', await L.riwayatStok(c, beras.id)).isi;
cek('sisa akhir', [mut[0].sisa, mut.reduce((a, x) => a + Number(x.jumlah), 0)], ['38', 38]);
// Kas lagi
isi('setor', await L.catatLaci(c, { jenis: 'setor', jumlah: '50000', alasan: 'Tukar receh' }));
cek('laci kurang', kode(await L.catatLaci(c, { jenis: 'ambil', jumlah: '99999999', alasan: 'x' })), 'isian_salah');
const kel = isi('keluar', await L.catatPengeluaran(c, { untuk: 'Parkir', kelompok: 'Transport', jumlah: '2000' }));
cek('keluar kosong', Object.keys((await L.catatPengeluaran(c, { untuk: '', kelompok: 'Transport', jumlah: 'x' })).galat.isian).toSorted(), ['jumlah', 'untuk']);
cek('batal keluar', isi('batal', await L.batalkanPengeluaran(c, kel.id, 'Salah')).dibatalkan, 'Salah');
const rt = isi('rutin', await L.simpanRutin(c, null, { untuk: 'Listrik', kelompok: 'Listrik dan air', jumlah: '300000', tiap: 'bulan', berikutnya: '2030-01-31' }));
isi('ubah rutin', await L.simpanRutin(c, rt.id, { ...rt, jumlah: '310000' }));
isi('bayar rutin', await L.catatPengeluaran(c, { untuk: 'Listrik', kelompok: 'Listrik dan air', jumlah: '310000', cara: 'transfer', rutin_id: rt.id }));
cek('rutin maju', isi('rutin', await L.biayaRutin(c)).isi[0].berikutnya, '2030-02-28');
isi('hapus rutin', await L.hapusRutin(c, rt.id));
const sh = isi('shift', await L.shift(c));
const tunai = 100000 + 36250 + 5000 + 14000 + 10000 + 36250 + 6250 - 7250 + 11000 + 50000;
cek('isi laci', sh.seharusnya, String(tunai));
cek('tutup beda', kode(await L.tutupShift(c, '1000', null)) , 'isian_salah');
const tt = isi('tutup', await L.tutupShift(c, String(tunai), null));
cek('ditutup', tt.ditutup?.dihitung, String(tunai));
cek('riwayat shift', isi('rs', await L.riwayatShift(c)).isi.length, 1);
// Harga khusus dan wadah
const hg = isi('atur harga', await L.aturHarga(b.id, { kelompok: [{ id: 'baru', nama: 'Reseller', asal: false }], sales: { cara: 'bagi', persen: 40 } }));
cek('kelompok', [hg?.kelompok_harga?.map((x) => x.nama), hg?.sales], [['Reseller'], { cara: 'bagi', persen: 40 }]);
const hg2 = isi('atur harga lagi', await L.aturHarga(b.id, { kelompok: [...hg.kelompok_harga, { id: 'baru2', nama: 'GoFood', asal: true }], sales: hg.sales }));
cek('id tetap', hg2.kelompok_harga[0].id, hg.kelompok_harga[0].id);
isi('harga reseller', await L.ubahBarang(c, telur.id, { jenis: 'barang', nama: 'Telur', satuan_dasar: 'butir', harga: '2500', harga_kelompok: { [hg.kelompok_harga[0].id]: '2300' }, promo: { harga: '2400', mulai: '2026-01-01', selesai: '2030-01-01' } }));
const w = await L.aturWadah(b.id, [{ nama: 'Galon', jaminan: '20000' }]);
if (w.ok) {
  await L.bukaShift(c, '0');
  cek('wadah', isi('catat wadah', await L.catatWadah(c, { pelanggan_id: p.id, nama: 'Galon', keluar: 2, kembali: 0, hilang: 0, jaminan: '40000', cara: 'tunai' })).wadah, [{ nama: 'Galon', sisa: 2, jaminan: 40000 }]);
  cek('riwayat wadah', isi('rw', await L.riwayatWadah(b.id, p.id)).isi.map((x) => [x.keluar, x.jaminan]), [[2, '40000']]);
} else console.log('wadah', w.galat);
// Hapus barang, cabang salinan, pindah stok
isi('hapus barang', await L.hapusBarang(c, varian.id));
cek('barang di sampah', isi('s', await L.sampah(b.id, ['barang'])).map((x) => [x.nama, x.cabang]), [['Kaos, S', b.cabang[0].nama]]);
cek('pulih', isi('pulihkan', await L.pulihkanBarang(c, varian.id)).nama, 'Kaos, S');
if (PERINTAH_SQL) (await import('node:child_process')).execFileSync(PERINTAH_SQL, [`UPDATE subscriptions SET plan_version_id = 'maju-1' WHERE tenant_id = '${b.ruang_id}'`]);
const cb = await L.tambahCabang(b.id, { nama: 'Cabang Dua', salin: c });
if (cb.ok) {
  const dua = isi('barang cabang', await L.barang(cb.data.id, '')).isi;
  cek('salinan', [dua.length, dua.find((x) => x.nama === 'Beras Ramos')?.stok], [5, '0']);
  const pd = isi('kirim', await L.kirimStok(c, { ke: cb.data.id, catatan: 'Isi rak', baris: [{ barang_id: beras.id, jumlah: '5' }] }));
  const tr = isi('terima', await L.terimaStok(cb.data.id, pd.id, { diterima: ['4'], alasan: 'Tumpah' }));
  cek('pindahan', [tr.status, tr.baris[0].diterima, !!tr.selisih], ['sampai', '4', true]);
  const pd2 = isi('kirim 2', await L.kirimStok(c, { ke: cb.data.id, catatan: '', baris: [{ barang_id: beras.id, jumlah: '1' }] }));
  cek('batal kirim', isi('batal kirim', await L.batalkanPindahan(c, pd2.id)).status, 'dibatalkan');
  cek('daftar pindahan', isi('pindahan', await L.pindahan(c)).isi.length, 2);
} else console.log('cabang', cb.galat);
// Beranda, laporan, dan aktivitas harus sama dengan notanya
const nota4 = [];
for (const x of [c, ...(cb.ok ? [cb.data.id] : [])]) nota4.push(...isi('transaksi', await L.transaksi(x)).isi);
const jumlah = (jenis) => nota4.filter((x) => x.jenis === jenis).reduce((a, x) => a + Number(x.total), 0);
const lp = isi('laporan', await L.laporan(b.id, null, 'hari'));
cek('jualan di laporan', Number(lp.jual), jumlah('jual') - Math.abs(jumlah('retur')));
cek('jumlah cabang', lp.cabang.reduce((a, x) => a + Number(x.jual), 0), Number(lp.jual));
cek('nota per kasir', lp.karyawan.reduce((a, x) => a + x.nota, 0), nota4.filter((x) => x.jenis === 'jual').length);
cek('laporan satu cabang', Number(isi('laporan cabang', await L.laporan(b.id, c, 'bulan')).jual), Number(lp.jual));
for (const w of ['hari', 'minggu', 'bulan']) { const r = isi(`beranda ${w}`, await L.ringkasan(b.id, null, w)); cek(`uang masuk ${w}`, [r.angka.find((x) => x.kunci === 'masuk').nilai, r.tren.reduce((a, x) => a + Number(x.nilai), 0)], [lp.uang_masuk, Number(lp.uang_masuk)]); }
cek('aktivitas tanpa kode', kode(await L.aktivitas(b.id)), 'perlu_mfa');
// Absensi, pakai akun karyawan sungguhan
const { createHmac } = await import('node:crypto');
const totp = (rahasia, mundur = 0) => {
  const bit = [...rahasia.replace(/ /g, '')].map((h) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(h).toString(2).padStart(5, '0')).join('');
  const waktu = Buffer.alloc(8); waktu.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + mundur));
  const h = createHmac('sha1', Buffer.from(bit.match(/.{8}/g).map((x) => Number.parseInt(x, 2)))).update(waktu).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
};
isi('kode autentikator', await L.aktifkanMfa(totp(isi('siapkan', await L.siapkanMfa('kebun jeruk di belakang')).rahasia)));
const ak = isi('aktivitas', await L.aktivitas(b.id)).isi;
cek('aktivitas', [ak.length > 20, new Set(ak.map((x) => x.id)).size === ak.length, ak.every((x) => x.teks && x.oleh && !/undefined|[a-z]+\.[a-z]+$/.test(x.teks))], [true, true, true]);
isi('nyalain absensi', await L.aturFitur(b.id, 'absensi', true));
const kr = isi('karyawan', await L.tambahKaryawan(b.id, { nama: 'Rina Uji', nomor_wa: '0813' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'), jabatan: 'Kasir', peran: isi('peran', await L.daftarPeran(b.id)).isi.find((x) => /kasir/i.test(x.nama)).id, cabang_id: c }));
const kd = isi('undang', await L.undang(b.id, kr.id)).kode;
const pemilik = globalThis.fetch; const rina = orang();
globalThis.fetch = rina;
const K = buatLayananServer(ALAMAT_UJI);
isi('terima undangan', await K.terimaUndangan(kd, 'payung biru di teras'));
const bulan = new Intl.DateTimeFormat('en-CA', { timeZone: b.cabang[0].zona_waktu }).format(new Date()).slice(0, 7);
const PIN = '480517';
const ab = isi('absensi', await K.absensi(b.id, bulan));
cek('bawaan absensi', [ab.wajib_foto, ab.lama_foto, ab.toleransi, ab.orang.map((x) => [x.nama, x.pin, x.cabang]), ab.aku === ab.orang[0].id], [false, 30, 10, [['Rina Uji', false, b.cabang[0].nama]], true]);
cek('belum ada PIN', kode(await K.absenKerja(b.id, { aksi: 'masuk', pin: PIN })), 'perlu_pin');
cek('PIN gampang', Object.keys((await K.aturPinAbsen(b.id, { pin: '123456' })).galat.isian), ['pin']);
isi('bikin PIN', await K.aturPinAbsen(b.id, { pin: PIN }));
cek('ganti PIN tanpa yang lama', Object.keys((await K.aturPinAbsen(b.id, { pin: '592038', lama: '000111' })).galat.isian), ['lama']);
cek('PIN salah', kode(await K.absenKerja(b.id, { aksi: 'masuk', pin: '592038' })), 'pin_salah');
cek('kasir ngatur aturan', kode(await K.aturAbsensi(b.id, { toleransi: 0, wajib_foto: false })), 'tidak_diizinkan');
globalThis.fetch = pemilik;
isi('wajib foto', await L.aturAbsensi(b.id, { toleransi: 15, wajib_foto: true }));
cek('toleransi kosong', Object.keys((await L.aturAbsensi(b.id, { toleransi: Number.NaN, wajib_foto: true })).galat.isian), ['toleransi']);
globalThis.fetch = rina;
cek('perlu foto', kode(await K.absenKerja(b.id, { aksi: 'masuk', pin: PIN })), 'perlu_foto');
cek('foto bohongan', kode(await K.absenKerja(b.id, { aksi: 'masuk', pin: PIN, foto: 'aGFsbw==', setuju_foto: true })), 'foto_rusak');
const ms = isi('masuk tanpa foto', await K.absenKerja(b.id, { aksi: 'masuk', pin: PIN, tanpa_foto: 'Kamera pecah' }));
cek('nunggu dicek', [ms.status, ms.tanpa_foto.masuk, ms.jenis, ms.pulang], ['menunggu', 'Kamera pecah', 'hadir', null]);
cek('setujui sendiri', kode(await K.putuskanIzin(b.id, ms.id, true)), 'tidak_diizinkan');
globalThis.fetch = pemilik;
cek('disetujui pemilik', isi('putus', await L.putuskanIzin(b.id, ms.id, true)).status, 'sah');
isi('cukup PIN lagi', await L.aturAbsensi(b.id, { toleransi: 15, wajib_foto: false }));
globalThis.fetch = rina;
cek('pulang', !!isi('pulang', await K.absenKerja(b.id, { aksi: 'pulang', pin: PIN })).pulang);
const besok = new Intl.DateTimeFormat('en-CA', { timeZone: b.cabang[0].zona_waktu }).format(new Date(Date.now() + 86400e3));
cek('izin', [isi('izin', await K.ajukanIzin(b.id, { tanggal: besok, jenis: 'izin', alasan: 'Nikahan' })).status, kode(await K.ajukanIzin(b.id, { tanggal: besok, jenis: 'izin', alasan: 'Nikahan' }))], ['menunggu', 'isian_salah']);
cek('laporan buat kasir', kode(await K.laporan(b.id, null, 'hari')), 'tidak_diizinkan');
globalThis.fetch = pemilik;
const kemarin = new Intl.DateTimeFormat('en-CA', { timeZone: b.cabang[0].zona_waktu }).format(new Date(Date.now() - 86400e3));
const bt = isi('betulin', await L.betulinAbsen(b.id, { karyawan_id: kr.id, tanggal: kemarin, masuk: '08:00', pulang: '16:30', alasan: 'Lupa absen' }));
cek('jejak betulin', [bt.ubahan.length, bt.ubahan[0].alasan, (Date.parse(bt.pulang) - Date.parse(bt.masuk)) / 60000], [1, 'Lupa absen', 510]);
isi('hapus PIN', await L.hapusPinAbsen(b.id, kr.id));
cek('PIN udah kosong', isi('absensi lagi', await L.absensi(b.id, bulan)).orang[0].pin, false);
console.log(`${n} pemeriksaan, ${gagal} gagal, ${Date.now() - mulai} ms`);
process.exit(gagal ? 1 : 0);
