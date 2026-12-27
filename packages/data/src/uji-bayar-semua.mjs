// Simulasi semua jenis pembayaran BantuUMKM sampai masuk hitungan untung di admin. Halaman bayarnya dibuka beneran di sandbox penyedianya,
// kabar lunasnya dikirim cmd/pay pakai kunci percobaan, karena penyedianya nggak bisa menghubungi laptop tanpa alamat umum. Tidak ada uang sungguhan.
// LEWAT=midtrans memindah pilihannya dari admin dulu, lalu semuanya dibayar lewat sandbox Midtrans.
// LEWAT=fake memakai penyedia tiruan tanpa kunci apa pun: alurnya sama, cuma QRIS dan ongkosnya yang nggak ada.
// Jalankan: ALAMAT_ADMIN=http://127.0.0.1:8081 ALAMAT_UJI=http://127.0.0.1:8080 PERINTAH_BAYAR=./pay UNDANGAN=<kode dari admin buat> node src/uji-bayar-semua.mjs
import './uji-muat.mjs';
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
const { ALAMAT_ADMIN, ALAMAT_UJI, ASAL_ADMIN = 'http://localhost:3002', ASAL_UJI = 'http://localhost:3001', UNDANGAN, PERINTAH_BAYAR, LEWAT = 'sumopod' } = process.env;
if (!ALAMAT_ADMIN || !ALAMAT_UJI || !UNDANGAN || !PERINTAH_BAYAR) { console.log('Dilewati: isi ALAMAT_ADMIN, ALAMAT_UJI, PERINTAH_BAYAR, dan UNDANGAN'); process.exit(0); }
for (const a of [ALAMAT_ADMIN, ALAMAT_UJI]) if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(a)) { console.log('Cuma boleh ke server di laptop sendiri'); process.exit(1); }
const { buatLayananAdminServer } = await import('./layanan-admin-server.ts');
const { buatLayananServer } = await import('./layanan-server.ts');
const { idBaru } = await import('./hitung.ts'); const { buatQr } = await import('./qr.ts');
const asli = globalThis.fetch;
const orang = (Origin) => { const jar = new Map(); return async (url, o) => { const r = await asli(url, { ...o, headers: { ...o.headers, Origin, Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }); for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar.set(k, v.join('=')); } return r; }; };
const pakai = (f, isi) => new Proxy(isi, { get: (t, k) => (typeof t[k] === 'function' ? async (...x) => { globalThis.fetch = f; return t[k](...x); } : t[k]) });
let [n, gagal] = [0, 0];
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a?.slice(0, 400)} seharusnya ${b?.slice(0, 300)}`); } };
const isi = (nama, h) => { n += 1; if (!h.ok) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(h.galat)}`); throw new Error(nama); } return h.data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const HURUF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const pembuat = () => { let jam = 0; return async (kunci) => {
  while (Math.floor(Date.now() / 30000) + 1 <= jam) await new Promise((r) => setTimeout(r, 500));
  jam = Math.max(Math.floor(Date.now() / 30000), jam + 1);
  const bit = [...kunci.replace(/[\s=]/g, '')].map((c) => HURUF.indexOf(c).toString(2).padStart(5, '0')).join('');
  const h = createHmac('sha1', Buffer.from(bit.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(Buffer.from(jam.toString(16).padStart(16, '0'), 'hex')).digest();
  const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}; };
const kodeTim = pembuat();
const besok = new Date(Date.now() + 5 * 86400000).toLocaleDateString('sv');
const [NAMA, SITUS] = { sumopod: ['SumoPod', 'pay-sandbox.sumopod.com'], midtrans: ['Midtrans', 'api.sandbox.midtrans.com'], fake: ['Simulasi', ''] }[LEWAT];
const TIRUAN = LEWAT === 'fake';
/** Rumus biayanya dihitung sendiri di sini, supaya nggak ikut salah kalau servernya salah. Pelanggan bayar pas, kita yang kepotong. */
const biayaSeharusnya = (total) => TIRUAN ? 0 : Math.ceil(total * 7 / 1000) + (LEWAT === 'sumopod' ? 300 : 0);
/** Isi kolom 54 di kode QRIS: nominal yang bakal muncul di aplikasi bank pelanggan. */
const nominalQris = (k) => { for (let i = 0; i + 4 <= k.length;) { const n = Number(k.slice(i + 2, i + 4)); if (k.slice(i, i + 2) === '54') return Number(k.slice(i + 4, i + 4 + n)); i += 4 + n; } return null; };

const A = pakai(orang(ASAL_ADMIN), buatLayananAdminServer(ALAMAT_ADMIN));
const und = isi('undangan', await A.bukaUndangan(UNDANGAN)); const akun = isi('akun', await A.siapkanAkun(UNDANGAN, 'lampu taman di sudut kota', await kodeTim(und.kunci)));
isi('masuk', await A.masuk(und.email, 'lampu taman di sudut kota')); isi('kode', await A.kodeMasuk(akun.cadangan[0]));
const tim = async (nama, f) => { let h = await f(); if (kode(h) === 'perlu_kode') { isi('kode baru', await A.kodeBaru(await kodeTim(und.kunci))); h = await f(); } return isi(nama, h); };
if (!TIRUAN) await tim('pindah penyedia', () => A.simpan('sistem', 'bayar_lewat', { nilai: LEWAT })); cek('yang dipakai', isi('cara bayar', await A.caraBayar()).filter((x) => x.dipakai).map((x) => [x.id, x.terpasang, x.uji]), [[LEWAT, true, true]]);
await new Promise((r) => setTimeout(r, 10500)); // Server pelanggan membaca ulang pengaturan tiap sepuluh detik.
const L = pakai(orang(ASAL_UJI), buatLayananServer(ALAMAT_UJI));
const wa = '0815' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
const b = isi('daftar', await L.daftar({ nama: 'Pemilik Uji', nomor_wa: wa, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true, usaha: { nama_usaha: `Warung Bayar ${wa.slice(-4)}`, subkategori: 'kafe', jumlah_cabang: 1, modul_tambahan: [] } })).bisnis[0];
const usaha = (await A.daftarUsaha()).data.find((x) => x.profil.nama === b.nama).profil;
const awal = isi('untung awal', await A.untung(1));

const kabar = (p, status = 'settlement') => execFileSync(PERINTAH_BAYAR, [p.nomor, status], { encoding: 'utf8' }).trim();
const semua = []; let masuk = 0; let biaya = 0;
/** Alur yang dilihat pelanggan: rinciannya dulu, baru QRIS-nya, baru lunas. */
async function bayar(nama, untuk, tawar) {
  const t = isi(`tawar ${nama}`, await tawar());
  cek(`${nama}: nggak ada tambahan biaya`, [t.bisa_bayar, Number(t.biaya)], [true, 0]);
  let p = isi(`tagihan ${nama}`, await L.mulaiBayar(b.id, { untuk, id_kirim: idBaru(), tagih: t.total }));
  if (!TIRUAN) {
  if (!p.kode_bayar) p = isi(`halaman ${nama}`, await L.bukaBayar(b.id, p.id));
  cek(`${nama}: QRIS dari ${NAMA}`, [p.status, p.total, p.biaya, !!p.kode_bayar, new URL(p.alamat_bayar).hostname], ['menunggu', t.total, t.biaya, true, SITUS]);
  cek(`${nama}: QRIS-nya bisa digambar`, !!buatQr(p.kode_bayar));
  if (LEWAT === 'midtrans') cek(`${nama}: nominal di QRIS-nya`, nominalQris(p.kode_bayar), Number(t.total));
  }
  cek(`${nama}: kabar diterima`, kabar(p).includes('204')); kabar(p);
  const lunas = isi(`cek ${nama}`, await L.cekBayar(b.id, p.id)); cek(`${nama}: lunas`, lunas.status, 'lunas');
  masuk += Number(t.total); biaya += biayaSeharusnya(Number(t.total)); semua.push([nama, Number(t.total), biayaSeharusnya(Number(t.total))]);
  return lunas;
}
const paket = (paket, lama, sekarang = false) => ({ paket, lama, sekarang });
const belanja = (m) => bayar(`paket ${m.paket} ${m.lama} bulan${m.sekarang ? ', naik sekarang' : ''}`, { jenis: 'paket', ...m }, () => L.tawarPaket(b.id, m));
const tambah = (kunci, o = {}) => { const m = { kunci, cabang: [], jumlah: 1, perpanjang: false, punya: null, ...o }; return bayar(`tambahan ${kunci}${m.punya ? ', diperpanjang' : ''}`, { jenis: 'tambahan', ...m }, () => L.tawarTambahan(b.id, m)); };

/* Sewa paket */
await belanja(paket('Mulai', 1)); await belanja(paket('Mulai', 6)); await belanja(paket('Tumbuh', 12, true));
/* Fitur tambahan yang udah jadi. Yang belum jadi nggak bisa dibuka, walau dari admin. Yang per cabang dan kredit diuji di apps/api/internal/integration. */
cek('fitur belum jadi nggak bisa dijual', kode(await A.simpan('tambahan', 'kds', { rilis: 'umum', dijual: true }, { alasan: 'Simulasi bayar' })), 'isian_salah');
await tambah('brand_receipt'); await tambah('staff5', { jumlah: 2 }); await tambah('setup'); await tambah('migration'); await tambah('outlet1');
const rutin = isi('punya', await L.tambahanUsaha(b.id)).punya.find((x) => x.kunci === 'outlet1'); await tambah('outlet1', { punya: rutin.id });
/* Alat kasir. Ongkirnya titipan */
const alatAsal = Object.fromEntries((await A.semua('perangkat')).data.map((x) => [x.id, x]));
for (const [id, harga] of [['printer58', '350000'], ['kertas58', '6000']]) await tim(`harga ${id}`, () => A.simpan('perangkat', id, { harga, stok: 9000, dijual: true }));
const pesan = isi('pesan alat', await L.pesanAlat(b.id, { set: {}, barang: { printer58: 1, kertas58: 10 }, alamat: 'Jalan Mawar 10, Makassar', catatan: '', id_kirim: idBaru() }));
cek('belum ada harga belum bisa dibayar', kode(await L.tawarAlat(b.id, pesan.id)) !== 'ok');
await tim('hargai', () => A.hargaiPesanan(pesan.id, { ongkir: '45000', jatuh_tempo: besok, perkiraan: besok }));
await bayar('alat kasir', { jenis: 'alat', pesanan: pesan.id }, () => L.tawarAlat(b.id, pesan.id));
for (const id of ['printer58', 'kertas58']) await tim(`balikin ${id}`, () => A.simpan('perangkat', id, { harga: alatAsal[id].harga, stok: alatAsal[id].stok, dijual: alatAsal[id].dijual }));
/* Tagihan lain dari tim, dibayar pelanggan sendiri */
async function lain(nama, jumlah) { const t = await tim(nama, () => A.terbitkan({ usaha_id: usaha.id, jatuh_tempo: besok, promo: '', jenis: 'lain', nama, jumlah })); return isi('cek', await L.cekBayar(b.id, t.id)); }
const kabel = await lain('Pasang kabel jaringan', '125000'); cek('tagihan tim tanpa tambahan', Number(kabel.biaya), 0);
const pk = isi('buka', await L.bukaBayar(b.id, kabel.id)); cek('QRIS tagihan tim', !!pk.kode_bayar, !TIRUAN); kabar(pk); cek('tagihan tim lunas', isi('cek', await L.cekBayar(b.id, kabel.id)).status, 'lunas'); masuk += 125000; biaya += biayaSeharusnya(125000); semua.push(['tagihan lain', 125000, biayaSeharusnya(125000)]);
/* Lewat batas QRIS sepuluh juta */
if (!TIRUAN) { const mahal = await lain('Borongan besar', '12000000'); cek('lewat batas QRIS dibilang dari awal', mahal.bisa_bayar, false); cek('nggak dibukain QRIS', kode(await L.bukaBayar(b.id, mahal.id)) !== 'ok'); await tim('batalin', () => A.batalkanTagihan(mahal.id, 'Simulasi')); }
/* Paket Khusus */
const tiket = isi('minta khusus', await L.kirimBantuan(b.id, { kelompok: 'Modul khusus', judul: 'Titip jual', isi: 'Barang titipan orang, dibagi hasil tiap minggu.' }));
await tim('isi tawaran', () => A.simpan('khusus', tiket.id, { sewa: '320000', isi: ['Bagi hasil titipan'], cabang: 2, karyawan: 20, alur: 'Barang dititip, dijual, dibagi hasilnya.', tidak_termasuk: ['Alat kasir'], tanggal_jadi: besok })); await tim('tawarin', () => A.majukanKhusus(tiket.id, 'ditawarkan'));
cek('belum setuju belum bisa dibayar', kode(await L.tawarKhusus(b.id, tiket.id)) !== 'ok'); isi('setuju', await L.jawabKhusus(b.id, tiket.id, true)); cek('uangnya dititip dulu', isi('tawaran', await L.tawarKhusus(b.id, tiket.id)).titipan, true);
await bayar('paket Khusus', { jenis: 'khusus', tiket: tiket.id }, () => L.tawarKhusus(b.id, tiket.id));
await tim('kerjain', () => A.kerjakanKhusus(tiket.id, { jadi: [0], kabar: 'Udah jadi', tanggal_jadi: besok })); await tim('minta dicoba', () => A.majukanKhusus(tiket.id, 'dicoba'));
cek('jalan sesudah dibilang pas', isi('pas', await L.langkahKhusus(b.id, tiket.id, { apa: 'pas' })).tawaran.status, 'jalan');

/* Yang nggak mulus */
const susah = await lain('Uji gagal', '50000'); let h1 = isi('halaman', await L.bukaBayar(b.id, susah.id));
/* Penyedia tiruan cuma punya satu nomor per tagihan, jadi QRIS pengganti nggak bisa diuji di sana. */
if (!TIRUAN) { kabar(h1, 'deny'); cek('gagal bayar, tagihannya masih bisa dibayar', isi('cek', await L.cekBayar(b.id, susah.id)).status, 'menunggu');
const h2 = isi('halaman baru', await L.bukaBayar(b.id, susah.id)); cek('QRIS-nya baru', [!!h2.kode_bayar, h2.kode_bayar !== h1.kode_bayar], [true, true]);
kabar(h2, 'expire'); } h1 = isi('lewat waktu, buka lagi', await L.bukaBayar(b.id, susah.id)); isi('dibatalin pelanggan', await L.batalBayar(b.id, susah.id)); kabar(h1);
const dicek = (await A.semua('tagihan')).data.find((x) => x.id === susah.id); cek('kebayar sesudah batal nggak hilang', [!!dicek.ditahan || dicek.status], [true]);
const palsu = await asli(`${ALAMAT_UJI}/v1/webhooks/payments/${LEWAT}`, { method: 'POST', headers: { 'content-type': 'application/json', 'svix-id': 'msg_1', 'svix-timestamp': '1', 'svix-signature': 'v1,cGFsc3U=' }, body: JSON.stringify({ event_type: 'payment.completed', data: { order_id: 'x', amount: 1, status: 'completed' } }) }); cek('kabar palsu ditolak', palsu.status, 403);
/* Yang ketahan dibalikin, jadi nggak nyangkut di hitungan */
const tahan = await tim('balikin yang ketahan', () => A.batalkanTagihan(susah.id, 'Kebayar sesudah batal', true)); cek('uangnya belum dibilang terkirim', tahan.balik.status, 'proses');
const ajuan = (await A.daftarUangBalik()).data.find((x) => x.tagihan_id === susah.id); cek('masuk antrean uang balik', [ajuan?.status, ajuan?.oleh_tim], ['disetujui', true]);
cek('rekening kosong nggak bisa dikirimi', kode(await A.kirimUangBalik(tahan.balik.id, 'Transfer BCA', 'TRF-0')) !== 'ok'); isi('isi rekening', await L.aturRekening(b.id, { bank: 'BCA', nomor: '1234567890', pemilik: 'Pemilik Uji', kata_sandi: 'kebun jeruk di belakang' }));
cek('nomornya harus dibuka dulu', kode(await A.kirimUangBalik(tahan.balik.id, 'Transfer BCA', 'TRF-0')), 'dilarang'); cek('jumlah yang harus dikirim', (await tim('buka rekening', () => A.bukaRekening(ajuan.id))).jumlah, '50000');
const kirim = await tim('kirim uang balik', () => A.kirimUangBalik(tahan.balik.id, 'Transfer BCA', 'TRF-SIMULASI')); cek('terkirim sesudah ada bukti', [kirim.balik.status, isi('dilihat pelanggan', await L.cekBayar(b.id, susah.id)).balik?.map((x) => [x.jumlah, x.status, x.bukti])], ['dikirim', [['50000', 'dikirim', 'TRF-SIMULASI']]]);

/* Semuanya ketemu di hitungan untung */
const akhir = isi('untung akhir', await A.untung(1)); const beda = (f) => Number(f(akhir)) - Number(f(awal));
cek('omset ditambah ongkir sama dengan uang masuk', beda((u) => u.total.omset) + beda((u) => u.ongkir), masuk); cek('ongkir dipisah', beda((u) => u.ongkir), 45000);
if (!TIRUAN) cek('biaya penyedianya', [beda((u) => u.biaya.ditanggung), beda((u) => u.biaya.transaksi), beda((u) => u.bersih)], [biaya + biayaSeharusnya(50000), semua.length + 1, beda((u) => u.total.untung) - biaya - biayaSeharusnya(50000)]);
const lewat = (u, k) => Number(u.biaya.per?.find((x) => x.nama === NAMA)?.[k] ?? 0);
if (!TIRUAN) cek('dipisah per penyedia', lewat(akhir, 'total') - lewat(awal, 'total'), biaya + biayaSeharusnya(50000)); if (!TIRUAN) cek('uang masuk per penyedia', lewat(akhir, 'masuk') - lewat(awal, 'masuk'), masuk + 50000 - biaya - biayaSeharusnya(50000));
for (const k of ['paket', 'khusus', 'bulan', 'sekali', 'jasa', 'perangkat', 'lain']) cek(`${k} kecatat`, beda((u) => u.sumber.find((x) => x.jenis === k).omset) > 0);
console.table(semua.map(([jual, harga, ongkos]) => ({ jual, harga, biaya: ongkos, dibayar_pelanggan: harga, kita_terima: harga - ongkos })));
console.log(`${n} pemeriksaan, ${gagal} gagal`); process.exit(gagal ? 1 : 0);
