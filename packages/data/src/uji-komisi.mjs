// Uji komisi: hitungan, retur, utang, kerjaan, bagi, bayar, dan percobaan curang. Angkanya sama dengan commission_test.go di server. Jalankan: node src/uji-komisi.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const K = await import('./komisi.ts');
let [salah, jumlah, wa] = [0, 0, 0];
const cek = (dapat, harap, teks) => { jumlah += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { salah += 1; console.log(`GAGAL ${teks}: ${a} seharusnya ${b}`); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const isi = (h) => { if (!h.ok) throw new Error(JSON.stringify(h.galat)); return h.data; };
const { baca, tulis } = await import('./simpanan.ts');
const simpanan = () => baca();
const paket = (nama) => { const s = baca(); s.ruang[s.aktif].sesi.langganan.paket = nama; tulis(s); };
/** Jam di sini cuma sampai seperseribu detik, jadi aturan dan nota dipisah supaya nggak kembar waktunya. */
const jeda = () => { const t = Date.now(); while (Date.now() < t + 2); };
const sebagai = async (peran, f) => { contoh.gantiPeran(peran); try { return await f(); } finally { contoh.gantiPeran('pemilik'); } };
async function buat(sub, modul = []) {
  wa += 1;
  const h = isi(await L.daftar({ usaha: { nama_usaha: `Uji ${sub}`, subkategori: sub, modul_tambahan: modul, kota: null, jumlah_cabang: 1, jumlah_karyawan: 1 }, pengajuan: null, nama: 'Uji', nomor_wa: `08123460${String(wa).padStart(4, '0')}`, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true }));
  const b = h.bisnis[0]; isi(await L.bukaShift(b.cabang[0].id, '0')); return { b, c: b.cabang[0].id };
}
const orang = (b, c, nama, peran) => L.tambahKaryawan(b.id, { nama, nomor_wa: `0812999${String(++wa).padStart(5, '0')}`, jabatan: peran, peran, cabang_id: c }).then(isi);
const jualan = (nilai, lain = {}) => ({ dari: 'jualan', karyawan_id: null, barang_id: null, jenis: 'persen', nilai, ...lain });

/* Hitungan murni. */
cek([K.perSepuluhRibu('2.5'), K.perSepuluhRibu('2,05'), K.perSepuluhRibu('100'), K.perSepuluhRibu('1.234'), K.perSepuluhRibu('-1')], [250, 205, 10000, null, null], 'membaca persen');
const semua = [{ karyawan_id: null, barang_id: null, jenis: 'persen', nilai: '10' }, { karyawan_id: 'a', barang_id: null, jenis: 'persen', nilai: '5' }, { karyawan_id: null, barang_id: 'x', jenis: 'rupiah', nilai: '700' }, { karyawan_id: 'a', barang_id: 'x', jenis: 'rupiah', nilai: '5000' }];
const satu = (siapa, barang, banyak, uang, persen = 100) => K.hitungKomisi(semua, siapa, persen, [{ barang_id: barang, jumlah: banyak * 1000, dibayar: uang }]);
cek([satu('b', 'y', 3, 99999), satu('b', 'x', 3, 6000), satu('a', 'y', 1, 33333), satu('a', 'x', 1, 2000), satu('b', 'y', 1, 101, 33), satu('b', 'x', 0, 0)], [9999, 2100, 1666, 2000, 3, 0], 'hitungan tiap aturan');

const { b, c } = await buat('kelontong', ['bayar_nanti']);
const beras = isi(await L.tambahBarang(c, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '33333', stok: '500', modal: null }));
const kopi = isi(await L.tambahBarang(c, { jenis: 'barang', nama: 'Kopi', satuan_dasar: 'pcs', harga: '2000', stok: '500', modal: null }));
const budi = await orang(b, c, 'Budi', 'kasir');
const jual = async (x, n, uang, lain = {}) => isi(await sebagai('kasir', () => L.jual(c, { isi: [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: String(n) }], cara_bayar: 'tunai', diterima: String(uang), ...lain })));
const sisa = async (id = budi.id, cabang = c) => {
  const n = isi(await L.komisi(cabang)).orang.find((o) => o.id === id)?.sisa;
  const m = simpanan().ruang[simpanan().aktif].komisi;
  if (n !== undefined && m) cek(String(m.catatan.filter((x) => x.karyawan_id === id && x.cabang_id === cabang).reduce((a, x) => a + x.jumlah, 0)), n, 'saldo beda dari catatannya');
  return n;
};
const balik = async (id, n) => isi(await L.kembalikan(c, id, { baris: [{ urutan: 0, jumlah: String(n) }], layak: true, alasan: 'uji', cara: 'tunai' }));
const atur = async (...a) => { jeda(); const h = await L.aturKomisi(b.id, a); jeda(); return h; };

cek([kode(await L.komisi(c)), kode(await atur(jualan('10')))], ['tidak_diizinkan', 'perlu_paket'], 'fiturnya mati');
paket('Tumbuh'); cek(kode(await atur(jualan('10'))), 'belum_nyala', 'paketnya cukup tapi belum dinyalain');
paket('Mulai'); cek(kode(await L.aturFitur(b.id, 'komisi', true)), 'perlu_paket', 'terkunci di Mulai'); paket('Tumbuh');
isi(await L.aturFitur(b.id, 'komisi', true));
const awal = await jual(beras, 1, 33333); cek(await sisa(), '0', 'belum ada aturan'); await balik(awal.id, 1); cek(await sisa(), '0', 'retur nota lama');
for (const [teks, a] of Object.entries({ nol: jualan('0'), minus: jualan('-1'), 'lewat 100': jualan('100.01'), 'rupiah nol': jualan('0', { jenis: 'rupiah' }), 'rupiah kebesaran': jualan('10000001', { jenis: 'rupiah' }), 'orang ngawur': jualan('10', { karyawan_id: 'x' }), 'barang ngawur': jualan('10', { barang_id: 'x' }) })) cek(kode(await atur(a)), 'isian_salah', `aturan ${teks}`);
cek(kode(await atur(jualan('10'), jualan('5'))), 'isian_salah', 'aturan dobel');
for (const p of ['kasir', 'manajer', 'keuangan']) cek(kode(await sebagai(p, () => atur(jualan('100')))), 'tidak_diizinkan', `${p} mengatur aturan`);
isi(await atur(jualan('10'), jualan('700', { jenis: 'rupiah', barang_id: kopi.id })));
const a1 = await jual(beras, 3, 99999); cek(await sisa(), '9999', '10 persen dibulatkan ke bawah');
await jual(kopi, 3, 6000); cek(await sisa(), '12099', 'rupiah tiap barang');
isi(await L.jual(c, { isi: [{ barang_id: beras.id, satuan_id: beras.satuan[0].id, jumlah: '1' }], cara_bayar: 'qris', diterima: '0' })); cek(await sisa(), '12099', 'jualan pemilik nggak dihitung');
await balik(a1.id, 1); cek(await sisa(), '8766', 'retur satu'); await balik(a1.id, 2); cek(await sisa(), '2100', 'retur semua');
const b1 = await jual(beras, 2, 66666); isi(await atur(jualan('50'))); cek(await sisa(), '8766', 'yang lama nggak berubah');
await balik(b1.id, 1); cek(await sisa(), '5433', 'dihitung ulang pakai aturan lamanya');
const tini = isi(await L.tambahPelanggan(b.id, { nama: 'Bu Tini', nomor_wa: null, batas: null }));
await jual(kopi, 10, 0, { cara_bayar: 'nanti', pelanggan_id: tini.id }); cek(await sisa(), '5433', 'masih utang');
isi(await L.bayarUtang(c, tini.id, '19999', 'tunai')); cek(await sisa(), '5433', 'kurang serupiah');
isi(await L.bayarUtang(c, tini.id, '1', 'tunai')); cek(await sisa(), '15433', 'lunas');

/* Bayar, batal, minus, dan paket turun. */
cek([kode(await sebagai('kasir', () => L.bayarKomisi(c, budi.id, { sisa: '15433', cara: 'tunai' }))), kode(await L.bayarKomisi(c, budi.id, { sisa: '99999', cara: 'tunai' })), kode(await L.bayarKomisi(c, budi.id, { sisa: '15433', cara: 'nanti' })), kode(await L.cekKomisi(c, budi.id, '1'))], ['tidak_diizinkan', 'sudah_lewat', 'isian_salah', 'sudah_lewat'], 'bayar dan cek yang nggak sah');
isi(await L.cekKomisi(c, budi.id, '15433')); cek(isi(await L.komisi(c)).orang[0].dicek.cocok, true, 'tanda dicek');
isi(await L.bayarKomisi(c, budi.id, { sisa: '15433', cara: 'tunai' }));
cek([await sisa(), kode(await L.bayarKomisi(c, budi.id, { sisa: '0', cara: 'tunai' }))], ['0', 'sudah_lewat'], 'cuma sekali');
const keluar = isi(await L.pengeluaran(c)).isi[0]; cek([keluar.untuk, keluar.kelompok, keluar.jumlah], ['Komisi Budi', 'Gaji', '15433'], 'masuk pengeluaran');
await balik(b1.id, 1); cek([await sisa(), kode(await L.bayarKomisi(c, budi.id, { sisa: '-3333', cara: 'tunai' }))], ['-3333', 'sudah_lewat'], 'minus nggak bisa dibayar');
isi(await L.batalkanPengeluaran(c, keluar.id, 'salah')); cek(await sisa(), '12100', 'batal bayar');
paket('Mulai'); await jual(beras, 1, 33333); const mati = isi(await L.komisi(c)); cek([mati.berhenti, await sisa(), kode(await atur(jualan('90')))], [true, '12100', 'perlu_paket'], 'paket turun');
isi(await L.bayarKomisi(c, budi.id, { sisa: '12100', cara: 'qris' })); cek(kode(await L.komisi(c)), 'tidak_diizinkan', 'sesudah lunas terkunci');
paket('Tumbuh'); cek(await sisa(), '0', 'yang dijual waktu mati nggak disusulin');

/* Kerjaan. */
{
  const { b, c } = await buat('barber');
  const potong = isi(await L.tambahBarang(c, { jenis: 'jasa', nama: 'Potong', satuan_dasar: 'orang', harga: '40000', stok: null, modal: null }));
  const [ari, tono] = [await orang(b, c, 'Ari', 'pelaksana'), await orang(b, c, 'Tono', 'pelaksana')];
  const bos = await orang(b, c, 'Manda', 'manajer');
  paket('Tumbuh'); isi(await L.aturFitur(b.id, 'komisi', true)); jeda(); isi(await L.aturKomisi(b.id, [{ ...jualan('40'), dari: 'kerjaan' }, { ...jualan('10', { karyawan_id: tono.id }), dari: 'kerjaan' }]));
  let jam = 8;
  const janji = async (petugas) => { jam += 1; const w = new Date(Date.now() + 86400000); w.setHours(jam, 0, 0, 0); return isi(await L.tambahKerjaan(c, 'jadwal', { judul: '', pelanggan: 'Rani', total: '', dibayar: '0', barang: [{ barang_id: potong.id, satuan_id: potong.satuan[0].id, jumlah: '1' }], mulai: w.toISOString(), tenggat: new Date(+w + 1800000).toISOString(), petugas })); };
  const maju = async (k, ke) => { const h = await L.majukan(c, k.id, ke); if (!h.ok) throw new Error(`${ke}: ${JSON.stringify(h.galat)}`); };
  const lewati = async (k) => { for (const t of ['Cari slot', 'Tahan sementara', 'Konfirmasi', 'Hadir']) if (t !== k.tahap) await maju(k, t).catch(() => {}); };
  const lihat = async (id) => isi(await L.komisi(c)).orang.find((o) => o.id === id)?.sisa;
  const k1 = await janji('Ari'); await lewati(k1); isi(await L.bayarKerjaan(c, k1.id, '40000', 'tunai')); cek(await lihat(ari.id), '0', 'lunas tapi belum beres');
  await maju(k1, 'Selesai'); cek(await lihat(ari.id), '16000', 'beres dan lunas');
  const k2 = await janji(null); await lewati(k2); isi(await L.bayarKerjaan(c, k2.id, '40000', 'tunai')); await maju(k2, 'Selesai');
  cek(isi(await L.komisi(c)).belum_ada.map((x) => x.id), [k2.id], 'belum ada orangnya');
  const bagi = (versi, ...o) => L.bagiKomisi(c, k2.id, { versi, orang: o.map(([karyawan_id, persen]) => ({ karyawan_id, persen })) });
  cek([kode(await bagi(1, [ari.id, 50], [tono.id, 49])), kode(await bagi(1, [ari.id, 150], [tono.id, -50])), kode(await bagi(1, [ari.id, 50], [ari.id, 50])), kode(await bagi(1, ['x', 100])), kode(await bagi(9, [ari.id, 100])), kode(await sebagai('pelaksana', () => bagi(1, [ari.id, 100]))), kode(await sebagai('manajer', () => bagi(1, [bos.id, 100])))], ['isian_salah', 'isian_salah', 'isian_salah', 'isian_salah', 'berubah', 'tidak_diizinkan', 'tidak_diizinkan'], 'pembagian curang');
  const h = isi(await sebagai('manajer', () => bagi(1, [ari.id, 67], [tono.id, 33]))); cek(h.orang.map((o) => o.jumlah), ['10720', '1320'], 'tiap orang pakai aturannya sendiri');
  cek([await lihat(ari.id), await lihat(tono.id), isi(await L.komisi(c)).belum_ada.length], ['26720', '1320', 0], 'sesudah dibagi');
  cek(isi(await sebagai('pelaksana', () => L.komisi(c))).orang.map((o) => o.nama), ['Tono'], 'pelaksana cuma lihat miliknya');
  cek(kode(await sebagai('pelaksana', () => L.riwayatKomisi(c, ari.id))), 'tidak_ada', 'mengintip punya teman');
  cek(kode(await sebagai('manajer', () => L.bayarKomisi(c, ari.id, { sisa: '26720', cara: 'qris' }))), 'tidak_diizinkan', 'manajer membayar');
}
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} cek komisi`);
process.exit(salah ? 1 : 0);
