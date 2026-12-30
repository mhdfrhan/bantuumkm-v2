// Uji nota kasir di browser yang jawabannya hilang di jalan: tetap satu nota. Jalankan: node src/uji-nota-gantung.mjs
import './uji-muat.mjs';
const { buatNotaGantung } = await import('./nota-gantung.ts');
let n = 0, gagal = 0; const cek = (nama, b) => { n += 1; if (!b) { gagal += 1; console.log('GAGAL', nama); } };
const buat = () => {
  const S = { buku: new Map(), mode: 'ok', kali: 0 }, isi = { d: [] };
  const jual = async (_c, k) => {
    S.kali += 1;
    if (S.mode === 'mati') throw new Error('putus');
    if (S.mode === 'tolak') return { ok: false, galat: { kode: 'stok_kurang', pesan: 'habis', isian: {}, request_id: '' } };
    if (S.mode === 'sesi') return { ok: false, galat: { kode: 'belum_masuk', pesan: '', isian: {}, request_id: '' } };
    if (!S.buku.has(k.id_kirim)) S.buku.set(k.id_kirim, JSON.stringify(k));
    else if (S.buku.get(k.id_kirim) !== JSON.stringify(k)) return { ok: false, galat: { kode: 'berubah', pesan: '', isian: {}, request_id: '' } };
    if (S.mode === 'hilang') return { ok: false, galat: { kode: 'jaringan', pesan: '', isian: {}, request_id: '' } };
    return { ok: true, data: { id: k.id_kirim } };
  };
  const simpan = { penuh: false, baca: () => isi.d, tulis(x) { if (this.penuh) return false; isi.d = structuredClone(x); return true; } };
  return { S, simpan, g: buatNotaGantung(simpan, jual) };
};
const nota = (id, x = {}) => ({ isi: { id_kirim: id, isi: [], cara_bayar: 'tunai', diterima: '20000', ...x }, cabang: 'c', user: 'u', total: '20000' });
{
  const { S, g } = buat();
  S.mode = 'hilang'; const h = await g.bayar(nota('1')); cek('jawaban hilang ditulis belum pasti', !h.ok && h.galat.kode === 'belum_pasti'); cek('dicatat menggantung', g.punya('u', 'c').length === 1);
  const h2 = await g.bayar(nota('2')); cek('nomor baru ditahan', !h2.ok && h2.galat.kode === 'belum_pasti' && S.buku.size === 1);
  S.mode = 'ok'; const h3 = await g.bayar(nota('1', { cara_bayar: 'qris', diterima: '0' })); cek('ganti cara bayar tetap memakai kiriman pertama', h3.ok && S.buku.size === 1); cek('sudah nggak menggantung', !g.punya('u', 'c').length);
  cek('sesudahnya boleh jual lagi', (await g.bayar(nota('2'))).ok && S.buku.size === 2);
}
{
  const { S, g } = buat();
  S.mode = 'mati'; await g.bayar(nota('1')); cek('masih putus', (await g.cek('u', 'c')).sisa === 1);
  S.mode = 'sesi'; cek('keluar akun belum memastikan', (await g.cek('u', 'c')).sisa === 1);
  S.mode = 'tolak'; const t = await g.cek('u', 'c'); cek('ditolak dilaporkan', t.ditolak[0]?.pesan === 'habis' && !g.punya('u', 'c').length);
}
{
  const { S, g } = buat();
  S.mode = 'hilang'; await g.bayar(nota('1')); S.mode = 'ok'; const kali = S.kali;
  const [a, b] = await Promise.all([g.cek('u', 'c'), g.bayar(nota('1'))]); cek('ditekan barengan cuma sekali kirim', S.kali === kali + 1 && a.masuk[0] === '1' && b.ok && S.buku.size === 1);
  S.mode = 'hilang'; await g.bayar(nota('3')); cek('orang dan cabang lain nggak ikut', !g.punya('x', 'c').length && !g.punya('u', 'd').length && (await g.bayar({ ...nota('4'), user: 'x' })).galat.kode === 'belum_pasti' && g.punya('x', 'c').length === 1);
}
{
  const { S, simpan, g } = buat();
  simpan.penuh = true; const h = await g.bayar(nota('1')); cek('nggak bisa dicatat berarti nggak dikirim', !h.ok && h.galat.kode === 'gagal_simpan' && S.kali === 0);
  simpan.penuh = false; S.mode = 'tolak'; await g.bayar(nota('1')); cek('yang ditolak langsung dilepas', !g.punya('u', 'c').length);
}
{
  const { S, simpan, g } = buat();
  S.mode = 'hilang'; await g.bayar(nota('1'));
  const umur = (hari) => simpan.tulis(simpan.baca().map((x) => ({ ...x, waktu: new Date(Date.now() - hari * 86400000).toISOString() })));
  S.mode = 'ok'; umur(44); const kali = S.kali; await g.cek('u', 'c'); cek('44 hari masih dikirim ulang', S.kali === kali + 1);
  S.mode = 'hilang'; await g.bayar(nota('2')); umur(46); S.mode = 'ok'; const k2 = S.kali;
  const t = await g.cek('u', 'c'); cek('46 hari nggak dikirim lagi, tapi dilaporkan ragu', S.kali === k2 && t.ditolak[0]?.ragu === true && !g.punya('u', 'c').length);
}
console.log(`${n - gagal} dari ${n} lolos`); if (gagal) process.exit(1);
