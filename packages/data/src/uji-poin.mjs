// Uji poin pelanggan: dapat, pakai, retur, utang, hangus, dan percobaan curang. Jalankan: node src/uji-poin.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L } = await import('./layanan-contoh.ts');
const P = await import('./poin.ts');
const { barisPoin } = P;
const { potonganBaris } = await import('./harga.ts');
const { jumlahNota } = await import('./nota.ts');
const { layakTampil, katalogTambahan } = await import('./tambahan.ts');
let [salah, jumlah, wa] = [0, 0, 0];
const cek = (dapat, harap, teks) => { jumlah += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { salah += 1; console.log(`GAGAL ${teks}: ${a} seharusnya ${b}`); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const isi = (h) => { if (!h.ok) throw new Error(JSON.stringify(h.galat)); return h.data; };
async function buat(sub, modul = []) {
  wa += 1;
  const h = isi(await L.daftar({ usaha: { nama_usaha: `Uji ${sub}`, subkategori: sub, modul_tambahan: modul, kota: null, jumlah_cabang: 1, jumlah_karyawan: 1 }, pengajuan: null, nama: 'Uji', nomor_wa: `08123450${String(wa).padStart(4, '0')}`, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true }));
  const b = h.bisnis[0]; isi(await L.bukaShift(b.cabang[0].id, '0'));
  return { b, c: b.cabang[0].id };
}
const { b, c } = await buat('kelontong');
const beras = isi(await L.tambahBarang(c, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '33333', stok: '500', modal: '30000' }));
const tini = isi(await L.tambahPelanggan(b.id, { nama: 'Bu Tini', nomor_wa: null, batas: null }));
const pilih = (n) => [{ barang_id: beras.id, satuan_id: beras.satuan[0].id, jumlah: String(n) }];
const jual = (n, lain = {}) => L.jual(c, { isi: pilih(n), cara_bayar: 'qris', diterima: '0', pelanggan_id: tini.id, ...lain });
const orang = async () => isi(await L.pelanggan(b.id)).isi.find((x) => x.id === tini.id);
/** Saldo dan jumlah catatannya nggak boleh pernah beda. */
const saldo = async () => { const n = (await orang()).poin ?? 0; const g = isi(await L.riwayatPoin(b.id, tini.id)).isi; cek(g.reduce((a, x) => a + x.poin, 0), n, 'saldo beda dari catatannya'); return n; };
const balik = async (id, n) => isi(await L.kembalikan(c, id, { baris: n ? [{ urutan: 0, jumlah: String(n) }] : null, layak: true, alasan: 'uji', cara: 'qris' }));

await jual(1); cek(await saldo(), 0, 'fitur mati');
isi(await L.aturFitur(b.id, 'poin', true));
const sepuluh = { belanja: 1000, poin: 100, nilai: 1, minimal: 1000, bulan: 12 };
for (const [teks, ubah] of Object.entries({ 'kelipatan kekecilan': { belanja: 999 }, 'nol poin': { poin: 0 }, pecahan: { poin: 1.5 }, 'nilai nol': { nilai: 0 }, 'lebih dari separuh': { poin: 501 }, 'separuh lewat nilai': { poin: 251, nilai: 2 }, kelamaan: { bulan: 61 }, kosong: { belanja: NaN } })) cek(kode(await L.aturPoin(b.id, { ...sepuluh, ...ubah })), 'isian_salah', teks);
isi(await L.aturPoin(b.id, sepuluh));
const a = isi(await jual(3)); cek([await saldo(), a.poin_dapat], [9900, 9900], 'sisa yang nggak genap nggak dihitung');
const p = isi(await jual(2, { poin: '9900', tagih: '56766' }));
cek([p.total, p.poin, p.diskon ?? null, p.baris[0].total, potonganBaris(p.baris[0]), await saldo()], ['56766', '9900', null, '56766', 0, 5600], 'pakai poin');
cek(barisPoin(p), [['Bayar pakai poin', '-Rp9.900']], 'tulisan di nota');
const tautan = isi(await L.bagikanNota(c, 'transaksi', p.id)); const umum = isi(await L.notaPublik(typeof tautan === 'string' ? tautan : tautan.kode));
cek([umum.total, umum.poin, umum.potongan ?? null, umum.baris[0].nilai], ['56766', '9900', null, '66666'], 'nota pembeli');
cek(jumlahNota(umum), [['Harga barang', 66666], ['Bayar pakai poin', -9900], ['Total', 56766]], 'jumlah nota pembeli');
const [r1, r2] = [await balik(p.id, 1), await balik(p.id, 1)];
cek([Number(r1.total) + Number(r2.total), Number(r1.poin) + Number(r2.poin), await saldo()], [-56766, 9900, 9900], 'retur dua kali pas');
await jual(1, { poin: '9900' }); cek(await saldo(), 2300, 'pakai lagi');
await balik(a.id, 0); cek(await saldo(), 2300 - 9900, 'jadi minus');
for (const [teks, lain] of Object.entries({ minus: { poin: '1000' }, negatif: { poin: '-5' }, pecahan: { poin: '1000.5' }, kecil: { poin: '999' }, 'tanpa nama': { poin: '1000', pelanggan_id: null }, 'lebih dari total': { poin: '40000' } })) cek(kode(await jual(1, lain)), 'isian_salah', teks);
cek(kode(await jual(1, { tagih: '99' })), 'harga_berubah', 'yang ditagih beda');

// Bayar nanti baru dapat waktu lunas, pakai aturan waktu notanya dibuat.
isi(await L.aturFitur(b.id, 'bayar_nanti', true));
const dulu = await saldo();
isi(await jual(3, { cara_bayar: 'nanti' })); cek(await saldo(), dulu, 'belum bayar');
isi(await L.aturPoin(b.id, { ...sepuluh, poin: 10, minimal: 1, bulan: 0 }));
isi(await L.bayarUtang(c, tini.id, '50000', 'qris')); cek(await saldo(), dulu, 'baru sebagian');
isi(await L.bayarUtang(c, tini.id, '49999', 'qris')); cek(await saldo(), dulu + 9900, 'lunas pakai aturan lama');

// Fitur dimatiin, poin orang tetap laku.
isi(await L.aturFitur(b.id, 'poin', false));
const sisa = await saldo(); const x = isi(await jual(1, { poin: String(sisa) })); cek([await saldo(), x.poin_dapat ?? 0], [0, 0], 'fitur mati, poin lama tetap laku');

// Aturan bebas: tiap Rp20.000 dapat 10 poin, satu poin Rp300.
isi(await L.aturFitur(b.id, 'poin', true));
isi(await L.aturPoin(b.id, { belanja: 20000, poin: 10, nilai: 300, minimal: 5, bulan: 0 }));
isi(await jual(3)); cek(await saldo(), 40, 'empat kelipatan dari Rp99.999');
cek(isi(await L.poinDipegang(b.id)), { poin: 40, nilai: '12000' }, 'yang masih dipegang');
const q = isi(await jual(3, { poin: '17', tagih: '94899' })); cek([q.total, q.poin, await saldo()], ['94899', '5100', 40 - 17 + 40], '17 poin');
cek(kode(await L.aturPoin(b.id, { belanja: 20000, poin: 10, nilai: 299, minimal: 5, bulan: 0 })), 'isian_salah', 'nilai turun waktu ada yang punya');
isi(await L.aturPoin(b.id, { belanja: 20000, poin: 10, nilai: 400, minimal: 5, bulan: 0 }));
let uang = 0; for (let n = 0; n < 3; n += 1) uang += Number((await balik(q.id, 1)).total);
cek([uang, await saldo()], [-94899, 40], 'retur sedikit-sedikit tetap pas walau nilainya ganti');
cek([P.poinBisa({ poin: 100 }, { ...sepuluh, nilai: 300, minimal: 5 }, 5000), P.persenHadiah({ ...sepuluh, belanja: 20000, poin: 10, nilai: 300 })], [16, 15], 'poin yang pas dengan totalnya');
const lewat = { poin: 5000, poin_sampai: new Date(Date.now() - 1000).toISOString() };
cek([P.sisaPoin(lewat), P.poinBisa(lewat, undefined, 9999), P.poinBisa({ poin: 5000 }, undefined, 3000), P.poinBisa({ poin: 999 }, undefined, 3000), P.poinBisa(undefined, undefined, 3000)], [0, 0, 3000, 0, 0], 'poin yang bisa dipakai');
cek(kode(await L.aturFitur((await buat('vehicle')).b.id, 'poin', true)) !== 'ok', true, 'usaha tanpa kasir nggak ditawarin');
cek(katalogTambahan().filter((t) => layakTampil(t)).some((t) => ['loyalty', 'kds', 'commission'].includes(t.kunci)), false, 'yang masuk paket nggak dijual terpisah');
// Kerjaan baru dapat poin sesudah beres dan lunas, dan ditarik kalau uangnya balik.
{
  const { b, c } = await buat('laundry');
  const lama = isi(await L.tambahKerjaan(c, 'pekerjaan', { judul: 'Cuci lama', pelanggan: 'Bu Sari', total: '50000', dibayar: '50000', cara_bayar: 'tunai' }));
  isi(await L.aturFitur(b.id, 'poin', true)); isi(await L.aturPoin(b.id, sepuluh));
  const sari = isi(await L.tambahPelanggan(b.id, { nama: 'Bu Sari', nomor_wa: null, batas: null }));
  const poin = async () => { const n = isi(await L.pelanggan(b.id)).isi.find((x) => x.id === sari.id).poin ?? 0; cek(isi(await L.riwayatPoin(b.id, sari.id)).isi.reduce((a, x) => a + x.poin, 0), n, 'catatan poin kerjaan'); return n; };
  const maju = async (k) => { for (const t of ['Kerjakan', 'Periksa', 'Siap diambil', 'Serahkan']) { const h = await L.majukan(c, k.id, t); if (!h.ok) return h; } return isi(await L.kerjaan(c, 'pekerjaan')).isi.find((x) => x.id === k.id); };
  const k = isi(await L.tambahKerjaan(c, 'pekerjaan', { judul: 'Cuci', pelanggan: 'Bu Sari', total: '30500', dibayar: '10000', cara_bayar: 'tunai' }));
  cek(await poin(), 0, 'baru uang muka');
  isi(await L.bayarKerjaan(c, k.id, '20500', 'tunai')); cek(await poin(), 0, 'lunas tapi belum beres');
  await maju(k); cek(await poin(), 3000, 'beres dan lunas');
  await maju(lama); cek(await poin(), 3000, 'yang dicatat sebelum poin nyala nggak dapat');
}
console.log(`${jumlah} pemeriksaan, ${salah} salah`); if (salah) process.exit(1);
