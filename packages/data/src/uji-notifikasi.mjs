// Uji notifikasi: tiap peran cuma dapat yang sesuai izinnya, dan AI lokal balik ke jawaban contoh kalau mati. Jalankan: node src/uji-notifikasi.mjs
import './uji-muat.mjs';
const m = new Map(); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
const { notifikasiContoh: N } = await import('./notifikasi-contoh.ts');
const { JENIS_NOTIF, rincianNotif } = await import('./notifikasi.ts');
const { peranAwal } = await import('./peran.ts');
let n = 0, gagal = 0; const cek = (b, t) => { n += 1; if (!b) { gagal += 1; console.log('GAGAL', t); } };
const dapat = (id, mati = []) => { const p = peranAwal().find((x) => x.id === id); return N.daftar(id, 'Pusat', { peran: id, papan: 'pekerjaan', hak: (k) => (mati.includes(k) ? null : p.hak[k] ?? null) }); };
const kunci = (id, mati) => dapat(id, mati).map((x) => x.jenis).sort().join();
const DI = {
  pemilik: 'absen_telat,bantuan_dibalas,bantuan_masuk,belanja_datang,biaya_besar,bon_tempo,harga_naik,izin_minta,kas_selisih,kerja_baru,kerja_telat,masuk_baru,masuk_salah,nota_batal,paket_habis,ringkas_harian,stok_menipis,toko_chat,toko_pesan',
  manajer: 'absen_telat,belanja_datang,bon_tempo,izin_minta,kas_selisih,kerja_baru,kerja_telat,masuk_baru,masuk_salah,nota_batal,ringkas_harian,stok_menipis,toko_chat,toko_pesan',
  kasir: 'bon_tempo,izin_dijawab,kas_belum_tutup,kerja_baru,kerja_telat,masuk_baru,masuk_salah,toko_chat,toko_pesan', pemesan: 'bon_tempo,izin_dijawab,kerja_baru,kerja_telat,masuk_baru,masuk_salah,toko_chat,toko_pesan',
  stok: 'belanja_datang,izin_dijawab,masuk_baru,masuk_salah,stok_menipis', keuangan: 'belanja_datang,izin_dijawab,masuk_baru,masuk_salah,ringkas_harian', pelaksana: 'izin_dijawab,kerja_untukmu,masuk_baru,masuk_salah',
};
for (const [id, harap] of Object.entries(DI)) cek(kunci(id) === harap, `${id}: ${kunci(id)}`);
cek(!kunci('manajer', ['absensi']).includes('absen') && !kunci('kasir', ['absensi']).includes('izin'), 'menu mati, notifikasinya ikut hilang');
cek(JENIS_NOTIF.every((j) => Object.keys(DI).some((id) => kunci(id).split(',').includes(j.kunci))), 'ada jenis yang nggak pernah sampai');
for (const x of dapat('pemilik')) cek(x.rincian.length >= 2 && /^\S+, \d+ \S+ \d{4}, jam \d/.test(rincianNotif(x)[0].isi), `rincian ${x.jenis}: ${rincianNotif(x)[0].isi}`);
const { perluAjak, jawabAjakan } = await import('./ajakan-notif.ts');
const { perluAjakEmail, tutupAjakanEmail } = await import('./ajakan-email.ts');
cek(perluAjakEmail({ id: 'a' }) && perluAjakEmail({ id: 'a', email: 'x@y.id', email_dicek: false }), 'diajak kalau emailnya belum ada atau belum dicek'); cek(!perluAjakEmail({ id: 'a', email: 'x@y.id', email_dicek: true }), 'yang udah dicek nggak diajak'); tutupAjakanEmail('a'); cek(!perluAjakEmail({ id: 'a' }) && perluAjakEmail({ id: 'b' }), 'yang ditutup nggak muncul lagi, orang lain tetap');
cek(perluAjak(), 'ajakan muncul di awal'); jawabAjakan('nanti'); cek(!perluAjak(), 'nanti aja nggak ditanya lagi dulu'); jawabAjakan('tolak'); cek(!perluAjak(), 'ditolak nggak ditanya lagi');
N.tandai([dapat('pemilik')[0].id]); cek(dapat('pemilik').filter((x) => x.dibaca).length === 1 && dapat('kasir').every((x) => !x.dibaca), 'dibaca per peran');
/* Lewat fungsi yang sama dengan yang dipakai layar */
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts'); contoh.aturJeda(0); contoh.buka(contoh.usaha[0].kunci);
const s = (await L.sesi()).data, b = s.bisnis[0].id;
const awal = (await L.notifikasi(b)).data; cek(awal.belum === awal.isi.length && awal.isi.length > 3, 'daftar lewat layanan');
cek((await L.bacaNotif(b, { id: [awal.isi[0].id] })).data === awal.belum - 1 && (await L.notifikasi(b, { belum: true })).data.isi.length === awal.belum - 1, 'baca satu');
const atur = (await L.aturanNotif(b)).data; cek(!atur.isi.some((x) => x.kunci.startsWith('masuk_')) && atur.biaya_besar === '500000' && !atur.kiriman, 'kabar perangkat baru nggak bisa dimatiin');
await L.aturNotif(b, { mati: ['stok_menipis'], biaya_besar: '750000' }); cek(!(await L.notifikasi(b)).data.isi.some((x) => x.jenis === 'stok_menipis') && (await L.aturanNotif(b)).data.biaya_besar === '750000', 'yang dimatiin nggak muncul');
cek(!(await L.aturNotif(b, { mati: [], biaya_besar: '-5' })).ok, 'batas minus ditolak');
cek((await L.bacaNotif(b, { sampai: new Date().toISOString() })).data === 0, 'baca semua');
contoh.gantiPeran('kasir'); const k = (await L.aturanNotif(b)).data; cek(k.biaya_besar === null && !(await L.aturNotif(b, { mati: [], biaya_besar: '1' })).ok, 'kasir nggak bisa ganti batas');
/* Tombolnya cuma ke halaman yang dikenal */
const { bukaNotif } = await import('./notifikasi.ts'); cek(bukaNotif('stok_menipis', 'stok')?.modul === 'stok' && !bukaNotif('stok_menipis', '//jahat.test') && !bukaNotif('stok_menipis', '__proto__') && !bukaNotif('apa', 'stok'), 'halaman tujuan dari daftar tetap');
console.log(gagal ? `${gagal} dari ${n} gagal` : `Lolos: ${n} pemeriksaan notifikasi`); process.exit(gagal ? 1 : 0);
