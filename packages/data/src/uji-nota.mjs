// Pesan nota digital, tautan WA, dan hitungan nota yang dilihat pelanggan.
import './uji-muat.mjs';
const { tautanWa, pesanNota, nomorOrang, jumlahNota, rapikanHias, sosmedNota, HIAS_POLOS } = await import('./nota.ts');
const { rapikanWa } = await import('./hitung.ts');
let [n, gagal] = [0, 0];
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a} seharusnya ${b}`); } };

for (const tulis of ['0812 3456 7890', '+62 812-3456-7890', '6281234567890', '81234567890']) cek(`nomor ${tulis}`, new URL(tautanWa(rapikanWa(tulis), 'x')).pathname, '/6281234567890');
for (const tulis of ['', '123', '0211234567', 'javascript:alert(1)', '0812/../../x']) cek(`bukan nomor WA: ${tulis}`, rapikanWa(tulis), null);
cek('tanpa nomor, pilih kontak di WA', new URL(tautanWa(null, 'x')).pathname, '/');
/* Nama usaha ditulis bebas. Apa pun isinya nggak boleh mengubah alamat atau menambah isian lain. */
const nakal = pesanNota('Kopi & Roti #1 ?text=x', { jenis: 'transaksi', nota: { jenis: 'jual', nomor: 'A001', total: '24000' } }, 'https://app.contoh.id/nota#KODE');
const u = new URL(tautanWa('+6281234567890', nakal));
cek('alamatnya tetap WA', [u.origin, u.pathname, u.hash, [...u.searchParams.keys()]], ['https://wa.me', '/6281234567890', '', ['text']]);
cek('pesannya utuh', u.searchParams.get('text'), nakal);
cek('isi pesan', ['A001', 'Rp24.000', 'https://app.contoh.id/nota#KODE'].every((x) => nakal.includes(x)));
cek('retur', pesanNota('Toko', { jenis: 'transaksi', nota: { jenis: 'retur', nomor: 'R1', total: '-7250' } }, 'u').includes('uang kembali Rp7.250'));
cek('status pesanan', pesanNota('Laundry', { jenis: 'kerjaan', nomor: 'L07' }, 'u').includes('status pesananmu di Laundry, nomor L07'));
const orang = [{ id: '1', nama: 'Tini', nomor_wa: '+6281' }, { id: '2', nama: 'Budi', nomor_wa: '+6282' }, { id: '3', nama: 'Budi', nomor_wa: '+6283' }, { id: '4', nama: 'Sari', nomor_wa: null }];
cek('nomor pelanggan', [{ id: '2', nama: 'Budi' }, { nama: 'Tini' }, { nama: 'Budi' }, { nama: 'Sari' }, { nama: 'Umum' }, { nama: null }, {}].map((x) => nomorOrang(orang, x)), ['+6282', '+6281', '', '', '', '', '']);
const nota = { baris: [{ nama: 'a', ket: '', nilai: '16000' }, { nama: 'b', ket: '', nilai: '5000' }], potongan: '1600', lain: '2000', total: '21400' };
cek('jumlahnya', jumlahNota(nota), [['Harga barang', 21000], ['Diskon', -1600], ['Biaya lain', 2000], ['Total', 21400]]);
cek('nota biasa cuma total', jumlahNota({ baris: nota.baris, total: '21000' }), [['Total', 21000]]);
cek('retur', jumlahNota({ baris: nota.baris, total: '-21000' }), [['Uang kembali', 21000]]);

const h = rapikanHias({ ...HIAS_POLOS, tagline: '  Murah   meriah ', instagram: 'https://www.instagram.com/Toko.Sari/?igsh=x', tiktok: '@tokosari', web: 'https://tokosari.com/' });
cek('hias rapi', [h.salah, h.hias.tagline, h.hias.instagram, h.hias.tiktok, h.hias.web], [{}, 'Murah meriah', 'toko.sari', 'tokosari', 'tokosari.com']);
cek('sosmed', sosmedNota(h.hias).map((x) => x.url ?? x.isi), ['https://www.instagram.com/toko.sari', 'https://www.tiktok.com/@tokosari', 'tokosari.com']);
for (const [k, v] of [['instagram', 'evil.com/x'], ['tiktok', 'a"><script>'], ['web', 'javascript:alert(1)'], ['web', 'bank.co.id@evil.com'], ['tagline', 'a'.repeat(81)], ['bentuk', 'bulat']]) cek(`tolak ${k} ${v.slice(0, 20)}`, Object.keys(rapikanHias({ ...HIAS_POLOS, [k]: v }).salah), [k]);
cek('akun rusak nggak jadi tautan', sosmedNota({ ...HIAS_POLOS, instagram: 'x/../evil' }), []);

/* Semua nota di usaha contoh: yang dilihat pelanggan harus pas dijumlah, dan data orangnya nggak ikut. */
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { USAHA_CONTOH } = await import('./contoh.ts');
let dilihat = 0;
for (const { kunci } of USAHA_CONTOH) {
  contoh.buka(kunci); contoh.gantiPeran('pemilik');
  const b = (await L.sesi()).data.bisnis[0];
  const orang = (await L.pelanggan(b.id)).data.isi;
  for (const c of b.cabang) for (const t of (await L.transaksi(c.id, '')).data.isi.filter((x) => x.jenis !== 'titipan')) {
    const { kode } = (await L.bagikanNota(c.id, 'transaksi', t.id)).data;
    const x = (await L.notaPublik(kode)).data;
    dilihat += 1;
    const j = jumlahNota(x); const akhir = j.at(-1)[1];
    cek(`${kunci} ${t.nomor} total`, akhir, Math.abs(Number(t.total)));
    if (x.baris.length && t.jenis === 'jual') cek(`${kunci} ${t.nomor} pas dijumlah`, x.baris.reduce((a, y) => a + Number(y.nilai), 0) - Number(x.potongan ?? 0) + Number(x.lain ?? 0), Number(t.total));
    const isi = JSON.stringify(x);
    cek(`${kunci} ${t.nomor} tanpa data orang`, orang.some((o) => o.nomor_wa && isi.includes(o.nomor_wa)) || /harga_awal|modal|alasan|pelanggan/.test(isi), false);
  }
}
cek('ada notanya', dilihat > 20);
{
  contoh.buka('warung'); contoh.gantiPeran('pemilik');
  const b = (await L.sesi()).data.bisnis[0]; const c = b.cabang[0].id;
  const simpan = (nota) => L.ubahBisnis(b.id, { nama: b.nama, nota: { alamat: 'Jl. A', telepon: '', penutup: 'Dah', ...nota } });
  const kode = (x) => (x.ok ? 'ok' : Object.keys(x.galat.isian)[0] ?? x.galat.kode);
  cek('tanpa lisensi', [kode(await simpan({ hias: { ...HIAS_POLOS, bentuk: 'gerigi' } })), kode(await L.aturLogo(b.id, '/9j/AAAA'))], ['hias', 'logo']);
  const s = JSON.parse(gudang.get('bantuumkm-contoh')); s.ruang[s.aktif].tambahanku = { ...s.ruang[s.aktif].tambahanku, punya: [{ kunci: 'brand_receipt' }] }; gudang.set('bantuumkm-contoh', JSON.stringify(s));
  cek('dengan lisensi', [kode(await simpan({ hias: { ...HIAS_POLOS, bentuk: 'gerigi', tagline: 'Hai' } })), kode(await L.aturLogo(b.id, '/9j/AAAA')), kode(await L.aturLogo(b.id, '"><svg'))], ['ok', 'ok', 'logo']);
  cek('simpan isi nggak menghapus hiasan', (await simpan({})).data.nota.hias.tagline, 'Hai');
  const t = (await L.transaksi(c, '')).data.isi.find((x) => x.jenis === 'jual');
  const n = (await L.notaPublik((await L.bagikanNota(c, 'transaksi', t.id)).data.kode)).data;
  cek('di nota pelanggan', [n.hias.bentuk, n.logo], ['gerigi', 'data:image/jpeg;base64,/9j/AAAA']);
  await L.aturLogo(b.id, null);
  cek('dilepas', (await L.logoUsaha(b.id)).ok, false);
}
console.log(`${n} pemeriksaan, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
