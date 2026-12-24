// Memeriksa peta-usaha.json lalu menulis docs/rancangan/peta-usaha.md.
// Jalankan: node contracts/peta-usaha.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const peta = JSON.parse(readFileSync(new URL('./peta-usaha.json', import.meta.url), 'utf8'));
const v2 = JSON.parse(readFileSync(new URL('../docs/blueprint-v2/data/templates.json', import.meta.url), 'utf8'));
const addon = JSON.parse(readFileSync(new URL('../docs/blueprint-v2/data/addons.json', import.meta.url), 'utf8'));
const { tambahan: berbayar } = peta;
const { peran, modul_inti: inti, modul_pilihan: umum, modul, pola, kategori, contoh_cerita: cerita } = peta;
const M = new Map(modul.map((m) => [m.kunci, m]));
const P = new Map(pola.map((p) => [p.kunci, p]));
const PR = new Map(peran.map((p) => [p.kunci, p]));
const sub = kategori.flatMap((k) => k.subkategori);
const salah = [];
const cek = (benar, pesan) => { if (!benar) salah.push(pesan); };

/** Modul inti + modul pola + modul tambahan + semua yang dibutuhkan modul itu. */
export function modulAktif(s, tambahan = []) {
  const hasil = new Set([...inti, ...P.get(s.pola).modul, ...s.modul_tambahan, ...tambahan]);
  for (const k of hasil) M.get(k).butuh.forEach((b) => hasil.add(b));
  return modul.map((m) => m.kunci).filter((k) => hasil.has(k));
}

for (const [nama, daftar] of Object.entries({ peran, modul, pola, kategori, subkategori: sub })) {
  cek(new Set(daftar.map((x) => x.kunci)).size === daftar.length, `Kunci ${nama} ada yang ganda`);
}
// Isinya harus sama persis dengan Blueprint v2.
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
cek(sama(kategori.map((k) => [k.kunci, k.nama]), v2.map((g) => [g.id, g.name])), 'Kategori tidak sama dengan v2');
cek(sama(sub.map((s) => [s.kunci, s.nama, s.pola, s.khas, s.harga_per, s.kemampuan, s.disarankan, s.tahap]), v2.flatMap((g) => g.templates.map((x) => [x.id, x.name, g.id, x.specific, x.pricing, x.capabilities, x.suggested, x.phase]))), 'Jenis usaha tidak sama dengan v2');
for (const g of v2) {
  cek(sama(P.get(g.id)?.alur, g.steps), `Alur ${g.id} tidak sama dengan v2`);
  cek(sama([...P.get(g.id).menu_utama.map((x) => x.label), 'Lainnya'], g.menu), `Menu ${g.id} tidak sama dengan v2`);
}
cek(sama(berbayar.map((x) => [x.kunci, x.nama, x.tagihan, Number(x.harga), x.per, x.butuh]), addon.map((x) => [x.id, x.name, x.billing, x.price_idr, x.unit, x.requires])), 'Fitur tambahan tidak sama dengan v2');

const alurDari = (p, k) => (p.papan === k ? p.alur : M.get(k).alur ?? pola.find((x) => x.papan === k)?.alur);
for (const m of modul) {
  m.butuh.forEach((b) => cek(M.has(b), `${m.kunci} butuh modul ${b} yang tidak ada`));
  if (m.halaman) {
    cek(Object.keys(m.hak).join() === peran.map((p) => p.kunci).join(), `Hak ${m.kunci} tidak lengkap`);
    cek(Boolean(m.hak.pemilik), `Pemilik tidak bisa membuka ${m.kunci}`);
    cek(m.fitur.length > 2 && m.layar.length > 0, `Isi ${m.kunci} kurang`);
  } else cek(Object.keys(m.hak).length === 0 && Boolean(m.guna), `${m.kunci}: fitur tanpa halaman tidak punya hak sendiri`);
}
// Batas dari docs/project/ARAHAN_PEMILIK.md
for (const k of ['karyawan', 'pengaturan', 'fitur']) {
  peran.slice(1).forEach((p) => cek(M.get(k).hak[p.kunci] === null, `${p.kunci} tidak boleh membuka ${k}`));
}
for (const k of ['kas', 'kasir']) for (const p of ['pemesan', 'stok', 'pelaksana']) cek(M.get(k).hak[p] === null, `${p} tidak boleh pegang uang di ${k}`);
for (const p of ['kasir', 'pemesan', 'stok', 'pelaksana']) cek(M.get('laporan').hak[p] === null, `${p} tidak boleh membuka laporan`);

for (const p of pola) {
  p.modul.forEach((k) => cek(M.has(k), `Pola ${p.kunci}: modul ${k} tidak ada`));
  p.jabatan.forEach((j) => cek(PR.has(j.peran), `Pola ${p.kunci}: peran ${j.peran} tidak ada`));
  const aktif = modulAktif({ pola: p.kunci, modul_tambahan: [] });
  p.menu_utama.forEach((x) => {
    cek(aktif.includes(x.modul) && M.get(x.modul).halaman, `Pola ${p.kunci}: menu ${x.label} modulnya tidak aktif`);
    x.tahap?.forEach((h) => cek(alurDari(p, x.modul)?.includes(h), `Pola ${p.kunci}: tahap ${h} tidak ada`));
  });
  cek(p.tanya.length === 3, `Pola ${p.kunci}: pertanyaannya harus tiga`);
  p.tanya.forEach((x) => cek(M.has(x.modul) && !aktif.includes(x.modul), `Pola ${p.kunci}: pertanyaan ${x.modul} tidak berguna`));
  cek(sub.some((s) => s.pola === p.kunci), `Pola ${p.kunci} tidak dipakai`);
}
for (const s of sub) {
  cek(P.has(s.pola), `${s.kunci}: pola tidak ada`);
  [...s.modul_tambahan, ...s.modul_opsional].forEach((k) => cek(M.has(k), `${s.kunci}: modul ${k} tidak ada`));
  const aktif = modulAktif(s);
  const bisa = modulAktif(s, s.modul_opsional);
  s.modul_opsional.forEach((k) => cek(!aktif.includes(k), `${s.kunci}: ${k} sudah aktif, jangan opsional`));
  cek(s.kata_kunci.length > 1, `${s.kunci}: kata kunci kurang`);
  if (s.gudang === 'tanpa_stok') cek(!aktif.includes('stok'), `${s.kunci}: tanpa stok tapi modul stok aktif`);
  else cek(bisa.includes('stok'), `${s.kunci}: butuh stok tapi tidak bisa dinyalakan`);
}
umum.forEach((k) => cek(M.has(k) && !inti.includes(k) && sub.every((s) => !modulAktif(s, s.modul_opsional).includes(k)), `Modul pilihan ${k} harus mati dari awal`));
for (const m of modul) cek(umum.includes(m.kunci) || sub.some((s) => modulAktif(s, s.modul_opsional).includes(m.kunci)), `Modul ${m.kunci} tidak dipakai siapa pun`);
cerita.forEach((c) => cek(c.subkategori === null || sub.some((s) => s.kunci === c.subkategori), `Contoh cerita menunjuk ${c.subkategori}`));

if (salah.length) {
  console.error(salah.join('\n'));
  process.exit(1);
}

const nama = (k) => M.get(k).nama;
const baris = (...sel) => `| ${sel.join(' | ')} |`;
const HAK = { kelola: 'Atur', buat: 'Catat', lihat: 'Lihat', sendiri: 'Punya sendiri', null: '·' };
const GUDANG = { tanpa_stok: 'Tanpa stok', stok_di_tempat: 'Stok di tempat' };
const hitung = (g) => sub.filter((s) => s.gudang === g).length;
const t = [];
t.push(`# Peta jenis usaha, modul, dan peran
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Dibuat otomatis dari [peta-usaha.json](../../contracts/peta-usaha.json) oleh [peta-usaha.mjs](../../contracts/peta-usaha.mjs). Ubah JSON-nya, lalu jalankan ulang. Kategori, jenis usaha, alur, menu, dan fitur tambahan dicocokkan otomatis dengan [data v2](../blueprint-v2/data/README.md). Status: ${peta.tanggal}, belum diuji ke pemilik usaha.

Isi: **${kategori.length} kategori, ${sub.length} subkategori, ${pola.length} pola kerja, ${modul.filter((m) => m.halaman).length} menu, ${modul.filter((m) => !m.halaman).length} fitur di dalam menu, ${berbayar.length} fitur tambahan, ${peran.length} peran.**

## Cara kerjanya
1. Pemilik memilih **jenis usaha**, misalnya Laundry kiloan.
2. Jenis usaha menunjuk satu **pola kerja** v2. Usaha yang cara kerjanya sama memakai layar yang sama.
3. Yang aktif = menu dasar + menu pola + fitur khas jenis usaha + fitur yang dibutuhkannya.
4. Saat daftar cuma ada tiga pertanyaan per pola. Sisanya dinyalakan di menu Fitur.
5. Yang terlihat tiap orang tetap disaring lagi oleh peran dan cabangnya, sesuai [arahan pemilik](../project/ARAHAN_PEMILIK.md) dan [v2 03](../blueprint-v2/docs/03-akses.md).

## Peran
| Peran | Tugas |
|---|---|`);
peran.forEach((p) => t.push(baris(p.nama + (p.baru ? ' (usulan baru)' : ''), p.keterangan)));
t.push(`
Nama jabatan mengikuti jenis usaha, tetapi haknya selalu memakai salah satu peran di atas. Koki, kapster, mekanik, guru, dan kurir memakai peran Pelaksana. Penerima pesanan ditambahkan untuk pelayan, sales, dan resepsionis yang mencatat pesanan tanpa memegang uang.

### Hak tiap peran per modul
**Atur** = semua tindakan di cakupannya. **Catat** = tambah dan ubah catatan. **Lihat** = baca saja. **Punya sendiri** = tugas atau shift sendiri. **·** = tidak terlihat. Semua peran selain pemilik dibatasi pada cabang yang ditugaskan. Bila berbeda dengan 03, ikuti 03.
`);
t.push(baris('Modul', ...peran.map((p) => p.nama)), `|---|${peran.map(() => '---|').join('')}`);
modul.filter((m) => m.halaman).forEach((m) => t.push(baris(m.nama, ...peran.map((p) => HAK[m.hak[p.kunci]]))));
t.push(`
### Halaman pertama setelah masuk
| Peran | Halaman pertama |
|---|---|
| Pemilik | Ringkasan semua cabang |
| Manajer | Ringkasan cabangnya |
| Kasir | Menu kerja pertama sesuai pola, setelah buka shift |
| Penerima pesanan | Pesanan, meja, jadwal, atau penerimaan barang sesuai pola |
| Staf stok | Barang datang, atau Pindah stok bila bertugas di gudang |
| Keuangan | Ringkasan uang dan tagihan |
| Pelaksana | Tugasku hari ini |

## Stok dan gudang
| Tingkat | Arti | Jumlah subkategori |
|---|---|---:|
| Tanpa stok | Menu stok tidak muncul | ${hitung('tanpa_stok')} |
| Stok di tempat | Barang atau bahan disimpan di cabang. Modul stok aktif atau bisa dinyalakan | ${hitung('stok_di_tempat')} |

## Pola kerja`);
pola.forEach((p) => {
  t.push(`
### ${p.nama}
- Alur: ${p.alur.join(' → ')}
- Menu utama: Beranda, ${p.menu_utama.map((x) => x.label).join(', ')}, Lainnya
- Pertanyaan saat daftar: ${p.tanya.map((x) => `${x.teks} (${nama(x.modul)})`).join('; ')}
- Modul pola: ${p.modul.map(nama).join('; ')}
- Jabatan: Pemilik, ${p.jabatan.map((j) => `${j.nama} (${PR.get(j.peran).nama})`).join(', ')}
- Tahap backend: ${p.tahap}`);
});
t.push(`
Pembatalan, tidak datang, dan pengembalian uang selalu tersedia sebagai jalur keluar. Status kerja dipisah dari status bayar.

## Isi tiap modul`);
for (const kel of new Set(modul.map((m) => m.kelompok))) {
  t.push(`
### ${kel}
| Modul | Fitur | Layar | Butuh | Tahap |
|---|---|---|---|---|`);
  modul.filter((m) => m.kelompok === kel).forEach((m) => t.push(baris(`**${m.nama}**. ${m.guna}${m.catatan ? ` _${m.catatan}_` : ''}`, m.fitur.join('; ') || '·', m.layar.join('; ') || '·', m.butuh.map(nama).join('; ') || '·', m.tahap)));
}
t.push(`
## Semua jenis usaha
Modul inti (${inti.map(nama).join('; ')}) selalu ada, jadi tidak ditulis lagi. Kolom “Langsung aktif” sudah termasuk modul pola.`);
kategori.forEach((k, i) => {
  t.push(`
### ${i + 1}. ${k.nama}
${k.keterangan}

| Jenis usaha | Khasnya | Langsung aktif | Bisa dinyalakan | Stok |
|---|---|---|---|---|`);
  k.subkategori.forEach((s) => t.push(baris(`**${s.nama}**`, s.khas, modulAktif(s).filter((x) => !inti.includes(x)).map(nama).join('; '), s.modul_opsional.map(nama).join('; ') || '·', GUDANG[s.gudang])));
  const hati = k.subkategori.filter((s) => s.perhatian);
  if (hati.length) t.push('', ...hati.map((s) => `- Perhatian, ${s.nama}: ${s.perhatian}`));
});
t.push(`
## Fitur tambahan berbayar
Harga usulan v2, pembeliannya belum dibuka.

| Fitur | Guna | Harga | Per | Butuh |
|---|---|---:|---|---|
${berbayar.map((x) => baris(x.nama, x.guna, `Rp${Number(x.harga).toLocaleString('id-ID')} ${x.tagihan}`, x.per, x.butuh)).join('\n')}

## Yang belum dicakup
Kos dan penginapan, ternak, pinjaman, gadai, borongan bangunan, rekam medis, dan transaksi pulsa otomatis tidak ada di v2, jadi tidak dibuka. Pemiliknya tetap bisa mengajukan jenis usaha baru sambil memakai pola yang paling mirip. Lihat [pendaftaran](pendaftaran.md).
`);
writeFileSync(new URL('../docs/rancangan/peta-usaha.md', import.meta.url), t.join('\n'));
const banyak = sub.map((s) => modulAktif(s).length - inti.length);
console.log(`Lolos: ${kategori.length} kategori, ${sub.length} subkategori, ${pola.length} pola, ${modul.length} modul, ${berbayar.length} fitur tambahan, ${peran.length} peran, cocok dengan v2`);
console.log(`Modul aktif di luar inti: ${Math.min(...banyak)} sampai ${Math.max(...banyak)}. Gudang: ${Object.keys(GUDANG).map((g) => `${g}=${hitung(g)}`).join(', ')}`);
