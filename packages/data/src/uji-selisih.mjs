// Uji diskon, persetujuan, retur, stok, dan kecocokan uang antarfitur. Jalankan: node src/uji-selisih.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { keRibu, dariRibu, rapiModal } = await import('./hitung.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const peran = (p) => contoh.gantiPeran(p);
/** Karyawan cuma bekerja di cabang tugasnya, jadi untuk uji mereka ditempatkan di cabang yang sedang diuji. */
const tugaskan = (nama) => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); s.ruang[s.aktif].karyawan.forEach((k) => { k.cabang = nama; }); gudang.set('bantuumkm-contoh', JSON.stringify(s)); };
const masuk = async (usaha) => { contoh.buka(usaha); peran('pemilik'); const b = (await L.sesi()).data.bisnis[0]; tugaskan(b.cabang[0].nama); return b; };
const isi = async (c) => (await L.barang(c, '')).data.isi;
const data = () => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); return s.ruang[s.aktif]; };
const rp = (n) => ({ jenis: 'rupiah', nilai: String(n) });
const ps = (n) => ({ jenis: 'persen', nilai: String(n) });

const b = await masuk('warung');
const c = b.cabang[0].id;
const [beras, telur, mi] = ['Beras', 'Telur ayam', 'Mi goreng'];
let barang = await isi(c);
const cari = (n) => barang.find((x) => x.nama === n);
const pilih = (n, jumlah, lebih = {}) => ({ barang_id: cari(n).id, satuan_id: cari(n).satuan[0].id, jumlah, ...lebih });
const jual = (isi, lebih = {}) => L.jual(c, { isi, cara_bayar: 'tunai', diterima: '999999999', ...lebih });

// Batas diskon tiap peran.
peran('kasir');
cek((await jual([pilih(beras, '1')], { diskon: ps(5) })).data?.total === '15200', 'kasir diskon 5 persen');
let h = await jual([pilih(beras, '1')], { diskon: ps(6) });
cek(kode(h) === 'perlu_persetujuan' && !/modal/i.test(h.galat.pesan), 'lewat batas kasir harus minta persetujuan tanpa menyebut modal');
cek(kode(await jual([pilih(beras, '1', { diskon: rp(801) })])) === 'perlu_persetujuan', 'diskon barang lewat batas');
cek(kode(await jual([pilih(beras, '1', { diskon: rp(17000) })])) === 'diskon_lewat', 'diskon melewati harga');
cek(kode(await jual([pilih(beras, '1', { harga: '15900', alasan: 'langganan' })])) === 'tidak_diizinkan', 'kasir ganti harga');
const pratinjau = await L.hitungKeranjang(c, { isi: [pilih(beras, '1')], diskon: ps(6) });
cek(pratinjau.data.perlu_izin && pratinjau.data.baris.every((x) => !('modal' in x) && !('upah' in x)), 'pratinjau membocorkan modal');
peran('manajer');
cek(kode(await jual([pilih(beras, '1', { harga: '15900' })])) === 'perlu_alasan', 'ganti harga tanpa alasan');
h = await jual([pilih(beras, '1', { harga: '15900', alasan: 'langganan' })]);
cek(h.data?.total === '15900' && h.data.baris[0].harga_awal === '16000' && h.data.baris[0].alasan === 'langganan', 'ganti harga manajer');
cek(kode(await jual([pilih(beras, '1', { harga: '14100', alasan: 'x' })])) === 'perlu_persetujuan', 'di bawah modal butuh persetujuan');
peran('pemilik');
cek((await jual([pilih(beras, '1', { harga: '10000', alasan: 'saudara' })])).data?.total === '10000', 'pemilik bebas');
cek((await jual([pilih(beras, '0', { senilai: '10000' })])).data?.baris[0].jumlah === '0.625', 'beras senilai sepuluh ribu');

// Keranjang: simpan dulu, minta persetujuan, lalu bayar persis yang disetujui.
peran('kasir');
const keranjang = { nama: 'Bu Wati', isi: [pilih(beras, '2')], diskon: ps(15), pelanggan_id: null, asal_harga: null, rincian: {} };
cek(kode(await L.tahan(c, { ...keranjang, alasan: ' ' })) === 'perlu_persetujuan', 'ajukan tanpa alasan');
const tahan = (await L.tahan(c, { ...keranjang, alasan: 'beli rutin' })).data;
cek(tahan.izin.status === 'menunggu' && tahan.total === '27200', 'keranjang diajukan');
cek(kode(await L.putuskan(c, tahan.id, true, '')) === 'tidak_diizinkan', 'kasir menyetujui diri sendiri');
cek(kode(await jual(keranjang.isi, { diskon: ps(15), tahan_id: tahan.id })) === 'perlu_persetujuan', 'dibayar sebelum disetujui');
peran('manajer');
cek((await L.permintaan(c)).data.isi.some((p) => p.id === tahan.id && p.boleh && p.persen === 15), 'manajer melihat permintaan');
cek(kode(await L.putuskan(c, tahan.id, true, '')) === 'ok', 'manajer menyetujui');
peran('kasir');
cek(kode(await jual([pilih(beras, '3')], { diskon: ps(15), tahan_id: tahan.id })) === 'perlu_persetujuan', 'isi keranjang diganti setelah disetujui');
h = await jual(keranjang.isi, { diskon: ps(15), tahan_id: tahan.id });
cek(h.data?.total === '27200' && !!h.data.penyetuju, 'bayar keranjang yang disetujui');
cek(kode(await jual(keranjang.isi, { diskon: ps(15), tahan_id: tahan.id })) === 'sudah_lewat', 'persetujuan dipakai dua kali');

// Retur yang diajukan kasir.
const notaKasir = h.data;
cek(kode(await L.kembalikan(c, notaKasir.id, { baris: null, layak: true, alasan: 'x' })) === 'tidak_diizinkan', 'kasir retur sendiri');
cek(kode(await L.ajukanRetur(c, notaKasir.id, { baris: [{ urutan: 0, jumlah: '1' }], layak: true, alasan: 'karungnya sobek' })) === 'ok', 'kasir mengajukan retur');
cek(kode(await L.ajukanRetur(c, notaKasir.id, { baris: null, layak: true, alasan: 'lagi' })) === 'sudah_lewat', 'retur diajukan dua kali');
peran('manajer');
const mintaRetur = (await L.permintaan(c)).data.isi.find((p) => p.jenis === 'retur');
cek(mintaRetur?.total === '-13600' && kode(await L.putuskan(c, mintaRetur.id, true, '')) === 'ok', 'retur disetujui sebesar harga jadi');
cek((await L.transaksi(c)).data.isi[0].total === '-13600', 'uang retur bukan harga daftar');

// Bayar campur, utang, retur dari nota yang belum lunas.
peran('pemilik');
const pel = async () => (await L.pelanggan(b.id)).data.isi.find((p) => p.nama === 'Pak Joko');
const joko = await pel();
cek(kode(await jual([pilih(beras, '1')], { bayar: [{ cara: 'tunai', jumlah: '10000' }, { cara: 'qris', jumlah: '5000' }] })) === 'isian_salah', 'bagian bayar tidak pas');
cek(kode(await jual([pilih(beras, '1')], { bayar: [{ cara: 'tunai', jumlah: '8000' }, { cara: 'tunai', jumlah: '8000' }] })) === 'isian_salah', 'cara bayar ganda');
cek(kode(await jual([pilih(beras, '1')], { bayar: [{ cara: 'tunai', jumlah: '6000' }, { cara: 'nanti', jumlah: '10000' }] })) === 'isian_salah', 'utang tanpa nama');
const laci = async () => Number((await L.shift(c)).data.seharusnya);
let sebelum = await laci();
const utang = (await jual([pilih(beras, '2')], { pelanggan_id: joko.id, diterima: '20000', bayar: [{ cara: 'tunai', jumlah: '12000' }, { cara: 'nanti', jumlah: '20000' }] })).data;
cek(utang.kembalian === '8000' && await laci() - sebelum === 12000 && (await pel()).belum_bayar === '20000', 'bayar sebagian sisanya nanti');
cek(kode(await L.bayarUtang(c, joko.id, '15000', 'qris')) === 'ok' && data().cabang[c].transaksi.find((t) => t.id === utang.id).utang === '5000', 'pelunasan masuk ke notanya');
sebelum = await laci();
const kembali = (await L.kembalikan(c, utang.id, { baris: [{ urutan: 0, jumlah: '1' }], layak: true, alasan: 'x', cara: 'tunai' })).data;
cek((await pel()).belum_bayar === '0' && await laci() - sebelum === -11000 && kembali.total === '-16000', 'retur potong utang dulu, sisanya uang');

// Kelompok harga, promo, dan sales.
const atur = (await L.aturHarga(b.id, { kelompok: [{ id: '', nama: 'Member', asal: false }, { id: '', nama: 'Aplikasi antar', asal: true }], sales: { cara: 'bagi', persen: 50 } })).data;
const [member, antar] = atur.kelompok_harga;
const isiBarang = (x, lebih) => ({ jenis: x.jenis, nama: x.nama, satuan_dasar: x.satuan_dasar, harga: x.satuan[0].harga, grosir: x.grosir, kelompok: x.kelompok, satuan_lain: x.satuan.slice(1), ...lebih });
await L.ubahBarang(c, cari(mi).id, isiBarang(cari(mi), { harga_kelompok: { [member.id]: '3200', [antar.id]: '4500' } }));
await L.ubahPelanggan(b.id, joko.id, { nama: 'Pak Joko', nomor_wa: joko.nomor_wa, batas: null, kelompok: member.id });
const harga = async (lebih) => { const x = await L.hitungKeranjang(c, { isi: [pilih(mi, '1')], ...lebih }); return `${x.data.baris[0].jenis_harga ?? 'jual'} ${x.data.total}`; };
cek(await harga({}) === 'jual 3500' && await harga({ pelanggan_id: joko.id }) === 'kelompok 3200' && await harga({ pelanggan_id: joko.id, asal_harga: antar.id }) === 'aplikasi 4500', 'kelompok harga');
cek(kode(await L.ubahBarang(c, cari(mi).id, isiBarang(cari(mi), { promo: { harga: '3600', mulai: '2026-01-01', selesai: '2099-01-01' } }))) === 'isian_salah', 'promo lebih mahal diterima');
await L.ubahBarang(c, cari(mi).id, isiBarang(cari(mi), { promo: { harga: '3000', mulai: '2026-01-01', selesai: '2099-01-01' } }));
cek(await harga({ pelanggan_id: joko.id }) === 'promo 3000', 'promo termurah');
const sales = (await jual([pilih(beras, '1', { harga: '20000', alasan: 'dari sales' })], { sales: 'Dodi' })).data;
cek(sales.sales.selisih === '4000' && sales.sales.hak === '2000', 'selisih sales dibagi');
cek((await L.laporan(b.id, c, 'hari')).data.sales[0].cair === '2000', 'hak sales di laporan');
await L.kembalikan(c, sales.id, { baris: null, layak: true, alasan: 'batal' });
cek((await L.laporan(b.id, c, 'hari')).data.sales[0].cair === '0', 'hak sales berkurang saat retur');

// Belanja bertahap, tagihan, retur ke pemasok, uang laci.
const beli = (await L.tambahBelanja(c, { dari: 'Agen Uji', baris: [{ barang_id: cari(telur).id, jumlah: '30', total: '800000' }], jatuh_tempo: '2027-01-10' })).data;
const stok = async (n) => (await isi(c)).find((x) => x.nama === n).stok;
const telurAwal = await stok(telur);
await L.terimaBelanja(c, beli.id, ['7']);
cek(keRibu(await stok(telur)) - keRibu(telurAwal) === 7000 && (await L.pemasok(b.id)).data.isi.find((p) => p.nama === 'Agen Uji').tagihan === '186667', 'terima sebagian');
cek(kode(await L.terimaBelanja(c, beli.id, ['24'])) === 'isian_salah', 'terima melebihi pesanan');
await L.terimaBelanja(c, beli.id);
cek((await L.pemasok(b.id)).data.isi.find((p) => p.nama === 'Agen Uji').tagihan === '800000', 'terima sisanya pas');
sebelum = await laci();
cek(kode(await L.bayarBelanja(c, beli.id, '800001', 'tunai')) === 'isian_salah' && kode(await L.bayarBelanja(c, beli.id, '100000', 'tunai')) === 'ok' && await laci() - sebelum === -100000, 'bayar pemasok tunai mengurangi laci');
cek(kode(await L.returBelanja(c, beli.id, { jumlah: ['3'], alasan: 'pecah' })) === 'ok' && (await L.pemasok(b.id)).data.isi.find((p) => p.nama === 'Agen Uji').tagihan === '620000', 'retur ke pemasok');
cek(kode(await L.returBelanja(c, beli.id, { jumlah: ['28'], alasan: 'x' })) === 'isian_salah', 'retur melebihi yang datang');
const p2 = (await L.pemasok(b.id)).data.isi.find((p) => p.nama === 'Agen Uji');
cek(kode(await L.hapusPemasok(b.id, p2.id)) === 'masih_dipakai', 'pemasok bertagihan dihapus');
peran('stok');
cek(kode(await L.bayarBelanja(c, beli.id, '1000', 'transfer')) === 'tidak_diizinkan', 'penjaga stok membayar pemasok');
cek((await L.riwayatStok(c, null)).data.isi.every((m) => m.nilai === null), 'nilai stok bocor');
peran('kasir');
cek(kode(await L.catatRusak(c, cari(beras).id, '1', 'x')) === 'tidak_diizinkan' && kode(await L.hitungFisik(c, [{ barang_id: cari(beras).id, stok: '1' }])) === 'tidak_diizinkan', 'kasir mengubah stok lewat jalur baru');
peran('pemilik');
sebelum = await laci();
cek(kode(await L.catatLaci(c, { jenis: 'ambil', jumlah: '50000', alasan: '' })) === 'isian_salah' && kode(await L.catatLaci(c, { jenis: 'ambil', jumlah: '50000', alasan: 'setor bank' })) === 'ok' && await laci() - sebelum === -50000, 'ambil uang laci');
cek(kode(await L.catatLaci(c, { jenis: 'ambil', jumlah: '99999999', alasan: 'x' })) === 'isian_salah', 'ambil melebihi laci');
sebelum = await laci();
await L.catatPengeluaran(c, { untuk: 'Internet', kelompok: 'Lainnya', jumlah: '300000', cara: 'transfer' });
cek(await laci() === sebelum, 'pengeluaran transfer mengurangi laci');

// Pindah cabang: hilang dari asal, belum ada di tujuan, sampai sebesar yang diterima.
const c2 = b.cabang[1].id;
const stok2 = async (n) => (await isi(c2)).find((x) => x.nama === n).stok;
const [a1, a2] = [await stok(beras), await stok2(beras)];
cek(kode(await L.kirimStok(c, { ke: c, catatan: '', baris: [{ barang_id: cari(beras).id, jumlah: '1' }] })) === 'isian_salah', 'kirim ke cabang sendiri');
const kirim = (await L.kirimStok(c, { ke: c2, catatan: '', baris: [{ barang_id: cari(beras).id, jumlah: '10' }] })).data;
cek(keRibu(a1) - keRibu(await stok(beras)) === 10000 && await stok2(beras) === a2 && !('modal' in kirim.baris[0]), 'barang di jalan');
cek(kode(await L.terimaStok(c, kirim.id, { diterima: ['10'], alasan: '' })) === 'tidak_diizinkan', 'diterima dari cabang asal');
cek(kode(await L.terimaStok(c2, kirim.id, { diterima: ['9'], alasan: '' })) === 'isian_salah', 'selisih tanpa alasan');
cek(kode(await L.terimaStok(c2, kirim.id, { diterima: ['9'], alasan: 'tumpah' })) === 'ok' && keRibu(await stok2(beras)) - keRibu(a2) === 9000, 'terima dengan selisih');
cek(kode(await L.terimaStok(c2, kirim.id, { diterima: ['9'], alasan: 'x' })) === 'sudah_lewat' && kode(await L.batalkanPindahan(c, kirim.id)) === 'sudah_lewat', 'kiriman diterima dua kali');

// Biaya rutin maju ke tanggal berikutnya.
const rutin = (await L.simpanRutin(c, null, { untuk: 'Sewa kios', kelompok: 'Sewa tempat', jumlah: '1000000', tiap: 'bulan', berikutnya: '2027-01-31' })).data;
await L.catatPengeluaran(c, { untuk: 'Sewa kios', kelompok: 'Sewa tempat', jumlah: '1000000', cara: 'transfer', rutin_id: rutin.id });
cek((await L.biayaRutin(c)).data.isi[0].berikutnya === '2027-02-28', 'biaya rutin akhir bulan');
const impor = (await L.imporBarang(c, [{ jenis: 'barang', nama: 'Teh celup', satuan_dasar: 'dus', harga: '6000', stok: '10' }, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '1', stok: '1' }, { jenis: 'barang', nama: 'Aneh', satuan_dasar: 'pcs', harga: '-5', stok: null }])).data;
cek(impor.masuk === 1 && impor.ditolak.length === 2, 'impor menolak yang salah');

// Rincian modal dan paket.
barang = await isi(c);
const paket = (await L.tambahBarang(c, { jenis: 'paket', nama: 'Paket sarapan', satuan_dasar: 'paket', harga: '40000', stok: null, isi_paket: [{ barang_id: cari(telur).id, jumlah: '1' }, { barang_id: cari(mi).id, jumlah: '2' }] })).data;
barang = await isi(c);
const [t1, m1] = [await stok(telur), await stok(mi)];
const jp = (await jual([{ barang_id: paket.id, satuan_id: paket.satuan[0].id, jumlah: '2' }])).data;
cek(keRibu(t1) - keRibu(await stok(telur)) === 2000 && keRibu(m1) - keRibu(await stok(mi)) === 4000, 'stok isi paket');
const bt = data().cabang[c].barang.find((x) => x.nama === telur);
cek(data().cabang[c].transaksi.find((t) => t.id === jp.id).baris[0].modal === String(rapiModal(Number(bt.modal) + 2 * Number(data().cabang[c].barang.find((x) => x.nama === mi).modal))), 'modal paket');
cek(kode(await L.ubahBarang(c, paket.id, isiBarang(paket, { isi_paket: [{ barang_id: paket.id, jumlah: '1' }] }))) === 'isian_salah', 'paket berisi dirinya sendiri');

// Acak: ratusan nota dengan diskon, tawar, campur, utang, retur, dan pelunasan. Semua catatan harus tetap cocok.
let benih = 20261223;
const acak = (n) => { benih = (benih * 48271) % 2147483647; return benih % n; };
const awalSisa = data().pelanggan.find((p) => p.id === joko.id).belum_bayar;
cek(awalSisa === '0', 'utang awal kosong');
const stokAwal = Object.fromEntries(data().cabang[c].barang.map((x) => [x.id, keRibu(x.stok ?? '0')]));
for (const n of [beras, telur, mi, 'Kopi sachet']) await L.ubahStok(c, cari(n).id, '100000', 'modal uji');
const bukaan = data().cabang[c].transaksi.length;
const tetap = await laci();
let [tunai, sisaUtang, omzet] = [0, 0, 0];
for (let n = 0; n < 260; n += 1) {
  const baris = Array.from({ length: 1 + acak(4) }, () => pilih([beras, telur, mi, 'Kopi sachet'][acak(4)], dariRibu(1 + acak(9000)), { ...(acak(3) === 0 && { diskon: acak(2) ? ps(acak(60)) : rp(acak(5)) }), ...(acak(5) === 0 && { harga: String(1000 + acak(40000)), alasan: 'tawar' }) }));
  const diskon = acak(2) ? ps(`${acak(80)}.${acak(100)}`.replace(/\.(\d)$/, '.0$1')) : null;
  const pra = await L.hitungKeranjang(c, { isi: baris, diskon, pelanggan_id: joko.id });
  if (!pra.ok) { cek(kode(pra) === 'diskon_lewat' || kode(pra) === 'isian_salah', `pratinjau ${n}: ${pra.galat.pesan}`); continue; }
  const total = Number(pra.data.total);
  if (total === 0) continue;
  const [x, y] = [acak(total + 1), acak(3)];
  const bagian = y === 0 ? [{ cara: 'tunai', jumlah: String(total) }] : y === 1 ? [{ cara: 'tunai', jumlah: String(x) }, { cara: 'nanti', jumlah: String(total - x) }] : [{ cara: 'qris', jumlah: String(x) }, { cara: 'nanti', jumlah: String(total - x) }];
  const t = await L.jual(c, { isi: baris, diskon, cara_bayar: 'tunai', diterima: '999999999', pelanggan_id: joko.id });
  if (!t.ok) { cek(false, `jual ${n}: ${t.galat.pesan}`); continue; }
  cek(Number(t.data.total) === total, `pratinjau beda dari nota ${n}`);
  tunai += Number(t.data.total); omzet += Number(t.data.total);
  cek(t.data.baris.reduce((a, z) => a + Number(z.total), 0) === Number(t.data.total), `jumlah baris nota ${n}`);
  if (bagian.length > 1 && total === Number(t.data.total)) {
    const u = await L.jual(c, { isi: baris, diskon, cara_bayar: 'tunai', diterima: '999999999', pelanggan_id: joko.id, bayar: bagian });
    cek(u.ok, `campur ${n}: ${u.galat?.pesan}`);
    omzet += total; const lewat = (k) => Number(bagian.find((z) => z.cara === k)?.jumlah ?? 0);
    tunai += lewat('tunai'); sisaUtang += lewat('nanti');
    if (acak(2)) { // Balikin sedikit-sedikit sampai habis atau sebagian.
      for (let r = 0; r < 1 + acak(3); r += 1) {
        const nota = data().cabang[c].transaksi.find((z) => z.id === u.data.id);
        if (nota.status === 'dikembalikan') break;
        const urutan = nota.baris.findIndex((z) => keRibu(z.kembali) < keRibu(z.jumlah));
        const sisa = keRibu(nota.baris[urutan].jumlah) - keRibu(nota.baris[urutan].kembali);
        const k = await L.kembalikan(c, u.data.id, { baris: acak(3) ? [{ urutan, jumlah: dariRibu(1 + acak(sisa)) }] : null, layak: !!acak(2), alasan: 'uji', cara: 'tunai' });
        cek(k.ok, `retur ${n}: ${k.galat?.pesan}`);
        const nilai = -Number(k.data.total); const potong = Math.min(nilai, Number(nota.utang ?? 0));
        omzet -= nilai; sisaUtang -= potong; tunai -= nilai - potong;
      }
    }
  }
  if (acak(4) === 0 && sisaUtang > 0) { const bayar = 1 + acak(sisaUtang); cek((await L.bayarUtang(c, joko.id, String(bayar), 'tunai')).ok, `pelunasan ${n}`); tunai += bayar; sisaUtang -= bayar; }
}
const akhir = data();
const d = akhir.cabang[c];
cek(d.transaksi.length - bukaan > 400, `transaksi acak cuma ${d.transaksi.length - bukaan}`);
cek(await laci() - tetap === tunai, `laci selisih ${await laci() - tetap - tunai}`);
cek(Number(akhir.pelanggan.find((p) => p.id === joko.id).belum_bayar) === sisaUtang, 'utang pelanggan selisih');
cek(d.transaksi.filter((t) => t.pelanggan_id === joko.id && t.jenis === 'jual').reduce((a, t) => a + Number(t.utang ?? 0), 0) === sisaUtang, 'utang per nota selisih');
cek(d.transaksi.slice(0, d.transaksi.length - bukaan).filter((t) => t.jenis !== 'pelunasan').reduce((a, t) => a + Number(t.total), 0) === omzet, 'penjualan selisih');
cek(d.transaksi.every((t) => !t.bayar || t.bayar.reduce((a, z) => a + Number(z.jumlah), 0) === Number(t.total)), 'bagian bayar beda dari total');
cek(d.barang.every((x) => x.stok === null || !d.mutasi.some((m) => m.barang_id === x.id) || d.mutasi.find((m) => m.barang_id === x.id).sisa === x.stok), 'riwayat stok beda dari sisanya');
const l = (await L.laporan(b.id, c, 'hari')).data;
const manual = d.transaksi.filter((t) => ['jual', 'retur'].includes(t.jenis) && !t.kerjaan_id && new Date(t.waktu) >= new Date().setHours(0, 0, 0, 0)).reduce((a, t) => a + Number(t.total), 0);
cek(Number(l.jual) === manual && l.cabang.reduce((a, x) => a + Number(x.jual), 0) === manual && l.karyawan.reduce((a, x) => a + Number(x.jual), 0) === manual, 'laporan, cabang, dan karyawan beda angka');
cek(Object.keys(stokAwal).length > 0, 'stok awal');

// Kerjaan: total selalu mengikuti barangnya, diskon lewat batas menahan uangnya.
const bk = await masuk('bengkel');
const k1 = bk.cabang[0].id;
barang = await isi(k1);
const [suku, jasa] = [barang.find((x) => x.jenis === 'barang'), barang.find((x) => x.jenis === 'jasa')];
const isiKerja = (lebih) => ({ judul: 'Uji servis', pelanggan: 'Uji', total: '', dibayar: '0', barang: [suku, jasa].map((x) => ({ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: '1' })), ...lebih });
const penuh = Number(suku.satuan[0].harga) + Number(jasa.satuan[0].harga);
const w = (await L.tambahKerjaan(k1, 'servis', isiKerja({ diskon: ps(10) }))).data;
const susut = Math.round(penuh * 0.1);
cek(w.total === String(penuh - susut) && w.barang.reduce((a, x) => a + Number(x.total), 0) === penuh - susut, 'diskon kerjaan dibagi ke barang');
const w2 = (await L.ubahKerjaan(k1, w.id, isiKerja({ total: String(penuh) }))).data;
cek(w2.total === w.total && w2.biaya_lain === '0', 'diskon hilang jadi biaya lain saat diedit');
cek((await L.ubahKerjaan(k1, w.id, isiKerja({ total: String(penuh + 5000), diskon: null }))).data.biaya_lain === '5000', 'lebihnya jadi biaya lain');
peran('manajer');
cek(kode(await L.aturDiskon(k1, w.id, { diskon: ps(50), alasan: '' })) === 'perlu_persetujuan', 'diskon kerjaan tanpa alasan');
cek((await L.aturDiskon(k1, w.id, { diskon: ps(50), alasan: 'pelanggan lama' })).data?.izin_harga.status === 'menunggu', 'diskon kerjaan menunggu');
cek(kode(await L.bayarKerjaan(k1, w.id, '1000', 'transfer')) === 'nunggu_persetujuan', 'dibayar sebelum disetujui');
cek(kode(await L.putuskan(k1, w.id, true, '')) === 'tidak_diizinkan', 'manajer melebihi batasnya');
peran('pemilik');
cek(kode(await L.putuskan(k1, w.id, false, '')) === 'isian_salah' && kode(await L.putuskan(k1, w.id, false, 'kebanyakan')) === 'ok', 'pemilik menolak');
const tolak = (await L.kerjaan(k1, 'servis')).data.isi.find((x) => x.id === w.id);
cek(tolak.total === String(penuh + 5000) && tolak.barang.every((x) => !x.potong_nota), 'ditolak kembali ke harga toko');
// Batal dengan biaya periksa: sisanya kembali, yang ditahan jadi penjualan.
const jualKini = async () => Number((await L.laporan(bk.id, null, 'hari')).data.jual);
const awalJual = await jualKini();
await L.bayarKerjaan(k1, w.id, '50000', 'transfer');
cek(await jualKini() === awalJual, 'uang muka dihitung sebagai penjualan');
const batal = await L.batalkanKerjaan(k1, w.id, { alasan: 'nggak jadi', uang_kembali: 'transfer', biaya: '20000' });
cek(batal.data?.dibayar === '20000' && await jualKini() - awalJual === 20000, 'biaya periksa saat batal');

// Kafe: HPP dari rincian, bahan ikut susut dan jumlah hasil.
const kf = await masuk('kafe');
const k2 = kf.cabang[0].id;
barang = await isi(k2);
const bahan = barang.filter((x) => x.jenis === 'bahan' && x.stok !== null).slice(0, 2);
const menu = (await L.tambahBarang(k2, { jenis: 'barang', nama: 'Donat uji', satuan_dasar: 'biji', harga: '9000', stok: null, resep: [{ barang_id: bahan[0].id, jumlah: '2.4' }], hpp: { biaya: [{ jenis: 'upah', nama: 'Tukang', jumlah: '1', satuan: 'kali', biaya: '24000' }], susut: '10', hasil: '24' } })).data;
const s0 = keRibu(bahan[0].stok);
const mauBeli = [{ barang_id: menu.id, satuan_id: menu.satuan[0].id, jumlah: '10' }];
const nd = (await L.jual(k2, { isi: mauBeli, cara_bayar: 'qris', diterima: '0' })).data;
barang = await isi(k2);
cek(s0 - keRibu(barang.find((x) => x.id === bahan[0].id).stok) === 1100, 'bahan keluar sebanyak takaran ditambah susut');
const simpanan = data().cabang[k2].transaksi.find((x) => x.id === nd.id).baris[0];
cek(simpanan.upah === '1000' && simpanan.versi_hpp === 1 && Number(simpanan.modal) === Math.round((Number(bahan[0].modal) * 2.4 * 1.1 + 24000) / 24), `HPP di nota ${simpanan.modal}`);
await L.ubahBarang(k2, menu.id, isiBarang(menu, { resep: menu.resep, hpp: { biaya: [], susut: '0', hasil: '24' } }));
cek(data().cabang[k2].transaksi.find((x) => x.id === nd.id).baris[0].modal === simpanan.modal, 'nota lama ikut berubah saat HPP diganti');
await L.catatPengeluaran(k2, { untuk: 'Gaji harian', kelompok: 'Gaji', jumlah: '50000', cara: 'transfer' });
cek((await L.laporan(kf.id, k2, 'hari')).data.upah_ganda === '10000', 'upah dihitung dua kali');
peran('kasir');
cek((await isi(k2)).every((x) => !('modal' in x) && !('hpp' in x)), 'rincian modal bocor ke kasir');
peran('pemesan');
cek(kode(await L.pesan(k2, { isi: mauBeli, rincian: { meja: 'Meja 7' } })) === 'ok' && kode(await L.jual(k2, { isi: mauBeli, cara_bayar: 'qris', diterima: '0' })) === 'tidak_diizinkan', 'penerima pesanan');

// Jadwal: jeda dan jam kerja petugas.
const bb = await masuk('barbershop');
const k3 = bb.cabang[0].id;

const orang = (await L.karyawan(bb.id)).data.isi.find((x) => x.aktif && (x.cabang === bb.cabang[0].nama));
const hari = new Date(Date.now() + 40 * 86400000); hari.setHours(10, 0, 0, 0);
const janji = (menit, lama = 30) => ({ judul: 'Potong', pelanggan: 'Uji', total: '0', dibayar: '0', petugas: orang.nama, mulai: new Date(+hari + menit * 60000).toISOString(), tenggat: new Date(+hari + (menit + lama) * 60000).toISOString() });
await L.aturJeda(bb.id, 10);
cek(kode(await L.tambahKerjaan(k3, 'jadwal', janji(0))) === 'ok' && kode(await L.tambahKerjaan(k3, 'jadwal', janji(35))) === 'isian_salah' && kode(await L.tambahKerjaan(k3, 'jadwal', janji(40))) === 'ok', 'jeda antar janji');
await L.ubahKaryawan(bb.id, orang.id, { nama: orang.nama, nomor_wa: orang.nomor_wa, cabang_id: k3, aktif: true, jam: { hari: [hari.getDay()], mulai: '09:00', selesai: '12:00' } });
cek(kode(await L.tambahKerjaan(k3, 'jadwal', janji(100, 30))) === 'isian_salah' && kode(await L.tambahKerjaan(k3, 'jadwal', janji(90, 30))) === 'ok' && kode(await L.tambahKerjaan(k3, 'jadwal', janji(24 * 60))) === 'isian_salah', 'jam kerja petugas');
cek((await L.aktivitas(bb.id)).ok, 'riwayat aktivitas');

// Usaha lain tidak bisa disentuh lewat jalur yang baru.
const x = [L.tahanan(c), L.permintaan(c), L.riwayatStok(c, null), L.pindahan(c), L.pemasok(b.id), L.aktivitas(b.id), L.biayaRutin(c), L.riwayatPelanggan(b.id, joko.id), L.hitungKeranjang(c, { isi: [] }), L.catatLaci(c, { jenis: 'setor', jumlah: '1', alasan: 'x' }), L.aturHarga(b.id, { kelompok: [], sales: { cara: 'usaha', persen: 0 } }), L.aturJeda(b.id, 1), L.imporBarang(c, []), L.returBelanja(c, beli.id, { jumlah: ['1'], alasan: 'x' }), L.bayarBelanja(c, beli.id, '1', 'qris'), L.kirimStok(c, { ke: c2, catatan: '', baris: [] }), L.aturDiskon(c, w.id, { diskon: null, alasan: '' }), L.putuskan(c, w.id, true, '')];
for (const [n, y] of (await Promise.all(x)).entries()) cek(kode(y) === 'tidak_diizinkan', `usaha lain lewat jalur ke-${n}: ${kode(y)}`);
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan selisih`);
process.exitCode = salah ? 1 : 0;
