// Uji layanan, ongkir, pajak, pembulatan, dan beli X gratis Y di data contoh. Angkanya sama dengan apps/api/internal/integration/charges_test.go. Jalankan: node src/uji-biaya-nota.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L } = await import('./layanan-contoh.ts');
const { TANPA_ATURAN, bacaPersen, barisTambahan, tulisPersen } = await import('./biaya-nota.ts');
const { jumlahNota } = await import('./nota.ts');
const { hitungPutus, sebabNggakBisa } = await import('./putus.ts');
const { baca, tulis } = await import('./simpanan.ts');
let [salah, jumlah, wa] = [0, 0, 0];
const cek = (dapat, harap, teks) => { jumlah += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { salah += 1; console.log(`GAGAL ${teks}: ${a} seharusnya ${b}`); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const isi = (h) => { if (!h.ok) throw new Error(JSON.stringify(h.galat)); return h.data; };
const ringkas = (t) => [t.total, ...(t.tambahan ?? []).map((x) => `${x.jenis} ${x.jumlah}`)].join(', ');
async function buat(sub) {
  wa += 1;
  const h = isi(await L.daftar({ usaha: { nama_usaha: `Uji ${sub}`, subkategori: sub, modul_tambahan: [], kota: null, jumlah_cabang: 1, jumlah_karyawan: 1 }, pengajuan: null, nama: 'Uji', nomor_wa: `08123460${String(wa).padStart(4, '0')}`, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true }));
  const b = h.bisnis[0], c = b.cabang[0].id;
  { const s = baca(); s.ruang[s.aktif].sesi.langganan.paket = 'Maju'; tulis(s); }
  isi(await L.bukaShift(c, '0'));
  const pilih = (x, n) => [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: String(n) }];
  return { b, c, pilih, atur: (a) => L.aturBiaya(b.id, { ...TANPA_ATURAN, pajak_nama: 'PB1', ...a }), barang: async (x) => isi(await L.tambahBarang(c, { jenis: 'barang', satuan_dasar: 'pcs', stok: '100', ...x })), jual: (x, n, lain) => L.jual(c, { isi: pilih(x, n), cara_bayar: 'tunai', diterima: '1000000', ...lain }) };
}
/** Baris bawah nota harus pas kalau dijumlah. */
const pas = (n, teks) => { const b = jumlahNota(n); cek(b.length > 1 ? b.slice(0, -1).reduce((a, [, x]) => a + x, 0) : b.at(-1)[1], b.at(-1)[1], teks); };

cek([bacaPersen('11', 15), bacaPersen('2,5', 20), bacaPersen('', 20), bacaPersen('20,01', 20), bacaPersen('-1', 20), bacaPersen('1e1', 20)], [1100, 250, 0, null, null, null], 'baca persen');
cek([tulisPersen(1100), tulisPersen(250), tulisPersen(5)], ['11%', '2,5%', '0,05%'], 'tulis persen');

{
  const u = await buat('kelontong'), kopi = await u.barang({ nama: 'Kopi', harga: '12350', modal: '9000' });
  cek(ringkas(isi(await u.jual(kopi, 2))), '24700', 'bawaannya mati');
  cek(kode(await u.jual(kopi, 2, { ongkir: '5000' })), 'isian_salah', 'ongkir belum dinyalain');
  for (const [teks, x] of Object.entries({ 'pajak minus': { pajak: -1 }, 'pajak kelewat': { pajak: 1501 }, 'layanan kelewat': { layanan: 2001 }, 'bulat aneh': { bulat: 50 }, 'nama kosong': { pajak_nama: ' ' } })) cek(kode(await u.atur(x)), 'isian_salah', teks);
  isi(await u.atur({ layanan: 500, pajak: 1000, ongkir: true, bulat: 500 }));
  cek(kode(await u.jual(kopi, 2, { ongkir: '5000', tagih: '29700' })), 'harga_berubah', 'totalnya tanpa pajak');
  for (const n of ['-5', '1.5', '999999999']) cek(kode(await u.jual(kopi, 1, { ongkir: n })), 'isian_salah', `ongkir ${n}`);
  const a = isi(await u.jual(kopi, 2, { ongkir: '5000', tagih: '33500', diterima: '50000' }));
  cek([ringkas(a), a.kembalian], ['33500, layanan 1235, ongkir 5000, pajak 2594, bulat -29', '16500'], 'tunai dibulatkan');
  cek(ringkas(isi(await u.jual(kopi, 2, { ongkir: '5000', cara_bayar: 'qris' }))), '33529, layanan 1235, ongkir 5000, pajak 2594', 'QRIS nggak dibulatkan');
  isi(await u.jual(kopi, 2, { bayar: [{ cara: 'tunai', jumlah: '20000' }, { cara: 'qris', jumlah: '8529' }] }));
  const l = isi(await L.laporan(u.b.id, null, 'hari')), d = isi(await L.laporanDetail(u.b.id, null, 'hari'));
  cek([l.jual, l.uang_masuk], [String(24700 + 33500 + 33529 + 28529 - 3 * 2594), String(24700 + 33500 + 33529 + 28529)], 'pajak bukan hasil jualan');
  cek([l.tambahan, d.total.jual], [d.tambahan, l.jual], 'laporan dan detailnya sama');
  cek(l.tambahan.find((x) => x.jenis === 'pajak'), { jenis: 'pajak', nama: 'PB1', jumlah: '7782' }, 'jumlah pajaknya');
  const { kode: k } = isi(await L.bagikanNota(u.c, 'transaksi', a.id)), n = isi(await L.notaPublik(k));
  cek(barisTambahan(n.tambahan), [['Biaya layanan 5%', 1235], ['Ongkir', 5000], ['PB1 10%', 2594], ['Pembulatan', -29]], 'nota pembeli'); pas(n, 'nota pembeli pas');
  isi(await u.atur({ pajak: 1500 }));
  const balik = async () => isi(await L.kembalikan(u.c, a.id, { baris: [{ urutan: 0, jumlah: '1' }], layak: true, alasan: 'uji' }));
  const [x, y] = [await balik(), await balik()];
  cek(ringkas(x), '-14253, layanan -618, pajak -1297, bulat 12', 'retur pertama'); cek(Number(x.total) + Number(y.total), -33500, 'retur habis pas');
  pas(isi(await L.notaPublik(isi(await L.bagikanNota(u.c, 'transaksi', y.id)).kode)), 'nota retur pas');

  const hari = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('sv');
  const gratis = { beli: 2, gratis: 1, mulai: hari(-2), selesai: hari(2) };
  isi(await u.atur({}));
  const sabun = await u.barang({ nama: 'Sabun', harga: '5000', modal: '3000', gratis });
  const g = isi(await u.jual(sabun, 7));
  cek([g.total, g.baris[0].jenis_harga, g.baris[0].ditagih, g.baris[0].jumlah], ['25000', 'gratis', '5', '7'], 'bayar lima bawa tujuh');
  cek(isi(await L.barang(u.c, '')).isi.find((b) => b.id === sabun.id).stok, '93', 'stoknya keluar tujuh');
  for (const [teks, z] of Object.entries({ kebanyakan: { gratis: 3 }, nol: { beli: 0 }, kebalik: { selesai: hari(-3) } })) cek(kode(await L.tambahBarang(u.c, { jenis: 'barang', nama: teks, satuan_dasar: 'pcs', harga: '1000', stok: null, gratis: { ...gratis, ...z } })), 'isian_salah', `gratis ${teks}`);
  const p = isi(hitungPutus([sabun], u.pilih(sabun, 7), false));
  cek([p.total, p.baris[0].ditagih], [25000, '5'], 'gratis tanpa internet'); cek(sebabNggakBisa({ isi: u.pilih(sabun, 1), cara_bayar: 'tunai', diterima: '0', ongkir: '5000' }), null, 'ongkir boleh tanpa internet');
}
{
  const u = await buat('laundry_item'), jas = await u.barang({ nama: 'Jas', harga: '25000', jenis: 'jasa', stok: null });
  isi(await u.atur({ layanan: 1000, pajak: 1100, ongkir: true, bulat: 1000 }));
  const kirim = (lain) => ({ judul: 'Cuci jas', pelanggan: 'Bu Sari', total: '', barang: u.pilih(jas, 3), ...lain });
  let k = isi(await L.tambahKerjaan(u.c, 'pekerjaan', { ...kirim({ ongkir: '7000' }), dibayar: '0' }));
  cek(ringkas(k), '90250, ongkir 7000, pajak 8250', 'kerjaan tanpa biaya layanan');
  isi(await u.atur({ pajak: 1500 }));
  k = isi(await L.aturDiskon(u.c, k.id, { diskon: { jenis: 'rupiah', nilai: '5000' }, alasan: '' })); cek(ringkas(k), '84700, ongkir 7000, pajak 7700', 'tetap persen lama');
  k = isi(await L.ubahKerjaan(u.c, k.id, kirim({ ongkir: '' }))); cek(ringkas(k), '77700, pajak 7700', 'ongkirnya dibuang');
  cek(kode(await L.ubahKerjaan(u.c, k.id, kirim({ ongkir: '9000' }))), 'isian_salah', 'ongkir udah dimatiin');
  k = isi(await L.ubahKerjaan(u.c, k.id, kirim({ total: '80000' }))); cek(ringkas(k), '88800, pajak 8800', 'harga sepakat sebelum pajak');
  cek(kode(await L.bayarKerjaan(u.c, k.id, '89000', 'tunai')), 'isian_salah', 'kerjaan ini nggak dibulatkan');
  cek(isi(await L.bayarKerjaan(u.c, k.id, '88800', 'tunai')).status_bayar, 'lunas', 'lunas');
  pas(isi(await L.notaPublik(isi(await L.bagikanNota(u.c, 'kerjaan', k.id)).kode)), 'nota kerjaan pas');
}
{
  const u = await buat('restoran'), nasi = await u.barang({ nama: 'Nasi', harga: '21300' });
  isi(await u.atur({ layanan: 500, pajak: 1000, bulat: 500 }));
  const k = isi(await L.pesan(u.c, { isi: u.pilih(nasi, 2), rincian: {} }));
  cek(ringkas(k), '49203, layanan 2130, pajak 4473', 'pesanan makan');
  cek(kode(await L.bayarKerjaan(u.c, k.id, '49500', 'tunai')), 'isian_salah', 'bulatnya ngarang');
  cek(ringkas(isi(await L.bayarKerjaan(u.c, k.id, '49000', 'tunai'))), '49000, layanan 2130, pajak 4473, bulat -203', 'tunai dibulatkan');
}
console.log(salah ? `${salah} dari ${jumlah} gagal` : `${jumlah} cek biaya nota lolos`);
process.exit(salah ? 1 : 0);
