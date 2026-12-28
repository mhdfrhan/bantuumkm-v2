// Uji izin dan hitungan layanan contoh. Jalankan: node src/uji-layanan.mjs
import './uji-muat.mjs';
import { readFileSync } from 'node:fs';
const gudang = new Map();
// Jedanya cuma buat meniru jaringan, jadi di sini dilewati.
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
let salah = 0;
let jumlah = 0;
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const hak = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../contracts/peta-usaha.json', import.meta.url))).modul.map((m) => [m.kunci, m.hak]));
const masuk = async (usaha, peran = 'pemilik') => { contoh.buka(usaha); contoh.gantiPeran(peran); return (await L.sesi()).data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
{ // Pilihan contoh di halaman masuk, dan jenis usaha apa pun tanpa mendaftar
  const { USAHA_CONTOH } = await import('./contoh.ts'), { DAFTAR_CONTOH } = await import('./daftar-contoh.ts'), { semuaSub } = await import('./peta.ts');
  cek(JSON.stringify(DAFTAR_CONTOH) === JSON.stringify(USAHA_CONTOH.map((u) => ({ kunci: u.kunci, nama: u.nama, subkategori: u.subkategori }))), 'daftar contoh beda dengan isinya');
  const id = new Map();
  for (const x of semuaSub) { const buka = contoh.bukaJenis(x.kunci), h = await L.sesi(); cek(buka && h.ok && h.data.bisnis[0].subkategori === x.kunci && h.data.bisnis[0].pola === x.pola, `buka jenis ${x.kunci}`); id.set(x.kunci, h.data?.bisnis[0].id); }
  cek(new Set(id.values()).size === semuaSub.length, 'tiap jenis punya usahanya sendiri');
  for (const x of semuaSub.slice(0, 5)) { contoh.bukaJenis(x.kunci); cek((await L.sesi()).data.bisnis[0].id === id.get(x.kunci), `dilanjutkan, bukan dibuat lagi: ${x.kunci}`); }
  cek(contoh.bukaJenis('tidak-ada') === false, 'jenis asing ditolak');
  contoh.hapusSemua();
}

const laundry = await masuk('laundry');
const warung = await masuk('warung');
const [b, c] = [warung.bisnis[0], warung.bisnis[0].cabang[0].id];
const asing = laundry.bisnis[0];
// Tenant lain ditolak, walau pemilik.
for (const [n, h] of Object.entries({ barang: L.barang(asing.cabang[0].id, ''), transaksi: L.transaksi(asing.cabang[0].id), shift: L.shift(asing.cabang[0].id), ringkasan: L.ringkasan(asing.id, null, 'hari'), campur: L.ringkasan(b.id, asing.cabang[0].id, 'hari'), pelanggan: L.pelanggan(asing.id), modul: L.modul(asing.id, null), jual: L.jual(asing.cabang[0].id, { isi: [], cara_bayar: 'tunai', diterima: '0' }) })) cek(kode(await h) === 'tidak_diizinkan', `tenant lain: ${n}`);
// Tiap peran cuma bisa membaca yang tertulis di peta.
let tempat = c;
const BACA = { transaksi: () => L.transaksi(tempat), kas: () => L.shift(tempat), pengeluaran: () => L.pengeluaran(tempat), pelanggan: () => L.pelanggan(b.id), laporan: () => L.laporan(b.id, null, 'hari'), karyawan: () => L.karyawan(b.id), katalog: () => L.barang(tempat, ''), pembelian: () => L.belanja(tempat) };
for (const p of ['pemilik', 'manajer', 'kasir', 'pemesan', 'stok', 'keuangan', 'pelaksana']) {
  contoh.gantiPeran(p);
  /* Karyawan dites di cabang tugasnya. Cabang lain memang ditolak, itu dites di uji-rugi.mjs. */
  tempat = (await L.sesi()).data.penugasan[0].cabang_id ?? c;
  await Promise.all(Object.entries(BACA).map(async ([m, f]) => cek((kode(await f()) !== 'tidak_diizinkan') === (hak[m][p] !== null), `${p} membaca ${m}`)));
}
contoh.gantiPeran('kasir');
const [barangKasir, ringkas, nota] = await Promise.all([L.barang(c, ''), L.ringkasan(b.id, null, 'hari'), L.transaksi(c)]);
cek(barangKasir.data.isi.every((x) => !('modal' in x)), 'modal bocor ke kasir');
cek(!ringkas.data.angka.some((a) => a.kunci === 'masuk') && !ringkas.data.tren.length, 'total usaha bocor ke kasir');
cek(nota.data.isi.length > 0 && nota.data.isi.every((t) => t.oleh === 'Rina'), 'kasir melihat nota orang lain');
cek(kode(await L.ubahStok(c, barangKasir.data.isi[0].id, '1', 'coba')) === 'tidak_diizinkan', 'kasir mengubah stok');
cek(kode(await L.tambahBarang(c, { jenis: 'barang', nama: 'X', satuan_dasar: 'pcs', stok: null, harga: '1' })) === 'tidak_diizinkan', 'kasir menambah barang');
// Jual: 250 gram beras, stok turun tepat, total dihitung sistem.
const beras = barangKasir.data.isi.find((x) => x.nama === 'Beras');
const jual = (jumlah, diterima, satuan = 0) => L.jual(c, { isi: [{ barang_id: beras.id, satuan_id: beras.satuan[satuan].id, jumlah }], cara_bayar: 'tunai', diterima });
const j = await jual('0.25', '5000');
cek(j.ok && j.data.total === '4000' && j.data.kembalian === '1000', `jual 250 g: ${JSON.stringify(j)}`);
cek((await L.barang(c, 'beras')).data.isi[0].stok === '86.25', 'stok beras setelah jual');
cek(kode(await jual('1', '15999')) === 'uang_kurang', 'uang kurang diterima');
cek(kode(await jual('4', '9999999', 1)) === 'stok_kurang', 'jual melebihi stok');
for (const n of ['0', '-1', '1.2345', 'abc', '']) cek(kode(await jual(n, '99999')) === 'isian_salah', `jumlah ${n} diterima`);
cek((await L.barang(c, 'beras')).data.isi[0].stok === '86.25', 'stok berubah saat jual gagal');
contoh.gantiPeran('pemilik');
cek((await L.karyawan(b.id)).ok, 'karyawan nggak kebuka');
// Peran bebas diatur pemilik, tapi tidak bisa dipakai menaikkan akses sendiri.
const isiPeran = (ubah = {}) => ({ nama: 'Kasir senior', keterangan: '', hak: { kasir: 'kelola', transaksi: 'lihat' }, khusus: ['modal'], ...ubah });

contoh.gantiPeran('pemilik'); cek(kode(await L.simpanPeran(b.id, null, isiPeran())) === 'perlu_paket', 'peran sendiri kebikin di bawah paket Maju'); await L.cobaPaket(b.id, 'Maju');
const senior = await L.simpanPeran(b.id, null, isiPeran());
cek(senior.ok && senior.data.hak.katalog === 'lihat' && senior.data.hak.ringkasan === 'sendiri', 'peran baru tidak lengkap');
cek(kode(await L.simpanPeran(b.id, null, isiPeran({ nama: 'kasir SENIOR' }))) === 'isian_salah', 'nama peran ganda diterima');
cek(kode(await L.simpanPeran(b.id, null, isiPeran({ nama: ' ' }))) === 'isian_salah', 'nama peran kosong diterima');
for (const hak of [{ bukan_modul: 'lihat' }, { kasir: 'dewa' }, { laporan: 'kelola' }]) cek(kode(await L.simpanPeran(b.id, null, isiPeran({ nama: 'Aneh', hak }))) === 'isian_salah', `hak aneh diterima: ${JSON.stringify(hak)}`);
cek(kode(await L.simpanPeran(b.id, null, isiPeran({ nama: 'Aneh', khusus: ['semua'] }))) === 'isian_salah', 'izin khusus aneh diterima');
cek(kode(await L.simpanPeran(b.id, 'pemilik', isiPeran({ nama: 'Bukan bos' }))) === 'tidak_diizinkan', 'peran pemilik bisa diubah');
cek(kode(await L.simpanPeran(asing.id, null, isiPeran({ nama: 'Luar' }))) === 'tidak_diizinkan', 'peran usaha lain bisa dibuat');
cek(kode(await L.hapusPeran(b.id, 'kasir')) === 'tidak_diizinkan', 'peran awal bisa dihapus');
contoh.gantiPeran(senior.data.id);
cek((await L.barang(c, '')).data.isi.every((x) => 'modal' in x), 'izin lihat modal tidak berlaku');
cek(kode(await L.ubahStok(c, beras.id, '1', 'coba')) === 'tidak_diizinkan', 'peran baru mengubah stok');
cek(kode(await L.simpanPeran(b.id, senior.data.id, isiPeran({ khusus: ['uang', 'modal', 'unduh'] }))) === 'tidak_diizinkan', 'peran menaikkan aksesnya sendiri');
contoh.gantiPeran('pemilik');
// Kasir bawaan bisa dilonggarkan lalu diketatkan lagi, langsung berlaku.
const bawaan = (await L.daftarPeran(b.id)).data.isi.find((p) => p.id === 'kasir');
const lihatKasir = async (khusus) => { contoh.gantiPeran('pemilik'); await L.simpanPeran(b.id, 'kasir', { ...bawaan, khusus }); contoh.gantiPeran('kasir'); const h = await L.barang(c, ''); contoh.gantiPeran('pemilik'); return 'modal' in h.data.isi[0]; };
cek(await lihatKasir(['modal']) === true, 'izin modal kasir tidak berlaku');
cek(await lihatKasir([]) === false, 'izin modal kasir tidak tercabut');
// Orang yang dititipi urusan karyawan tidak boleh memberi akses melebihi miliknya.
const hrd = await L.simpanPeran(b.id, null, { nama: 'Urus karyawan', keterangan: '', hak: { karyawan: 'kelola', kasir: 'kelola', transaksi: 'lihat', katalog: 'lihat' }, khusus: [] });
const orang = (peran) => ({ nama: 'Budi', nomor_wa: '081200001111', jabatan: 'x', peran, cabang_id: c });
contoh.gantiPeran(hrd.data.id);
cek(kode(await L.tambahKaryawan(b.id, orang('manajer'))) === 'tidak_diizinkan', 'memberi akses melebihi milik sendiri');
cek(kode(await L.tambahKaryawan(b.id, orang(senior.data.id))) === 'tidak_diizinkan', 'memberi izin modal yang tidak dimiliki');
cek(kode(await L.tambahKaryawan(b.id, orang('pemilik'))) === 'tidak_diizinkan', 'membuat pemilik baru');
const manajer = (await L.karyawan(b.id)).data.isi.find((k) => k.peran !== 'kasir');
if (manajer) cek(kode(await L.gantiPeranKaryawan(b.id, manajer.id, hrd.data.id)) === 'tidak_diizinkan', 'menurunkan orang yang aksesnya lebih tinggi');
contoh.gantiPeran('pemilik');
const budi = await L.tambahKaryawan(b.id, orang(senior.data.id));
cek(budi.ok && kode(await L.hapusPeran(b.id, senior.data.id)) === 'masih_dipakai', 'peran yang masih dipakai terhapus');
cek(kode(await L.gantiPeranKaryawan(b.id, budi.data.id, 'pemilik')) === 'tidak_diizinkan', 'karyawan dijadikan pemilik');
cek(kode(await L.gantiPeranKaryawan(b.id, budi.data.id, 'kasir')) === 'ok' && kode(await L.hapusPeran(b.id, senior.data.id)) === 'ok', 'ganti peran lalu hapus');
contoh.gantiPeran(senior.data.id);
cek(kode(await L.barang(c, '')) === 'tidak_diizinkan' && kode(await L.sesi()) === 'belum_masuk', 'peran terhapus masih bisa dipakai');
contoh.gantiPeran('manajer');
cek((await L.laporan(b.id, null, 'hari')).data.modal === null, 'laporan membocorkan modal ke manajer');
contoh.gantiPeran('pemilik');
// Pendaftaran: kata sandi tidak pernah tersimpan.
const daftar = { usaha: { nama_usaha: 'Uji', subkategori: 'kafe', modul_tambahan: ['meja', 'bukan_modul'], kota: null, jumlah_cabang: 2, jumlah_karyawan: null }, pengajuan: null, nama: 'Uji', nomor_wa: '0812-0000-7777', email: null, kata_sandi: 'langit biru muda', setuju_syarat: true };
cek(kode(await L.daftar({ ...daftar, kata_sandi: '12345678' })) === 'isian_salah', 'sandi umum diterima');
const d = await L.daftar(daftar);
cek(d.ok && d.data.pengguna.nomor_wa === '+6281200007777' && d.data.bisnis[0].cabang.length === 2, 'daftar');
cek(![...gudang.values()].join().includes('langit') && !gudang.get('bantuumkm-contoh').includes('bukan_modul'), 'sandi atau modul liar tersimpan');

// ---- Tambah, ubah, hapus, dan semua yang tersimpan di browser ----
const isiSimpanan = () => JSON.parse(gudang.get('bantuumkm-contoh'));
contoh.hapusSemua();
cek(gudang.size === 0 && kode(await L.sesi()) === 'belum_masuk', 'hapus semua menyisakan data');
await L.daftar(daftar);
const kafe = (await L.sesi()).data.bisnis[0];
const k1 = kafe.cabang[0].id;
await L.keluar();
cek(kode(await L.sesi()) === 'belum_masuk', 'keluar tidak menutup sesi');
cek(kode(await L.masuk('081200007777', 'salah')) === 'gagal_masuk' && kode(await L.masuk('081299999999', 'langit biru muda')) === 'gagal_masuk', 'masuk tanpa akun');
cek((await L.masuk('0812 0000 7777', 'langit biru muda')).data?.bisnis[0].id === kafe.id, 'akun hilang setelah keluar');
cek(kode(await L.daftar(daftar)) === 'isian_salah', 'nomor yang sama daftar dua kali');
const barang = (nama, ubah = {}) => ({ jenis: 'barang', nama, satuan_dasar: 'pcs', harga: '10000', stok: '10', modal: '6000', ...ubah });
cek((await L.tambahBarang(k1, barang('Biji', { jenis: 'bahan', satuan_dasar: 'kg', stok: '1', harga: '200000', modal: '200000' }))).ok, 'tambah bahan');
const biji = (await L.barang(k1, 'biji')).data.isi[0];
await L.aturFitur(kafe.id, 'resep', true);
const kopi = (await L.tambahBarang(k1, barang('Kopi', { stok: null, resep: [{ barang_id: biji.id, jumlah: '0.1' }] }))).data;
cek(kode(await L.tambahBarang(k1, barang('kopi'))) === 'isian_salah', 'nama barang kembar');
cek(kode(await L.tambahBarang(k1, barang('Aneh', { resep: [{ barang_id: beras.id, jumlah: '1' }] }))) === 'isian_salah', 'resep memakai barang usaha lain');
cek(kode(await L.hapusBarang(k1, biji.id)) === 'masih_dipakai', 'bahan resep terhapus');
const jualDi = (cab, x, jumlah, lain = {}) => L.jual(cab, { isi: [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah }], cara_bayar: 'tunai', diterima: '9999999', ...lain });
cek(kode(await jualDi(k1, kopi, '1')) === 'shift_tutup', 'jual sebelum kasir dibuka');
cek(kode(await L.bukaShift(k1, 'abc')) === 'isian_salah' && (await L.shift(k1)).data === null, 'modal laci ngawur');
cek((await L.bukaShift(k1, '100000')).ok && kode(await L.bukaShift(k1, '0')) === 'shift_buka', 'buka kasir dua kali');
const nk = (await jualDi(k1, kopi, '2', { rincian: { meja: '4', bukan: 'x' } })).data;
const stokDi = async (cab, id) => (await L.barang(cab, '')).data.isi.find((x) => x.id === id)?.stok;
cek(await stokDi(k1, biji.id) === '0.8', 'resep tidak memotong bahan');
cek(nk.rincian.meja === '4' && !('bukan' in nk.rincian), 'rincian liar tersimpan');
const dapur = (await L.kerjaan(k1, 'dapur')).data.isi;
cek(dapur.length === 1 && dapur[0].tahap === 'Konfirmasi' && dapur[0].pelanggan === '4' && dapur[0].status_bayar === 'lunas', 'pesanan tidak masuk dapur');
cek(kode(await jualDi(k1, kopi, '9')) === 'stok_kurang' && (await L.transaksi(k1)).data.isi.length === 1, 'bahan kurang tetap terjual');
// Retur: catatan lama tetap ada, uang dan stok kembali sekali saja.
cek(kode(await L.kembalikan(k1, nk.id, { baris: null, layak: true, alasan: ' ' })) === 'isian_salah', 'retur tanpa alasan');
cek(kode(await L.kembalikan(k1, nk.id, { baris: [{ urutan: 0, jumlah: '3' }], layak: true, alasan: 'x' })) === 'isian_salah', 'retur melebihi yang dibeli');
const r1 = await L.kembalikan(k1, nk.id, { baris: [{ urutan: 0, jumlah: '1' }], layak: true, alasan: 'Salah pesan' });
cek(r1.data?.total === '-10000' && r1.data.asal === nk.nomor && await stokDi(k1, biji.id) === '0.9', 'retur sebagian');
cek((await L.shift(k1)).data.seharusnya === '110000', 'laci setelah retur');
await L.kembalikan(k1, nk.id, { baris: null, layak: false, alasan: 'Tumpah' });
const semuaNota = (await L.transaksi(k1)).data.isi;
cek(semuaNota.length === 3 && semuaNota.at(-1).total === '20000' && semuaNota.at(-1).status === 'dikembalikan' && await stokDi(k1, biji.id) === '0.9', 'nota asal berubah atau stok salah');
cek(kode(await L.kembalikan(k1, nk.id, { baris: null, layak: true, alasan: 'lagi' })) === 'sudah_lewat', 'retur dua kali');
cek((await L.laporan(kafe.id, null, 'hari')).data.jual === '0', 'laporan tidak dikurangi retur');
// Pesanan dibayar belakangan.
const psn = (await L.pesan(k1, { isi: [{ barang_id: kopi.id, satuan_id: kopi.satuan[0].id, jumlah: '1' }], rincian: { meja: '2' } })).data;
for (const t of ['Siapkan', 'Siap disajikan', 'Serahkan']) cek((await L.ubahTahap(k1, psn.id, t)).ok, `dapur ke ${t}`);
cek(kode(await L.ubahTahap(k1, psn.id, 'Tutup pesanan')) === 'belum_lunas', 'pesanan belum lunas ditutup');
cek(kode(await L.bayarKerjaan(k1, psn.id, '10001', 'qris')) === 'isian_salah', 'bayar kerjaan kelebihan');
cek((await L.bayarKerjaan(k1, psn.id, '10000', 'qris')).data?.status_bayar === 'lunas' && (await L.ubahTahap(k1, psn.id, 'Tutup pesanan')).ok, 'bayar lalu tutup');
cek((await L.shift(k1)).data.seharusnya === '100000', 'QRIS masuk hitungan laci');
// Tutup dan buka kasir lagi, catatannya tersimpan.
cek(kode(await L.tutupShift(k1, '90000', '')) === 'isian_salah' && (await L.tutupShift(k1, '100000', null)).ok, 'tutup kasir');
await L.bukaShift(k1, '50000');
cek((await L.riwayatShift(k1)).data.isi.length === 1 && (await L.shift(k1)).data.seharusnya === '50000', 'riwayat kasir');
// Hapus dan arsip.
const polos = (await L.tambahBarang(k1, barang('Tisu'))).data;
cek((await L.hapusBarang(k1, polos.id)).data.diarsipkan === false && await stokDi(k1, polos.id) === undefined, 'barang tanpa riwayat tidak terhapus');
cek((await L.hapusBarang(k1, kopi.id)).data.diarsipkan === true && (await L.barang(k1, 'kopi')).data.isi[0].arsip, 'barang berriwayat hilang');
cek(kode(await jualDi(k1, kopi, '1')) === 'isian_salah' && (await L.pulihkanBarang(k1, kopi.id)).data.arsip === false, 'barang arsip terjual');
const ubah = await L.ubahBarang(k1, kopi.id, barang('Kopi hitam', { harga: '12000', resep: kopi.resep }));
cek(ubah.data?.nama === 'Kopi hitam' && ubah.data.satuan[0].id === kopi.satuan[0].id && ubah.data.satuan[0].harga === '12000', 'ubah barang');
cek((await L.transaksi(k1)).data.isi.at(-1).baris[0].nama === 'Kopi', 'nota lama ikut berubah');
const kaos = await L.tambahBarang(k1, barang('Kaos', { varian: ['S', 'M', 'M'] }));
cek(kaos.ok && (await L.barang(k1, 'kaos')).data.isi.length === 2, 'varian');
// Pelanggan, utang, pengeluaran, belanja.
await L.aturFitur(kafe.id, 'bayar_nanti', true);
const rudi = (await L.tambahPelanggan(kafe.id, { nama: 'Rudi', nomor_wa: null, batas: '15000' })).data;
const kopi2 = ubah.data;
cek(kode(await jualDi(k1, kopi2, '1', { cara_bayar: 'nanti' })) === 'isian_salah', 'bayar nanti tanpa pelanggan');
cek((await jualDi(k1, kopi2, '1', { cara_bayar: 'nanti', pelanggan_id: rudi.id })).ok && kode(await jualDi(k1, kopi2, '1', { cara_bayar: 'nanti', pelanggan_id: rudi.id })) === 'isian_salah', 'batas utang');
cek((await L.shift(k1)).data.seharusnya === '50000', 'utang masuk laci');
cek(kode(await L.hapusPelanggan(kafe.id, rudi.id)) === 'masih_dipakai', 'pelanggan berutang terhapus');
cek(kode(await L.bayarUtang(k1, rudi.id, '12001', 'tunai')) === 'isian_salah' && (await L.bayarUtang(k1, rudi.id, '12000', 'tunai')).data.belum_bayar === '0', 'bayar utang');
cek((await L.shift(k1)).data.seharusnya === '62000' && (await L.laporan(kafe.id, null, 'hari')).data.jual === '22000', 'pelunasan dihitung dua kali');
cek((await L.hapusPelanggan(kafe.id, rudi.id)).ok, 'hapus pelanggan');
const kel = (await L.catatPengeluaran(k1, { untuk: 'Es', kelompok: 'Bahan', jumlah: '5000' })).data;
cek((await L.shift(k1)).data.seharusnya === '57000', 'pengeluaran tidak mengurangi laci');
cek(kode(await L.batalkanPengeluaran(k1, kel.id, '')) === 'isian_salah' && (await L.batalkanPengeluaran(k1, kel.id, 'Dobel')).ok && (await L.pengeluaran(k1)).data.isi.length === 1 && (await L.shift(k1)).data.seharusnya === '62000', 'batal pengeluaran');
await L.ubahStok(k1, biji.id, '1', 'Hitung');
const bel = (await L.tambahBelanja(k1, { dari: 'Toko Bahan', baris: [{ barang_id: biji.id, jumlah: '1', total: '300000' }] })).data;
cek(await stokDi(k1, biji.id) === '1', 'stok naik sebelum barang datang');
await L.terimaBelanja(k1, bel.id);
const bijiBaru = (await L.barang(k1, 'biji')).data.isi[0];
cek(bijiBaru.stok === '2' && bijiBaru.modal === '250000', `modal rata-rata: ${bijiBaru.modal}`);
cek(kode(await L.terimaBelanja(k1, bel.id)) === 'sudah_lewat' && kode(await L.batalkanBelanja(k1, bel.id)) === 'sudah_lewat', 'belanja diterima dua kali');
// Fitur, cabang, dan profil cuma milik pemilik.
const modulKafe = async () => (await L.modul(kafe.id, null)).data.map((m) => m.kunci);
cek((await modulKafe()).includes('resep') && (await L.aturFitur(kafe.id, 'resep', false)).ok && !(await modulKafe()).includes('resep'), 'matikan fitur');
cek((await L.barang(k1, 'hitam')).data.isi[0].resep.length === 1, 'data fitur hilang saat dimatikan');
cek(kode(await L.aturFitur(kafe.id, 'sewa', true)) === 'isian_salah' && kode(await L.aturFitur(kafe.id, 'kas', false)) === 'isian_salah', 'fitur di luar peta');
const cab = (await L.tambahCabang(kafe.id, { nama: 'Cabang Baru', salin: k1 })).data;
cek((await L.barang(cab.id, '')).data.isi.every((x) => !x.stok || x.stok === '0') && (await L.barang(cab.id, '')).data.isi.every((x) => x.id !== kopi.id), 'salin cabang membawa stok');
cek(kode(await L.hapusCabang(kafe.id, k1)) === 'ada_riwayat' && (await L.hapusCabang(kafe.id, cab.id)).ok, 'hapus cabang');
cek((await L.ubahBisnis(kafe.id, { nama: 'Kafe Uji', nota: { alamat: 'Jl. A', telepon: '', penutup: 'Dah' } })).ok && (await L.sesi()).data.bisnis[0].nota.alamat === 'Jl. A', 'ubah profil');
contoh.gantiPeran('manajer');
for (const [n, h] of Object.entries({ fitur: L.aturFitur(kafe.id, 'meja', true), cabang: L.tambahCabang(kafe.id, { nama: 'X', salin: null }), profil: L.ubahBisnis(kafe.id, { nama: 'X', nota: { alamat: '', telepon: '', penutup: '' } }) })) cek(kode(await h) === 'tidak_diizinkan', `manajer mengatur ${n}`);
contoh.gantiPeran('kasir');
for (const [n, h] of Object.entries({ retur: L.kembalikan(k1, nk.id, { baris: null, layak: true, alasan: 'x' }), hapus: L.hapusBarang(k1, kopi.id), ubah: L.ubahBarang(k1, kopi.id, barang('X')), belanja: L.tambahBelanja(k1, { dari: 'x', baris: [] }), pengeluaran: L.batalkanPengeluaran(k1, kel.id, 'x') })) cek(kode(await h) === 'tidak_diizinkan', `kasir melakukan ${n}`);

// Semua usaha contoh bisa dibuka, angkanya masuk akal, dan papannya bisa ditambah lalu dihapus.
for (const u of contoh.usaha) {
  const s = await masuk(u.kunci);
  const [bs, cb] = [s.bisnis[0], s.bisnis[0].cabang[0].id];
  const rk = (await L.ringkasan(bs.id, null, 'minggu')).data;
  cek(rk && rk.angka[0].nilai !== '0' && rk.tren.length === 7, `${u.kunci}: ringkasan`);
  const lp = (await L.laporan(bs.id, null, 'minggu')).data;
  cek(lp && Number(lp.jual) > Number(lp.modal) && lp.terlaris.length > 1, `${u.kunci}: laporan`);
  for (const m of (await L.modul(bs.id, null)).data.map((x) => x.kunci).filter((k) => ['pekerjaan', 'jadwal', 'servis', 'sewa', 'pesanan', 'produksi', 'proyek'].includes(k))) {
    const brg = (await L.barang(cb, '')).data.isi.find((x) => x.jenis !== 'bahan');
    const [mulai, tenggat] = [new Date(Date.now() + 9e8).toISOString(), new Date(Date.now() + 9.5e8).toISOString()];
    const isi = { judul: '', pelanggan: 'Uji', total: '', dibayar: '0', mulai, tenggat, barang: [{ barang_id: brg.id, satuan_id: brg.satuan[0].id, jumlah: '1' }] };
    const baru = await L.tambahKerjaan(cb, m, isi);
    cek(baru.ok && (m === 'produksi' || baru.data.total === String(Number(brg.satuan[0].harga) * Number(brg.minimum ?? 1))), `${u.kunci}: tambah ${m} ${JSON.stringify(baru.galat)}`);
    cek(baru.ok && (await L.ubahKerjaan(cb, baru.data.id, { ...isi, judul: 'Diubah' })).data?.judul === 'Diubah' && (await L.hapusKerjaan(cb, baru.data.id)).ok, `${u.kunci}: ubah lalu hapus ${m}`);
  }
}
// Stok bergerak sekali, tidak bisa mundur, dan kembali saat batal.
const grosir = (await masuk('grosir')).bisnis[0].cabang[0].id;
const mi = (await L.barang(grosir, 'mi instan')).data.isi[0];
const kirim = (await L.kerjaan(grosir, 'pesanan')).data.isi.find((k) => k.judul.startsWith('Mi instan'));
for (const t of ['Periksa batas kredit', 'Alokasikan stok']) await L.ubahTahap(grosir, kirim.id, t);
cek(await stokDi(grosir, mi.id) === '16' && kode(await L.ubahTahap(grosir, kirim.id, 'Periksa batas kredit')) === 'sudah_lewat', 'alokasi stok');
cek(kode(await L.ubahTahap(grosir, kirim.id, 'Lunas')) === 'isian_salah', 'tahap dilompati');
cek(kode(await L.hapusKerjaan(grosir, kirim.id)) === 'ada_riwayat' && (await L.batalkanKerjaan(grosir, kirim.id, { alasan: 'Batal', uang_kembali: null })).ok && await stokDi(grosir, mi.id) === '26', 'batal mengembalikan stok');
const roti = (await masuk('roti')).bisnis[0].cabang[0].id;
const [tawar, terigu] = await Promise.all(['Roti tawar', 'Tepung terigu'].map(async (n) => (await L.barang(roti, n)).data.isi[0]));
const adonan = (await L.kerjaan(roti, 'produksi')).data.isi.find((k) => k.tahap === 'Rencana');
const alurRoti = ['Hitung bahan', 'Keluarkan bahan', 'Proses', 'Periksa hasil', 'Masukkan stok jadi'];
for (const t of alurRoti) cek((await L.ubahTahap(roti, adonan.id, t)).ok, `produksi ke ${t}`);
cek(await stokDi(roti, terigu.id) === '36' && await stokDi(roti, tawar.id) === '64', 'produksi memindahkan stok');
const sewa = (await masuk('rental')).bisnis[0].cabang[0].id;
const kam = (await L.barang(sewa, 'kamera')).data.isi[0];
const jamKe = (n) => new Date(Date.now() + n * 3600000).toISOString();
const isiSewa = (jumlah, a, z) => ({ judul: '', pelanggan: 'Uji', total: '', dibayar: '0', mulai: jamKe(a), tenggat: jamKe(z), barang: [{ barang_id: kam.id, satuan_id: kam.satuan[0].id, jumlah }] });
cek(kode(await L.tambahKerjaan(sewa, 'sewa', isiSewa('3', 27, 49))) === 'isian_salah' && (await L.tambahKerjaan(sewa, 'sewa', isiSewa('2', 27, 49))).ok && kode(await L.tambahKerjaan(sewa, 'sewa', isiSewa('1', 48, 60))) === 'isian_salah' && (await L.tambahKerjaan(sewa, 'sewa', isiSewa('3', 51, 60))).ok, 'barang sewa dipakai dua orang');
const cukur = (await masuk('barbershop')).bisnis[0].cabang[0].id;
const janji = (a) => ({ judul: 'Potong', pelanggan: 'Uji', total: '35000', dibayar: '0', mulai: jamKe(a), tenggat: jamKe(a + 1), petugas: 'Ucok' });
cek((await L.tambahKerjaan(cukur, 'jadwal', janji(50))).ok && kode(await L.tambahKerjaan(cukur, 'jadwal', janji(50.5))) === 'isian_salah', 'jadwal petugas bentrok');
// Ubahan usaha contoh bertahan saat dibuka lagi, dan bisa dikembalikan.
await masuk('laundry'); await masuk('roti');
cek(await stokDi(roti, terigu.id) === '36', 'ubahan hilang saat pindah usaha');
contoh.ulangi();
cek((await L.barang(roti, 'Tepung')).data.isi[0].stok === '48' && Object.values(isiSimpanan().ruang).some((r) => r.sesi.bisnis[0].nama === 'Kafe Uji'), 'kembalikan data contoh');
// Browser menolak menyimpan: harus gagal, bukan pura-pura berhasil.
const asli = globalThis.localStorage.setItem;
globalThis.localStorage.setItem = () => { throw new Error('penuh'); };
cek(kode(await L.tambahBarang(roti, barang('Penuh'))) === 'penuh' && !contoh.buka('warung'), 'penyimpanan penuh dianggap berhasil');
globalThis.localStorage.setItem = asli;
gudang.set('bantuumkm-contoh', '{rusak');
cek(kode(await L.sesi()) === 'belum_masuk' && contoh.buka('warung'), 'simpanan rusak bikin macet');

/* Cara kerja khas tiap usaha, sesuai docs/blueprint-v2/usaha/. */
const kerjaDi = async (cab, m, cocok) => (await L.kerjaan(cab, m)).data.isi.find(cocok);
const buka = async (u) => (await masuk(u)).bisnis[0];
// Laundry: tarif minimum, tidak boleh diserahkan sebelum lunas.
const cuci = (await buka('laundry')).cabang[0].id;
const cks = (await L.barang(cuci, 'setrika')).data.isi[0];
const tiket = (await L.tambahKerjaan(cuci, 'pekerjaan', { judul: '', pelanggan: 'Uji', total: '', dibayar: '0', barang: [{ barang_id: cks.id, satuan_id: cks.satuan[0].id, jumlah: '2.2' }], rincian: { 'khas.potong': '9', 'khas.karangan': 'x' } })).data;
cek(tiket.total === '21000' && tiket.barang[0].jumlah === '2.2' && tiket.barang[0].ditagih === '3', 'minimum 3 kg');
cek(tiket.rincian['khas.potong'] === '9' && !('khas.karangan' in tiket.rincian), 'rincian khas liar tersimpan');
cek(kode(await L.majukan(cuci, tiket.id, 'Serahkan')) === 'belum_lunas' && (await kerjaDi(cuci, 'pekerjaan', (k) => k.id === tiket.id)).tahap === 'Terima barang', 'serah sebelum lunas, atau tahapnya setengah jalan');
await L.bayarKerjaan(cuci, tiket.id, '21000', 'qris');
cek((await L.majukan(cuci, tiket.id, 'Serahkan')).data?.tahap === 'Serahkan' && kode(await L.majukan(cuci, tiket.id, 'Kerjakan')) === 'isian_salah', 'maju beberapa tahap');
cek((await L.catatKerjaan(cuci, tiket.id, { centang: ['Cuci', 'Cuci', ' '] })).data.centang.length === 1, 'centang dobel');
// Kafe: putaran kedua masuk tagihan yang sama, dapur cuma melihat yang baru.
const kp = await buka('kafe');
const pojok = kp.cabang[0].id;
const susu = (await L.barang(pojok, 'kopi susu')).data.isi[0];
const satu = [{ barang_id: susu.id, satuan_id: susu.satuan[0].id, jumlah: '1', catatan: 'Tanpa gula' }];
const meja9 = (await L.pesan(pojok, { isi: satu, rincian: { meja: '9' } })).data;
cek(meja9.barang[0].catatan === 'Tanpa gula' && !!meja9.dibuat, 'catatan menu hilang');
await L.majukan(pojok, meja9.id, 'Serahkan');
const lagi = (await L.tambahPesanan(pojok, meja9.id, satu)).data;
cek(lagi.total === '36000' && lagi.tahap === 'Konfirmasi' && lagi.centang.join() === '0' && lagi.barang.length === 2, 'putaran kedua');
await L.bayarKerjaan(pojok, meja9.id, '36000', 'qris'); await L.majukan(pojok, meja9.id, 'Tutup pesanan');
cek(kode(await L.tambahPesanan(pojok, meja9.id, satu)) === 'sudah_lewat', 'nambah ke pesanan tutup');
cek((await L.aturMeja(pojok, [{ nama: 'Dalam', meja: [3, 1, 2, 4] }, { nama: 'Teras', meja: [6, 7] }])).data.area_meja[pojok][0].meja.join() === '1,2,3,4' && (await L.catatKerjaan(pojok, meja9.id, { rincian: { meja: '3' } })).data.pelanggan === '3', 'meja');
contoh.gantiPeran('pelaksana');
cek(kode(await L.aturMeja(pojok, [{ nama: '', meja: [1] }])) === 'tidak_diizinkan' && kode(await L.tambahPesanan(pojok, meja9.id, satu)) === 'tidak_diizinkan', 'koki mengatur meja atau pesanan');
// Bengkel: biaya berubah setelah disetujui harus disetujui lagi.
const bkl = (await buka('bengkel')).cabang[0].id;
const rem = await kerjaDi(bkl, 'servis', (k) => k.tahap === 'Ajukan biaya');
const isiRem = (total) => ({ judul: rem.judul, pelanggan: rem.pelanggan, total, dibayar: '0', rincian: { ...rem.rincian, persetujuan: 'Telepon' } });
await L.ubahKerjaan(bkl, rem.id, isiRem('187000'));
cek((await L.majukan(bkl, rem.id, 'Disetujui')).ok, 'biaya disetujui');
const naik = (await L.ubahKerjaan(bkl, rem.id, isiRem('250000'))).data;
cek(naik.tahap === 'Ajukan biaya' && !naik.rincian.persetujuan && kode(await L.majukan(bkl, rem.id, 'Perbaiki')) === 'belum_disetujui', 'biaya naik tanpa persetujuan baru');
// Rental: jaminan bukan penjualan, denda iya, dan barang yang dirawat belum bisa disewa.
const rn = await buka('rental');
const lensa = rn.cabang[0].id;
const jualKini = async () => (await L.laporan(rn.id, null, 'hari')).data.jual;
const laci = async () => Number((await L.shift(lensa)).data.seharusnya);
const reno = await kerjaDi(lensa, 'sewa', (k) => k.pelanggan === 'Reno');
const [jual0, laci0] = [await jualKini(), await laci()];
const keluar = await L.serahkanSewa(lensa, reno.id, { jaminan: '100000', cara: 'tunai', kondisi: 'Mulus', centang: ['Tas'] });
cek(keluar.data?.tahap === 'Dipakai' && keluar.data.titipan.jumlah === '100000' && await jualKini() === jual0 && await laci() === laci0 + 100000, 'jaminan dihitung penjualan');
cek(kode(await L.batalkanKerjaan(lensa, reno.id, { alasan: 'x', uang_kembali: null })) === 'sudah_lewat', 'batal saat barang di luar');
const terima = (lebih) => L.terimaSewa(lensa, reno.id, { denda: '0', alasan: '', cara: 'tunai', centang: [], rawat: false, ...lebih });
cek(kode(await terima({ denda: '100001', alasan: 'x' })) === 'isian_salah' && kode(await terima({ denda: '20000' })) === 'isian_salah', 'denda ngawur');
const balik = await terima({ denda: '20000', alasan: 'Kakinya patah', rawat: true });
cek(balik.data?.tahap === 'Periksa' && balik.data.titipan.kembali === '80000' && Number(await jualKini()) === Number(jual0) + 20000 && await laci() === laci0 + 20000, 'jaminan kembali dan denda');
cek((await terima({})).data?.tahap === 'Tutup' && await laci() === laci0 + 20000, 'jaminan kembali dua kali');
// Grosir: 10 dus dikirim 6 lalu 4, dan batas kredit menahan.
const gr = (await buka('grosir')).cabang[0].id;
const mie = await kerjaDi(gr, 'pesanan', (k) => k.pelanggan === 'Warung Mbak Ning');
cek(kode(await L.kirimBarang(gr, mie.id, ['6'])) === 'sudah_lewat', 'kirim sebelum disiapkan');
await L.majukan(gr, mie.id, 'Alokasikan stok');
cek((await L.kirimBarang(gr, mie.id, ['6'])).data?.tahap === 'Kirim' && kode(await L.kirimBarang(gr, mie.id, ['5'])) === 'isian_salah' && kode(await L.kirimBarang(gr, mie.id, ['0'])) === 'isian_salah', 'kirim kelebihan');
const kedua = (await L.kirimBarang(gr, mie.id, ['4'])).data;
cek(kedua.kiriman.length === 2 && kedua.total === mie.total, 'kirim sebagian menggandakan tagihan');
const penuh = await kerjaDi(gr, 'pesanan', (k) => k.tahap === 'Periksa batas kredit');
cek(kode(await L.majukan(gr, penuh.id, 'Alokasikan stok')) === 'batas_kredit', 'lewat batas kredit');
// Proyek: jumlah termin harus pas.
const std = (await buka('desain')).cabang[0].id;
const pry = (termin) => L.tambahKerjaan(std, 'proyek', { judul: 'Web', pelanggan: 'Uji', total: '3000000', dibayar: '0', termin });
cek(kode(await pry([{ nama: 'DP', jumlah: '900000' }])) === 'isian_salah' && (await pry([{ nama: 'DP', jumlah: '900000' }, { nama: 'Sisa', jumlah: '2100000' }])).data?.termin.length === 2, 'jumlah termin');
// Usaha lain tidak bisa disentuh lewat jalur baru.
for (const [n, h] of Object.entries({ majukan: L.majukan(gr, mie.id, 'Terima'), catat: L.catatKerjaan(gr, mie.id, { revisi: 1 }), kirim: L.kirimBarang(gr, mie.id, ['1']), sewa: L.serahkanSewa(lensa, reno.id, { jaminan: '0', cara: 'tunai', kondisi: '', centang: [] }), balik: terima({}), meja: L.aturMeja(pojok, [{ nama: '', meja: [1] }]), pesan: L.tambahPesanan(pojok, meja9.id, satu) })) cek(kode(await h) === 'tidak_diizinkan', `usaha lain: ${n}`);
// Sampah: yang dihapus bisa dibalikin tanpa ikut menghidupkan aksesnya, dan cuma pemilik yang lihat semuanya.
{
  const u = (await masuk('kafe')).bisnis[0];
 
  const isi = async () => (await L.sampah(u.id)).data ?? [];
  const cab = (await L.tambahCabang(u.id, { nama: 'Cabang Uji', salin: null })).data;
  const per = await L.simpanPeran(u.id, null, { nama: 'Peran Uji', keterangan: '', hak: { ringkasan: 'sendiri', kasir: 'buat' }, khusus: [], batas_diskon: 0 });
  const peran = per.ok ? per.data.id : 'kasir';
  const orang = (await L.tambahKaryawan(u.id, { nama: 'Uji Sampah', nomor_wa: '081299990001', jabatan: 'Kasir', peran, cabang_id: cab.id })).data;
  cek(!!cab && !!orang, 'bahan uji sampah kebikin');
  cek((await L.hapusKaryawan(u.id, orang.id)).ok && !(await L.karyawan(u.id)).data.isi.some((x) => x.id === orang.id) && (await isi()).some((x) => x.jenis === 'karyawan' && x.id === orang.id), 'karyawan pindah ke sampah');
  cek((await L.hapusCabang(u.id, cab.id)).ok && (await isi()).some((x) => x.id === cab.id), 'cabang pindah ke sampah');
  cek(kode(await L.pulihkan(u.id, 'karyawan', orang.id)) === 'pulihkan_dulu', 'karyawan balik ke cabang yang nggak ada');
  cek(kode(await L.hapusPermanen(u.id, 'cabang', cab.id)) === 'masih_dipakai', 'cabang hilang permanen padahal orangnya masih di sampah');
  cek((await L.pulihkan(u.id, 'cabang', cab.id)).ok && (await L.sesi()).data.bisnis[0].cabang.find((x) => x.id === cab.id)?.istirahat === true, 'cabang balik dalam keadaan istirahat');
  cek((await L.pulihkan(u.id, 'karyawan', orang.id)).ok && (await L.karyawan(u.id)).data.isi.find((x) => x.id === orang.id)?.aktif === false, 'karyawan balik tapi belum aktif');
  cek(kode(await L.pulihkan(u.id, 'karyawan', orang.id)) === 'tidak_ada', 'dipulihkan dua kali');
  await L.hapusKaryawan(u.id, orang.id);
  if (per.ok) {
    cek((await L.hapusPeran(u.id, peran)).ok && kode(await L.pulihkan(u.id, 'karyawan', orang.id)) === 'pulihkan_dulu', 'karyawan balik tanpa peran');
    cek(kode(await L.hapusPermanen(u.id, 'peran', peran)) === 'masih_dipakai', 'peran hilang permanen padahal masih dipakai di sampah');
  }
  /* Barang toko: kehapus, kelihatan di Sampah, balik utuh, dan nggak bisa dipulihin dua kali. */
  {
    const cb = u.cabang[0].id;
    const toko = async (j) => ((await L.sampah(u.id, [j])).data ?? []).map((x) => x.id);
    const brg = (await L.tambahBarang(cb, { jenis: 'barang', nama: 'Uji Buang', satuan_dasar: 'pcs', harga: '5000', stok: '7' })).data;
    const org = (await L.tambahPelanggan(u.id, { nama: 'Uji Buang', nomor_wa: null })).data;
    const pms = (await L.simpanPemasok(u.id, null, { nama: 'Uji Buang', nomor_wa: null, catatan: '' })).data;
    const rtn = (await L.simpanRutin(cb, null, { untuk: 'Uji Buang', kelompok: 'Lainnya', jumlah: '1000', tiap: 'bulan', berikutnya: '2030-01-01' })).data;
    const thn = (await L.tahan(cb, { nama: 'Uji Buang', isi: [{ barang_id: brg.id, satuan_id: brg.satuan[0].id, jumlah: '1' }], diskon: null, pelanggan_id: null, asal_harga: null, rincian: {} })).data;
    const semua = { tahanan: [thn, () => L.hapusTahanan(cb, thn.id), () => L.tahanan(cb)], pelanggan: [org, () => L.hapusPelanggan(u.id, org.id), () => L.pelanggan(u.id)], pemasok: [pms, () => L.hapusPemasok(u.id, pms.id), () => L.pemasok(u.id)], rutin: [rtn, () => L.hapusRutin(cb, rtn.id), () => L.biayaRutin(cb)], barang: [brg, () => L.hapusBarang(cb, brg.id), () => L.barang(cb, 'uji buang')] };
    for (const [j, [x, hapus, daftar]] of Object.entries(semua)) {
      const ada = async () => (await daftar()).data.isi.filter((y) => y.id === x.id && !y.arsip).length;
      cek((await hapus()).ok && await ada() === 0 && (await toko(j)).includes(x.id), `${j} nggak masuk sampah`);
      cek((await L.pulihkan(u.id, j, x.id)).ok && await ada() === 1 && !(await toko(j)).includes(x.id) && kode(await L.pulihkan(u.id, j, x.id)) === 'tidak_ada', `${j} nggak balik utuh`);
      await hapus();
    }
    contoh.gantiPeran('kasir');
    cek((await toko('tahanan')).includes(thn.id) && kode(await L.sampah(u.id, ['pemasok'])) === 'tidak_diizinkan' && kode(await L.pulihkan(u.id, 'pemasok', pms.id)) === 'tidak_diizinkan', 'kasir buka sampah yang bukan urusannya');
    cek(kode(await L.hapusPermanen(u.id, 'tahanan', thn.id)) === 'tidak_diizinkan', 'kasir hapus permanen');
    contoh.gantiPeran('pemilik');
    for (const [j, [x]] of Object.entries(semua)) cek((await L.hapusPermanen(u.id, j, x.id)).ok && !(await toko(j)).includes(x.id), `${j} nggak kehapus permanen`);
  }
  contoh.gantiPeran('manajer');
  cek(kode(await L.sampah(u.id, ['karyawan'])) === 'tidak_diizinkan' && kode(await L.pulihkan(u.id, 'karyawan', orang.id)) === 'tidak_diizinkan' && kode(await L.hapusPermanen(u.id, 'karyawan', orang.id)) === 'tidak_diizinkan', 'sampah kebuka buat yang nggak boleh');
  contoh.gantiPeran('pemilik');
  cek(kode(await L.sampah(asing.id)) === 'tidak_diizinkan', 'sampah usaha lain');
  cek((await L.hapusPermanen(u.id, 'karyawan', orang.id)).ok && !(await isi()).some((x) => x.id === orang.id) && kode(await L.pulihkan(u.id, 'karyawan', orang.id)) === 'tidak_ada', 'hapus permanen');
}
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan izin, jual, dan daftar`);
process.exitCode = salah ? 1 : 0;
