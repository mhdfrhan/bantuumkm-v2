// Uji lima alur khas: wadah titipan, sewa dan laundry sebagian, kelas, jam ramai, dan stok per tanggal. Jalankan: node src/uji-khas.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { keRibu } = await import('./hitung.ts');
const { batchnya } = await import('./batch.ts');
const { sisaDiLuar } = await import('./sebagian.ts');
const { tambahanRamai } = await import('./kelas.ts');
let [salah, jumlah, wa] = [0, 0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const HARI = 86400000;
const tgl = (n) => new Date(Date.now() + n * HARI).toLocaleDateString('sv');
/** Usaha baru dari pendaftaran, supaya tiap jenis usaha diuji dengan aturannya sendiri. */
async function buat(sub, cabang = 1, modul = []) {
  wa += 1;
  const h = await L.daftar({ usaha: { nama_usaha: `Uji ${sub}`, subkategori: sub, modul_tambahan: modul, kota: null, jumlah_cabang: cabang, jumlah_karyawan: 1 }, pengajuan: null, nama: 'Uji', nomor_wa: `08123456${String(wa).padStart(4, '0')}`, email: null, kata_sandi: 'kunci-uji-lokal', setuju_syarat: true });
  if (!h.ok) throw new Error(JSON.stringify(h.galat));
  const b = h.data.bisnis[0]; await L.bukaShift(b.cabang[0].id, '100000');
  return { b, c: b.cabang[0].id };
}
const barang = async (c, isi) => { const h = await L.tambahBarang(c, { jenis: 'barang', satuan_dasar: 'pcs', harga: '10000', stok: '10', ...isi }); if (!h.ok) throw new Error(JSON.stringify(h.galat)); return h.data; };
const lihat = async (c, id) => (await L.barang(c, '')).data.isi.find((x) => x.id === id);
const pilih = (b, n) => [{ barang_id: b.id, satuan_id: b.satuan[0].id, jumlah: String(n) }];
const jual = (c, b, n) => L.jual(c, { isi: pilih(b, n), cara_bayar: 'qris', diterima: '0' });
const pas = (b) => batchnya(b).reduce((a, x) => a + keRibu(x.jumlah), 0) === keRibu(b.stok);
const kas = async (c) => (await L.shift(c)).data;

// "Tanpa gula" nggak motong gula, dan yang lain tetap dipotong.
{
  const { b, c } = await buat('kafe', 1, ['resep']);
  await L.aturFitur(b.id, 'resep', true);
  const [kopi, gula] = [await barang(c, { jenis: 'bahan', nama: 'Kopi bubuk', satuan_dasar: 'g', stok: '1000' }), await barang(c, { jenis: 'bahan', nama: 'Gula aren', satuan_dasar: 'g', stok: '1000' })];
  const es = await barang(c, { nama: 'Es kopi', satuan_dasar: 'gelas', stok: null, resep: [{ barang_id: kopi.id, jumlah: '18' }, { barang_id: gula.id, jumlah: '10' }] });
  const sisa = async () => `${(await lihat(c, kopi.id)).stok} ${(await lihat(c, gula.id)).stok}`;
  const h = await L.jual(c, { isi: [{ ...pilih(es, 1)[0], catatan: 'Tanpa gula, es dikit' }, { ...pilih(es, 1)[0], catatan: 'Gula dikit' }], cara_bayar: 'qris', diterima: '0' });
  cek(h.ok && await sisa() === '964 990', `tanpa gula ${await sisa()}`);
}

// Stok per tanggal.
{
  const { b, c } = await buat('kosmetik', 2);
  const krim = await barang(c, { nama: 'Krim', stok: '5', kedaluwarsa: tgl(40) });
  const beli = async (n, kedaluwarsa, kodenya) => { const o = (await L.tambahBelanja(c, { dari: 'Agen', baris: [{ barang_id: krim.id, jumlah: String(n), total: String(n * 5000) }] })).data; return L.terimaBelanja(c, o.id, [String(n)], [{ kode: kodenya, kedaluwarsa }]); };
  cek(kode(await beli(4, tgl(10), 'B2')) === 'ok' && kode(await beli(3, tgl(90), 'B3')) === 'ok', 'terima dua tanggal');
  cek(kode(await beli(2, tgl(-1), 'BX')) === 'isian_salah', 'barang lewat tanggal ikut diterima');
  let k = await lihat(c, krim.id);
  cek(k.stok === '12' && k.batch.length === 3 && pas(k) && k.kedaluwarsa === tgl(10), `batch ${JSON.stringify(k.batch)}`);
  const t = await jual(c, krim, 6); k = await lihat(c, krim.id);
  cek(t.ok && !k.batch.some((x) => x.kode === 'B2') && k.batch.find((x) => x.kedaluwarsa === tgl(40)).jumlah === '3' && pas(k), 'tanggal terdekat harus keluar duluan');
  await L.kembalikan(c, t.data.id, { baris: [{ urutan: 0, jumlah: '5' }], layak: true, alasan: 'uji', cara: 'qris' }); k = await lihat(c, krim.id);
  cek(k.stok === '11' && k.batch.find((x) => x.kode === 'B2')?.jumlah === '4' && pas(k), `retur tidak balik ke tanggal asal ${JSON.stringify(k.batch)}`);
  await L.kembalikan(c, t.data.id, { baris: null, layak: true, alasan: 'uji', cara: 'qris' }); k = await lihat(c, krim.id);
  cek(k.stok === '12' && pas(k) && k.batch.find((x) => x.kedaluwarsa === tgl(40)).jumlah === '5', 'retur kedua');
  // Yang lewat tanggal tidak bisa dijual, walau stoknya masih ada.
  const isi = k.batch.map((x) => ({ ...x, kedaluwarsa: x.kode === 'B2' ? tgl(-1) : x.kedaluwarsa }));
  cek(kode(await L.aturBatch(c, krim.id, isi, '')) === 'isian_salah' && kode(await L.aturBatch(c, krim.id, isi, 'salah tulis')) === 'ok', 'atur tanggal butuh alasan');
  cek(kode(await jual(c, krim, 9)) === 'kedaluwarsa' && kode(await jual(c, krim, 8)) === 'ok' && kode(await jual(c, krim, 1)) === 'kedaluwarsa', 'yang lewat tanggal terjual');
  k = await lihat(c, krim.id); cek(k.stok === '4' && k.batch.length === 1 && k.batch[0].kode === 'B2', 'sisa cuma yang lewat tanggal');
  cek(kode(await L.kirimStok(c, { ke: b.cabang[1].id, catatan: '', baris: [{ barang_id: krim.id, jumlah: '1' }] })) === 'kedaluwarsa', 'yang lewat tanggal terkirim');
  cek(kode(await L.catatRusak(c, krim.id, '5', 'basi', k.batch[0].id)) === 'isian_salah' && kode(await L.catatRusak(c, krim.id, '4', 'basi', k.batch[0].id)) === 'ok', 'buang satu tanggal');
  k = await lihat(c, krim.id); cek(k.stok === '0' && k.batch.length === 0 && k.kedaluwarsa === null, 'habis bersih');
  await beli(6, tgl(30), 'B4'); await beli(6, tgl(20), 'B5');
  cek(kode(await jual(c, krim, 1)) === 'ok', 'stok baru ketahan tanggal lama');
  // Tanggalnya ikut pindah cabang.
  const p = (await L.kirimStok(c, { ke: b.cabang[1].id, catatan: '', baris: [{ barang_id: krim.id, jumlah: '7' }] })).data;
  await L.terimaStok(b.cabang[1].id, p.id, { diterima: ['7'], alasan: '' });
  const sana = (await L.barang(b.cabang[1].id, '')).data.isi.find((x) => x.nama === 'Krim');
  cek(sana.stok === '7' && pas(sana) && sana.batch.find((x) => x.kode === 'B5').jumlah === '5' && sana.batch.find((x) => x.kode === 'B4').jumlah === '2', `pindah cabang ${JSON.stringify(sana.batch)}`);
  const q = (await L.kirimStok(c, { ke: b.cabang[1].id, catatan: '', baris: [{ barang_id: krim.id, jumlah: '2' }] })).data; await L.batalkanPindahan(c, q.id);
  k = await lihat(c, krim.id); cek(k.stok === '4' && pas(k) && k.batch.length === 1 && k.batch[0].kode === 'B4', 'batal kirim');
  await L.ubahStok(c, krim.id, '6', 'hitung'); k = await lihat(c, krim.id); cek(pas(k) && k.stok === '6', 'stok naik');
  await L.hitungFisik(c, [{ barang_id: krim.id, stok: '2.5' }]); k = await lihat(c, krim.id); cek(pas(k) && k.stok === '2.5', 'stok turun');
  const polos = await barang(c, { nama: 'Kapas' }); await jual(c, polos, 3); cek(!(await lihat(c, polos.id)).batch, 'barang tanpa tanggal ikut dibatch');
  const satu = await barang(c, { nama: 'Bedak', kedaluwarsa: tgl(-2) }); cek(kode(await jual(c, satu, 1)) === 'kedaluwarsa', 'catatan satu tanggal lewat');
  contoh.gantiPeran('kasir'); cek(kode(await L.aturBatch(c, krim.id, [], 'x')) === 'tidak_diizinkan', 'kasir mengubah tanggal'); contoh.gantiPeran('pemilik');
}

// Sewa kembali sebagian.
{
  const { c } = await buat('event', 1, ['jaminan']);
  const kursi = await barang(c, { nama: 'Kursi', satuan_dasar: 'buah', harga: '5000', stok: '100' });
  const waktu = (a, z) => ({ mulai: new Date(Date.now() + a * HARI).toISOString(), tenggat: new Date(Date.now() + z * HARI).toISOString() });
  const sewa = (n, a, z, nama = 'Rani') => L.tambahKerjaan(c, 'sewa', { judul: '', pelanggan: nama, total: String(n * 5000), dibayar: String(n * 5000), cara_bayar: 'qris', barang: pilih(kursi, n), ...waktu(a, z) });
  const k = (await sewa(100, 0.01, 2)).data;
  await L.serahkanSewa(c, k.id, { jaminan: '200000', cara: 'tunai', kondisi: '', centang: [] });
  const terima = (lebih) => L.terimaSewa(c, k.id, { denda: '0', alasan: '', cara: 'tunai', centang: [], rawat: false, ...lebih });
  cek(kode(await terima({ jumlah: ['101'] })) === 'isian_salah' && kode(await terima({ jumlah: ['0'] })) === 'isian_salah' && kode(await terima({ jumlah: [] })) === 'isian_salah', 'jumlah balik aneh');
  const h = await terima({ jumlah: ['90'] });
  cek(h.ok && h.data.tahap === 'Dipakai' && sisaDiLuar(h.data)[0] === 10000 && h.data.titipan.kembali === null, `90 dari 100: ${JSON.stringify(h.galat ?? sisaDiLuar(h.data))}`);
  cek(kode(await sewa(91, 0.5, 1, 'Budi')) === 'isian_salah' && kode(await sewa(90, 0.5, 1, 'Budi')) === 'ok', 'yang balik harus bisa disewa, yang di luar tidak');
  cek(kode(await L.majukan(c, k.id, 'Dikembalikan')) === 'masih_di_luar' && kode(await L.ubahTahap(c, k.id, 'Serah keluar')) === 'sudah_lewat' && kode(await L.batalkanKerjaan(c, k.id, { alasan: 'x', uang_kembali: null })) === 'sudah_lewat', 'sewa sebagian dilompati');
  cek(kode(await terima({ jumlah: ['11'] })) === 'isian_salah' && kode(await terima({ jumlah: ['5'], hilang: true })) === 'isian_salah', 'hilang tanpa alasan');
  const uang = Number((await kas(c)).seharusnya);
  const z = await terima({ jumlah: ['8'], hilang: true, alasan: 'dua patah', denda: '50000' });
  cek(z.ok && z.data.tahap === 'Tutup' && z.data.titipan.kembali === '150000' && (await lihat(c, kursi.id)).stok === '98', `tutup dengan hilang ${JSON.stringify(z.galat ?? z.data.tahap)}`);
  cek(Number((await kas(c)).seharusnya) === uang - 150000, 'laci sesudah jaminan balik');
  const r = (await sewa(8, 0.02, 0.4, 'Tono')).data; await L.serahkanSewa(c, r.id, { jaminan: '0', cara: 'tunai', kondisi: '', centang: [] });
  await L.terimaSewa(c, r.id, { denda: '0', alasan: '', cara: 'tunai', centang: [], rawat: true, jumlah: ['3'] });
  const s = await L.terimaSewa(c, r.id, { denda: '0', alasan: '', cara: 'tunai', centang: [], rawat: false });
  cek(s.data?.tahap === 'Periksa' && kode(await sewa(96, 3, 4, 'Ayu')) === 'ok', 'yang dirawat harus tetap ditahan');
  cek((await L.siapSewa(c, r.id)).data?.tahap === 'Tutup', 'beres dirawat');
}

// Laundry diambil sebagian.
{
  const { c } = await buat('laundry_item');
  const jas = await barang(c, { jenis: 'jasa', nama: 'Jas', harga: '30000', stok: null }); const gaun = await barang(c, { jenis: 'jasa', nama: 'Gaun', harga: '40000', stok: null });
  const k = (await L.tambahKerjaan(c, 'pekerjaan', { judul: '', pelanggan: 'Rani', total: '', dibayar: '0', barang: [...pilih(jas, 2), ...pilih(gaun, 1)] })).data;
  cek(kode(await L.ambilSebagian(c, k.id, ['1', '0'])) === 'sudah_lewat', 'diambil sebelum dikerjain');
  await L.majukan(c, k.id, 'Siap diambil');
  cek(kode(await L.ambilSebagian(c, k.id, ['1', '0'])) === 'belum_lunas', 'dibawa sebelum lunas');
  await L.bayarKerjaan(c, k.id, '100000', 'qris');
  cek(kode(await L.ambilSebagian(c, k.id, ['3', '0'])) === 'isian_salah', 'diambil lebih');
  const h = await L.ambilSebagian(c, k.id, ['2', '0']);
  cek(h.data?.tahap === 'Siap diambil' && kode(await L.ambilSebagian(c, k.id, ['1', '0'])) === 'isian_salah', 'satu tertinggal tapi ditandai selesai');
  cek((await L.ambilSebagian(c, k.id, ['0', '1'])).data?.tahap === 'Serahkan', 'semua sudah diambil');
}

// Kelas, kursi terakhir, dan absen.
{
  const { b, c } = await buat('course'); const paket = await barang(c, { jenis: 'jasa', nama: 'Paket 2 pertemuan', satuan_dasar: 'paket', harga: '200000', stok: null });
  await L.tambahKaryawan(b.id, { nama: 'Bu Lia', nomor_wa: '081234500001', jabatan: 'Pengajar', peran: 'pelaksana', cabang_id: c });
  const isi = { nama: 'Matematika', kapasitas: 2, pengajar: 'Bu Lia', hari: [0, 1, 2, 3, 4, 5, 6], mulai: '08:00', selesai: '09:30' };
  cek(kode(await L.simpanKelas(c, null, { ...isi, kapasitas: 0 })) === 'isian_salah' && kode(await L.simpanKelas(c, null, { ...isi, hari: [] })) === 'isian_salah' && kode(await L.simpanKelas(c, null, { ...isi, selesai: '07:00' })) === 'isian_salah', 'kelas aneh diterima');
  const kelas = (await L.simpanKelas(c, null, isi)).data;
  cek(!!kelas && kode(await L.simpanKelas(c, null, { ...isi, nama: 'Fisika', mulai: '09:00', selesai: '10:00' })) === 'isian_salah', 'pengajar dua kelas sekaligus');
  const daftar = (nama, jatah = '2') => L.tambahKerjaan(c, 'jadwal', { judul: '', pelanggan: nama, total: '', dibayar: '0', barang: pilih(paket, 1), kelas_id: kelas.id, rincian: { 'khas.jatah': jatah } });
  const satu = (await daftar('Ani')).data;
  cek(satu?.petugas === 'Bu Lia' && !!satu.mulai && kode(await daftar('ani')) === 'isian_salah' && kode(await daftar('Caca', '0')) === 'isian_salah', 'daftar kelas');
  const rebut = await Promise.all([daftar('Beni'), daftar('Cici')]);
  cek(rebut.filter((x) => x.ok).length === 1 && rebut.find((x) => !x.ok).galat.isian.kelas_id, 'kursi terakhir diambil dua orang');
  cek(kode(await L.simpanKelas(c, kelas.id, { ...isi, kapasitas: 1 })) === 'isian_salah' && kode(await L.hapusKelas(c, kelas.id)) === 'masih_dipakai', 'kelas berisi dikecilkan');
  const besok = new Date(); besok.setDate(besok.getDate() + 1); besok.setHours(8, 30, 0, 0);
  const privat = (jam) => { const m = new Date(besok); m.setHours(jam); return L.tambahKerjaan(c, 'jadwal', { judul: 'Privat', pelanggan: 'Dodo', total: '0', dibayar: '0', petugas: 'Bu Lia', mulai: m.toISOString(), tenggat: new Date(+m + 1800000).toISOString() }); };
  cek(kode(await privat(8)) === 'isian_salah' && kode(await privat(10)) === 'ok', 'privat menabrak kelas');
  cek(kode(await L.majukan(c, satu.id, 'Selesai')) === 'masih_jalan', 'paket ditutup sebelum habis');
  cek(kode(await L.absen(c, satu.id, tgl(1))) === 'isian_salah' && (await L.absen(c, satu.id, tgl(0))).data?.hadir.length === 1, 'absen');
  cek(kode(await L.absen(c, satu.id, tgl(0))) === 'sudah_absen' && (await L.kerjaan(c, 'jadwal')).data.isi.find((x) => x.id === satu.id).hadir.length === 1, 'absen ganda memotong dua kali');
  await L.absen(c, satu.id, tgl(0), true); await L.absen(c, satu.id, tgl(-1));
  const akhir = await L.absen(c, satu.id, tgl(0));
  cek(akhir.data?.tahap === 'Selesai' && kode(await L.absen(c, satu.id, tgl(-2))) === 'jatah_habis' && kode(await daftar('Dewi')) === 'ok', 'paket habis harus membuka kursi');
  cek(kode(await L.absen(c, satu.id, tgl(0), true)) === 'penuh', 'batal absen melebihi kursi');
  contoh.gantiPeran('kasir'); cek(kode(await L.simpanKelas(c, null, { ...isi, nama: 'Baru', pengajar: null })) === 'tidak_diizinkan', 'kasir membuat kelas'); contoh.gantiPeran('pemilik');
}

// Tarif jam ramai.
{
  const { b, c } = await buat('sport'); const lap = await barang(c, { jenis: 'jasa', nama: 'Futsal', satuan_dasar: 'jam', harga: '100000', stok: null });
  const semua = [0, 1, 2, 3, 4, 5, 6];
  cek(kode(await L.aturJamRamai(b.id, [{ hari: semua, mulai: '22:00', selesai: '17:00', jenis: 'rupiah', nilai: '50000' }])) === 'isian_salah' && kode(await L.aturJamRamai(b.id, [{ hari: semua, mulai: '17:00', selesai: '22:00', jenis: 'rupiah', nilai: '0' }])) === 'isian_salah', 'jam ramai aneh');
  await L.aturJamRamai(b.id, [{ hari: semua, mulai: '17:00', selesai: '22:00', jenis: 'rupiah', nilai: '50000' }, { hari: semua, mulai: '19:00', selesai: '20:00', jenis: 'persen', nilai: '20' }]);
  const pesan = (jam, n, ruangan, nama = 'Tim') => { const m = new Date(); m.setDate(m.getDate() + 3); m.setHours(jam, 0, 0, 0); return L.tambahKerjaan(c, 'jadwal', { judul: '', pelanggan: nama, total: '', dibayar: '0', barang: pilih(lap, n), mulai: m.toISOString(), tenggat: new Date(+m + n * 3600000).toISOString(), rincian: { ruangan } }); };
  cek((await pesan(10, 1, 'Lapangan 1')).data?.total === '100000' && (await pesan(19, 1, 'Lapangan 1')).data?.total === '150000', 'tarif per jam');
  const campur = (await pesan(16, 2, 'Lapangan 2')).data;
  cek(campur?.total === '250000' && campur.barang[0].jenis_harga === 'ramai', `setengah ramai ${campur?.total}`);
  cek(kode(await pesan(10, 1, 'Lapangan 2')) === 'ok' && kode(await pesan(10, 1, 'Lapangan 1')) === 'isian_salah', 'dua lapangan sekaligus');
  const m = new Date(2026, 5, 1, 16, 30); cek(tambahanRamai(100000, [{ hari: [1], mulai: '17:00', selesai: '18:00', jenis: 'persen', nilai: '50' }], m.toISOString(), new Date(+m + 3600000).toISOString()) === 25000 && tambahanRamai(100000, [{ hari: [2], mulai: '00:00', selesai: '23:59', jenis: 'persen', nilai: '50' }], m.toISOString(), new Date(+m + 3600000).toISOString()) === 0, 'ramai ikut hari dan menit');
  contoh.gantiPeran('manajer'); cek(kode(await L.aturJamRamai(b.id, [])) === 'tidak_diizinkan', 'jam ramai cuma pemilik'); contoh.gantiPeran('pemilik');
}

// Wadah titipan.
{
  const { b, c } = await buat('depot'); const air = await barang(c, { nama: 'Isi ulang', satuan_dasar: 'galon', harga: '6000', stok: null });
  await L.aturWadah(b.id, [{ nama: 'Galon', jaminan: '40000' }]);
  const p = (await L.tambahPelanggan(b.id, { nama: 'Bu Ning', nomor_wa: null })).data;
  const catat = (lebih) => L.catatWadah(c, { pelanggan_id: p.id, nama: 'Galon', keluar: 0, kembali: 0, hilang: 0, jaminan: '0', cara: 'tunai', ...lebih });
  const jualan = async () => Number((await L.laporan(b.id, null, 'hari')).data.jual);
  await jual(c, air, 2); const awal = await jualan(); const uang = Number((await kas(c)).seharusnya);
  const t = await catat({ keluar: 2, kembali: 2 });
  cek(t.ok && !t.data.wadah.length && Number((await kas(c)).seharusnya) === uang && kode(await catat({ keluar: 2, kembali: 2, jaminan: '40000' })) === 'isian_salah', 'tukar galon ditagih');
  const k = await catat({ keluar: 3, jaminan: '100000' });
  cek(k.data?.wadah[0].sisa === 3 && k.data.wadah[0].jaminan === 100000 && await jualan() === awal && Number((await kas(c)).seharusnya) === uang + 100000, 'jaminan kehitung jualan');
  cek(kode(await catat({ kembali: 4 })) === 'isian_salah' && kode(await catat({})) === 'isian_salah' && kode(await catat({ keluar: 1.5 })) === 'isian_salah' && kode(await L.hapusPelanggan(b.id, p.id)) === 'masih_dipakai', 'wadah aneh diterima');
  const s = await catat({ kembali: 1 }); cek(s.data?.wadah[0].sisa === 2 && s.data.wadah[0].jaminan === 66667 && await jualan() === awal, 'galon balik mengubah jualan');
  const h = await catat({ hilang: 1 }); cek(h.ok && h.data.wadah[0].sisa === 1 && await jualan() === awal + 33334 && Number((await kas(c)).seharusnya) === uang + 66667, `galon hilang ${JSON.stringify(h.galat ?? h.data.wadah)}`);
  const z = await catat({ kembali: 1 }); cek(z.ok && !z.data.wadah.length && Number((await kas(c)).seharusnya) === uang + 33334, 'jaminan terakhir harus habis pas');
  cek((await L.riwayatWadah(b.id, p.id)).data.isi.length === 5, 'riwayat wadah'); await catat({ keluar: 1 });
  cek(kode(await L.aturWadah(b.id, [])) === 'isian_salah' && kode(await L.catatWadah(c, { pelanggan_id: p.id, nama: 'Ember', keluar: 1, kembali: 0, hilang: 0, jaminan: '0', cara: 'tunai' })) === 'isian_salah', 'jenis wadah');
  contoh.gantiPeran('stok'); cek(kode(await catat({ keluar: 1 })) === 'tidak_diizinkan', 'petugas stok mencatat wadah'); contoh.gantiPeran('pemilik');
}
{ /* Nomor pesanan aplikasi yang sama cuma jadi satu tiket. */
  const { c } = await buat('cloud_kitchen');
  const x = await barang(c, { nama: 'Ayam geprek', satuan_dasar: 'porsi', harga: '20000', stok: '20' });
  const app = (n) => ({ isi: pilih(x, 1), diskon: null, rincian: { 'khas.pesanan_app': n } });
  const p = await L.pesan(c, app('gf - 123'));
  cek(p.ok && p.data.rincian['khas.pesanan_app'] === 'GF-123', `nomor aplikasi dirapikan ${JSON.stringify(p)}`);
  const ulang = await L.pesan(c, app('#gf 123'));
  cek(kode(ulang) === 'isian_salah' && !!ulang.galat.isian['rincian.khas.pesanan_app'], 'pesanan aplikasi dobel');
  cek((await L.pesan(c, app('-'))).ok && (await L.pesan(c, app(' - '))).ok, 'tanda strip berarti nggak punya nomor');
  const uang = (await kas(c)).seharusnya;
  cek(kode(await L.jual(c, { ...app('GF-123'), cara_bayar: 'tunai', diterima: '20000' })) === 'isian_salah' && (await kas(c)).seharusnya === uang && (await lihat(c, x.id)).stok === '17', 'dobel lewat kasir memotong stok atau uang');
  await L.batalkanKerjaan(c, p.data.id, { alasan: 'Dibatalin aplikasinya', uang_kembali: null });
  cek((await L.pesan(c, app('GF-123'))).ok, 'nomor yang udah dibatalin boleh dicatat lagi');
}
{
  const { c } = await buat('online');
  const x = await barang(c, { nama: 'Kaos' });
  const isi = (n) => ({ judul: '', pelanggan: 'Rina', total: '', dibayar: '0', barang: pilih(x, 1), rincian: { 'khas.pesanan_app': n } });
  const [a, b] = [await L.tambahKerjaan(c, 'pesanan', isi('2412-a')), await L.tambahKerjaan(c, 'pesanan', isi('2412-A'))];
  cek(a.ok && kode(b) === 'isian_salah', `pesanan marketplace dobel ${JSON.stringify([a, b])}`);
  cek((await L.ubahKerjaan(c, a.data.id, isi('2412-a'))).ok, 'mengubah catatannya sendiri tetap boleh');
}
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan alur khas`);
process.exitCode = salah ? 1 : 0;
