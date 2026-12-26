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
  pemilik: 'absen_telat,bantuan_dibalas,belanja_datang,biaya_besar,bon_tempo,izin_minta,kas_selisih,kerja_baru,kerja_telat,masuk_baru,nota_batal,paket_habis,ringkas_harian,stok_menipis',
  manajer: 'absen_telat,belanja_datang,bon_tempo,izin_minta,kas_selisih,kerja_baru,kerja_telat,masuk_baru,nota_batal,ringkas_harian,stok_menipis',
  kasir: 'bon_tempo,izin_dijawab,kas_belum_tutup,kerja_baru,kerja_telat,masuk_baru', pemesan: 'bon_tempo,izin_dijawab,kerja_baru,kerja_telat,masuk_baru',
  stok: 'belanja_datang,izin_dijawab,masuk_baru,stok_menipis', keuangan: 'belanja_datang,izin_dijawab,masuk_baru,ringkas_harian', pelaksana: 'izin_dijawab,kerja_untukmu,masuk_baru',
};
for (const [id, harap] of Object.entries(DI)) cek(kunci(id) === harap, `${id}: ${kunci(id)}`);
cek(!kunci('manajer', ['absensi']).includes('absen') && !kunci('kasir', ['absensi']).includes('izin'), 'menu mati, notifikasinya ikut hilang');
cek(JENIS_NOTIF.every((j) => Object.keys(DI).some((id) => kunci(id).split(',').includes(j.kunci))), 'ada jenis yang nggak pernah sampai');
for (const x of dapat('pemilik')) cek(x.rincian.length >= 2 && /^\S+, \d+ \S+ \d{4}, jam \d/.test(rincianNotif(x)[0].isi), `rincian ${x.jenis}: ${rincianNotif(x)[0].isi}`);
cek(N.perluAjak(), 'ajakan muncul di awal'); N.jawab('nanti'); cek(!N.perluAjak(), 'nanti aja nggak ditanya lagi dulu');
N.baca([dapat('pemilik')[0].id]); cek(N.keadaan().dibaca.length === 1 && !N.keadaan().dibaca[0].startsWith('kasir'), 'dibaca per peran');
console.log(gagal ? `${gagal} dari ${n} gagal` : `Lolos: ${n} pemeriksaan notifikasi`); process.exit(gagal ? 1 : 0);
