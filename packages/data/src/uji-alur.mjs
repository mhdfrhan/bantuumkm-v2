// Uji alur usaha: tiap cara di tiap subkategori dijalankan dari awal sampai beres, lalu uang, stok, dan laporannya dicocokkan. Jalankan: node src/uji-alur.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { ALUR_NANTI, alurSub, cariAlur, jelasPaket, modulAlur, semuaAlur, tahapKerja, tetangga } = await import('./alur.ts');
const { alurModul, peta } = await import('./peta.ts');
let [salah, jumlah, wa] = [0, 0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const JAM = 3600000;
const nanti = (jam) => new Date(Date.now() + jam * JAM).toISOString();
const daftar = (sub, alur, cabang = 1) => { wa += 1; return L.daftar({ usaha: { nama_usaha: `Uji ${sub}`, subkategori: sub, modul_tambahan: [], kota: null, jumlah_cabang: cabang, jumlah_karyawan: 1, alur }, pengajuan: null, nama: 'Uji', nomor_wa: `08123457${String(wa).padStart(4, '0')}`, email: null, kata_sandi: 'kunci-uji-lokal', setuju_syarat: true }); };
/** Beli Paket kunjungan sebulan, sama seperti pemilik lewat layarnya. */
async function beliPaket(b) {
  const m = { kunci: 'service_plan', cabang: [], jumlah: 1, perpanjang: false };
  const t = await L.tawarTambahan(b, m);
  if (!t.ok) return t;
  const h = await L.mulaiBayar(b, { id_kirim: 'paket', tagih: t.data.total, untuk: { jenis: 'tambahan', ...m } });
  if (h.ok) contoh.kabarBayar(b, h.data.id, 'settlement');
  return h;
}
async function buat(sub, alur, cabang) {
  const paket = alur?.includes('J6');
  if (paket) cek(kode(await daftar(sub, alur, cabang)) === 'isian_salah', 'fitur tambahan kepilih waktu daftar');
  const h = await daftar(sub, paket ? alurSub(sub).slice(0, 1).map((a) => a.kunci) : alur, cabang);
  if (!h.ok) throw new Error(`${sub}: ${JSON.stringify(h.galat)}`);
  let b = h.data.bisnis[0];
  if (paket) {
    cek(kode(await L.aturAlur(b.id, null, alur)) === 'perlu_tambahan', `${sub}: dipilih sebelum dibeli`);
    const beli = await beliPaket(b.id);
    const g = await L.aturAlur(b.id, null, alur);
    if (!g.ok) throw new Error(`${sub}: ${JSON.stringify([beli.galat, g.galat])}`);
    b = g.data;
  }
  const c = b.cabang[0].id; await L.bukaShift(c, '100000');
  const x = await L.tambahBarang(c, { jenis: 'barang', nama: 'Barang uji', satuan_dasar: 'pcs', harga: '10000', stok: '10' });
  if (!x.ok) throw new Error(`${sub}: ${JSON.stringify(x.galat)}`);
  if (alur?.includes('S4'))
  if (alur?.includes('S4')) await L.tambahKaryawan(b.id, { nama: 'Pak Sopir', jabatan: 'Sopir', nomor_wa: '081299990000', peran: 'kasir', cabang_id: c });
  return { b, c, x: x.data, pola: b.pola, modul: (await L.modul(b.id, c)).data.map((m) => m.kunci) };
}
const stok = async (c, id) => Number((await L.barang(c, '')).data.isi.find((x) => x.id === id).stok);
const lapor = async (b, c) => (await L.laporan(b.id, c, 'hari')).data;
const tiket = async (c, modul, id) => (await L.kerjaan(c, modul)).data.isi.find((k) => k.id === id);
const pilih = (x, n = 2) => [{ barang_id: x.id, satuan_id: x.satuan[0].id, jumlah: String(n) }];
const ISIAN = { meja: '4', kirim: 'Jl. Uji 1', 'khas.alamat': 'Jl. Uji 1', 'khas.acara': 'Jl. Uji 1', 'khas.tujuan': 'Bandung', 'khas.rutin': 'Senin', 'khas.sales': 'Rudi', 'khas.area': 'Utara', 'khas.pesanan_app': 'APP-1', 'khas.jatah': '1', 'khas.sampai': new Date(Date.now() + 30 * 24 * JAM).toLocaleDateString('sv') };
const isianAlur = (a) => Object.fromEntries(Object.keys(a.wajib ?? {}).filter((m) => m !== 'petugas').map((m) => [m, ISIAN[m]]));
const kirimannya = (a, x, lebih = {}) => ({ alur: a.kunci, judul: '', pelanggan: 'Bu Uji', total: '', dibayar: '0', barang: pilih(x), mulai: nanti(-1), tenggat: nanti(30), petugas: 'Pak Sopir', ...lebih, rincian: { ...isianAlur(a), ...(a.langsung && { antrean: '1' }), ...(a.papan === 'pesanan' && a.pola === 'digital' && { tujuan: '081234567890' }), ...lebih.rincian } });

/** Jalan satu tahap demi satu tahap. Uang cuma diterima waktu sistemnya minta. */
async function jalankan(u, a, k) {
  const minta = [];
  for (let n = 0; n < 40; n += 1) {
    const { lanjut } = tetangga(u.pola, k);
    if (!lanjut) return { k, minta };
    let h = k.modul === 'sewa' && lanjut === 'Serah keluar' ? await L.serahkanSewa(u.c, k.id, { jaminan: '0', cara: 'tunai', kondisi: '', centang: [] })
      : k.modul === 'sewa' && lanjut === 'Dikembalikan' ? await L.terimaSewa(u.c, k.id, { denda: '0', alasan: '', cara: 'tunai', centang: [], rawat: false })
      : u.pola === 'wholesale' && lanjut === 'Kirim' ? await L.kirimBarang(u.c, k.id, k.barang.map((b) => b.jumlah))
      : await L.ubahTahap(u.c, k.id, lanjut);
    if (!h.ok && ['belum_lunas', 'belum_muka'].includes(h.galat.kode)) {
      minta.push(`${h.galat.kode} ${lanjut}`);
      if (minta.length > 4) return { k, minta, galat: h.galat };
      const sisa = Number(k.total) - Number(k.dibayar);
      h = await L.bayarKerjaan(u.c, k.id, String(h.galat.kode === 'belum_muka' ? sisa / 2 : sisa), 'tunai');
    }
    if (!h.ok) return { k, minta, galat: { ...h.galat, tahap: lanjut } };
    k = await tiket(u.c, k.modul, k.id) ?? h.data;
  }
  return { k, minta, galat: { kode: 'mutar' } };
}

// Tabelnya sendiri.
const semuaSub = peta.kategori.flatMap((x) => x.subkategori);
for (const s of semuaSub) {
  const d = alurSub(s.kunci);
  cek(d.length > 0 && d.every((a) => a.pola === s.pola && !ALUR_NANTI.includes(a.kunci)), `${s.kunci}: alurnya kosong atau bukan kategorinya`);
}
for (const a of semuaAlur) {
  cek(!/\*.*\*/.test(a.urutan.join('')) || a.urutan.length > 3, `${a.kunci}: urutan`);
  if (!a.papan) continue;
  const semua = alurModul(a.pola, a.papan);
  cek(!!semua && [a.lunas, a.muka, a.harga, a.setuju, ...(a.lewati ?? [])].every((t) => !t || semua.includes(t)), `${a.kunci}: ada tahap yang nggak dikenal`);
  const pakai = tahapKerja(a.pola, { modul: a.papan, alur: a.kunci, rincian: {} });
  cek(pakai[0] === semua[0] && pakai.at(-1) === semua.at(-1) && [a.lunas, a.muka, a.harga, a.setuju].every((t) => !t || pakai.includes(t)), `${a.kunci}: awal, akhir, atau syarat uangnya kelewat`);
}

// Tiap cara di tiap subkategori: dua barang seharga 10.000, jadi hasil akhirnya harus sama persis.
for (const s of semuaSub) for (const a of alurSub(s.kunci)) {
  const nama = `${s.kunci} ${a.kunci}`;
  const u = await buat(s.kunci, [a.kunci]);
  cek(u.b.alur?.join() === a.kunci && modulAlur([a]).every((m) => u.modul.includes(m)), `${nama}: fiturnya belum nyala`);
  const sewa = a.papan === 'sewa';
  if (a.kunci === 'P1') {
    const h = await L.tambahKerjaan(u.c, 'produksi', { judul: '', pelanggan: '', total: '0', dibayar: '0', barang: pilih(u.x), rincian: {} });
    const r = h.ok ? await jalankan(u, a, h.data) : { galat: h.galat };
    cek(!r.galat && await stok(u.c, u.x.id) === 12 && (await lapor(u.b, u.c)).jual === '0', `${nama}: ${JSON.stringify(r.galat)}`);
    continue;
  }
  if (a.papan === null || a.lunas === 'Siapkan') {
    if (a.wajib) cek(kode(await L.jual(u.c, { isi: pilih(u.x), cara_bayar: 'tunai', diterima: '20000' })) === 'isian_salah', `${nama}: tanpa isian wajib lolos`);
    if (a.pola === 'fnb') { cek(kode(await L.pesan(u.c, { isi: pilih(u.x), rincian: isianAlur(a) })) === 'belum_lunas', `${nama}: dibikin sebelum dibayar`); cek(await stok(u.c, u.x.id) === 10, `${nama}: stok ikut keluar`); }
    const h = await L.jual(u.c, { isi: pilih(u.x), cara_bayar: 'tunai', diterima: '20000', rincian: isianAlur(a) });
    const dapur = a.papan ? (await L.kerjaan(u.c, 'dapur')).data.isi : [];
    cek(h.ok && (!a.papan || (dapur.length === 1 && dapur[0].status_bayar === 'lunas' && dapur[0].alur === a.kunci)), `${nama}: ${kode(h)}, tiket ${dapur.length}`);
    if (dapur[0]) { const r = await jalankan(u, a, dapur[0]); cek(!r.galat && !r.minta.length, `${nama}: ${JSON.stringify(r.galat)} ${r.minta}`); }
  } else if (a.papan === 'dapur') {
    const h = await L.pesan(u.c, { isi: pilih(u.x), rincian: { ...isianAlur(a), ...(a.modul?.includes('meja') && { meja: '4' }) } });
    cek(h.ok && h.data.alur === a.kunci, `${nama}: ${kode(h)}`);
    if (h.ok) { const r = await jalankan(u, a, h.data); cek(!r.galat && r.minta.length === 1, `${nama}: ${JSON.stringify(r.galat)} ${r.minta}`); }
  } else {
    let lebih = {};
    if (a.kelas) { const k = await L.simpanKelas(u.c, null, { nama: 'Kelas uji', kapasitas: 5, pengajar: null, hari: [0, 1, 2, 3, 4, 5, 6], mulai: '08:00', selesai: '09:00' }); lebih = { kelas_id: k.data.id, rincian: { jatah: '1' } }; }
    if (a.wajib) cek(kode(await L.tambahKerjaan(u.c, a.papan, kirimannya(a, u.x, { ...lebih, petugas: null, rincian: Object.fromEntries(Object.keys(a.wajib).map((m) => [m, ''])) }))) === 'isian_salah', `${nama}: tanpa isian wajib lolos`);
    if (a.kapan) cek(kode(await L.tambahKerjaan(u.c, a.papan, kirimannya(a, u.x, { [a.kapan.kolom]: null }))) === 'isian_salah', `${nama}: tanpa tanggal lolos`);
    const h = await L.tambahKerjaan(u.c, a.papan, kirimannya(a, u.x, lebih));
    cek(h.ok && h.data.alur === a.kunci, `${nama}: catat ${JSON.stringify(h.galat)} ${h.data?.alur}`);
    if (!h.ok) continue;
    /* Lompat langsung ke ujung tanpa bayar nggak boleh lewat, dan nggak boleh ada yang berubah. */
    const ujung = tahapKerja(u.pola, h.data).at(-1);
    if (a.lunas || a.muka || ['work', 'wholesale', 'digital'].includes(a.pola)) cek(!(await L.majukan(u.c, h.data.id, ujung)).ok && await stok(u.c, u.x.id) === 10 && (await tiket(u.c, a.papan, h.data.id)).tahap === h.data.tahap, `${nama}: lompat tanpa bayar lolos`);
    const r = a.kelas || a.paket ? await (async () => { await L.bayarKerjaan(u.c, h.data.id, '20000', 'tunai'); await L.majukan(u.c, h.data.id, 'Konfirmasi'); const x = await L.absen(u.c, h.data.id, new Date().toLocaleDateString('sv'), false); return { k: await tiket(u.c, 'jadwal', h.data.id), minta: [], galat: x.ok ? undefined : x.galat }; })() : await jalankan(u, a, h.data);
    cek(!r.galat, `${nama}: berhenti ${JSON.stringify(r.galat)}`);
    if (a.muka) cek(r.minta[0] === `belum_muka ${a.muka}`, `${nama}: uang muka nggak diminta, ${r.minta}`);
    /* Sewa diserahin dan dipakai itu satu langkah. */
    else if (a.lunas && !a.kelas && !a.paket) cek(r.minta[0] === `belum_lunas ${sewa ? 'Serah keluar' : a.lunas}`, `${nama}: lunas nggak diminta di waktunya, ${r.minta}`);
    /* Yang boleh dibayar belakangan: sisanya harus tetap ketagih, lalu bisa dilunasi. */
    const kurang = Number(r.k.total) - Number(r.k.dibayar);
    if (kurang) {
      cek(!a.lunas && (await lapor(u.b, u.c)).uang_masuk === String(20000 - kurang), `${nama}: beres dengan sisa ${kurang}`);
      const b = await L.bayarKerjaan(u.c, r.k.id, String(kurang), 'tunai');
      cek(b.ok && !(await L.bayarKerjaan(u.c, r.k.id, '1000', 'tunai')).ok, `${nama}: pelunasan ${kode(b)}`);
      r.k = await tiket(u.c, a.papan, r.k.id);
    }
    cek(r.k.status_bayar === 'lunas' && !(a.lewati ?? []).some((t) => r.k.jejak?.[t]), `${nama}: ${r.k.status_bayar}, ${Object.keys(r.k.jejak ?? {})}`);
  }
  const l = await lapor(u.b, u.c);
  const sisa = await stok(u.c, u.x.id);
  cek(sisa === (sewa || !u.modul.includes('stok') ? 10 : 8), `${nama}: stok ${sisa}`);
  cek(l.jual === '20000' && l.uang_masuk === '20000', `${nama}: jual ${l.jual}, masuk ${l.uang_masuk}`);
  const laci = (await L.shift(u.c)).data;
  cek(Number(laci.seharusnya) === 120000, `${nama}: laci ${JSON.stringify(laci).slice(0, 200)}`);
}

// Pendaftaran: pilihan ngawur ditolak, dan yang nggak milih tetap jalan seperti dulu.
cek(kode(await daftar('kafe', ['M1', 'K1'])) === 'isian_salah' && kode(await daftar('kafe', ['P3'])) === 'isian_salah', 'cara usaha lain ikut kepilih');
{
  const u = await buat('restoran', undefined);
  const h = await L.pesan(u.c, { isi: pilih(u.x), rincian: { meja: '4' } });
  cek(!u.b.alur && h.ok && !h.data.alur && kode(await L.jual(u.c, { isi: pilih(u.x), cara_bayar: 'tunai', diterima: '20000' })) === 'ok', 'usaha lama berubah');
}

// Ganti cara di tengah jalan: yang lagi jalan tetap beres pakai cara lamanya, yang baru ikut cara baru.
{
  const u = await buat('kafe', ['M3']);
  const lama = (await L.pesan(u.c, { isi: pilih(u.x, 1), rincian: { meja: '4' } })).data;
  cek(kode(await L.aturAlur(u.b.id, null, [])) === 'isian_salah' && kode(await L.aturAlur(u.b.id, null, ['K1'])) === 'isian_salah' && kode(await L.aturAlur(u.b.id, 'cabang-orang', ['M1'])) !== 'ok', 'ganti cara yang ngawur diterima');
  const g = await L.aturAlur(u.b.id, null, ['M2']);
  cek(g.ok && g.data.alur.join() === 'M2' && (await tiket(u.c, 'dapur', lama.id)).alur === 'M3', 'pesanan lama ikut berubah');
  cek(kode(await L.pesan(u.c, { isi: pilih(u.x, 1), rincian: {} })) === 'belum_lunas' && kode(await L.pesan(u.c, { alur: 'M3', isi: pilih(u.x, 1), rincian: {} })) !== 'ok', 'cara yang udah nggak dipakai masih bisa dipilih');
  const r = await jalankan(u, cariAlur('M3'), await tiket(u.c, 'dapur', lama.id));
  cek(!r.galat && r.minta.join() === 'belum_lunas Tutup pesanan' && (await lapor(u.b, u.c)).uang_masuk === '10000', `pesanan lama macet ${JSON.stringify(r.galat)} ${r.minta}`);
  for (const peran of ['kasir', 'manajer', 'pelaksana']) { contoh.gantiPeran(peran); cek(!(await L.aturAlur(u.b.id, null, ['M1'])).ok, `${peran} bisa ganti cara usaha`); }
  contoh.gantiPeran('pemilik');
}

// Fitur yang dibutuhin satu cara nggak bisa dimatiin selama caranya dipakai atau masih ada kerjaannya.
{
  const u = await buat('kafe', ['M3']);
  await L.pesan(u.c, { isi: pilih(u.x, 1), rincian: { meja: '4' } });
  cek(!(await L.aturFitur(u.b.id, 'meja', false)).ok, 'fitur meja bisa dimatiin padahal dipakai');
}

// Tiap cabang boleh beda, dan cabang lain nggak ikut berubah.
{
  const u = await buat('kafe', ['M1'], 2);
  const lain = u.b.cabang[1].id;
  const x2 = (await L.barang(lain, '')).data.isi[0];
  await L.bukaShift(lain, '0');
  await L.aturAlur(u.b.id, lain, ['M3']);
  cek(kode(await L.pesan(u.c, { isi: pilih(u.x, 1), rincian: { meja: '1' } })) === 'belum_lunas', 'cabang utama ikut berubah');
  if (x2) { await L.ubahStok(lain, x2.id, '5', 'isi awal'); const h = await L.pesan(lain, { isi: pilih(x2, 1), rincian: { meja: '1' } }); cek(h.ok && h.data.alur === 'M3', `cabang kedua ${kode(h)}`); }
  const balik = await L.aturAlur(u.b.id, lain, null);
  cek(balik.ok && !balik.data.alur_cabang?.[lain], 'cabang nggak bisa balik ikut bawaan');
}

// Uang: harga naik sesudah lunas tetap ditagih, pelanggan wajib setuju dulu, dan batal nggak ninggalin uang nyangkut.
{
  const u = await buat('laundry', ['K2']);
  const k = (await L.tambahKerjaan(u.c, 'pekerjaan', { ...kirimannya(cariAlur('K2'), u.x), barang: [], judul: 'Cuci karpet', total: '20000', dibayar: '20000', cara_bayar: 'tunai' })).data;
  cek(kode(await L.majukan(u.c, k.id, 'Kerjakan')) === 'ok', 'yang udah lunas ketahan');
  const naik = await L.ubahKerjaan(u.c, k.id, { ...kirimannya(cariAlur('K2'), u.x), barang: [], judul: 'Cuci karpet', total: '30000' });
  cek(!naik.ok || kode(await L.majukan(u.c, k.id, 'Serahkan')) === 'belum_lunas', 'harga naik tapi lolos tanpa bayar kurangnya');
  const batal = await L.batalkanKerjaan(u.c, k.id, { alasan: 'uji', uang_kembali: 'tunai', terpakai: [] });
  const l = await lapor(u.b, u.c);
  cek(batal.ok && l.jual === '0' && (await L.shift(u.c)).data.seharusnya === '100000', `batal: ${kode(batal)} jual ${l.jual}`);
}
{
  const u = await buat('tailor', ['K5']);
  const k = (await L.tambahKerjaan(u.c, 'pekerjaan', kirimannya(cariAlur('K5'), u.x, { dibayar: '20000', cara_bayar: 'tunai' }))).data;
  cek(kode(await L.majukan(u.c, k.id, 'Serahkan')) === 'belum_disetujui', 'lompat tanpa pelanggan setuju');
  const kosong = (await L.tambahKerjaan(u.c, 'pekerjaan', { ...kirimannya(cariAlur('K5'), u.x), barang: [], judul: 'Kebaya', total: '0' })).data;
  cek(kode(await L.majukan(u.c, kosong.id, 'Konfirmasi')) === 'belum_harga', 'harga kosong bisa disetujui');
}

for (const [t, n, isi] of [[35000, '3', 'Rp35000 ini buat 3 kali datang, jadi sekali datang Rp11666.'], [35000, '', 'semua kedatangan'], [0, '3', 'semua kedatangan'], [35000, 'x', 'semua kedatangan']]) cek(jelasPaket(t, n, (x) => `Rp${x}`).includes(isi), `penjelasan paket ${t} ${n}`);
// Paket beberapa kali datang: lunas dulu, sekali datang sekali kepotong, dan yang lama tetap dilayani walau fiturnya berhenti.
{
  const u = await buat('salon', ['J2', 'J6']);
  const a = cariAlur('J6');
  const hari = (n) => new Date(Date.now() + n * 24 * JAM).toLocaleDateString('sv');
  const isi = (lebih = {}, rincian = {}) => kirimannya(a, u.x, { mulai: null, tenggat: null, petugas: null, ...lebih, rincian: { 'khas.jatah': '3', ...rincian } });
  for (const r of [{ 'khas.jatah': '0' }, { 'khas.jatah': '-3' }, { 'khas.jatah': '1000' }, { 'khas.sampai': hari(-1) }, { 'khas.sampai': 'besok' }]) cek(kode(await L.tambahKerjaan(u.c, 'jadwal', isi({}, r))) === 'isian_salah', `paket ngawur lolos ${JSON.stringify(r)}`);
  const k = (await L.tambahKerjaan(u.c, 'jadwal', isi())).data;
  cek(k?.alur === 'J6' && k.mulai === null, 'paket tanpa janji ditolak');
  cek(kode(await L.absen(u.c, k.id, hari(0))) === 'belum_lunas' && !(await tiket(u.c, 'jadwal', k.id)).hadir?.length, 'kepakai sebelum lunas');
  await L.bayarKerjaan(u.c, k.id, '20000', 'tunai');
  cek((await lapor(u.b, u.c)).jual === '0', 'paket yang belum habis udah dihitung kejual');
  const janji = await L.ubahKerjaan(u.c, k.id, isi({ mulai: nanti(24), tenggat: nanti(25) }));
  cek(janji.ok && janji.data.total === '20000', `pasang janji ${kode(janji)}`);
  contoh.gantiPeran('kasir');
  cek(kode(await L.ubahKerjaan(u.c, k.id, isi({}, { 'khas.jatah': '9' }))) === 'isian_salah', 'kasir bisa nambah jatah');
  contoh.gantiPeran('pemilik');
  const satu = await L.absen(u.c, k.id, hari(0));
  cek(satu.ok && satu.data.mulai === null && satu.data.hadir.length === 1, `datang pertama ${kode(satu)}`);
  cek(kode(await L.absen(u.c, k.id, hari(0))) === 'sudah_absen' && kode(await L.absen(u.c, k.id, hari(1))) !== 'ok', 'datang kehitung dua kali');
  cek(kode(await L.majukan(u.c, k.id, 'Selesai')) === 'masih_jalan', 'ditutup selagi jatahnya masih ada');
  const milik = (await L.tambahanUsaha(u.b.id)).data.punya.find((p) => p.kunci === 'service_plan');
  const asli = Date.now; Date.now = () => asli() + 40 * 24 * JAM;
  cek(kode(await L.tambahKerjaan(u.c, 'jadwal', isi({}, { 'khas.sampai': hari(30) }))) !== 'ok' && milik.sampai < new Date(Date.now()).toISOString(), 'paket baru kejual padahal fiturnya berhenti');
  Date.now = asli;
  await L.absen(u.c, k.id, hari(-1)); const habis = await L.absen(u.c, k.id, hari(-2));
  cek(habis.data?.tahap === 'Selesai' && kode(await L.absen(u.c, k.id, hari(-3))) === 'jatah_habis', `habis ${kode(habis)} ${habis.data?.tahap}`);
  cek((await lapor(u.b, u.c)).jual === '20000', 'paket yang habis nggak kehitung');
}

// Pesan dulu baru dibikin: rencananya nggak pernah dobel, dan yang dibatalin boleh dibikin lagi.
{
  const u = await buat('garment', ['P2']);
  const k = (await L.tambahKerjaan(u.c, 'pesanan', kirimannya(cariAlur('P2'), u.x))).data;
  cek(kode(await L.rencanakan(u.c, k.id)) === 'belum_muka', 'dibikin sebelum uang muka');
  await L.bayarKerjaan(u.c, k.id, '5000', 'tunai');
  const dua = await Promise.all([L.rencanakan(u.c, k.id), L.rencanakan(u.c, k.id)]);
  const rencana = async () => (await L.kerjaan(u.c, 'produksi')).data.isi.filter((x) => !x.dibatalkan);
  cek(dua.filter((h) => h.ok).length === 1 && (await rencana()).length === 1 && (await tiket(u.c, 'pesanan', k.id)).rencana?.join() === '0', `rencana dobel ${dua.map(kode)}`);
  cek(kode(await L.ubahKerjaan(u.c, k.id, { ...kirimannya(cariAlur('P2'), u.x), barang: pilih(u.x, 5) })) === 'sudah_lewat', 'isi pesanan diganti padahal udah direncanain');
  await L.batalkanKerjaan(u.c, (await rencana())[0].id, { alasan: 'uji', uang_kembali: null, terpakai: false });
  cek((await L.rencanakan(u.c, k.id)).ok && (await rencana()).length === 1, 'yang dibatalin nggak bisa dibikin lagi');
}

// Sopir yang sama nggak bisa jalan dua kali di waktu yang sama.
{
  const u = await buat('vehicle', ['S4', 'S1']);
  const a = cariAlur('S4');
  const satu = await L.tambahKerjaan(u.c, 'sewa', { ...kirimannya(a, u.x), barang: pilih(u.x, 1), mulai: nanti(5), tenggat: nanti(20) });
  const dua = await L.tambahKerjaan(u.c, 'sewa', { ...kirimannya(a, u.x), barang: pilih(u.x, 1), mulai: nanti(10), tenggat: nanti(30) });
  cek(satu.ok && kode(dua) !== 'ok', `sopir dobel ${kode(satu)} ${kode(dua)}`);
  cek(kode(await L.serahkanSewa(u.c, satu.data.id, { jaminan: '50000', cara: 'tunai', kondisi: '', centang: [] })) !== 'ok', 'sewa pakai sopir jalan tanpa uang muka');
}

console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan alur usaha`);
process.exitCode = salah ? 1 : 0;
