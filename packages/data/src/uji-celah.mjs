// Uji celah uang dan stok di alur kerjaan selain Toko: dapur, sewa, servis, grosir, produksi, dan wadah. Jalankan: node src/uji-celah.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { USAHA_CONTOH } = await import('./contoh.ts');
const { hitungKerjaan } = await import('./harga.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const data = () => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); return s.ruang[s.aktif]; };
const atur = (f) => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); f(s.ruang[s.aktif]); gudang.set('bantuumkm-contoh', JSON.stringify(s)); };
let b, c;
const buka = async (kunci) => { contoh.buka(kunci); contoh.gantiPeran('pemilik'); b = (await L.sesi()).data.bisnis[0]; c = b.cabang[0].id; };
const isi = async () => (await L.barang(c, '')).data.isi;
const stok = async (n) => (await isi()).find((x) => x.nama === n).stok;
const pilih = async (n, j) => { const x = (await isi()).find((y) => y.nama === n); return { barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: j }; };
const laci = async () => Number((await L.shift(c)).data.seharusnya);
const susut = async () => Number((await L.laporan(b.id, c, 'hari')).data.susut);
const kosongkan = async () => { const n = await laci(); if (n > 0) await L.catatLaci(c, { jenis: 'ambil', jumlah: String(n), alasan: 'Uji' }); return laci(); };
const kerja = (modul, lebih) => L.tambahKerjaan(c, modul, { judul: 'Uji', pelanggan: 'Uji Coba', total: '', dibayar: '0', ...lebih });
const besok = (n) => new Date(Date.now() + n * 86400000).toISOString();

// Data contoh: total tiap kerjaan harus persis barisnya ditambah biaya lain.
for (const u of USAHA_CONTOH) {
  await buka(u.kunci);
  for (const d of Object.values(data().cabang)) for (const k of d.kerjaan) if (k.barang.length && k.modul !== 'produksi') cek(hitungKerjaan(k).total === k.total, `contoh ${u.kunci} ${k.nomor}: total ${k.total}, hitungannya ${hitungKerjaan(k).total}`);
}

// Dapur: yang belum dimasak bahannya balik, yang udah dimasak jadi rugi.
await buka('kafe');
let [k0, s0] = [await stok('Biji kopi'), await susut()];
let p = (await L.pesan(c, { isi: [await pilih('Kopi susu', '2')], diskon: null, rincian: { meja: 'Meja 9' } })).data;
await L.batalkanKerjaan(c, p.id, { alasan: 'salah pesan', uang_kembali: null });
cek(await stok('Biji kopi') === k0 && await susut() === s0, 'pesanan belum dimasak: bahan nggak balik');
p = (await L.pesan(c, { isi: [await pilih('Kopi susu', '2')], diskon: null, rincian: { meja: 'Meja 9' } })).data;
const k1 = await stok('Biji kopi');
await L.majukan(c, p.id, 'Siapkan');
await L.batalkanKerjaan(c, p.id, { alasan: 'pergi', uang_kembali: null, terpakai: true });
cek(await stok('Biji kopi') === k1 && await susut() > s0, 'pesanan udah dimasak: bahannya malah balik atau ruginya nggak kecatat');
// Uang balik nggak boleh lebih dari isi laci.
p = (await L.pesan(c, { isi: [await pilih('Americano', '3')], diskon: null, rincian: { meja: 'Meja 9' } })).data;
await L.bayarKerjaan(c, p.id, '48000', 'transfer');
cek(await kosongkan() === 0 && kode(await L.batalkanKerjaan(c, p.id, { alasan: 'x', uang_kembali: 'tunai' })) === 'laci_kurang' && await laci() === 0, 'batal bikin laci minus');
cek(kode(await L.batalkanKerjaan(c, p.id, { alasan: 'x', uang_kembali: 'transfer' })) === 'ok', 'batal lewat transfer');
// Nota yang udah dibayar di kasir nggak bisa ditambah diam-diam.
await L.jual(c, { isi: [await pilih('Americano', '1')], cara_bayar: 'qris', diterima: '0' });
const lunas = (await L.kerjaan(c, 'dapur')).data.isi[0];
cek(kode(await L.tambahPesanan(c, lunas.id, [await pilih('Americano', '1')])) === 'sudah_lewat', 'pesanan lunas ditambah tanpa masuk penjualan');

// Sewa.
/** Contoh sewanya memakai cara "Pesan dulu", jadi harus lunas sebelum barangnya dibawa. Ditransfer supaya hitungan lacinya tetap. */
const lunasin = async (h) => { if (h.ok) await L.bayarKerjaan(c, h.data.id, h.data.total, 'transfer'); return h; };
const sewa = contoh.usaha.find((u) => u.kunci === 'kamera' || /camera/.test(u.subkategori));
await buka(sewa.kunci);
const unit = (await isi()).find((x) => x.stok !== null);
atur((r) => { r.cabang[c].kerjaan = []; r.cabang[c].barang.find((x) => x.id === unit.id).stok = '1'; });
const satu = (await kerja('sewa', { barang: [await pilih(unit.nama, '1')], mulai: besok(0), tenggat: besok(1) })).data;
cek(kode(await L.serahkanSewa(c, satu.id, { jaminan: '', cara: 'tunai', kondisi: '', centang: [] })) === 'belum_lunas', 'barang sewa dibawa sebelum lunas');
await lunasin({ ok: true, data: satu });
const dua = (await kerja('sewa', { pelanggan: 'Lain', barang: [await pilih(unit.nama, '1')], mulai: besok(2), tenggat: besok(3) }).then(lunasin)).data;
const serah = (id, jaminan = '0') => L.serahkanSewa(c, id, { jaminan, cara: 'transfer', kondisi: '', centang: [] });
const terima = (id, lebih = {}) => L.terimaSewa(c, id, { denda: '0', alasan: '', cara: 'transfer', centang: [], rawat: false, ...lebih });
cek((await serah(satu.id, '300000')).ok && kode(await serah(dua.id)) === 'masih_di_luar', 'unit yang masih di luar diserahin lagi');
cek(kode(await L.batalkanKerjaan(c, satu.id, { alasan: 'x', uang_kembali: null })) === 'sudah_lewat', 'sewa dibatalin waktu barangnya di luar');
cek(['belum_lunas', 'sudah_lewat'].includes(kode(await L.majukan(c, satu.id, 'Tutup'))), 'sewa ditutup sebelum lunas');
const ubah = await L.ubahKerjaan(c, satu.id, { judul: 'x', pelanggan: 'Uji Coba', total: '', dibayar: '0', barang: [], mulai: satu.mulai, tenggat: satu.tenggat });
cek((await L.kerjaan(c, 'sewa')).data.isi.find((x) => x.id === satu.id).barang.length === 1, `daftar barang sewa yang lagi di luar bisa dihapus ${kode(ubah)}`);
await L.bayarKerjaan(c, satu.id, satu.total, 'transfer');
await kosongkan();
cek(kode(await terima(satu.id, { cara: 'tunai' })) === 'laci_kurang' && await laci() === 0, 'jaminan balik bikin laci minus');
cek((await terima(satu.id, { jumlah: ['0'], hilang: true, alasan: 'hilang', denda: '300000' })).ok && await stok(unit.nama) === '0', 'barang sewa hilang tetap ada di stok');

cek(kode(await serah(dua.id)) === 'stok_kurang', 'unit yang udah hilang masih bisa diserahin');

// Servis: nilai berubah sesudah dikerjain, pelanggannya ditanya lagi, stoknya nggak kepotong dua kali.
await buka('bengkel');
const busi = await stok('Busi');
const v = (await kerja('servis', { barang: [await pilih('Busi', '1')] })).data;
await L.majukan(c, v.id, 'Ajukan biaya');
await L.catatKerjaan(c, v.id, { rincian: { persetujuan: 'Telepon' } });
await L.majukan(c, v.id, 'Perbaiki');
const naik = await L.ubahKerjaan(c, v.id, { judul: 'Uji', pelanggan: 'Uji Coba', total: '50000', dibayar: '0', barang: [await pilih('Busi', '1')] });
cek(naik.data?.tahap === 'Ajukan biaya' && !naik.data.rincian.persetujuan && kode(await L.majukan(c, v.id, 'Perbaiki')) === 'belum_disetujui', 'biaya naik tanpa ditanyain lagi');
await L.catatKerjaan(c, v.id, { rincian: { persetujuan: 'Telepon' } });
await L.majukan(c, v.id, 'Uji');
cek(Number(busi) - Number(await stok('Busi')) === 1, 'suku cadang kepotong dua kali');
await L.batalkanKerjaan(c, v.id, { alasan: 'nggak jadi', uang_kembali: null });
cek(await stok('Busi') === busi, 'suku cadang yang dilepas nggak balik');
// Klaim garansi: cuma dari servis yang udah diserahin, boleh gratis, dan nempel ke servis asalnya.
cek((await kerja('servis', { asal_id: v.id })).galat?.isian.asal_id, 'garansi dari servis yang dibatalin diterima');
const lama = (await kerja('servis', { total: '50000' })).data;
await L.catatKerjaan(c, lama.id, { rincian: { persetujuan: 'Telepon' } });
await L.bayarKerjaan(c, lama.id, '50000', 'qris');
cek((await kerja('servis', { asal_id: lama.id })).galat?.isian.asal_id, 'garansi dari servis yang belum diserahin diterima');
await L.majukan(c, lama.id, 'Serahkan');
const klaim = (await kerja('servis', { asal_id: lama.id })).data;
cek(klaim?.asal_id === lama.id && (await L.majukan(c, klaim.id, 'Serahkan')).ok, 'klaim garansi gratis nggak bisa jalan');
cek((await kerja('pesanan', { asal_id: lama.id })).ok === false, 'klaim garansi di luar servis diterima');

// Grosir.
await buka(contoh.usaha.find((u) => /grocery_wh|drink|distributor|b2b/.test(u.subkategori)).kunci);
await L.aturFitur(b.id, 'kirim_sebagian', true);
const dus = (await isi()).find((x) => x.jenis === 'barang' && Number(x.stok) >= 10);
const g = (await kerja('pesanan', { barang: [await pilih(dus.nama, '4')] })).data;
await L.majukan(c, g.id, 'Alokasikan stok');
await L.kirimBarang(c, g.id, ['1']);
cek(kode(await L.majukan(c, g.id, 'Terima')) === 'belum_dikirim', 'baru dikirim sebagian udah ditagih penuh');
await L.kirimBarang(c, g.id, ['3']);
cek((await L.majukan(c, g.id, 'Terima')).ok, 'sesudah semuanya dikirim');
{
// Diterima kurang: yang ditagih cuma yang sampai, selisihnya jadi rugi, dan kelebihan bayarnya balik.
const kirimSemua = async (n, dibayar) => { const x = (await kerja('pesanan', { pelanggan: 'Toko Kurang', barang: [await pilih(dus.nama, n)], dibayar, cara_bayar: 'qris' })).data; await L.majukan(c, x.id, 'Alokasikan stok'); return (await L.kirimBarang(c, x.id, [n])).data; };
const satuan = Number(dus.satuan[0].harga);
const pecah = await kirimSemua('4', '0');
cek((await L.terimaKiriman(c, pecah.id, { jumlah: ['3'], alasan: '' })).galat?.isian.alasan, 'kurang tanpa alasan diterima');
cek((await L.terimaKiriman(c, pecah.id, { jumlah: ['5'], alasan: 'Lebih' })).galat?.isian.jumlah, 'diterima lebih dari yang dikirim');
s0 = await susut();
const pecah1 = (await L.terimaKiriman(c, pecah.id, { jumlah: ['3'], alasan: 'Pecah' })).data;
cek(pecah1?.tahap === 'Terima' && Number(pecah1.total) === Number(pecah1.barang[0].harga) * 3 && pecah1.barang[0].jumlah === '3', 'tagihan nggak ikut yang diterima');
cek((await susut()) - s0 === Number(dus.modal ?? 0), 'yang pecah di jalan nggak dicatat hilang');
const kosong = await kirimSemua('2', '0');
cek(Number((await L.terimaKiriman(c, kosong.id, { jumlah: ['0'], alasan: 'Hilang semua' })).data.total) === 0, 'nggak ada yang sampai tapi tetap ditagih');
const lunas = await kirimSemua('2', String(satuan * 2));
if (lunas && Number(lunas.dibayar) === Number(lunas.total)) {
  cek((await L.terimaKiriman(c, lunas.id, { jumlah: ['1'], alasan: 'Pecah' })).galat?.isian.cara, 'kelebihan bayar nggak ditanya dibalikin pakai apa');
  const lunas1 = (await L.terimaKiriman(c, lunas.id, { jumlah: ['1'], alasan: 'Pecah', cara: 'qris' })).data;
  cek(lunas1.dibayar === lunas1.total && lunas1.status_bayar === 'lunas', 'kelebihan bayar nggak dibalikin');
} else cek(false, 'pesanan lunas buat uji kelebihan bayar nggak kebentuk');
// Pesanan yang dihapus nunggu di Sampah, lalu balik utuh.
const salahCatat = (await kerja('pesanan', { pelanggan: 'Salah Catat', barang: [await pilih(dus.nama, '1')] })).data;
await L.hapusKerjaan(c, salahCatat.id);
cek((await L.sampah(b.id, ['kerjaan'])).data.some((x) => x.id === salahCatat.id && x.jenis === 'kerjaan'), 'pesanan yang dihapus nggak masuk Sampah');
cek((await L.pulihkan(b.id, 'kerjaan', salahCatat.id)).ok && (await L.kerjaan(c, 'pesanan')).data.isi.some((x) => x.id === salahCatat.id && x.total === salahCatat.total), 'pesanan di Sampah nggak bisa dibalikin');
await L.hapusKerjaan(c, salahCatat.id);
cek((await L.hapusPermanen(b.id, 'kerjaan', salahCatat.id)).ok && !(await L.sampah(b.id, ['kerjaan'])).data.length, 'pesanan nggak bisa dihapus permanen');
}
const orang = (await L.tambahPelanggan(b.id, { nama: 'Kios Batas', nomor_wa: '', batas: '10000000' })).data;
const h = (await kerja('pesanan', { pelanggan: orang.nama, barang: [await pilih(dus.nama, '1')] })).data;
await L.majukan(c, h.id, 'Alokasikan stok');
cek(kode(await L.ubahKerjaan(c, h.id, { judul: h.judul, pelanggan: orang.nama, total: '20000000', dibayar: '0', barang: [await pilih(dus.nama, '1')] })) === 'batas_kredit', 'tagihan dinaikin lewat batas kredit');

// Produksi: rusak semua tetap ada ruginya, dan bahannya nggak balik.
await buka(contoh.usaha.find((u) => u.subkategori === 'bread').kunci);
const roti = (await isi()).find((x) => x.jenis !== 'bahan' && (x.hpp || x.resep.length));
s0 = await susut();
const awalRoti = await stok(roti.nama);
const r = (await kerja('produksi', { pelanggan: '', barang: [{ barang_id: roti.id, satuan_id: roti.satuan[0].id, jumlah: '1' }] })).data;
await L.majukan(c, r.id, 'Periksa hasil');
await L.catatKerjaan(c, r.id, { rincian: { hasil_rusak: '1' } });
const akhir = await L.majukan(c, r.id, 'Masukkan stok jadi');
cek(akhir.ok && await stok(roti.nama) === awalRoti && await susut() > s0, `rusak semua nggak kehitung rugi ${kode(akhir)}`);

// Wadah titipan.
await buka('warung');
await L.aturWadah(b.id, [{ nama: 'Galon', jaminan: '40000' }]);
const joko = (await L.pelanggan(b.id)).data.isi[0];
const w = (lebih) => L.catatWadah(c, { pelanggan_id: joko.id, nama: 'Galon', keluar: 0, kembali: 0, hilang: 0, jaminan: '0', cara: 'tunai', ...lebih });
const titip = await w({ keluar: 2, jaminan: '80000' });
if (titip.ok) { await kosongkan(); cek(kode(await w({ kembali: 2 })) === 'laci_kurang' && await laci() === 0 && (await w({ kembali: 2, cara: 'transfer' })).ok, 'jaminan wadah bikin laci minus'); }
else cek(false, `wadah ${kode(titip)}`);
// Sewa yang diambil lebih awal dari janjinya: unitnya langsung kehitung keluar, dan nggak boleh ngambil jatah orang lain.
await buka(sewa.kunci);
const alat = (await isi()).find((x) => x.jenis !== 'bahan' && Number(x.stok) === 1) ?? (await isi()).find((x) => Number(x.stok) > 0);
atur((r) => { const g = Object.values(r.cabang)[0]; g.kerjaan = []; g.barang.find((x) => x.id === alat.id).stok = '1'; });
const pinjam = (nama, a, z) => kerja('sewa', { pelanggan: nama, barang: [{ barang_id: alat.id, satuan_id: alat.satuan[0].id, jumlah: '1' }], mulai: besok(a), tenggat: besok(z) }).then(lunasin);
const awal1 = (await pinjam('Awal', 2, 3)).data;
const duluan = (await pinjam('Duluan', 0.5, 1)).data;
const serahin = (id) => L.serahkanSewa(c, id, { jaminan: '', cara: 'tunai', kondisi: '', centang: [] });
cek(!(await serahin(awal1.id)).ok, 'ambil lebih awal malah motong pesanan orang lain');
await L.batalkanKerjaan(c, duluan.id, { alasan: 'x', uang_kembali: 'transfer' });
cek((await serahin(awal1.id)).ok, 'ambil lebih awal ditolak padahal kosong');
cek(!(await pinjam('Nyelip', 0.5, 1)).ok, 'unit yang udah dibawa masih bisa dipesan');
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan celah alur kerjaan`);
process.exitCode = salah ? 1 : 0;
