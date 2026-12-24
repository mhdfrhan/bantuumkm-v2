// Uji data contoh, harga promo di semua pintu, paket, cabang salinan, dan pembaca CSV. Jalankan: node src/uji-lanjutan.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { hitungBelanja, hitungHpp, hariIniTeks, takaran } = await import('./harga.ts');
const { keRibu } = await import('./hitung.ts');
const { bacaCsv, bacaUang } = await import('./csv.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
/** Karyawan cuma bekerja di cabang tugasnya, jadi untuk uji mereka ditempatkan di cabang yang sedang diuji. */
const tugaskan = (nama) => { const s = JSON.parse(gudang.get('bantuumkm-contoh')); s.ruang[s.aktif].karyawan.forEach((k) => { k.cabang = nama; }); gudang.set('bantuumkm-contoh', JSON.stringify(s)); };
const masuk = async (u) => { contoh.buka(u); contoh.gantiPeran('pemilik'); return (await L.sesi()).data.bisnis[0]; };
const isi = async (c) => (await L.barang(c, '')).data.isi;
const ubahan = (b, lebih) => ({ jenis: b.jenis, nama: b.nama, satuan_dasar: b.satuan_dasar, harga: b.satuan[0].harga, kelompok: b.kelompok, resep: b.resep, minimum: b.minimum, ...lebih });
const minggu = { mulai: hariIniTeks(), selesai: '2999-01-01' };

for (const u of contoh.usaha) {
  const b = await masuk(u.kunci);
  for (const c of b.cabang) {
    const barang = await isi(c.id);
    for (const k of Object.keys({ ...barang.reduce((a, x) => ({ ...a, ...x.harga_kelompok }), {}) })) cek(b.kelompok_harga.some((x) => x.id === k), `${u.kunci}: kelompok harga yatim`);
    for (const x of barang.filter((y) => y.hpp)) {
      const h = hitungHpp(x, barang);
      cek(h.total > 0 && !h.belum.length && h.total < Number(x.satuan[0].harga), `${u.kunci}: modal ${x.nama} ${h.total}`);
      cek(h.bahan + h.kemasan + h.upah + h.lain + h.susut === h.satuBatch, `${u.kunci}: rincian ${x.nama} tidak pas`);
      if (x.stok === null) cek(Number(x.modal) === h.total, `${u.kunci}: modal ${x.nama} beda dari rinciannya`);
    }
    tugaskan(c.nama); contoh.gantiPeran('kasir');
    for (const x of await isi(c.id)) {
      const asli = barang.find((y) => y.id === x.id);
      cek(!('hpp' in x) && !('modal' in x), `${u.kunci}: modal ${x.nama} bocor ke kasir`);
      if (asli.hpp) cek(!('biaya' in x.bikin) && !('patokan' in x.bikin) && JSON.stringify(takaran(x, 7000)) === JSON.stringify(takaran(asli, 7000)), `${u.kunci}: takaran ${x.nama} beda`);
    }
    contoh.gantiPeran('pemilik');
    for (const x of (await L.belanja(c.id)).data?.isi ?? []) {
      cek(hitungBelanja(x).sisa === 0, `${u.kunci}: belanja contoh punya tagihan aneh`);
      if (x.status !== 'dipesan' || !x.baris.length) continue;
      cek(kode(await L.terimaBelanja(c.id, x.id)) === 'ok' && hitungBelanja((await L.belanja(c.id)).data.isi.find((y) => y.id === x.id)).sisa === Number(x.total), `${u.kunci}: yang datang harus jadi tagihan`);
      const t = (await L.pemasok(b.id)).data.isi.find((p) => p.id === x.pemasok_id);
      cek(Number(t.tagihan) === Number(x.total), `${u.kunci}: tagihan pemasok ${t?.tagihan}`);
      cek(kode(await L.bayarBelanja(c.id, x.id, x.total, 'transfer')) === 'ok' && kode(await L.bayarBelanja(c.id, x.id, '1', 'transfer')) === 'isian_salah', `${u.kunci}: bayar belanja dua kali`);
    }
  }
}

// Promo berlaku sama di loket konter, laundry, sewa, dan antrean.
for (const [u, modul, lebih] of [['konter', 'pesanan', { rincian: { tujuan: '081234567890' } }], ['laundry', 'pekerjaan', {}], ['barbershop', 'jadwal', {}]]) {
  const b = await masuk(u); const c = b.cabang[0].id;
  const x = (await isi(c)).find((y) => y.jenis !== 'bahan');
  const promo = String(Number(x.satuan[0].harga) - 500);
  cek(kode(await L.ubahBarang(c, x.id, ubahan(x, { promo: { harga: promo, ...minggu } }))) === 'ok', `${u}: pasang promo`);
  const j = x.minimum ?? '1'; const nilai = String(Number(promo) * Number(j));
  const waktu = { mulai: new Date(Date.now() + 60 * 86400000).toISOString(), tenggat: new Date(Date.now() + 60 * 86400000 + 1800000).toISOString() };
  const h = await L.tambahKerjaan(c, modul, { judul: '', pelanggan: 'Uji', total: '', dibayar: nilai, barang: [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: j }], ...waktu, ...lebih });
  cek(h.data?.total === nilai && h.data.status_bayar === 'lunas', `${u}: promo di loket ${JSON.stringify(h.galat ?? h.data.total)}`);
}

// Paket: modal ikut isi, isi ikut tersalin ke cabang baru, dan isinya tidak bisa dihapus.
{
  const b = await masuk('warung'); const c = b.cabang[0].id;
  const s = await isi(c); const [beras, mi] = ['Beras', 'Mi goreng'].map((n) => s.find((x) => x.nama === n));
  const p = await L.tambahBarang(c, { jenis: 'paket', nama: 'Paket hemat', satuan_dasar: 'paket', harga: '30000', stok: null, isi_paket: [{ barang_id: beras.id, jumlah: '1' }, { barang_id: mi.id, jumlah: '3' }] });
  cek(p.ok && p.data.stok === null && Number(p.data.modal) === Number(beras.modal) + 3 * Number(mi.modal), `modal paket ${p.data?.modal}`);
  await L.hapusBarang(c, beras.id);
  cek((await isi(c)).some((x) => x.id === beras.id), 'isi paket tidak boleh hilang');
  const baru = await L.tambahCabang(b.id, { nama: 'Cabang uji', salin: c });
  const di = await isi(baru.data.id); const q = di.find((x) => x.nama === 'Paket hemat');
  cek(q.isi_paket.every((r) => di.some((x) => x.id === r.barang_id && !s.some((y) => y.id === x.id))), 'isi paket salinan menunjuk cabang lama');
  cek(di.every((x) => x.stok === null || keRibu(x.stok) === 0), 'stok cabang salinan harus nol');
}

// Retur mengurangi penjualan orang yang menjual, dan laci cocok dengan barisnya.
{
  const b = await masuk('warung'); const c = b.cabang[0].id; const x = (await isi(c)).find((y) => y.nama === 'Beras');
  tugaskan(b.cabang[0].nama); contoh.gantiPeran('kasir');
  const t = await L.jual(c, { isi: [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: '2' }], cara_bayar: 'tunai', diterima: '32000' });
  contoh.gantiPeran('pemilik');
  const awal = (await L.laporan(b.id, c, 'hari')).data.karyawan.find((k) => k.nama === t.data.oleh);
  await L.kembalikan(c, t.data.id, { baris: null, layak: true, alasan: 'uji', cara: 'tunai' });
  const l = (await L.laporan(b.id, c, 'hari')).data; const z = l.karyawan.find((k) => k.nama === t.data.oleh);
  cek(Number(awal.jual) - Number(z.jual) === 32000 && l.karyawan.every((k) => Number(k.jual) >= 0), 'retur dihitung ke yang salah');
  cek(l.karyawan.reduce((a, k) => a + Number(k.jual), 0) <= Number(l.jual), 'jumlah per karyawan melebihi penjualan');
  await L.catatLaci(c, { jenis: 'ambil', jumlah: '50000', alasan: 'bank' }); await L.catatLaci(c, { jenis: 'setor', jumlah: '20000', alasan: 'receh' });
  const s = (await L.shift(c)).data;
  cek(Number(s.seharusnya) === Number(s.modal_awal) + Number(s.tunai_masuk) - Number(s.tunai_keluar) - 30000 && s.laci.length === 2, 'laci');
}

// Sisa pesanan pelanggan ikut dihitung di batas kredit, beranda, dan larangan hapus. Perubahan penting ikut tercatat.
{
  const b = await masuk('grosir'); const c = b.cabang[0].id;
  const orang = (await L.pelanggan(b.id)).data.isi; const kerja = (await L.kerjaan(c, 'pesanan')).data?.isi ?? [];
  for (const p of orang) cek(Number(p.sisa_pesanan) === kerja.filter((k) => !k.dibatalkan && k.pelanggan === p.nama).reduce((a, k) => a + Number(k.total) - Number(k.dibayar), 0), `sisa pesanan ${p.nama} ${p.sisa_pesanan}`);
  const p = orang.find((x) => Number(x.sisa_pesanan) > 0);
  cek(!!p && kode(await L.hapusPelanggan(b.id, p.id)) === 'masih_dipakai', 'pelanggan yang masih punya sisa pesanan terhapus');
  const angka = (await L.ringkasan(b.id, null, 'hari')).data.angka.find((x) => /belum bayar/i.test(x.label));
  cek(!angka || Number(angka.nilai) === orang.reduce((a, x) => a + Number(x.belum_bayar) + Number(x.sisa_pesanan), 0), `beranda beda dari daftar pelanggan: ${angka?.nilai}`);
  await L.aktifkanMfa('123456');
  const awal = (await L.aktivitas(b.id)).data.isi.length;
  const k = (await L.karyawan(b.id)).data.isi[0]; await L.hapusKaryawan(b.id, k.id); await L.aturHarga(b.id, { kelompok: b.kelompok_harga, sales: { cara: 'usaha', persen: 50 } });
  const catatan = (await L.aktivitas(b.id)).data.isi;
  cek(catatan.length === awal + 2 && catatan[1].teks.includes(k.nama), 'aktivitas penting tidak tercatat');
}

// Nomor seri cuma bisa dijual sekali, sampai notanya dikembalikan.
{
  const b = await masuk('warung'); const c = b.cabang[0].id; const x = (await isi(c)).find((y) => y.nama === 'Sabun cuci');
  await L.aturFitur(b.id, 'seri', true);
  const jual = (seri) => L.jual(c, { isi: [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: '1' }], cara_bayar: 'qris', diterima: '0', rincian: { seri } });
  const a = await jual('SN-1, SN-2');
  cek(a.ok, `jual pakai seri ${a.galat?.pesan}`);
  cek(kode(await jual('sn-2')) === 'seri_terjual' && kode(await jual('SN-3 SN-3')) === 'seri_terjual' && kode(await jual('SN-3')) === 'ok', 'nomor seri dobel');
  await L.kembalikan(c, a.data.id, { baris: null, layak: true, alasan: 'uji', cara: 'qris' });
  cek(kode(await jual('SN-2')) === 'ok', 'seri yang dikembalikan harus bisa dijual lagi');
}

// Kode di kemasan: nggak boleh dobel, dan formulir lama yang nggak ngirim kode nggak menghapusnya.
{
  const b = await masuk('warung'); const c = b.cabang[0].id;
  const kirim = (x, lebih) => L.ubahBarang(c, x.id, { jenis: x.jenis, nama: x.nama, satuan_dasar: x.satuan_dasar, harga: x.satuan[0].harga, stok: null, satuan_lain: x.satuan.slice(1).map(({ nama, faktor, harga }) => ({ nama, faktor, harga })), ...lebih });
  const mi = (await isi(c)).find((y) => y.nama === 'Mi goreng'); const beras = (await isi(c)).find((y) => y.nama === 'Beras'); const [awal, pak] = mi.satuan.map((s) => s.kode);
  const h = await kirim(mi, {});
  cek(!!awal && h.data?.satuan[0].kode === awal && h.data.satuan[1].kode === pak, 'kode lama hilang waktu barangnya diubah');
  cek(kode(await kirim(beras, { kode: awal })) !== 'ok' && kode(await kirim(beras, { kode: '999' })) === 'ok', 'kode dobel harus ditolak');
  cek((await isi(c)).find((y) => y.nama === 'Beras').satuan[0].kode === '999', 'kode baru nggak kesimpan');
}

// CSV.
const csv = bacaCsv('\uFEFFnama;harga;satuan\r\n"Beras; super";"Rp16.000";kg\r\n"Kata ""enak""";2,500;pcs\r\n\r\n');
cek(csv.length === 3 && csv[1][0] === 'Beras; super' && csv[2][0] === 'Kata "enak"', 'baca CSV');
for (const [a, z] of [['Rp16.000', '16000'], ['16,000', '16000'], ['16000', '16000'], ['16000.00', '16000'], ['1.250.000', '1250000'], ['Rp 5.500', '5500'], ['', '']]) cek(bacaUang(a) === z, `uang ${a} jadi ${bacaUang(a)}`);
for (const a of ['12,5', '-5000', '1.2.3', 'abc', '=1+1']) cek(!/^\d+$/.test(bacaUang(a)), `uang meragukan ${a} harus ditolak`);
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan lanjutan`);
process.exitCode = salah ? 1 : 0;
