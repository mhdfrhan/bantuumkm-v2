// Uji tagihan bulanan, barang dibawa, titip jual, dan bahan titipan di data contoh. Aturannya sama dengan uji Go TestMonthly*, TestCarried*, TestConsignment, TestCustomerMaterials. Jalankan: node src/uji-titip.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { bulanDepan, nilaiBawaan, tagihPada } = await import('./titip.ts');
let [salah, jumlah, wa] = [0, 0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const isian = (h) => (h.ok ? '' : Object.keys(h.galat.isian).join());
const WaktuAsli = Date;
/** Memajukan jam, supaya bulan berikutnya bisa dicoba tanpa menunggu. */
const jam = (geser) => { globalThis.Date = class extends WaktuAsli { constructor(...a) { if (a.length) super(...a); else super(WaktuAsli.now() + geser); } static now() { return WaktuAsli.now() + geser; } }; };
async function buat(sub, alur) {
  wa += 1;
  const h = await L.daftar({ usaha: { nama_usaha: `Uji ${sub}`, subkategori: sub, modul_tambahan: [], kota: null, jumlah_cabang: 1, jumlah_karyawan: 2, alur }, pengajuan: null, nama: 'Uji', nomor_wa: `08123459${String(wa).padStart(4, '0')}`, email: null, kata_sandi: 'kunci-uji-lokal', setuju_syarat: true });
  if (!h.ok) throw new Error(JSON.stringify(h.galat));
  const b = h.data.bisnis[0], c = b.cabang[0].id;
  await L.bukaShift(c, '100000');
  const x = await L.tambahBarang(c, { jenis: 'barang', nama: 'Kopi', satuan_dasar: 'pcs', harga: '10000', stok: '20', modal: '6000' });
  const p = await L.tambahPelanggan(b.id, { nama: 'Warung Uji', nomor_wa: '081200001111' });
  if (!x.ok || !p.ok) throw new Error(JSON.stringify([x, p]));
  /* Paketnya dipanjangin, supaya masa cobanya nggak habis waktu jamnya dimajukan. */
  const s = JSON.parse(gudang.get('bantuumkm-contoh'));
  Object.assign(s.ruang[s.aktif].sesi.langganan, { status: 'aktif', berakhir: '2099-01-01T00:00:00.000Z' });
  gudang.set('bantuumkm-contoh', JSON.stringify(s));
  return { b, c, x: x.data, p: p.data };
}
const stok = async (u) => Number((await L.barang(u.c, '')).data.isi.find((x) => x.id === u.x.id).stok);
const orang = async (u) => (await L.pelanggan(u.b.id)).data.isi.find((x) => x.id === u.p.id);

cek(tagihPada('2027-02', 31) === '2027-02-28' && tagihPada('2028-02', 30) === '2028-02-29' && bulanDepan('2026-12') === '2027-01', 'tanggal di bulan pendek');

// Tagihan bulanan.
for (const [sub, alur, papan] of [['course', 'J8', 'jadwal'], ['webdev', 'R6', 'proyek']]) {
  jam(0);
  const u = await buat(sub, [alur]);
  const isi = { judul: 'Iuran', pelanggan_id: u.p.id, petugas: null, harga: '150000', tanggal: 1 };
  cek(isian(await L.tambahBulanan(u.c, papan, { ...isi, judul: ' ', harga: '0', tanggal: 32, pelanggan_id: 'x' })) === 'judul,harga,tanggal,pelanggan_id', `${alur}: isian ngawur lolos`);
  cek(isian(await L.tambahBulanan(u.c, papan, { ...isi, petugas: 'Siapa' })) === 'petugas', `${alur}: petugas karangan lolos`);
  const h = await L.tambahBulanan(u.c, papan, isi);
  const papannya = async () => (await L.kerjaan(u.c, papan)).data.isi;
  let k = await papannya();
  cek(h.ok && h.data.tagihan === 1 && h.data.belum_bayar === '150000' && k.length === 1 && k[0].bulanan_id === h.data.id && k[0].total === '150000', `${alur}: tagihan pertama ${JSON.stringify(h)}`);
  cek((await papannya()).length === 1, `${alur}: dibuka dua kali jadi dua tagihan`);
  cek(!(await L.tambahKerjaan(u.c, papan, { alur, judul: 'x', pelanggan: 'y', total: '1000', dibayar: '0' })).ok, `${alur}: bisa dicatat dari formulir biasa`);
  cek(!(await L.ubahTahap(u.c, k[0].id, k[0].tahap)).ok, `${alur}: tagihannya bisa digeser`);
  cek(kode(await L.hapusPelanggan(u.b.id, u.p.id)) === 'masih_dipakai' && kode(await L.istirahatkanCabang(u.b.id, u.c, true)) === 'masih_dipakai', `${alur}: pelanggan bisa dihapus`);
  cek((await L.bayarKerjaan(u.c, k[0].id, '150000', 'tunai')).ok && kode(await L.hapusPelanggan(u.b.id, u.p.id)) === 'masih_dipakai', `${alur}: pelanggan langganan bisa dihapus sesudah lunas`);
  cek(kode(await L.aturAlur(u.b.id, null, [sub === 'course' ? 'J6' : 'R1'])) === 'masih_dipakai', `${alur}: caranya bisa dilepas`);
  cek((await L.laporan(u.b.id, u.c, 'hari')).data.jual === '150000', `${alur}: nggak masuk laporan`);
  /* Dua bulan nggak dibuka: dua-duanya disusul, masing-masing sekali. */
  const kini = new WaktuAsli();
  jam(+new WaktuAsli(kini.getFullYear(), kini.getMonth() + 2, 15) - +kini);
  k = await papannya();
  cek(k.length === 3 && new Set(k.map((x) => x.judul)).size === 3 && (await papannya()).length === 3, `${alur}: susulan ${k.map((x) => x.judul)}`);
  /* Tagihan yang udah ada nggak ikut harga baru, dan bulan waktu dijeda nggak ditagih. */
  const ubah = (lebih) => L.ubahBulanan(u.c, h.data.id, { judul: 'Iuran', petugas: null, harga: '200000', tanggal: 1, status: 'jalan', ...lebih });
  cek((await ubah({ status: 'jeda' })).ok && (await papannya()).filter((x) => x.total === '150000').length === 3, `${alur}: harga lama ikut berubah`);
  jam(+new WaktuAsli(kini.getFullYear(), kini.getMonth() + 5, 15) - +kini);
  cek((await papannya()).length === 3, `${alur}: ditagih waktu dijeda`);
  const lagi = await ubah({});
  cek(lagi.ok && lagi.data.berikutnya === tagihPada(new WaktuAsli(WaktuAsli.UTC(kini.getFullYear(), kini.getMonth() + 6, 1)).toISOString().slice(0, 7), 1) && (await papannya()).length === 3, `${alur}: lanjut sesudah jeda ${JSON.stringify(lagi)}`);
  /* Yang keliru bisa dibatalin, dan bulannya nggak ditagih lagi. */
  const buang = (await papannya()).find((x) => x.status_bayar === 'belum');
  cek((await L.batalkanKerjaan(u.c, buang.id, { alasan: 'Libur', uang_kembali: null })).ok && (await papannya()).length === 3 && (await L.bulanan(u.c, papan)).data.isi[0].belum_bayar === '150000', `${alur}: batal`);
  cek((await ubah({ status: 'berhenti' })).ok && kode(await ubah({})) === 'sudah_lewat', `${alur}: yang berhenti bisa dijalanin lagi`);
  contoh.gantiPeran('kasir');
  cek(!(await L.tambahBulanan(u.c, papan, isi)).ok || sub === 'course', `${alur}: kasir`);
  contoh.gantiPeran('pemilik');
  jam(0);
}
{ const u = await buat('barber', ['J1']); cek(!(await L.tambahBulanan(u.c, 'jadwal', { judul: 'a', pelanggan_id: u.p.id, petugas: null, harga: '1000', tanggal: 1 })).ok, 'usaha tanpa iuran bisa bikin langganan'); }

// Sales bawa barang keliling: satu kali cek, semuanya harus pas.
{
  const u = await buat('distributor', ['G5']);
  await L.tambahKaryawan(u.b.id, { nama: 'Rudi', jabatan: 'Sales', nomor_wa: '081299991111', peran: 'kasir', cabang_id: u.c });
  const bawa = (lebih) => L.bawaBarang(u.c, { alur: 'G5', petugas: 'Rudi', pelanggan_id: null, catatan: '', baris: [{ barang_id: u.x.id, jumlah: '12' }], ...lebih });
  cek(isian(await bawa({ petugas: null })) === 'petugas' && isian(await bawa({ petugas: 'Hantu' })) === 'petugas' && isian(await bawa({ baris: [] })) === 'baris' && isian(await bawa({ baris: [{ barang_id: u.x.id, jumlah: '-1' }] })) === 'baris' && isian(await bawa({ alur: 'P4' })) === 'alur', 'bawa: isian ngawur lolos');
  cek(kode(await bawa({ baris: [{ barang_id: u.x.id, jumlah: '21' }] })) === 'stok_kurang', 'bawa lebih dari stok');
  const h = await bawa();
  cek(h.ok && await stok(u) === 8 && nilaiBawaan(h.data) === 120000 && (await L.laporan(u.b.id, u.c, 'hari')).data.jual === '0', `bawa: ${JSON.stringify(h)}`);
  cek(kode(await L.hapusBarang(u.c, u.x.id)) === 'masih_dipakai' && kode(await L.istirahatkanCabang(u.b.id, u.c, true)) === 'masih_dipakai' && kode(await L.aturAlur(u.b.id, null, ['G1'])) === 'masih_dipakai', 'barang yang lagi dibawa bisa dihapus');
  /* Harga toko naik sesudah dibawa: yang ditagih tetap harga waktu dibawa. */
  await L.ubahBarang(u.c, u.x.id, { ...u.x, nama: 'Kopi', satuan_dasar: 'pcs', harga: '15000', modal: '6000' });
  const hitung = (laku, balik, hilang, lebih) => L.cekBawaan(u.c, h.data.id, { baris: [{ laku, balik, hilang }], cara_bayar: 'tunai', diterima: '100000', alasan: '', ...lebih });
  cek(isian(await hitung('7', '4', '0')) === 'baris' && isian(await hitung('9', '4', '0')) === 'baris' && isian(await hitung('7', '4', '1')) === 'alasan', 'cek: hitungan nggak pas lolos');
  cek(kode(await hitung('7', '4', '1', { alasan: 'Pecah', diterima: '1000' })) === 'uang_kurang' && kode(await hitung('7', '4', '1', { alasan: 'Pecah', tagih: '1' })) === 'harga_berubah' && isian(await hitung('7', '4', '1', { alasan: 'Pecah', cara_bayar: 'nanti' })) === 'pelanggan_id', 'cek: uang ngawur lolos');
  cek(await stok(u) === 8 && !(await L.bawaan(u.c)).data.isi[0].cek.length, 'yang ditolak ninggalin bekas');
  const r = await hitung('7', '4', '1', { alasan: 'Pecah', tagih: '70000' });
  cek(r.ok && r.data.nota.total === '70000' && r.data.kembalian === '30000' && r.data.bawaan.selesai && r.data.nota.sales?.nama === 'Rudi', `cek: ${JSON.stringify(r).slice(0, 400)}`);
  cek(await stok(u) === 12, `cek: stok ${await stok(u)}`);
  const l = (await L.laporan(u.b.id, u.c, 'hari')).data;
  cek(l.jual === '70000' && l.uang_masuk === '70000' && l.susut === '6000' && l.modal === '42000', `cek: laporan ${JSON.stringify([l.jual, l.uang_masuk, l.susut, l.modal])}`);
  cek(kode(await hitung('0', '1', '0')) === 'sudah_lewat', 'dicek dua kali');
}

// Titip jual: dicek berkala, sisanya tetap di warung.
{
  const u = await buat('bread', ['P4']);
  const h = await L.bawaBarang(u.c, { alur: 'P4', petugas: null, pelanggan_id: u.p.id, catatan: '', baris: [{ barang_id: u.x.id, jumlah: '10', harga: '8000' }] });
  cek(h.ok && h.data.pembawa === 'Warung Uji' && await stok(u) === 10, `titip: ${JSON.stringify(h)}`);
  const hitung = (laku, balik, lebih) => L.cekBawaan(u.c, h.data.id, { baris: [{ laku, balik, hilang: '0' }], cara_bayar: 'tunai', diterima: '32000', alasan: '', ...lebih });
  const a = await hitung('4', '0');
  cek(a.ok && a.data.nota.total === '32000' && !a.data.bawaan.selesai && nilaiBawaan(a.data.bawaan) === 48000, `titip cek 1: ${JSON.stringify(a).slice(0, 300)}`);
  cek(isian(await hitung('7', '0')) === 'baris' && isian(await hitung('0', '0')) === 'baris', 'titip: lebih dari sisanya');
  const b = await hitung('3', '3', { cara_bayar: 'nanti', diterima: '0' });
  cek(b.ok && b.data.bawaan.selesai && b.data.nota.utang === '24000' && (await orang(u)).belum_bayar === '24000' && await stok(u) === 13, `titip cek 2: ${JSON.stringify(b).slice(0, 300)}`);
  cek((await L.laporan(u.b.id, u.c, 'hari')).data.jual === '56000', 'titip: laporan');
  cek(kode(await L.hapusPelanggan(u.b.id, u.p.id)) === 'masih_dipakai', 'titip: warung yang utang bisa dihapus');
}

// Bahan titipan pelanggan.
{
  const u = await buat('garment', ['P3']);
  const kirim = (bahan) => L.tambahKerjaan(u.c, 'pesanan', { alur: 'P3', judul: 'Jahit seragam', pelanggan: 'Bu Ani', total: '500000', dibayar: '0', tenggat: new Date(Date.now() + 9e8).toISOString(), bahan });
  cek(isian(await kirim(undefined)) === 'bahan' && isian(await kirim([])) === 'bahan' && isian(await kirim([{ nama: 'Kain', satuan: '', diterima: '10' }])) === 'bahan' && isian(await kirim([{ nama: 'Kain', satuan: 'm', diterima: '10' }, { nama: 'kain', satuan: 'm', diterima: '1' }])) === 'bahan', 'bahan: ngawur lolos');
  const h = await kirim([{ nama: 'Kain', satuan: 'm', diterima: '10' }]);
  cek(h.ok && h.data.bahan[0].diterima === '10' && await stok(u) === 20, `bahan: ${JSON.stringify(h).slice(0, 300)}`);
  await L.bayarKerjaan(u.c, h.data.id, '500000', 'tunai');
  cek(kode(await L.majukan(u.c, h.data.id, 'Selesai')) === 'bahan_belum', 'bahan: selesai tanpa dihitung');
  cek(isian(await L.catatBahan(u.c, h.data.id, [{ nama: 'Kain', satuan: 'm', diterima: '10', dipakai: '8', sisa: '1' }])) === 'bahan', 'bahan: hitungan nggak pas lolos');
  cek((await L.catatBahan(u.c, h.data.id, [{ nama: 'Kain', satuan: 'm', diterima: '10', dipakai: '8.5', sisa: '1.5' }])).ok && (await L.majukan(u.c, h.data.id, 'Selesai')).ok, 'bahan: nggak bisa selesai');
  cek(kode(await L.catatBahan(u.c, h.data.id, [{ nama: 'Kain', satuan: 'm', diterima: '99' }])) === 'sudah_lewat', 'bahan: diubah sesudah selesai');
}
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Semua ${jumlah} pemeriksaan titipan dan langganan lolos`);
process.exit(salah ? 1 : 0);
