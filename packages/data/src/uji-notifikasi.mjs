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
  pemilik: 'absen_telat,bantuan_dibalas,bantuan_masuk,belanja_datang,biaya_besar,bon_tempo,harga_naik,izin_minta,kas_selisih,kerja_baru,kerja_telat,masuk_baru,masuk_salah,nota_batal,paket_habis,ringkas_harian,stok_menipis,toko_chat,toko_dicek,toko_pesan',
  manajer: 'absen_telat,belanja_datang,bon_tempo,izin_minta,kas_selisih,kerja_baru,kerja_telat,masuk_baru,masuk_salah,nota_batal,ringkas_harian,stok_menipis,toko_chat,toko_dicek,toko_pesan',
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
cek((await L.bacaNotif(b, { id: [awal.isi[0].id] })).data.jumlah === awal.belum - 1 && (await L.notifikasi(b, { belum: true })).data.isi.length === awal.belum - 1, 'baca satu');
const atur = (await L.aturanNotif(b)).data; cek(!atur.isi.some((x) => x.kunci.startsWith('masuk_')) && atur.biaya_besar === '500000' && !atur.kiriman, 'kabar perangkat baru nggak bisa dimatiin');
await L.aturNotif(b, { mati: ['stok_menipis'], biaya_besar: '750000' }); cek(!(await L.notifikasi(b)).data.isi.some((x) => x.jenis === 'stok_menipis') && (await L.aturanNotif(b)).data.biaya_besar === '750000', 'yang dimatiin nggak muncul');
cek(!(await L.aturNotif(b, { mati: [], biaya_besar: '-5' })).ok, 'batas minus ditolak');
cek((await L.bacaNotif(b, { sampai: new Date().toISOString() })).data.jumlah === 0, 'baca semua');
contoh.gantiPeran('kasir'); const k = (await L.aturanNotif(b)).data; cek(k.biaya_besar === null && !(await L.aturNotif(b, { mati: [], biaya_besar: '1' })).ok, 'kasir nggak bisa ganti batas');
/* Menghapus cuma kena yang diminta, dan yang belum dibaca nggak ikut kebuang */
contoh.gantiPeran('pemilik'); const h0 = (await L.notifikasi(b)).data.isi; await L.hapusNotif(b, { id: [h0[0].id] }); cek((await L.notifikasi(b)).data.isi.length === h0.length - 1, 'hapus satu');
await L.hapusNotif(b, { dibaca: true }); cek((await L.notifikasi(b)).data.isi.every((x) => !x.dibaca), 'hapus yang udah dibaca');
/* Angka di menu: di semua jenis usaha, tiap kabar yang punya halaman harus kelihatan di satu menu, dan nggak dobel */
const { angkaMenu, dicekToko, BELUM_KOSONG, teksAngka } = await import('./notifikasi.ts'); const { keNotif } = await import('./toko.ts');
const { menuAlur, alurCabang } = await import('./alur.ts'), { bisaBuka } = await import('./meja.ts'), { cariModul: CM, cariPola: CP } = await import('./peta.ts');
/* Dirakit persis seperti di ruang.tsx dashboard dan aplikasi */
const SEMUA_MENU = async (_s, bs) => { const modul = (await L.modul(bs.id)).data, hak = (k) => modul.find((m) => m.kunci === k)?.hak ?? null, depan = menuAlur(CP(bs.pola), alurCabang(bs, bs.cabang[0].id)).filter((m) => bisaBuka(bs.pola, m.modul, hak)).map((m) => ({ kunci: m.tahap ? `${m.modul}?bagian=${m.tahap}` : m.modul, modul: m.modul }));
  return [{ kunci: 'ringkasan', modul: 'ringkasan' }, ...depan, ...modul.filter((m) => CM(m.kunci).halaman && !depan.some((x) => x.modul === m.kunci) && m.kunci !== 'ringkasan').map((m) => ({ kunci: m.kunci, modul: m.kunci })), ...['paket', 'bantuan', 'tambahan', 'alat'].map((k) => ({ kunci: k, modul: k }))]; };
let menuDicek = 0;
for (const u of contoh.usaha) {
  contoh.buka(u.kunci); const ses = (await L.sesi()).data, bs = ses.bisnis[0], menu = await SEMUA_MENU(ses, bs);
  const palsu = { ...BELUM_KOSONG, menu: Object.fromEntries([...new Set(menu.map((x) => x.modul))].map((x) => [x, 2])) }, a = angkaMenu(palsu, menu);
  for (const x of new Set(menu.map((y) => y.modul))) { menuDicek += 1; cek(menu.filter((y) => y.modul === x && a[y.kunci] === 2).length === 1, `${u.kunci}: ${x} harus kelihatan sekali`); }
  for (const x of (await L.notifikasi(bs.id)).data.isi) if (x.buka && !menu.some((y) => y.modul === x.buka.modul)) cek(false, `${u.kunci}: ${x.jenis} nggak punya menu ${x.buka.modul}`);
}
console.log(`${contoh.usaha.length} usaha contoh, ${menuDicek} menu dicek`);
cek(dicekToko({ ...BELUM_KOSONG, toko: { pesanan: 1, chat: 2, proses: 3 } }).length === 3 && !dicekToko(BELUM_KOSONG).length && teksAngka(120) === '99+', 'perlu dicek di Beranda');
cek(/^toko_online\?bagian=chat&chat=c1&saat=\d+$/.test(keNotif('a', 'toko_chat', 'c1')) && /^toko_online\?bagian=chat&saat=\d+$/.test(keNotif('a', 'toko_chat')) && keNotif('a', 'ringkas_harian') === 'notifikasi?buka=a', 'notifikasi yang ditekan langsung ke isinya');
/* Tombolnya cuma ke halaman yang dikenal */
const { bukaNotif } = await import('./notifikasi.ts'); cek(bukaNotif('stok_menipis', 'stok')?.modul === 'stok' && !bukaNotif('stok_menipis', '//jahat.test') && !bukaNotif('stok_menipis', '__proto__') && !bukaNotif('apa', 'stok'), 'halaman tujuan dari daftar tetap');
console.log(gagal ? `${gagal} dari ${n} gagal` : `Lolos: ${n} pemeriksaan notifikasi`); process.exit(gagal ? 1 : 0);
