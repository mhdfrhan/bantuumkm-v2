// Uji sesi aplikasi HP: token hilang di jalan, sepuluh permintaan barengan, HP mati sebelum menyimpan, ganti orang. Jalankan: node src/uji-sesi-hp.mjs
import './uji-muat.mjs';
const { buatSesiHp } = await import('./sesi-hp.ts');
let n = 0, gagal = 0; const cek = (nama, b) => { n += 1; if (!b) { gagal += 1; console.log('GAGAL', nama); } };

/** Aturan yang sama dengan apps/api/internal/identity/app.go. Yang asli diuji uji-server-hp.mjs. */
function server() {
  const S = { sesi: new Map(), refresh: 0, putus: false, hilang: false, rusak: 0, isi: [], no: 0 };
  S.masuk = (id, pin = null) => { const x = { kini: `s${++S.no}`, lama: null, akses: `a${S.no}`, pin, kunci: false, mati: false }; S.sesi.set(id, x); return { session_id: id, access_token: x.akses, refresh_token: x.kini }; };
  globalThis.fetch = async (url, p) => {
    S.isi.push({ url, kepala: p.headers, badan: p.body });
    if (S.putus) throw new TypeError('putus');
    if (S.rusak) return new Response('<html>sibuk</html>', { status: S.rusak });
    await new Promise((r) => setTimeout(r, 3));
    const jawab = (status, isi) => new Response(JSON.stringify(isi), { status });
    const { refresh_token: t, pin } = JSON.parse(p.body);
    S.refresh += 1;
    const [id, x] = [...S.sesi].find(([, y]) => y.kini === t || y.lama === t) ?? [];
    if (!x || x.mati) return jawab(401, { code: 'UNAUTHENTICATED', message: 'Masuk lagi' });
    /* Yang lama dipakai lagi sesudah gantinya terpakai: curian. */
    if (x.lama === t && x.terpakai) { x.mati = true; return jawab(401, { code: 'UNAUTHENTICATED', message: 'Masuk lagi' }); }
    if (x.kunci) { if (!pin) return jawab(403, { code: 'PIN_REQUIRED', message: 'PIN dulu' }); if (pin !== x.pin) return jawab(422, { code: 'BAD_PIN', message: 'PIN-nya belum cocok.' }); }
    if (x.kini === t) x.lama = t;
    x.kunci = false; x.terpakai = false; x.kini = `s${++S.no}`; x.akses = `a${S.no}`;
    if (S.hilang) { S.hilang = false; throw new TypeError('jawaban hilang'); }
    return jawab(200, { session_id: id, access_token: x.akses, refresh_token: x.kini });
  };
  S.pakai = (token) => { const x = [...S.sesi.values()].find((y) => y.akses === token && !y.kunci && !y.mati); if (x) x.terpakai = true; return !!x; };
  return S;
}
const laci = () => { const m = new Map(); const g = { m, tolak: false, ambil: async (k) => m.get(k) ?? null, taruh: async (k, v) => { if (g.tolak) throw new Error('penuh'); m.set(k, v); }, buang: async (k) => { m.delete(k); } }; return g; };
let jam = 1e12;
const buat = (g) => buatSesiHp({ alamat: 'https://x', jenis: 'android', nama: 'HP Kasir', versi: '1', gudang: g, jam: () => jam });
const bearer = (k) => k.kepala?.Authorization;

{ // Penyimpanan amannya gagal dibaca sesaat waktu aplikasi dibuka. Orangnya tetap masuk.
  const S = server(), g = laci(); await buat(g).terima(S.masuk('A'), 'hp1');
  let rewel = 2; const asli = g.ambil; g.ambil = async (k) => { if (rewel-- > 0) throw new Error('terkunci'); return asli(k); };
  const h = buat(g);
  cek('tetap masuk walau penyimpanan rewel', !!(await h.kepala('/v1/me')).token && h.keadaan().aktif?.id === 'A');
}
{ // Masuk, terus sepuluh permintaan barengan sesudah aksesnya basi.
  const S = server(), g = laci(), h = buat(g);
  cek('belum masuk ditolak', (await h.kepala('/v1/me')).tolak?.kode === 'belum_masuk');
  cek('jalur masuk tetap boleh', (await h.kepala('/v1/auth/login')).kepala?.['X-Bantu-App'] === 'android');
  cek('masuk tersimpan', (await h.terima(S.masuk('A'), 'hp1')) === null);
  await h.kenali({ user: 'rina', nama: 'Rina' });
  const k = await h.kepala('/v1/me'); cek('bawa token', bearer(k) === 'Bearer a1' && k.kepala['X-Bantu-Device'] === 'hp1'); S.pakai('a1');
  cek('nggak menyegarkan kalau masih laku', S.refresh === 0);
  jam += 15 * 60000;
  const semua = await Promise.all(Array.from({ length: 10 }, () => h.kepala('/v1/me')));
  cek('sepuluh barengan cukup sekali', S.refresh === 1 && new Set(semua.map(bearer)).size === 1);
  cek('token baru dipakai', S.pakai(semua[0].token));
  cek('token akses nggak pernah ditulis', ![...g.m.values()].some((v) => /"a\d+"/.test(v)));
  cek('jalur sebelum masuk nggak membawa token', !bearer(await h.kepala('/v1/auth/recovery')));
  /* Jam HP mundur: token yang umurnya aneh diganti, bukan dipakai selamanya. */
  jam -= 3600000; await h.kepala('/v1/me'); cek('jam mundur menyegarkan', S.refresh === 2);
}
{ // Jawaban penyegaran hilang di jalan. Kasirnya nggak boleh keluar sendiri.
  const S = server(), g = laci(), h = buat(g);
  await h.terima(S.masuk('A'), 'hp1'); S.pakai('a1'); jam += 15 * 60000;
  S.hilang = true;
  cek('hilang dibilang putus', (await h.kepala('/v1/me')).tolak?.kode === 'jaringan');
  const k = await h.kepala('/v1/me'); cek('diulang dengan yang lama', !!k.token && S.pakai(k.token) && !S.sesi.get('A').mati);
  jam += 15 * 60000; cek('sesudahnya tetap jalan', !!(await h.kepala('/v1/me')).token);
}
{ // Yang baru nggak sempat tersimpan. Nggak boleh dipakai, karena yang lama bakal dikira curian.
  const S = server(), g = laci(), h = buat(g);
  await h.terima(S.masuk('A'), 'hp1'); S.pakai('a1'); jam += 15 * 60000;
  g.tolak = true; const k = await h.kepala('/v1/me');
  cek('gagal simpan ditolak', k.tolak?.kode === 'gagal_simpan');
  g.tolak = false; const l = buat(g); await l.siap();
  const m = await l.kepala('/v1/me'); cek('buka ulang tetap masuk', !!m.token && S.pakai(m.token) && !S.sesi.get('A').mati);
}
{ // Server mati, sibuk, atau menjawab halaman web. Sesinya jangan dibuang.
  const S = server(), g = laci(), h = buat(g);
  await h.terima(S.masuk('A'), 'hp1'); jam += 15 * 60000;
  S.putus = true; cek('server mati', (await h.kepala('/v1/me')).tolak?.kode === 'jaringan'); S.putus = false;
  for (const s of [500, 502, 503, 404, 401]) { S.rusak = s; cek(`jawaban aneh ${s}`, (await h.kepala('/v1/me')).tolak?.kode === 'jaringan'); }
  S.rusak = 0; cek('akunnya masih ada', h.keadaan().akun.length === 1 && !!(await h.kepala('/v1/me')).token);
  S.sesi.get('A').mati = true; jam += 15 * 60000;
  cek('dikeluarkan', (await h.kepala('/v1/me')).tolak?.kode === 'belum_masuk' && !h.keadaan().akun.length && !g.m.has('bantu.akun.A'));
}
{ // Token ditolak barengan: yang datang belakangan nggak menyegarkan lagi.
  const S = server(), h = buat(laci());
  await h.terima(S.masuk('A'), 'hp1');
  const k = await h.kepala('/v1/me');
  const t = await Promise.all([h.ditolak(k.token), h.ditolak(k.token), h.ditolak(k.token)]);
  cek('ditolak barengan sekali segar', S.refresh === 1 && t.every((x) => x === null));
  cek('ditolak telat nggak ngulang', (await h.ditolak(k.token)) === null && S.refresh === 1);
}
{ // Ganti orang.
  const S = server(), g = laci(), h = buat(g);
  await h.terima(S.masuk('A', '482913'), 'hp1'); await h.kenali({ user: 'rina', nama: 'Rina', pin: true });
  S.sesi.get('A').kunci = true; await h.kunci('A'); await h.lepas();
  await h.terima(S.masuk('B', '719264'), 'hp1'); await h.kenali({ user: 'dodi', nama: 'Dodi', pin: true });
  cek('dua orang', h.keadaan().akun.length === 2 && h.keadaan().aktif.nama === 'Dodi');
  const lalu = S.refresh;
  cek('tanpa PIN terkunci', (await h.segarkan('A'))?.kode === 'terkunci' && S.refresh === lalu + 1);
  cek('PIN salah', (await h.segarkan('A', '111111'))?.kode === 'pin_salah' && h.keadaan().akun[0].terkunci);
  cek('PIN benar', (await h.segarkan('A', '482913')) === null && !h.keadaan().akun.find((x) => x.id === 'A').terkunci);
  await h.pilih('A'); cek('jadi Rina', h.keadaan().aktif.nama === 'Rina' && S.pakai((await h.kepala('/v1/me')).token));
  /* Yang ditinggal terkunci juga waktu internetnya mati dan aplikasinya dibuka ulang. */
  await h.kunci('A'); S.putus = true; const l = buat(g); await l.siap();
  cek('terkunci walau dibuka ulang tanpa internet', (await l.kepala('/v1/me')).tolak?.kode === 'terkunci'); S.putus = false;
  /* Orang yang sama masuk lagi pakai sandi: catatan lamanya diganti, bukan jadi dua. */
  await l.terima(S.masuk('C', null), 'hp1'); await l.kenali({ user: 'rina', nama: 'Rina' });
  cek('orangnya tetap satu', l.keadaan().akun.filter((x) => x.user === 'rina').length === 1 && !g.m.has('bantu.akun.A'));
  await l.lupakan('C'); cek('keluar bersih', !l.keadaan().aktif && l.keadaan().akun.length === 1);
}
{ // Penyimpanan amannya rusak atau diganti OS.
  server(); const g = laci(); g.m.set('bantu.hp', '{rusak'); const h = buat(g); await h.siap();
  cek('simpanan rusak minta masuk lagi', (await h.kepala('/v1/me')).tolak?.kode === 'belum_masuk');
}
console.log(gagal ? `${gagal} dari ${n} gagal` : `${n} pemeriksaan sesi HP lolos`); process.exit(gagal ? 1 : 0);
