// Uji jualan tanpa internet dengan SQLite asli: HP mati di tengah, jawaban hilang, memori penuh, jam mundur, ganti orang. Jalankan: node src/uji-putus.mjs
import './uji-muat.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const { buatPutus } = await import('./putus.ts');
const { kotakSql } = await import('./kotak-sql.ts');
let n = 0, gagal = 0; const cek = (nama, b) => { n += 1; if (!b) { gagal += 1; console.log('GAGAL', nama); } };
const map = mkdtempSync(join(tmpdir(), 'bantu-putus-'));
let nomor = 0; const buka = (nama) => { const db = new DatabaseSync(join(map, nama)); return { db, k: kotakSql({ jalan: (s, i = []) => { db.prepare(s).run(...i); }, semua: (s, i = []) => db.prepare(s).all(...i) }), tutup: () => db.close() }; };
const uuid = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const barang = (id, harga, stok, x = {}) => ({ id, nama: id, jenis: 'barang', kelompok: null, stok, satuan_dasar: 'pcs', satuan: [{ id: `${id}-s`, nama: 'pcs', faktor: '1', harga }], grosir: [], isi_paket: [], minimum: null, modal: null, ...x });
const B = [barang('mi', '3500', '100000'), barang('beras', '16000', '100000', { grosir: [{ min: '10', harga: '15000' }] }), barang('sabun', '4000', '2')];
const nota = (id, pilih, bayar, x = {}) => ({ id_kirim: id, isi: pilih.map(([b, j, y]) => ({ barang_id: b, satuan_id: `${b}-s`, jumlah: j, ...y })), cara_bayar: 'tunai', diterima: String(bayar), ...x });
const RINA = { user: 'rina', nama: 'Rina', bisnis: 'b', cabang: 'c' }, DODI = { user: 'dodi', nama: 'Dodi', bisnis: 'b', cabang: 'c' };

/** Server tiruan dengan aturan yang sama dengan apps/api/internal/sales/offline.go. Yang asli diuji uji-server-hp.mjs. */
function server() {
  const S = { jam: Date.UTC(2026, 11, 27, 3), siapa: 'rina', putus: false, hilang: 0, tolak: null, izin: new Map(), buku: new Map(), tunggu: new Map(), lihat: [] };
  const catat = (id, total, siapa) => { if (!S.buku.has(id)) S.buku.set(id, { total, siapa, kali: 0 }); S.buku.get(id).kali += 1; };
  S.jual = async (id, total) => { if (S.putus) return 'jaringan'; if (!S.buku.has(id)) catat(id, total, S.siapa); if (S.hilang && Math.random() < S.hilang) return 'jaringan'; return 'ok'; };
  S.izinPutus = async () => { if (S.putus) return { ok: false, galat: { kode: 'jaringan', pesan: '', isian: {} } }; const id = `z${S.izin.size}`; S.izin.set(id, { siapa: S.siapa, urut: 0 }); return { ok: true, data: { id, kunci: `k${id}`, shift_id: 'laci', terbit: new Date(S.jam).toISOString(), habis: new Date(S.jam + 8 * 3600000).toISOString(), maks_nota: 100, maks_total: '5000000' } }; };
  S.kirimPutus = async (_c, k) => {
    if (S.putus) return { ok: false, galat: { kode: 'jaringan', pesan: '', isian: {} } };
    if (S.tolak) return { ok: false, galat: { kode: S.tolak, pesan: 'ditolak', isian: {} } };
    const z = S.izin.get(k.izin_id); if (!z || k.kunci !== `k${k.izin_id}` || k.isi.length > 20) throw new Error('kiriman ngawur');
    const jadi = k.isi.map((x) => {
      S.lihat.push(x);
      if (S.tunggu.has(x.id)) return { id: x.id, status: 'dicek', nomor: null, kode: null, pesan: null };
      if (!S.buku.has(x.id)) { if (z.siapa !== S.siapa || x.urut !== z.urut + 1) { S.tunggu.set(x.id, x); z.urut = Math.max(z.urut, x.urut); return { id: x.id, status: 'dicek', nomor: null, kode: 'SEQUENCE_GAP', pesan: 'cek' }; } catat(x.id, x.total, z.siapa); }
      z.urut = Math.max(z.urut, x.urut);
      return { id: x.id, status: 'masuk', nomor: 'A-1', kode: null, pesan: null };
    });
    if (S.hilang && Math.random() < S.hilang) throw new Error('jawabannya hilang');
    return { ok: true, data: jadi };
  };
  return S;
}
const mesin = (S, geser = { n: 0 }) => buatPutus({ kirim: S, jam: () => S.jam + geser.n });

{ /* Dasar */
  const S = server(), { k, tutup } = buka('a.db'), P = mesin(S);
  cek('belum ada izin', !P.jual(k, RINA, nota(uuid(1), [['mi', '1']], 5000), B, true).ok && P.halangan(k, 'rina') !== null);
  cek('tanpa database aman ditolak', !P.jual(null, RINA, nota(uuid(1), [['mi', '1']], 5000), B, true).ok);
  cek('perlu izin', P.perluIzin(k, 'rina', { id: 'laci', ditutup: null }) && !P.perluIzin(k, 'rina', null) && !P.perluIzin(k, 'rina', { id: 'laci', ditutup: {} }));
  cek('izin', (await P.mintaIzin(k, RINA, 'hp')).ok && P.halangan(k, 'rina') === null && !P.perluIzin(k, 'rina', { id: 'laci', ditutup: null }) && P.perluIzin(k, 'rina', { id: 'lain', ditutup: null }));
  cek('izin orang lain nggak kepakai', P.halangan(k, 'dodi') !== null && !P.jual(k, DODI, nota(uuid(1), [['mi', '1']], 5000), B, true).ok);
  const a = P.jual(k, RINA, nota(uuid(1), [['mi', '2'], ['beras', '10']], 200000, { tagih: '157000' }), B, true);
  cek('harga grosir dan kembalian', a.ok && a.data.total === '157000' && a.data.kembalian === '43000');
  const lagi = P.jual(k, RINA, nota(uuid(1), [['mi', '2'], ['beras', '10']], 200000), B, true);
  cek('ditekan dua kali tetap satu', lagi.ok && P.nota(k).length === 1 && lagi.data.kembalian === '43000');
  for (const [nama, x] of Object.entries({ qris: { cara_bayar: 'qris' }, campur: { bayar: [{ cara: 'qris', jumlah: '1000' }] }, diskon: { diskon: { jenis: 'rupiah', nilai: '500' } }, pelanggan: { pelanggan_id: 'p' }, poin: { poin: '3' }, aplikasi: { asal_harga: 'g' }, sales: { sales: 'Budi' }, seri: { rincian: { seri: 'SN1' } }, 'total beda': { tagih: '1' }, 'uang kurang': { diterima: '100' }, 'uang ngawur': { diterima: '-5000' }, 'uang bukan angka': { diterima: '1e9' } })) cek(`${nama} ditolak`, !P.jual(k, RINA, nota(uuid(50), [['mi', '1']], 5000, x), B, true).ok);
  cek('ganti harga ditolak', !P.jual(k, RINA, nota(uuid(50), [['mi', '1', { harga: '1', alasan: 'x' }]], 5000), B, true).ok && !P.jual(k, RINA, nota(uuid(50), [['mi', '-1']], 5000), B, true).ok && !P.jual(k, RINA, nota(uuid(50), [['hantu', '1']], 5000), B, true).ok && !P.jual(k, RINA, nota(uuid(50), [], 5000), B, true).ok);
  cek('stok kurang ditolak, kecuali mungkin udah masuk', P.jual(k, RINA, nota(uuid(50), [['sabun', '3']], 50000), B, true).galat?.kode === 'stok_kurang' && P.jual(k, RINA, nota(uuid(51), [['sabun', '3']], 50000), B, true, true).ok);
  cek('meja boleh', P.jual(k, RINA, nota(uuid(52), [['mi', '1']], 5000, { rincian: { meja: '4' } }), B, true).ok);
  /* Akses dicabut, masa habis, server mati: semuanya balik antre */
  for (const t of ['belum_masuk', 'terkunci', 'tidak_diizinkan', 'masa_habis', 'cabang_istirahat', 'kebanyakan']) { S.tolak = t; const h = await P.kirim(k, RINA); cek(`${t} menahan antrean`, h.macet?.kode === t && P.nota(k).length === 3 && P.nota(k).every((x) => x.status === 'antre')); }
  S.tolak = null; S.putus = true; await P.kirim(k, RINA); cek('server mati menahan antrean', P.nota(k).length === 3); S.putus = false;
  cek('orang lain nggak ikut ngirim', (await P.kirim(k, DODI)).masuk.length === 0 && S.lihat.length === 0);
  const h = await P.kirim(k, RINA); cek('terkirim', h.masuk.length === 3 && !P.nota(k).length && S.buku.size === 3 && [...S.buku.values()].every((x) => x.kali === 1));
  cek('yang dikirim cuma isi nota', JSON.stringify(Object.keys(S.lihat[0]).sort()) === '["baris","diterima","id","total","urut","waktu"]');
  cek('udah masuk nggak bisa dicatat lagi', P.jual(k, RINA, nota(uuid(1), [['mi', '1']], 5000), B, true).galat?.kode === 'sudah_ada');
  cek('izin diperbarui sesudah terpakai', P.perluIzin(k, 'rina', { id: 'laci', ditutup: null }));
  tutup();
}
{ /* Batas: 8 jam, 100 nota, Rp5.000.000, jam mundur */
  const S = server(), g = { n: 0 }, { k, tutup } = buka('b.db'), P = mesin(S, g);
  await P.mintaIzin(k, RINA, 'hp');
  for (let i = 0; i < 100; i += 1) P.jual(k, RINA, nota(uuid(1000 + i), [['mi', '1']], 3500), B, true);
  cek('100 nota', P.nota(k).length === 100 && !P.jual(k, RINA, nota(uuid(1100), [['mi', '1']], 3500), B, true).ok);
  cek('nomor urut rapat', P.nota(k).every((x, i) => x.urut === i + 1)); S.putus = false;
  const h = await P.kirim(k, RINA); cek('100 nota terkirim per 20', h.masuk.length === 100 && S.buku.size === 100);
  await P.mintaIzin(k, RINA, 'hp');
  cek('Rp5.000.000', P.jual(k, RINA, nota(uuid(1200), [['beras', '300']], 4500000), B, true).ok && !P.jual(k, RINA, nota(uuid(1201), [['beras', '40']], 600000), B, true).ok && P.jual(k, RINA, nota(uuid(1202), [['beras', '30']], 450000), B, true).ok);
  await P.kirim(k, RINA); await P.mintaIzin(k, RINA, 'hp');
  g.n = -7200000; cek('jam mundur ditolak', !P.jual(k, RINA, nota(uuid(1300), [['mi', '1']], 3500), B, true).ok && P.perluIzin(k, 'rina', { id: 'laci', ditutup: null }));
  await P.mintaIzin(k, RINA, 'hp'); cek('jam HP salah tapi tetap: waktunya ikut server', P.jual(k, RINA, nota(uuid(1301), [['mi', '1']], 3500), B, true).ok && P.nota(k)[0].waktu === new Date(S.jam).toISOString());
  S.jam += 8 * 3600000; cek('lewat 8 jam', !P.jual(k, RINA, nota(uuid(1302), [['mi', '1']], 3500), B, true).ok);
  P.buangIzin(k); cek('izin yang notanya belum terkirim nggak dibuang', (await P.kirim(k, RINA)).masuk.length === 1);
  tutup();
}
{ /* Memori penuh: ditolak utuh, nggak ada setengah nota */
  const S = server(), { db, k, tutup } = buka('c.db'), P = mesin(S);
  await P.mintaIzin(k, RINA, 'hp'); db.exec(`PRAGMA max_page_count = ${db.prepare('PRAGMA page_count').get().page_count + 2}`);
  let i = 0, h; do { h = P.jual(k, RINA, nota(uuid(2000 + i), [['mi', '1'], ['beras', '1']], 20000), B, true); i += 1; } while (h.ok && i < 90);
  cek('memori penuh kasih tahu sebelum barangnya diserahkan', !h.ok && h.galat.kode === 'gagal_simpan' && P.nota(k).length === i - 1 && P.nota(k).every((x, j) => x.urut === j + 1));
  db.exec('PRAGMA max_page_count = 100000'); cek('lega lagi, nomornya lanjut', P.jual(k, RINA, nota(uuid(2999), [['mi', '1']], 3500), B, true).ok && P.nota(k).at(-1).urut === i);
  tutup();
}
{ /* Ganti orang dan akses dicabut */
  const S = server(), { k, tutup } = buka('d.db'), P = mesin(S);
  await P.mintaIzin(k, RINA, 'hp'); P.jual(k, RINA, nota(uuid(3000), [['mi', '1']], 3500), B, true);
  S.siapa = 'dodi'; await P.mintaIzin(k, DODI, 'hp'); P.jual(k, DODI, nota(uuid(3001), [['mi', '1']], 3500), B, true);
  const h = await P.kirim(k, DODI); cek('cuma punya sendiri', h.masuk.length === 1 && P.nota(k).length === 1 && P.nota(k)[0].user === 'rina');
  const l = await P.kirim(k, DODI, true); cek('punya orang lain masuk dicek, bukan langsung jadi', l.dicek === 1 && !S.buku.has(uuid(3000)) && !P.nota(k).length);
  cek('hasilnya bisa dilihat yang jual', P.hasil(k, 'rina').length === 1 && !P.hasil(k, 'dodi').length);
  tutup();
}
{ /* Satu nota rusak nggak nahan yang lain */
  const S = server(), { k, tutup } = buka('e.db'), P = mesin(S); await P.mintaIzin(k, RINA, 'hp');
  for (let i = 0; i < 5; i += 1) P.jual(k, RINA, nota(uuid(4000 + i), [['mi', '1']], 3500), B, true);
  const asli = S.kirimPutus; S.kirimPutus = async (c, x) => (x.isi.some((y) => y.id === uuid(4002)) ? { ok: false, galat: { kode: 'isian_salah', pesan: 'rusak', isian: {} } } : asli(c, x));
  const h = await mesin(S).kirim(k, RINA); cek('yang rusak disisihkan', h.periksa === 1 && P.nota(k).length === 1 && P.nota(k)[0].id === uuid(4002) && S.buku.size + S.tunggu.size === 4);
  S.kirimPutus = async () => ({ ok: true, data: [{ id: uuid(4002), status: 'bentrok', nomor: null, kode: 'OFFLINE_CONFLICT', pesan: 'x' }] }); const Q = mesin(S); Q.cobaLagi(k, 'rina'); await Q.kirim(k, RINA); cek('yang bentrok nggak pernah dibuang', Q.nota(k).length === 1 && Q.nota(k)[0].status === 'periksa');
  tutup();
}
{ /* Acak: internet putus nyambung, jawaban hilang, HP mati kapan aja. Uang di laci harus sama dengan di server. */
  let acak = 7; Math.random = () => { acak = (acak * 1103515245 + 12345) % 2147483648; return acak / 2147483648; };
  for (let ronde = 0; ronde < 12; ronde += 1) {
    const S = server(); S.hilang = 0.35; let f = buka(`acak${ronde}.db`), P = mesin(S); await P.mintaIzin(f.k, RINA, 'hp');
    const laci = new Map(); let bom = -1;
    const pasangBom = () => { const asli = f.k.tulis; let ke = 0; f.k.tulis = (x) => { ke += 1; if (ke === bom) throw new Error('HP mati'); asli(x); if (ke === -bom) throw new Error('HP mati sesudah nulis'); }; };
    const nyalakan = () => { try { f.tutup(); } catch { /* udah */ } f = buka(`acak${ronde}.db`); P = mesin(S); };
    for (let i = 0; i < 60; i += 1) {
      S.jam += 60000; S.putus = Math.random() < 0.4;
      const id = uuid(10000 + ronde * 1000 + i), j = 1 + Math.floor(Math.random() * 5), total = 3500 * j;
      /* Seperti di layar: coba lewat internet dulu, dan kalau nggak jelas, dicatat di HP dengan nomor yang sama. */
      if (await S.jual(id, String(total)) === 'ok') laci.set(id, total);
      else { const h = P.jual(f.k, RINA, nota(id, [['mi', String(j)]], total), B, true, true); if (h.ok) laci.set(id, total); else cek(`ronde ${ronde} nota ${i}: ${h.galat.pesan}`, S.buku.has(id) === false); }
      if (Math.random() < 0.4) { bom = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 3)); pasangBom(); await P.kirim(f.k, RINA).catch(() => undefined); nyalakan(); }
      if (!S.putus && P.perluIzin(f.k, 'rina', { id: 'laci', ditutup: null })) await P.mintaIzin(f.k, RINA, 'hp');
    }
    S.putus = false; S.hilang = 0; for (let i = 0; i < 5 && P.nota(f.k).length; i += 1) await P.kirim(f.k, RINA);
    const masuk = [...S.buku].reduce((a, [, x]) => a + Number(x.total), 0) + [...S.tunggu.values()].reduce((a, x) => a + Number(x.total), 0), uang = [...laci.values()].reduce((a, b) => a + b, 0);
    cek(`ronde ${ronde}: antrean habis`, P.nota(f.k).length === 0);
    cek(`ronde ${ronde}: uang laci ${uang} sama dengan server ${masuk}`, uang === masuk && [...S.buku.values()].every((x) => x.kali === 1) && [...S.tunggu.keys()].every((x) => !S.buku.has(x)) && laci.size === S.buku.size + S.tunggu.size);
    f.tutup();
  }
}
rmSync(map, { recursive: true, force: true });
console.log(gagal ? `${gagal} dari ${n} gagal` : `Lolos: ${n} pemeriksaan jualan tanpa internet`); process.exit(gagal ? 1 : 0);
