// Uji beli fitur tambahan: harga, masa aktif, syarat, dan izinnya. Jalankan: node src/uji-tambahan.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const T = await import('./tambahan.ts');
const { semuaSub, peta } = await import('./peta.ts');
const { PENGATURAN } = await import('./pengaturan.ts');
const { readFileSync } = await import('node:fs');
let jumlah = 0, salah = 0;
const cek = (benar, teks) => { jumlah++; if (!benar) { salah++; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const KUNCI = 'bantuumkm-contoh';
const atur = (f) => { const s = JSON.parse(gudang.get(KUNCI)); f(s.ruang[s.aktif], s); gudang.set(KUNCI, JSON.stringify(s)); };

// Katalog: isinya sama dengan rencana, dan tiap fitur masuk tepat satu kelompok.
const katalog = T.katalogTambahan();
const rencana = JSON.parse(readFileSync(new URL('../../../docs/blueprint-v2/data/addons.json', import.meta.url)));
cek(katalog.length === 25 && rencana.length === 25, 'jumlah fiturnya bukan 25');
for (const r of rencana) { const t = katalog.find((x) => x.kunci === r.id); cek(t && t.harga === r.price_idr && t.tagihan === r.billing && t.nama === r.name, `beda dari rencana: ${r.id}`); }
const masuk = T.KELOMPOK_TAMBAHAN.flatMap((k) => k.isi);
cek(masuk.length === 25 && new Set(masuk).size === 25 && katalog.every((t) => masuk.includes(t.kunci)), 'kelompoknya bolong atau dobel');
const { contohFitur } = await import('./contoh-fitur.ts');
for (const t of katalog) if (T.layakTampil(t)) cek(contohFitur(t.kunci)?.length, `${t.kunci} dijual tanpa contoh tampilan`);
cek(katalog.every((t) => t.hasil && t.berhenti && t.guna), 'ada yang belum dijelasin');
/* Fitur yang udah ada di paket nggak boleh ditawarin bayar lagi, di daftar maupun di saran. Kembarannya ditulis di sini supaya fitur paket baru ikut dicek. */
const KEMBAR = { komisi: 'commission', pesan_meja: 'qr_order', booking: 'booking_online', stok_lanjutan: 'advanced_stock', dokumen: 'documents', layar_dapur: 'kds', laporan_detail: 'reports_plus', tanya_ai: 'ai_summary' };
for (const [paket, kunci] of Object.entries(KEMBAR)) { cek(PENGATURAN.fiturPaket.some((f) => f.kunci === paket), `${paket} nggak ada di paket`); cek(!T.layakTampil({ kunci, dibuka: true }, [kunci]), `${kunci} udah masuk paket tapi masih dijual`); }
for (const s of semuaSub) for (const dijual of [undefined, katalog.map((t) => t.kunci)]) cek(T.saranTambahan(s, dijual, []).every((t) => T.layakTampil(t, dijual)), `saran ${s.kunci} nawarin yang udah masuk paket`);
cek(T.saranTambahan(semuaSub.find((s) => s.disarankan.includes('storefront')), ['storefront'], []).map((t) => t.kunci).join() === 'storefront' && !T.saranTambahan(semuaSub.find((s) => s.disarankan.includes('storefront')), ['storefront'], ['storefront']).length, 'saran yang udah dipunya');
/* Tulisan situs harus cocok sama yang udah jalan, dan tetap benar waktu pendaftaran dibuka atau ditutup. */
const { TANYA_AWAL, TULISAN } = await import('./tulisan.ts');
for (const x of [...TANYA_AWAL.map((t) => t.jawab), ...TULISAN.map((t) => t.nilai)]) cek(!/sekarang belum|rencananya|nanti pas dibuka|begitu pendaftaran dibuka|tanggal bukanya|browser yang kamu pakai/i.test(x), `tulisan lama: ${x}`);
cek(['t4xay5q', 't1lv04zs', 'ttuojtq', 't1igtvpb', 'twgba91', 't1bts57h', 'tubfm08'].every((id) => TANYA_AWAL.some((t) => t.id === id)), 'nomor pertanyaannya berubah, suntingan tim jadi nyasar');
for (const s of semuaSub) { cek(s.disarankan.length <= 3, `saran ${s.kunci} lebih dari tiga`); for (const k of s.disarankan) cek(T.cocokBuat(katalog.find((t) => t.kunci === k), s), `saran ${k} nggak cocok buat ${s.kunci}`); }

let b;
const buka = async (k) => { contoh.buka(k); contoh.ulangi(); b = (await L.sesi()).data.bisnis[0]; };
const minta = (kunci, x = {}) => ({ kunci, cabang: [], jumlah: 1, perpanjang: false, ...x });
let urut = 0;
/* Fiturnya baru aktif setelah kabar lunas, jadi tiap belian di sini dibayar dulu. */
const bayar = async (id, { id_kirim, tagih, ...m }) => { const h = await L.mulaiBayar(id, { id_kirim, tagih, untuk: { jenis: 'tambahan', ...m } }); if (h.ok) contoh.kabarBayar(id, h.data.id, 'settlement'); return h; };
const beli = async (kunci, x = {}, y = {}) => { const m = minta(kunci, x); const t = await L.tawarTambahan(b.id, m); return t.ok ? bayar(b.id, { ...m, id_kirim: `u${++urut}`, tagih: t.data.total, ...y }) : t; };
const milik = async () => (await L.tambahanUsaha(b.id)).data;
const paket = PENGATURAN.paket[0].harga[1];
const hari = (a, z) => Math.round((new Date(z) - new Date(a)) / 86400000);

// Pertama kali beli waktu masa coba: paket ikut dibayar, sisa masa coba nggak hangus.
await buka('laundry');
// Contoh di rencana memakai paket Mulai, jadi karyawannya dipas dulu ke jatah paket itu.
atur((r) => { r.karyawan = r.karyawan.slice(0, 1); r.sesi.bisnis[0].cabang.length = 1; r.sesi.langganan.paket = 'Mulai'; });
const coba = (await L.sesi()).data.langganan;
const t1 = (await L.tawarTambahan(b.id, minta('delivery'))).data;
cek(t1.total === String(29000 + paket) && t1.baris.length === 2 && t1.berikutnya === null && !!t1.biaya_lain, `tawaran pertama ${JSON.stringify(t1)}`);
cek((await L.sesi()).data.langganan.status === 'coba' && !(await milik()).punya.length, 'baru nanya harga kok udah kebeli');
cek(kode(await beli('delivery', {}, { tagih: '1' })) === 'harga_berubah' && !(await milik()).punya.length, 'harga dari layar dipercaya');
const m1 = minta('delivery');
const dua = await Promise.all([1, 2].map(() => bayar(b.id, { ...m1, id_kirim: 'sama', tagih: t1.total })));
cek(dua.every((x) => x.ok) && (await milik()).tagihan.length === 1 && (await milik()).punya.length === 1, 'ketekan dua kali jadi dua tagihan');
const sesudah = (await L.sesi()).data.langganan;
cek(sesudah.status === 'aktif' && hari(coba.berakhir, sesudah.berakhir) >= 28, 'sisa masa coba hangus');
// Contoh hitungan di rencana: paket + kurir + pembayaran + 100 saran = 152.000.
cek((await beli('pay_auto')).ok && (await beli('ai_dispatch')).ok, 'beli kedua ditolak');
cek((await milik()).tagihan.reduce((a, x) => a + Number(x.total), 0) === 152000, 'nggak sama dengan contoh hitungan di rencana');
cek((await milik()).tagihan.every((x) => x.baris.reduce((a, y) => a + Number(y.jumlah), 0) === Number(x.total)), 'total nggak sama dengan barisnya');
// Kuota nambah di dompet yang sama, dan syaratnya diperiksa.
await beli('ai_dispatch', { jumlah: 3 });
cek((await milik()).punya.filter((p) => p.kunci === 'ai_dispatch').length === 1 && (await milik()).punya.find((p) => p.kunci === 'ai_dispatch').saldo === 400, 'kuota salah jumlah');
cek(kode(await beli('wa_credits')) === 'isian_salah', 'kuota WA kebeli tanpa pesan otomatis');
cek(kode(await beli('kds')) === 'isian_salah' && kode(await beli('qr_order', { cabang: [b.cabang[0].id] })) === 'isian_salah', 'fitur dapur kebeli laundry');
for (const j of [0, -1, 1.5, 11, NaN, '2']) cek(!(await beli('ai_dispatch', { jumlah: j })).ok, `jumlah ${j} lolos`);
// Perpanjang disambung dari tanggal habisnya, dan paket ikut kalau habis duluan.
const kurir = (await milik()).punya.find((p) => p.kunci === 'delivery');
const t2 = (await L.tawarTambahan(b.id, minta('delivery', { punya: kurir.id }))).data;
cek(hari(kurir.sampai, t2.sampai) >= 28 && t2.baris.length === 2, `perpanjangan ${JSON.stringify(t2)}`);
await beli('delivery', { punya: kurir.id, perpanjang: true });
const kurir2 = (await milik()).punya.filter((p) => p.kunci === 'delivery');
cek(kurir2.length === 1 && kurir2[0].sampai === t2.sampai && kurir2[0].perpanjang, 'perpanjangan bikin catatan baru');
cek(+new Date((await L.sesi()).data.langganan.berakhir) >= +new Date(t2.sampai), 'paket habis duluan dari fiturnya');
cek((await L.aturPerpanjang(b.id, kurir.id, false)).ok && !(await milik()).punya.find((p) => p.id === kurir.id).perpanjang, 'perpanjangan nggak bisa dimatiin');
// Yang sudah habis mulai dari hari ini lagi, dan yang bergantung padanya ikut tertahan.
atur((r) => { r.tambahanku.punya.find((p) => p.kunci === 'delivery').sampai = new Date(Date.now() - 86400000).toISOString(); });
cek(kode(await beli('ai_dispatch')) === 'isian_salah', 'kuota kebeli padahal kurirnya udah habis');
cek(kode(await L.aturPerpanjang(b.id, kurir.id, true)) === 'tidak_ada', 'yang udah habis masih bisa diperpanjang otomatis');
await beli('delivery');
cek(hari(Date.now(), (await milik()).punya.find((p) => p.kunci === 'delivery').sampai) >= 28, 'mulai lagi dari tanggal lama');
// Sekali beli nggak bisa dobel. Jatah karyawan boleh.
cek((await beli('brand_receipt')).ok && kode(await beli('brand_receipt')) === 'isian_salah', 'sekali beli kebeli dua kali');
await beli('staff5', { jumlah: 2 });
cek((await milik()).punya.filter((p) => p.kunci === 'staff5').length === 2, 'jatah karyawan salah jumlah');
// Tiap cabang dihitung sendiri.
await buka('kafe');
const [c1] = b.cabang;
cek(kode(await beli('kds')) === 'isian_salah' && kode(await beli('kds', { cabang: ['bukan'] })) === 'isian_salah' && kode(await beli('kds', { cabang: [c1.id, c1.id] })) === 'isian_salah', 'cabangnya nggak diperiksa');
const semua = b.cabang.map((c) => c.id);
const t3 = (await L.tawarTambahan(b.id, minta('kds', { cabang: semua }))).data;
cek(Number(t3.baris[0].jumlah) === 25000 * semua.length, 'harga per cabang salah');
await beli('kds', { cabang: semua });
cek((await milik()).punya.length === semua.length, 'cabangnya nggak kecatat satu-satu');
// Karyawan nggak bisa lihat harga, apalagi beli.
for (const p of contoh.daftarPeran().filter((x) => x.id !== 'pemilik')) {
  contoh.gantiPeran(p.id);
  cek(kode(await L.tambahanUsaha(b.id)) === 'tidak_diizinkan' && kode(await L.tawarTambahan(b.id, minta('loyalty'))) === 'tidak_diizinkan' && kode(await bayar(b.id, { ...minta('loyalty'), id_kirim: 'x', tagih: '29000' })) === 'tidak_diizinkan', `${p.nama} bisa belanja fitur`);
}
contoh.gantiPeran('pemilik');
atur((r, s) => { s.bantuan = 'Petugas'; });
cek(kode(await bayar(b.id, { ...minta('loyalty'), id_kirim: 'x', tagih: '29000' })) === 'tidak_diizinkan', 'petugas bantuan bisa membelikan');
cek(peta.tambahan.length === 25, 'peta berubah');
/* WA otomatis dan kuotanya dimatikan pemilik: nggak dipajang dan nggak disaranin, tapi balik sendiri kalau dibuka dari admin. */
cek([...T.DISIMPAN].sort().join() === 'wa_auto,wa_credits', 'yang disimpan berubah');
for (const kunci of T.DISIMPAN) { cek(!T.layakTampil({ kunci, dibuka: false }) && !T.layakTampil({ kunci, dibuka: false }, ['staff5']), `${kunci} masih dipajang`); cek(T.layakTampil({ kunci, dibuka: true }) && T.layakTampil({ kunci, dibuka: false }, [kunci]), `${kunci} nggak balik waktu dibuka`); }
cek(semuaSub.every((s) => !T.saranTambahan(s, ['staff5', 'outlet1', 'brand_receipt', 'setup'], []).some((t) => T.DISIMPAN.has(t.kunci))), 'saran masih nawarin WA otomatis');
/* Yang diubah tim dari admin harus sampai ke daftar beli: nama, harga, tulisannya, dan jasa baru. */
const { pasangSetelan } = await import('./setelan.ts');
const setelan = (tambahan, addons) => ({ settings: {}, plans: [], addons, changes: { tambahan } });
const jasa = { nama: 'Foto menu', guna: 'x', tagihan: 'jasa', harga: '200000', per: 'sesi', butuh: ['support'], lingkup: 'usaha', isi: 1, jatah: null, letak: 'Bantuan', hasil: 'Sepuluh foto.', berhenti: 'Selesai.' };
pasangSetelan(setelan([{ id: 'setup', hasil: 'Sesi 90 menit.', berhenti: 'Tutup.', letak: 'Bantuan baru' }, { id: 'jasa_a', ...jasa }, { id: 'jasa_b', ...jasa, nama: 'Belum dibuka' }],
  [{ id: 'setup', name: 'Disiapin bareng', price: '160000', on_sale: true }, { id: 'jasa_a', name: 'Foto menu', price: '210000', on_sale: true }, { id: 'jasa_b', name: 'Belum dibuka', price: '1', on_sale: false }]));
const siap = T.cariTambahan('setup'); cek(siap.nama === 'Disiapin bareng' && siap.harga === 160000, 'nama dan harga baru'); cek(siap.hasil === 'Sesi 90 menit.' && siap.berhenti === 'Tutup.' && siap.letak === 'Bantuan baru', 'tulisan dari admin');
const tampil = (d) => T.perKelompok(T.katalogTambahan().filter((t) => T.layakTampil(t, d))); const bantu = (d) => tampil(d).find((k) => k.kunci === 'bantu').isi.map((t) => t.kunci);
cek(bantu().includes('jasa_a') && !bantu().includes('jasa_b'), 'jasa baru masuk Dibantu tim kami'); cek(bantu(['jasa_b']).includes('jasa_b') && !bantu(['jasa_b']).includes('jasa_a'), 'peserta uji lihat punyanya');
cek(T.cariTambahan('jasa_a').harga === 210000 && T.satuanHarga(T.cariTambahan('jasa_a')) === 'sekali sesi', 'harga jasa'); cek(tampil().reduce((n, k) => n + k.isi.length, 0) === 26 - T.MASUK_PAKET.size - T.DISIMPAN.size, 'nggak ada yang ketinggalan'); cek([...T.MASUK_PAKET].every((k) => T.katalogTambahan().some((t) => t.kunci === k)) && !T.layakTampil({ kunci: 'loyalty', dibuka: true }, ['loyalty']), 'yang masuk paket tetap di katalog tapi nggak dijual');
pasangSetelan(setelan([{ id: 'jasa_a', hapus: true }], [])); cek(T.cariTambahan('jasa_a').nama === 'Fitur lama', 'yang dihapus nggak bikin rusak'); cek(T.cariTambahan('setup').hasil === 'Satu sesi sampai 60 menit.', 'balik ke bawaan');
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan beli fitur tambahan`);
process.exitCode = salah ? 1 : 0;
