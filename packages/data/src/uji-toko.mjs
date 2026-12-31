// Uji toko online di data contoh, kasusnya sama dengan storefront_test.go. Jalankan: node src/uji-toko.mjs
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { baca, tulis } = await import('./simpanan.ts');
const T = await import('./toko.ts');
const { halamanPeraga } = await import('./toko-peraga.ts');
let [salah, jumlah] = [0, 0];
const cek = (dapat, harap, teks) => { jumlah += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { salah += 1; console.log(`GAGAL ${teks}: ${a} seharusnya ${b}`); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const isi = (h) => { if (!h.ok) throw new Error(JSON.stringify(h.galat)); return h.data; };
const ubah = (f) => { const s = baca(); f(s.ruang[s.aktif]); tulis(s); };
contoh.buka('warung');
const b = isi(await L.sesi()).bisnis[0], c = b.cabang[0].id, lain = b.cabang[1].id;
const modul = async () => isi(await L.modul(b.id, null)).map((m) => m.kunci);
const beli = (sampai) => ubah((r) => { (r.tambahanku ??= { punya: [], tagihan: [] }).punya = [{ id: 'toko-uji', kunci: 'storefront', cabang_id: null, jumlah: 1, saldo: null, sampai, perpanjang: false, dibeli: new Date().toISOString() }]; });

/* Rupa tokonya */
const terang = (h) => { const [r, g, x] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * x; };
const beda = (p, q) => { const [x, y] = [terang(p), terang(q)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const t of T.ATURAN_TOKO.template) for (const n of T.ATURAN_TOKO.tema.tone) { const g = T.gayaNada(t.tema, n.kunci); for (const [alas, teks] of [['--tk-latar', '--tk-di-latar'], ['--tk-kartu', '--tk-di-kartu'], ['--tk-utama', '--tk-di-utama']]) if (g[alas]?.startsWith('#') && g[teks]?.startsWith('#')) cek(beda(g[alas], g[teks]) >= 4.5, true, `${t.kunci} ${n.kunci} ${alas} kebaca`); }
for (const t of T.ATURAN_TOKO.template) { const h = halamanPeraga(t.kunci); cek([h.content.theme.template, h.content.blocks.length > 3, h.items.length > 2], [t.kunci, true, true], `toko peraga ${t.kunci}`); }
{
  const dasar = halamanPeraga('segar').content, isian = { ...dasar, blocks: dasar.blocks.map((x) => (x.kind === 'banner' ? { ...x, title: 'Punyaku sendiri' } : x)) };
  const baru = T.gantiTemplate(isian, 'studio');
  cek([baru.blocks.find((x) => x.kind === 'banner').title, baru.theme.template], ['Punyaku sendiri', 'studio'], 'tulisan sendiri dibawa waktu ganti template');
  cek(T.gantiTemplate(T.gantiTemplate({ ...dasar, blocks: [] }, 'segar'), 'hangat').blocks.find((x) => x.kind === 'banner').title, T.ATURAN_TOKO.template.find((x) => x.kunci === 'hangat').susunan.find((x) => x.kind === 'banner').title, 'kalimat bawaan ikut templatenya');
}
cek([T.usulAlamat('Toko  Bu Sari & Co.'), T.usulAlamat('é'.repeat(40)).length <= 30, T.usulAlamat('--a--')], ['toko-bu-sari-co', true, 'a'], 'usul alamat');

/* Bikin dan terbit */
cek(kode(await L.toko(c)), 'tidak_diizinkan', 'fiturnya belum dinyalain');
isi(await L.aturFitur(b.id, 'toko_online', true));
let t = isi(await L.toko(c)); cek([t.status, t.addon, t.recordable, t.shown_limit], ['unmade', false, true, T.ATURAN_TOKO.batas.tampil_gratis], 'belum dibuat');
const simpan = async (x) => L.simpanToko(c, t.version, { ...t.draft, ...x });
cek([kode(await simpan({ title: 'Sh0pee Murah' })), kode(await simpan({ title: ' ' })), kode(await simpan({ links: [{ kind: 'shopee', value: 'https://jahat.com/shopee.co.id' }] })), kode(await simpan({ receive: { pickup: false, courier: false, parcel: false, areas: [] } })), kode(await L.simpanToko(c, 9, t.draft))], ['isian_salah', 'isian_salah', 'isian_salah', 'isian_salah', 'berubah'], 'isian ngawur');
t = isi(await simpan({ title: 'Warung Uji', links: [{ kind: 'whatsapp', value: '0812 3456 7890' }, { kind: 'instagram', value: '' }] }));
cek([t.draft.links, t.version, isi(await L.toko(lain)).here, kode(await L.simpanToko(lain, t.version, t.draft))], [[{ kind: 'whatsapp', value: '+6281234567890' }], 1, false, 'other_outlet'], 'tersimpan di satu cabang');
cek([kode(await L.terbitkanToko(c, 1)), kode(await L.alamatToko(c, 'Toko Ku')), kode(await L.alamatToko(c, 'admin'))], ['isian_salah', 'isian_salah', 'isian_salah'], 'alamatnya');
t = isi(await L.alamatToko(c, 'warung-uji')); cek(kode(await L.terbitkanToko(c, t.version)), 'no_products', 'tanpa barang');
const barang = isi(await L.barangToko(c, { cari: '' })).items, atur = (x, y) => L.aturBarangToko(c, x.product_id, { shown: true, featured: false, story: '', images: [], links: [], ...y });
cek([kode(await atur(barang[0], { links: [{ kind: 'tokopedia', value: 'https://tokopedia.com' }] })), isi(await atur(barang[0], { images: ['bukan-fotoku'] })).images], ['isian_salah', []], 'tautan dan foto orang');
t = isi(await L.terbitkanToko(c, isi(await L.toko(c)).version));
cek([t.status, t.waiting_orders, t.unread_chats, kode(await L.balasChatToko(c, isi(await L.chatToko(c)).items[0].id, { id: 'x', text: 'Halo' })), (await modul()).includes('pesanan')], ['live', 1, 1, 'perlu_tambahan', false], 'terbit tanpa fitur tambahan');

/* Pesanan dan chat */
beli(new Date(Date.now() + 86400000).toISOString());
cek([isi(await L.toko(c)).shown_limit, (await modul()).includes('pesanan')], [T.ATURAN_TOKO.batas.tampil, true], 'papan pesanannya ikut nyala');
let p = isi(await L.pesananToko(c)).items[0];
const semua = async () => { const s = baca(); return s.ruang[s.aktif].cabang[c].kerjaan.length; }, awal = await semua();
cek([kode(await L.terimaPesananToko(c, p.id, { total: '1' })), await semua()], ['harga_berubah', awal], 'total karangan ditolak');
isi(await L.terimaPesananToko(c, p.id, { total: p.total }));
cek([kode(await L.terimaPesananToko(c, p.id, { total: p.total })), kode(await L.tolakPesananToko(c, p.id, 'Habis')), await semua()], ['sudah_lewat', 'sudah_lewat', awal + 1], 'cuma jadi satu pesanan');
p = isi(await L.pesananToko(c)).items[0]; cek([p.status, !!p.stage, isi(await L.toko(c)).waiting_orders, isi(await L.resiToko(c, p.id, { shipped_with: 'JNE', tracking: 'X1' })).tracking], ['accepted', true, 0, 'X1'], 'sesudah diterima');
const obrol = isi(await L.chatToko(c)).items[0]; isi(await L.bacaChatToko(c, obrol.id)); isi(await L.balasChatToko(c, obrol.id, { id: 'pesan-1', text: 'Masih ada' }));
cek([isi(await L.toko(c)).unread_chats, isi(await L.isiChatToko(c, obrol.id)).items.length, isi(await L.chatToko(c)).items[0].mine], [0, 2, true], 'chat dibalas');
isi(await L.blokirChatToko(c, obrol.id, true)); cek(kode(await L.balasChatToko(c, obrol.id, { id: 'pesan-2', text: 'Halo' })), 'chat_blocked', 'yang diblokir');
beli(new Date(Date.now() - 86400000).toISOString());
cek([(await modul()).includes('pesanan'), isi(await L.toko(c)).addon], [true, false], 'pesanan yang belum beres tetap bisa diurus');
cek(kode(await L.aturFitur(b.id, 'toko_online', false)), 'masih_dipakai', 'belum bisa dimatiin');
ubah((r) => { r.toko.pesanan = []; r.cabang[c].kerjaan = r.cabang[c].kerjaan.filter((k) => !k.judul.startsWith('Toko online')); }); cek(kode(await L.aturFitur(b.id, 'toko_online', false)), 'ok', 'sesudah beres bisa dimatiin'); cek((await modul()).includes('pesanan'), false, 'sesudah beres papannya tutup lagi');
console.log(salah ? `${salah} dari ${jumlah} gagal` : `${jumlah} cek toko online lolos`);
process.exit(salah ? 1 : 0);
