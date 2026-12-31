// Toko online dari bikin, dicek tim, dibeli orang, sampai diterima, lewat penerjemah yang sama dengan layar pemilik, tim, dan pembeli, ke server percobaan. Kurir dan bayarnya tiruan.
// Jalankan: ALAMAT_ADMIN=http://127.0.0.1:8081 ALAMAT_UJI=http://127.0.0.1:8080 ASAL_ADMIN=http://localhost:3002 ASAL_UJI=http://localhost:3001 ASAL_SITUS=http://localhost:3000 PERINTAH_BAYAR=./pay UNDANGAN=<kode dari admin buat> node src/uji-server-toko-online.mjs
import './uji-muat.mjs';
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
const { ALAMAT_ADMIN, ALAMAT_UJI, ASAL_ADMIN = 'http://localhost:3002', ASAL_UJI = 'http://localhost:3001', ASAL_SITUS = 'http://localhost:3000', UNDANGAN, PERINTAH_BAYAR } = process.env;
if (!ALAMAT_ADMIN || !ALAMAT_UJI || !UNDANGAN || !PERINTAH_BAYAR) { console.log('Dilewati: isi ALAMAT_ADMIN, ALAMAT_UJI, PERINTAH_BAYAR, dan UNDANGAN'); process.exit(0); }
for (const a of [ALAMAT_ADMIN, ALAMAT_UJI]) if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(a)) { console.log('Cuma boleh ke server di laptop sendiri'); process.exit(1); }
const kotak = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = kotak(); globalThis.sessionStorage = kotak();
globalThis.FileReader = class { readAsDataURL(b) { b.arrayBuffer().then((x) => { this.result = `data:${b.type};base64,${Buffer.from(x).toString('base64')}`; this.onload(); }); } };
const { buatLayananAdminServer } = await import('./layanan-admin-server.ts');
const { buatLayananServer } = await import('./layanan-server.ts');
const { buatPembeli } = await import('./belanja.ts');
const asli = globalThis.fetch;
/** Tiap orang punya cookie dan alamat asal sendiri, seperti di browser. Pembeli nggak pernah bawa cookie. */
const orang = (Origin) => { const jar = new Map(); return async (url, o) => { if (o.method !== 'GET') await new Promise((r) => setTimeout(r, 60)); const r = await asli(url, { ...o, headers: { ...o.headers, Origin, ...(jar.size && { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }) } }); for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar.set(k, v.join('=')); } return r; }; };
const pakai = (f, isi) => new Proxy(isi, { get: (t, k) => (typeof t[k] === 'function' ? (...x) => { globalThis.fetch = f; return t[k](...x); } : t[k]) });
let [n, gagal] = [0, 0];
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a?.slice(0, 500)} seharusnya ${b?.slice(0, 300)}`); } };
const isi = (nama, h) => { n += 1; if (!h.ok) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(h.galat)}`); } return h.data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const acak = () => randomBytes(32).toString('base64url');
const JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCACWAMgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwBtFFFQeaFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAf/2Q==';

/* Tim masuk */
const HURUF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const totp = (kunci) => { const bit = [...kunci.replace(/\s/g, '')].map((c) => HURUF.indexOf(c).toString(2).padStart(5, '0')).join(''), h = createHmac('sha1', Buffer.from(bit.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(Buffer.from(Math.floor(Date.now() / 30000).toString(16).padStart(16, '0'), 'hex')).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const A = pakai(orang(ASAL_ADMIN), buatLayananAdminServer(ALAMAT_ADMIN));
const und = isi('undangan', await A.bukaUndangan(UNDANGAN)), siap = isi('siapkan akun', await A.siapkanAkun(UNDANGAN, 'lampu taman di sudut kota', totp(und.kunci)));
isi('masuk', await A.masuk(und.email, 'lampu taman di sudut kota')); isi('kode', await A.kodeMasuk(siap.cadangan[0]));

/* Pemilik menyusun */
const L = pakai(orang(ASAL_UJI), buatLayananServer(ALAMAT_UJI)), ekor = String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
const s = isi('daftar', await L.daftar({ nama: 'Pemilik Uji', nomor_wa: `0812${ekor}`, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true, usaha: { nama_usaha: 'Toko Uji', subkategori: 'kelontong', jumlah_cabang: 1, modul_tambahan: [] }, pengajuan: null }));
const b = s.bisnis[0], c = b.cabang[0].id;
const beras = isi('barang', await L.tambahBarang(c, { jenis: 'barang', nama: 'Beras', satuan_dasar: 'kg', harga: '14000', stok: '50', modal: '98761' })), gula = isi('barang', await L.tambahBarang(c, { jenis: 'barang', nama: 'Gula rahasia', satuan_dasar: 'kg', harga: '17000', stok: '20' }));
cek('belum nyala', (await L.toko(c)).ok, false); isi('nyalain', await L.aturFitur(b.id, 'toko_online', true));
let t = isi('toko', await L.toko(c)); cek('awalnya', [t.status, t.addon, t.version, t.here], ['unmade', false, 0, true]);
const salah = await L.simpanToko(c, 0, { ...t.draft, title: 'Bank BCA', links: [{ kind: 'shopee', value: 'https://jahat.com/x' }] });
cek('salahnya nempel di kolomnya', [kode(salah), Object.keys(salah.galat?.isian ?? {}).sort()], ['isian_salah', ['links.shopee', 'title']]);
t = isi('simpan', await L.simpanToko(c, 0, { ...t.draft, title: 'Warung Uji', links: [{ kind: 'whatsapp', value: '081234567890' }], receive: { pickup: true, courier: true, parcel: true, areas: [{ name: 'Dalam kota', fee: '10000' }] } }));
cek('versi lama', kode(await L.simpanToko(c, 0, t.draft)), 'berubah');
const slug = `uji-${ekor}`; cek('alamat terlarang', kode(await L.alamatToko(c, 'admin')), 'isian_salah'); t = isi('alamat', await L.alamatToko(c, slug));
const foto = isi('foto', await L.tambahFotoToko(c, { large: JPEG, small: JPEG }));
cek('foto palsu', (await L.tambahFotoToko(c, { large: 'aGFsbw==', small: 'aGFsbw==' })).ok, false);
cek('gambarnya', isi('gambar', await L.gambarToko(c, foto.id, false)).startsWith('data:image/jpeg'));
isi('tampilin', await L.aturBarangToko(c, beras.id, { shown: true, featured: true, story: 'Pulen', images: [foto.id], links: [] }));
cek('barangnya', isi('barang', await L.barangToko(c, { cari: 'ber' })).items.map((x) => [x.name, x.shown, x.featured, x.images.length]), [['Beras', true, true, 1]]);
cek('foto dipakai', kode(await L.hapusFotoToko(c, foto.id)) !== 'ok'); isi('pratinjau', await L.contohToko(c));
const pembeli = (slug_ = slug) => pakai(orang(ASAL_SITUS), buatPembeli(ALAMAT_UJI, slug_)), P = pembeli();
cek('belum terbit', (await P.halaman()).ok, false);
t = isi('terbit', await L.terbitkanToko(c, isi('toko', await L.toko(c)).version)); cek('nunggu tim', [t.status, (await P.halaman()).ok], ['waiting', false]);

/* Tim mengecek */
let k = isi('daftar toko', await A.daftarToko()).find((x) => x.alamat === slug); cek('di tim', [k?.status, k?.diajukan?.title, k?.nama_usaha], ['menunggu', 'Warung Uji', 'Toko Uji']);
const lihat = isi('barang di tim', await A.barangToko(k.id)); cek('tim lihat yang dipajang aja', [lihat.map((x) => x.name), JSON.stringify(lihat).includes('98761')], [['Beras'], false]);
cek('foto di tim', isi('foto', await A.fotoToko(k.id, foto.id)).jpeg.length > 100);
cek('versi ngawur', kode(await A.putuskanToko(k.id, { putusan: 'setuju', alasan: '', versi: 999 })) !== 'ok'); isi('setuju', await A.putuskanToko(k.id, { putusan: 'setuju', alasan: '', versi: k.versi }));
const h = isi('halaman', await P.halaman()); cek('yang dilihat pembeli', [h.content.title, h.items.map((x) => x.name), h.orders, h.chat, JSON.stringify(h).includes('98761'), JSON.stringify(h).includes('rahasia')], ['Warung Uji', ['Beras'], false, false, false, false]);
cek('foto buat pembeli', (await asli(P.gambar(foto.id))).status, 200); P.tekan('whatsapp');
const barisnya = [{ product_id: beras.id, unit_id: beras.satuan[0].id, quantity: 2, note: '' }];
const pesan = (o = {}) => ({ id: crypto.randomUUID(), key: acak(), name: 'Rani', phone: '081298765432', address: '', note: 'Bungkus rapi', receive: 'pickup', area: '', pay: 'whatsapp', lines: barisnya, total: '28000', ...o });
cek('tanpa fitur tambahan', (await P.pesan(pesan())).ok, false);

/* Fitur tambahannya: tertutup sampai tim membuka */
const minta = { kunci: 'storefront', cabang: [], jumlah: 1, perpanjang: false, punya: null };
isi('tutup jualan', await A.simpan('tambahan', 'storefront', { rilis: 'draf', dijual: false }, { alasan: 'Uji' })); cek('belum dijual', kode(await L.tawarTambahan(b.id, minta)) !== 'ok'); isi('buka jualan', await A.simpan('tambahan', 'storefront', { rilis: 'umum', dijual: true }, { alasan: 'Uji' }));
const harga = isi('tawar', await L.tawarTambahan(b.id, minta)); cek('harganya', [harga.baris.map((x) => x.jumlah), harga.total], [['39000', '69000'], '108000']);
const tagih = isi('bayar', await L.mulaiBayar(b.id, { untuk: { jenis: 'tambahan', ...minta }, id_kirim: crypto.randomUUID(), tagih: harga.total })); execFileSync(PERINTAH_BAYAR, [tagih.nomor, 'settlement']); isi('lunas', await L.cekBayar(b.id, tagih.id));
await L.sesi(); cek('papan pesanan ikut nyala', isi('modul', await L.modul(b.id, c)).some((x) => x.kunci === 'pesanan'));

/* Pesanan */
const segar = pembeli(); for (let i = 0; i < 40 && !(await segar.halaman()).data?.orders; i += 1) await new Promise((r) => setTimeout(r, 1000));
const g = isi('hitung', await P.hitung({ lines: barisnya, receive: 'courier', area: 'Dalam kota' })); cek('hitungannya', [g.goods, g.shipping, g.total], ['28000', '10000', '38000']);
cek('total diakali', kode(await P.pesan(pesan({ total: '1' }))), 'total_changed'); cek('barang tersembunyi', (await P.pesan(pesan({ lines: [{ ...barisnya[0], product_id: gula.id, unit_id: gula.satuan[0].id }], total: '34000' }))).ok, false);
const kirim = pesan(), kunci = { id: kirim.id, key: kirim.key }, jadi = isi('pesan', await P.pesan(kirim)); cek('dikirim dua kali', isi('ulang', await P.pesan(kirim)).number, jadi.number);
cek('kunci orang lain', (await P.lihat({ id: kirim.id, key: acak() })).ok, false); cek('nunggu', isi('lihat', await P.lihat(kunci)).status, 'pending');
await L.toko(c); let o = isi('pesanan', await L.pesananToko(c)).items; cek('di toko', [o.length, o[0].status, o[0].name, o[0].total, o[0].lines.length], [1, 'pending', 'Rani', '28000', 1]);
cek('terima total salah', kode(await L.terimaPesananToko(c, kirim.id, { total: '27000' })) !== 'ok'); const oke = isi('terima', await L.terimaPesananToko(c, kirim.id, { total: '28000' }));
cek('jadi pesanan', [oke.status, !!oke.order_id, isi('lihat', await P.lihat(kunci)).status], ['accepted', true, 'accepted']); cek('terima dua kali', (await L.terimaPesananToko(c, kirim.id, { total: '28000' })).ok, false);
const papan = isi('papan', await L.kerjaan(c, 'pesanan')); cek('ada di papan', papan.isi.some((x) => x.id === oke.order_id)); cek('dimatiin waktu ada pesanan', (await L.aturFitur(b.id, 'toko_online', false)).ok, false);
isi('resi', await L.resiToko(c, kirim.id, { shipped_with: 'JNE', tracking: 'JP123' })); cek('resinya', isi('lihat', await P.lihat(kunci)).tracking, 'JP123');
const dua = pesan(); isi('pesan', await P.pesan(dua)); isi('tolak', await L.tolakPesananToko(c, dua.id, 'Stoknya habis')); cek('ditolak', isi('lihat', await P.lihat({ id: dua.id, key: dua.key })).reason, 'Stoknya habis');
const tiga = pesan(); isi('pesan', await P.pesan(tiga)); cek('dibatalin', isi('batal', await P.batal({ id: tiga.id, key: tiga.key })).status, 'cancelled');

/* Chat, langsung sampai tanpa bertanya terus */
const ck = { id: crypto.randomUUID(), key: acak() }; let bunyi = 0; isi('chat', await P.kirimChat({ ...ck, name: 'Rani', message_id: crypto.randomUUID(), text: 'Masih ada kak?' }));
const lepas = P.dengarChat(ck, { berubah: () => { bunyi += 1; }, sambung: () => {} }); await new Promise((r) => setTimeout(r, 1500)); const awal = bunyi;
const kotakMasuk = isi('daftar chat', await L.chatToko(c)).items; cek('belum dibaca', [kotakMasuk.length, kotakMasuk[0].unread, isi('toko', await L.toko(c)).unread_chats], [1, 1, 1]);
isi('balas', await L.balasChatToko(c, kotakMasuk[0].id, { id: crypto.randomUUID(), text: 'Masih, kak' })); isi('baca', await L.bacaChatToko(c, kotakMasuk[0].id)); for (let i = 0; i < 30 && bunyi === awal; i += 1) await new Promise((r) => setTimeout(r, 100));
cek('balasannya didorong ke pembeli', bunyi > awal); cek('obrolannya', isi('baca', await P.bacaChat(ck)).messages.map((x) => [x.from, x.text]), [['buyer', 'Masih ada kak?'], ['shop', 'Masih, kak']]); cek('sudah dibaca', isi('toko', await L.toko(c)).unread_chats, 0);
cek('chat orang lain', (await P.bacaChat({ id: ck.id, key: acak() })).ok, false); isi('blokir', await L.blokirChatToko(c, kotakMasuk[0].id, true)); cek('diblokir', (await P.kirimChat({ ...ck, name: 'Rani', message_id: crypto.randomUUID(), text: 'Halo' })).ok, false); lepas();

/* Laporan, tutup sementara, dan ditutup tim */
isi('lapor', await P.lapor({ reason: 'fake', note: 'Barangnya beda' })); k = isi('daftar toko', await A.daftarToko()).find((x) => x.alamat === slug); cek('laporannya sampai', k.laporan.map((x) => x.alasan), ['fake']); isi('laporan dicek', await A.cekLaporanToko(k.id));
isi('tutup', await L.bukaToko(c, false)); cek('lagi tutup', (await P.pesan(pesan())).ok, false); isi('buka', await L.bukaToko(c, true));
cek('tutup tanpa alasan', (await A.putuskanToko(k.id, { putusan: 'tutup', alasan: '', versi: k.versi })).ok, false); k = isi('daftar toko', await A.daftarToko()).find((x) => x.alamat === slug); isi('ditutup tim', await A.putuskanToko(k.id, { putusan: 'tutup', alasan: 'Uji tutup', versi: k.versi }));
t = isi('toko', await L.toko(c)); cek('alasannya sampai ke pemilik', [t.status, t.note], ['blocked', 'Uji tutup']); cek('pesanan baru ditolak', (await P.pesan(pesan())).ok, false);
cek('klik kehitung', t.clicks.some((x) => x.way === 'whatsapp'));
isi('jualan ditutup lagi', await A.simpan('tambahan', 'storefront', { dijual: false }, { alasan: 'Uji' }));
console.log(gagal ? `${gagal} dari ${n} gagal` : `${n} cek toko online lewat server lolos`);
process.exit(gagal ? 1 : 0);
