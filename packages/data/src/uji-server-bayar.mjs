// Paket, tagihan, fitur tambahan, bantuan, dan alat kasir lewat penerjemah yang sama dengan layar, ke server percobaan yang lagi jalan.
// PERINTAH_BAYAR diisi program cmd/pay, yang berpura-pura jadi penyedia bayar. Tidak ada uang sungguhan.
// Jalankan: ALAMAT_UJI=http://127.0.0.1:8080 ASAL_UJI=http://localhost:3001 PERINTAH_BAYAR=./pay node src/uji-server-bayar.mjs
import './uji-muat.mjs';
import { execFileSync } from 'node:child_process';
const { ALAMAT_UJI, ASAL_UJI = 'http://localhost:3000', PERINTAH_BAYAR } = process.env;
if (!ALAMAT_UJI || !PERINTAH_BAYAR) { console.log('Dilewati: isi ALAMAT_UJI dan PERINTAH_BAYAR'); process.exit(0); }
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(ALAMAT_UJI)) { console.log('Cuma boleh ke server di laptop sendiri'); process.exit(1); }
const { buatLayananServer } = await import('./layanan-server.ts');
const { idBaru } = await import('./hitung.ts');
const asli = globalThis.fetch;
const jar = new Map();
globalThis.fetch = async (url, o) => { await new Promise((r) => setTimeout(r, 70)); const r = await asli(url, { ...o, headers: { ...o.headers, Origin: ASAL_UJI, Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } }); for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(';')[0].split('='); jar.set(k, v.join('=')); } return r; };
let [n, gagal] = [0, 0];
const cek = (nama, dapat, harap = true) => { n += 1; const [a, b] = [JSON.stringify(dapat), JSON.stringify(harap)]; if (a !== b) { gagal += 1; console.log(`GAGAL ${nama}: ${a?.slice(0, 400)} seharusnya ${b}`); } };
const isi = (nama, h) => { n += 1; if (!h.ok) { gagal += 1; console.log(`GAGAL ${nama}: ${JSON.stringify(h.galat)}`); } return h.data; };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const L = buatLayananServer(ALAMAT_UJI);
const nomor_wa = '0814' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
const b = isi('daftar', await L.daftar({ nama: 'Pemilik Uji', nomor_wa, email: null, kata_sandi: 'kebun jeruk di belakang', setuju_syarat: true, usaha: { nama_usaha: 'Toko Uji', subkategori: 'kelontong', jumlah_cabang: 1, modul_tambahan: [] } })).bisnis[0];
const kabar = (p, status = 'settlement') => execFileSync(PERINTAH_BAYAR, [p.nomor, status]);
const usaha = async () => isi('sesi', await L.sesi()).bisnis[0];

const awal = isi('paketku', await L.paketKu(b.id));
cek('awal', [awal.langganan.paket, awal.langganan.status, awal.jatah, awal.dipakai, awal.dibuka, awal.tagihan], ['Mulai', 'coba', { cabang: 1, karyawan: 3 }, { cabang: 1, karyawan: awal.dipakai.karyawan }, true, []]);
cek('coba Maju', isi('coba', await L.cobaPaket(b.id, 'Maju')).langganan.paket, 'Maju');
cek('balik Mulai', isi('coba', await L.cobaPaket(b.id, 'Mulai')).langganan.paket, 'Mulai');
const tb = isi('tambahan', await L.tambahanUsaha(b.id));
cek('yang dijual', [...tb.dijual].sort(), ['brand_receipt', 'migration', 'service_plan', 'setup', 'staff5']);
const minta = { paket: 'Mulai', lama: 1, sekarang: false };
const t = isi('tawar', await L.tawarPaket(b.id, minta));
cek('harganya', [t.total, t.langsung, t.baris.length], ['69000', true, 1]);
cek('khusus nggak dijual langsung', kode(await L.tawarPaket(b.id, { ...minta, paket: 'Khusus' })), 'isian_salah');
const untuk = { jenis: 'paket', ...minta };
cek('harga diakali', kode(await L.mulaiBayar(b.id, { untuk, id_kirim: idBaru(), tagih: '1' })), 'harga_berubah');
const id_kirim = idBaru();
const [p, p2] = (await Promise.all([1, 2].map(() => L.mulaiBayar(b.id, { untuk, id_kirim, tagih: t.total })))).map((h) => isi('mulai bayar', h));
cek('ketekan dua kali', p.id, p2.id);
cek('tagihannya', [p.status, p.total, p.judul, p.untuk.paket, p.untuk.lama], ['menunggu', '69000', t.baris[0].judul, 'Mulai', 1]);
cek('belum aktif', isi('paketku', await L.paketKu(b.id)).langganan.status, 'coba');
kabar(p); kabar(p); kabar(p, 'expire');
const lunas = isi('cek', await L.cekBayar(b.id, p.id));
cek('lunas', [lunas.status, lunas.cara], ['lunas', 'qris']);
const kini = isi('paketku', await L.paketKu(b.id));
cek('aktif', [kini.langganan.status, kini.tagihan.length, kini.langganan.nilai.harga], ['aktif', 1, '69000']);
cek('batal yang lunas', kode(await L.batalBayar(b.id, p.id)), 'dilarang');

const nota = { kunci: 'brand_receipt', cabang: [], jumlah: 1, perpanjang: false, punya: null };
const ganti = async (gaya) => L.ubahBisnis(b.id, { nama: b.nama, nota: { alamat: 'Jalan Mawar', telepon: '', penutup: '', ...(gaya && { gaya }) } });
await usaha();
const tolak = await ganti('tebal');
cek('gaya tanpa lisensi', [kode(tolak), Object.keys(tolak.galat?.isian ?? {})], ['isian_salah', ['gaya']]);
const tn = isi('tawar nota', await L.tawarTambahan(b.id, nota));
cek('harga nota', [tn.total, tn.sampai, tn.berikutnya], ['49000', null, null]);
const pn = isi('bayar nota', await L.mulaiBayar(b.id, { untuk: { jenis: 'tambahan', ...nota }, id_kirim: idBaru(), tagih: tn.total }));
kabar(pn);
cek('punya', isi('tambahan', await L.tambahanUsaha(b.id)).punya.map((x) => [x.kunci, x.sampai, x.saldo]), [['brand_receipt', null, null]]);
await usaha();
const { HIAS_POLOS } = await import('./nota.ts');
cek('hiasan nota', isi('hias', await L.ubahBisnis(b.id, { nama: b.nama, nota: { alamat: 'Jalan Mawar', telepon: '', penutup: '', hias: { ...HIAS_POLOS, bentuk: 'gerigi', instagram: '@Toko' } } })).nota.hias, { ...HIAS_POLOS, bentuk: 'gerigi', instagram: 'toko' });
cek('sosmed salah', Object.keys((await L.ubahBisnis(b.id, { nama: b.nama, nota: { alamat: '', telepon: '', penutup: '', hias: { ...HIAS_POLOS, web: 'javascript:x' } } })).galat.isian), ['web']);
cek('logo rusak', Object.keys((await L.aturLogo(b.id, 'AAAA')).galat.isian), ['logo']);
cek('gaya lembut', isi('ganti gaya', await ganti('lembut')).nota.gaya, 'lembut');
cek('gayanya', isi('ganti gaya', await ganti('bingkai')).nota.gaya, 'bingkai');
{
  const c = b.cabang[0].id;
  const roti = isi('barang', await L.tambahBarang(c, { jenis: 'barang', nama: 'Roti sobek', satuan_dasar: 'pcs', harga: '12000', stok: '9', modal: '8000' }));
  isi('buka kas', await L.bukaShift(c, '0'));
  const jual = isi('jual', await L.jual(c, { isi: [{ barang_id: roti.id, satuan_id: roti.satuan[0].id, jumlah: '2' }], cara_bayar: 'tunai', diterima: '50000' }));
  const tautan = isi('bagikan', await L.bagikanNota(c, 'transaksi', jual.id)).kode;
  cek('gaya sampai ke pembeli', isi('nota publik', await L.notaPublik(tautan)).gaya, 'bingkai');
  if (process.env.TULIS_TAUTAN) console.log('tautan', tautan);
}
cek('ubah profil nggak ngereset gaya', isi('ganti profil', await ganti()).nota.gaya, 'bingkai');
cek('beli dua kali', kode(await L.tawarTambahan(b.id, nota)), 'isian_salah');
const orang5 = { kunci: 'staff5', cabang: [], jumlah: 2, perpanjang: true, punya: null };
const t5 = isi('tawar karyawan', await L.tawarTambahan(b.id, orang5));
cek('berikutnya', [!!t5.berikutnya, t5.berikutnya?.jumlah], [true, '38000']);
const p5 = isi('bayar karyawan', await L.mulaiBayar(b.id, { untuk: { jenis: 'tambahan', ...orang5 }, id_kirim: idBaru(), tagih: t5.total }));
kabar(p5);
const tb5 = isi('tambahan', await L.tambahanUsaha(b.id)).punya.filter((x) => x.kunci === 'staff5');
cek('jatah karyawan', [isi('paketku', await L.paketKu(b.id)).jatah.karyawan, tb5.length, tb5[0]?.perpanjang], [13, 2, true]);
cek('matiin pengingat', isi('pengingat', await L.aturPerpanjang(b.id, tb5[0].id, false)).punya.find((x) => x.id === tb5[0].id).perpanjang, false);
cek('belum dijual', kode(await L.tawarTambahan(b.id, { ...nota, kunci: 'pay_auto' })), 'belum_dijual');
const lain = isi('bayar 2', await L.mulaiBayar(b.id, { untuk, id_kirim: idBaru(), tagih: '69000' }));
cek('batal', isi('batal', await L.batalBayar(b.id, lain.id)).status, 'batal');
kabar(lain);
cek('dibayar sesudah batal', isi('cek', await L.cekBayar(b.id, lain.id)).status, 'dicek');

const tk = isi('bantuan', await L.bantuan(b.id));
cek('tim dikabari', [tk.length, tk[0].status, tk[0].tawaran], [1, tk[0].status, null]);
const s = await L.kirimBantuan(b.id, { kelompok: 'Cara pakai', judul: '', isi: '' });
cek('isian bantuan', [kode(s), Object.keys(s.galat?.isian ?? {}).sort()], ['isian_salah', ['isi', 'judul']]);
const baru = isi('kirim', await L.kirimBantuan(b.id, { kelompok: 'Cara pakai', judul: 'Tanya nota', isi: 'Gimana cara ganti gaya nota?' }));
cek('pesannya', [baru.pesan.length, baru.pesan[0].dari, isi('balas', await L.balasBantuan(b.id, baru.id, 'Udah ketemu')).pesan.length, isi('tutup', await L.tutupBantuan(b.id, baru.id)).status], [1, 'pelanggan', 2, 'selesai']);
cek('kabar tim', Array.isArray(isi('kabar', await L.kabarTim(b.id))));

const mau = { set: { ringkas: 1 }, barang: {}, alamat: 'Jalan Mawar 10, Makassar', catatan: '', id_kirim: idBaru() };
cek('alamat kosong', Object.keys((await L.pesanAlat(b.id, { ...mau, alamat: '' })).galat?.isian ?? {}), ['alamat']);
cek('alat kosong', kode(await L.pesanAlat(b.id, { ...mau, set: {} })), 'isian_salah');
const o = isi('pesan alat', await L.pesanAlat(b.id, mau));
cek('pesanan', [o.status, o.total, o.alamat, isi('sekali', await L.pesanAlat(b.id, mau)).id], ['diminta', null, mau.alamat, o.id]);
cek('batal pesanan', [isi('batal alat', await L.ubahPesananAlat(b.id, o.id, 'batal')).status, isi('daftar alat', await L.pesananAlat(b.id)).length], ['batal', 1]);
const akt = isi('aktivitas', await L.aktivitas(b.id)).isi;
cek('aktivitas kebaca', akt.every((x) => x.teks && !/billing|support|hardware|undefined/.test(JSON.stringify(x))));
console.log(`${n} pemeriksaan, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
