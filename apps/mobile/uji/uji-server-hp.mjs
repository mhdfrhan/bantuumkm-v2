// Kasir di HP lawan server Go asli: internet mati, jawaban hilang, aplikasi ditutup paksa, server dibunuh, ganti orang, HP dikeluarkan.
// Yang dicek uangnya: tiap nota yang dibilang beres ke kasir harus ada tepat satu di server, dan stok serta lacinya pas.
// Jalankan: PERINTAH_SERVER=<api.exe> ALAMAT_UJI=http://127.0.0.1:18080 node uji/uji-server-hp.mjs (pengaturan server lewat env biasa)
import { spawn } from 'node:child_process';
import { mkdtempSync, openSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { ALAMAT_UJI, PERINTAH_SERVER } = process.env;
if (!ALAMAT_UJI || !PERINTAH_SERVER) { console.log('Dilewati: isi ALAMAT_UJI dan PERINTAH_SERVER'); process.exit(0); }
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(ALAMAT_UJI)) { console.log('Cuma boleh ke server di laptop sendiri'); process.exit(1); }
process.env.EXPO_PUBLIC_ALAMAT_API = ALAMAT_UJI;
const { bukaAplikasi, buatSimpananHp } = await import('./hp-tiruan.mjs');

let n = 0, gagal = 0; const mulai = Date.now();
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a?.slice(0, 500)} seharusnya ${b}`); } };
const isi = (nama, h) => { n += 1; if (!h?.ok) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(h?.galat)}`); } return h?.data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const jeda = (ms) => new Promise((r) => { setTimeout(r, ms); });
const sampai = async (f, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await jeda(60); } return false; };
const wa = (awal) => awal + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');

/* Servernya dinyalakan dan dibunuh dari sini. Dibunuh paksa, bukan dimatikan baik-baik. */
let server;
const nyala = async () => { const catatan = process.env.CATATAN ? openSync(process.env.CATATAN, 'a') : 'ignore'; server = spawn(PERINTAH_SERVER, { stdio: ['ignore', catatan, catatan] }); return sampai(async () => { try { return (await fetch(`${ALAMAT_UJI}/readyz`)).status === 204; } catch { return false; } }); };
const bunuh = () => new Promise((r) => { server.once('exit', r); server.kill('SIGKILL'); });
cek('server nyala', await nyala());

const map = mkdtempSync(join(tmpdir(), 'bantu-hp-')), SANDI = 'kebun jeruk di belakang';
const buatHp = (nama) => { const s = buatSimpananHp(map); return s; };
const DISK = buatHp();
let A = await bukaAplikasi(DISK, 'HP Kasir');
const L = () => A.layanan;
const NOMOR = wa('0812');
const s0 = isi('daftar', await L().daftar({ nama: 'Pemilik Uji', nomor_wa: NOMOR, email: null, kata_sandi: SANDI, setuju_syarat: true, usaha: { nama_usaha: 'Toko HP', subkategori: 'kelontong', jumlah_cabang: 1, modul_tambahan: [] }, pengajuan: null }));
cek('masuk lewat token', [!!A.hp.keadaan().aktif, [...DISK.aman.keys()].some((k) => k.startsWith('bantu.akun.'))], [true, true]);
const b = s0.bisnis[0], c = b.cabang[0].id;
/** Sama dengan yang dikerjakan PenyediaRuang di komponen/ruang.tsx. */
const masukRuang = async (app) => {
  const s = await app.layanan.sesi(); if (!s.ok) return s;
  const u = s.data.bisnis[0]; const m = await app.layanan.modul(u.id, null);
  await app.pakaiTempat({ sesi: s.data, modul: m.ok ? m.data : [] }, u, u.cabang[0].id, { user: s.data.pengguna.id, nama: s.data.pengguna.nama }, true);
  return s;
};
isi('daftarkan perangkat', await L().aturCabang(b.id, c, { zona_waktu: b.cabang[0].zona_waktu, jam: null, perangkat: [{ nama: 'Kasir depan', printer: '58' }] }));
const beras = isi('beras', await L().tambahBarang(c, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '14000', stok: '5000', modal: '12000' }));
const telur = isi('telur', await L().tambahBarang(c, { jenis: 'barang', nama: 'Telur', satuan_dasar: 'butir', harga: '2500', stok: '9000', modal: '2000' }));
const sabun = isi('sabun', await L().tambahBarang(c, { jenis: 'barang', nama: 'Sabun', satuan_dasar: 'pcs', harga: '4000', stok: '3', modal: '3000' }));
isi('buka kasir', await L().bukaShift(c, '100000'));
isi('ruang', await masukRuang(A)); isi('katalog', await L().barang(c, ''));
await sampai(() => A.antrean.baca().halangan === null, 5000); cek('siap jualan tanpa internet', A.antrean.baca().halangan, null);

/* Buku kebenaran: apa yang dibilang beres ke kasirnya. */
const buku = new Map(); const keluar = { beras: 0, telur: 0, sabun: 0 }; const B = { beras, telur, sabun };
const nota = (pilih, x = {}) => { const baris = pilih.map(([k, j]) => ({ barang_id: B[k].id, satuan_id: B[k].satuan[0].id, jumlah: String(j) })); const total = pilih.reduce((a, [k, j]) => a + Number(B[k].satuan[0].harga) * j, 0); return { pilih, total, kirim: { id_kirim: crypto.randomUUID(), isi: baris, cara_bayar: 'tunai', diterima: String(total + 1000), tagih: String(total), ...x } }; };
const catat = (x) => { if (buku.has(x.kirim.id_kirim)) return; buku.set(x.kirim.id_kirim, x.total); x.pilih.forEach(([k, j]) => { keluar[k] += j; }); };
const jual = async (x) => { const h = await A.bayarKasir(c, x.kirim, { ringkas: 'uji', total: String(x.total) }); if (h.ok) { catat(x); if (h.data.kembalian !== '1000' || h.data.total !== String(x.total)) cek('kembaliannya', [h.data.total, h.data.kembalian], [String(x.total), '1000']); } return h; };
const habisKirim = () => sampai(async () => { if (!A.antrean.baca().isi.length && !A.ragu.baca().length) return true; await A.cekSambungan(); await A.cekRagu(); await A.kirimAntrean(); await jeda(250); return false; }, 40000);
const cocok = async (nama) => {
  const semua = []; let ke = null;
  do { const h = isi(`${nama}: riwayat`, await A.inti.layanan.transaksi(c, ke ?? undefined)); if (!h) return; semua.push(...h.isi); ke = h.berikutnya; } while (ke);
  const jual = semua.filter((x) => x.jenis === 'jual');
  const total = [...buku.values()].reduce((a, x) => a + x, 0);
  cek(`${nama}: jumlah nota`, [jual.length, new Set(jual.map((x) => x.nomor)).size], [buku.size, buku.size]);
  cek(`${nama}: total uang`, jual.reduce((a, x) => a + Number(x.total), 0), total);
  const sisa = Object.fromEntries((await A.inti.layanan.barang(c, '')).data.isi.map((x) => [x.nama.toLowerCase(), Number(x.stok)]));
  cek(`${nama}: stok`, [sisa.beras, sisa.telur, sisa.sabun], [5000 - keluar.beras, 9000 - keluar.telur, 3 - keluar.sabun]);
  cek(`${nama}: laci`, isi(`${nama}: shift`, await A.inti.layanan.shift(c)).seharusnya, String(100000 + total));
};

{ // Tersambung
  cek('jual biasa', kode(await jual(nota([['beras', 2], ['telur', 3]]))), 'ok');
  const x = nota([['telur', 1]]); await jual(x); cek('dikirim lagi tetap satu', kode(await jual(x)), 'ok');
  await cocok('tersambung');
}
{ // Internet mati, aplikasi dibuka ulang tanpa internet
  A.H.jaring = 'putus';
  cek('jual pertama waktu putus', kode(await jual(nota([['beras', 1]]))), 'ok');
  cek('tahu lagi putus', A.antrean.baca().putus);
  cek('jual lagi', kode(await jual(nota([['sabun', 2]]))), 'ok');
  cek('stok di layar ikut berkurang', isi('barang', await L().barang(c, '')).isi.find((x) => x.nama === 'Sabun').stok, '1');
  cek('stok nggak cukup', kode(await A.bayarKasir(c, nota([['sabun', 2]]).kirim, { ringkas: '', total: '8000' })), 'stok_kurang');
  cek('selain tunai ditolak', kode(await A.bayarKasir(c, nota([['beras', 1]], { cara_bayar: 'qris' }).kirim, { ringkas: '', total: '14000' })), 'tanpa_internet');
  A.ragu.baca().forEach((x) => A.ragu.buang(x.isi.id_kirim));
  cek('tutup kasir ditahan', kode(await L().tutupShift(c, '0', '')), 'masih_antre');
  cek('keluar ditahan', kode(await L().keluar()), 'masih_antre');
  A.tutupPaksa(); A = await bukaAplikasi(DISK, 'HP Kasir'); A.H.jaring = 'putus';
  isi('kebuka tanpa internet', await masukRuang(A));
  cek('notanya masih ada', A.antrean.baca().isi.length, 2);
  cek('langsung bisa jualan', kode(await jual(nota([['telur', 4]]))), 'ok');
  DISK.penuh = true; const x = nota([['telur', 1]]); const h = await A.bayarKasir(c, x.kirim, { ringkas: '', total: '2500' }); DISK.penuh = false;
  cek('memori penuh nggak pura-pura beres', kode(h), 'gagal_simpan');
  A.H.jaring = 'sambung'; cek('terkirim semua', await habisKirim()); await cocok('habis putus');
}
{ // Jawabannya hilang: servernya udah nyatat, HP-nya nggak tahu
  A.H.jaring = (url, p) => (p.method === 'POST' && /\/sales$/.test(url) ? 'hilang' : /readyz/.test(url) ? 'putus' : 'sambung');
  cek('jawaban hilang tetap beres', kode(await jual(nota([['beras', 3]]))), 'ok');
  A.H.jaring = 'sambung'; cek('dobelnya dikenali', await habisKirim()); await cocok('jawaban hilang');
  /* Aplikasinya ditutup paksa persis sesudah dikirim, sebelum jawabannya datang. */
  A.H.jaring = (url) => (/\/sales$/.test(url) ? 'diam' : 'sambung');
  const x = nota([['telur', 7]]); void A.bayarKasir(c, x.kirim, { ringkas: 'uji', total: String(x.total) }); await jeda(400); A.tutupPaksa();
  A = await bukaAplikasi(DISK, 'HP Kasir'); isi('buka lagi', await masukRuang(A));
  cek('nota yang nggak jelas masih diingat', A.ragu.baca().length, 1); catat(x);
  cek('dicek ulang', await A.cekRagu(), { masuk: 1, ditolak: 0, sisa: 0 }); await cocok('ditutup paksa');
}
{ // Kacau: internet acak, aplikasi ditutup paksa, dan server dibunuh dua kali di tengah jualan
  const acak = (isi) => isi[Math.floor(Math.random() * isi.length)];
  const kacau = () => { A.H.jaring = (url) => (/readyz/.test(url) ? acak(['sambung', 'sambung', 'putus']) : acak(['sambung', 'sambung', 'sambung', 'hilang', 'putus', 'sibuk', 'lambat'])); };
  kacau();
  let ok = 0, belum = 0; const gantung = [];
  for (let i = 0; i < 45; i += 1) {
    if (i === 12 || i === 30) await bunuh();
    if (i === 17 || i === 35) cek('server hidup lagi', await nyala());
    if (i === 22 || i === 38) { A.tutupPaksa(); A = await bukaAplikasi(DISK, 'HP Kasir'); kacau(); if (!(await masukRuang(A)).ok) { A.H.jaring = 'sambung'; isi('masuk ruang', await masukRuang(A)); kacau(); } }
    const x = nota([[acak(['beras', 'telur']), 1 + (i % 4)]]); const h = await jual(x);
    if (h.ok) ok += 1; else { belum += 1; gantung.push(x); if (kode(h) !== 'belum_pasti') console.log('  jawaban', kode(h), h.galat.pesan); }
    await jeda(30);
  }
  A.H.jaring = 'sambung';
  gantung.filter((x) => A.ragu.baca().some((y) => y.isi.id_kirim === x.kirim.id_kirim)).forEach(catat);
  cek('habis kacau terkirim semua', await habisKirim()); cek('nggak ada yang ditolak', A.ragu.baca().length, 0);
  console.log(`  ${ok} beres, ${belum} belum pasti`);
  await cocok('kacau');
}
const PIN = '482915', PIN_RINA = '730164';
let rina;
{ // PIN dan ganti orang
  cek('PIN gampang', kode(await A.buatPin('123456')), 'isian_salah'); isi('bikin PIN', await A.buatPin(PIN));
  const peran = isi('peran', await L().daftarPeran(b.id)).isi.find((x) => /kasir/i.test(x.nama));
  rina = isi('karyawan', await L().tambahKaryawan(b.id, { nama: 'Rina Uji', nomor_wa: wa('0813'), jabatan: 'Kasir', peran: peran.id, cabang_id: c }));
  const undangan = isi('undang', await L().undang(b.id, rina.id)).kode;
  const pemilik = A.hp.keadaan().aktif.id;
  isi('tinggalkan', await A.tambahOrang()); cek('sesudah ditinggal harus masuk', kode(await A.inti.layanan.sesi()), 'belum_masuk');
  isi('Rina masuk', await A.inti.layanan.terimaUndangan(undangan, 'payung biru di teras')); isi('ruang Rina', await masukRuang(A)); isi('PIN Rina', await A.buatPin(PIN_RINA));
  const idRina = A.hp.keadaan().aktif.id; cek('dua orang di satu HP', A.hp.keadaan().akun.length, 2);
  cek('Rina bukan pemilik', kode(await L().laporan(b.id, null, 'hari')), 'tidak_diizinkan');
  cek('PIN orang lain salah', kode(await A.gantiOrang(pemilik, PIN_RINA)), 'pin_salah');
  isi('balik ke Rina', await A.gantiOrang(idRina, PIN_RINA)); isi('ruang', await masukRuang(A));
  A.H.jaring = 'putus'; await A.cekSambungan();
  cek('ganti orang butuh internet', kode(await A.gantiOrang(pemilik, PIN)), 'jaringan');
  A.H.jaring = 'sambung'; await A.cekSambungan();
  isi('balik ke pemilik', await A.gantiOrang(pemilik, PIN)); isi('ruang pemilik', await masukRuang(A)); isi('laporan', await L().laporan(b.id, null, 'hari'));
}
{ // Sidik jari
  cek('kata sandi salah', kode(await A.nyalakanSidik('bukan ini sandinya')), 'isian_salah'); isi('nyalain sidik jari', await A.nyalakanSidik(SANDI));
  const user = A.hp.keadaan().aktif.user; isi('keluar', await L().keluar());
  DISK.jariSalah = true; cek('jari orang lain', kode(await A.masukSidik(user)), 'batal'); DISK.jariSalah = false;
  isi('masuk pakai sidik jari', await A.masukSidik(user)); isi('ruang', await masukRuang(A)); isi('sesi', await A.inti.layanan.sesi());
}
{ // HP dikeluarkan dari HP lain waktu masih ada nota yang belum terkirim
  A.H.jaring = 'putus'; cek('jual waktu putus', kode(await jual(nota([['beras', 1]]))), 'ok');
  const P = await bukaAplikasi(buatSimpananHp(mkdtempSync(join(tmpdir(), 'bantu-hp2-'))), 'HP Pemilik');
  isi('masuk di HP kedua', await P.inti.layanan.masuk(NOMOR, SANDI));
  const hp = isi('HP yang masuk', await P.layanan.hpMasuk()); cek('ada dua HP', [hp.length, hp.filter((x) => x.ini).length, hp.map((x) => x.nama).sort()], [2, 1, ['HP Kasir', 'HP Pemilik']]);
  isi('keluarkan', await P.layanan.keluarkanHp(hp.find((x) => !x.ini).id));
  A.H.jaring = 'sambung'; await A.cekSambungan(); await A.kirimAntrean();
  cek('HP lama udah nggak bisa', kode(await A.inti.layanan.sesi()), 'belum_masuk');
  cek('notanya nggak hilang', A.antrean.baca().isi.length, 1);
  cek('sidik jarinya ikut mati', kode(await A.masukSidik(A.hp.keadaan().sidik[0]?.user)) !== 'ok');
  isi('masuk lagi', await A.inti.layanan.masuk(NOMOR, SANDI)); isi('ruang', await masukRuang(A));
  cek('terkirim sesudah masuk lagi', await habisKirim()); await cocok('HP dikeluarkan');
  P.tutupPaksa();
}
{ // Penutup: laci bisa ditutup pas, tanpa selisih
  const s = isi('shift', await A.inti.layanan.shift(c)); const t = isi('tutup kasir', await L().tutupShift(c, s.seharusnya, ''));
  cek('nggak ada selisih', t.ditutup.selisih ?? '0', '0');
  A.H.jaring = 'putus'; await A.cekSambungan(); cek('sesudah ditutup nggak bisa jual', kode(await A.bayarKasir(c, nota([['beras', 1]]).kirim, { ringkas: '', total: '14000' })) !== 'ok');
}
A.tutupPaksa(); await bunuh(); try { rmSync(map, { recursive: true, force: true }); } catch { /* Windows kadang masih memegang berkasnya. */ }
console.log(`${n} pemeriksaan, ${gagal} gagal, ${Date.now() - mulai} ms`); process.exit(gagal ? 1 : 0);
