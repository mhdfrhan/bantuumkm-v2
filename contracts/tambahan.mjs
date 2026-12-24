// Memeriksa alur-usaha.json dan tambahan.json, lalu menulis docs/rancangan/.
// Jalankan: node contracts/tambahan.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import './peta-usaha.mjs';

const baca = (n) => JSON.parse(readFileSync(new URL(n, import.meta.url), 'utf8'));
const peta = baca('./peta-usaha.json');
const alur = baca('./alur-usaha.json');
const T = baca('./tambahan.json');
const kunci = (d) => new Set(d.map((x) => x.kunci));
const [POLA, ALAT, SET] = [peta.pola, T.perangkat, T.set].map(kunci);
const salah = [];
const cek = (benar, pesan) => { if (!benar) salah.push(pesan); };
const sama = (a, b, n) => { for (const x of a) cek(b.has(x), `${n}: ${x} hilang`); for (const x of b) cek(a.has(x), `${n}: ${x} tidak dikenal`); };

sama(POLA, new Set(Object.keys(alur.pola)), 'Alur pola');
sama(kunci(peta.kategori), new Set(Object.keys(T.kategori)), 'Kategori');
for (const [k, d] of Object.entries({ ALAT: T.perangkat, SET: T.set, LAYANAN: T.layanan })) cek(kunci(d).size === d.length, `Kunci ganda di ${k}`);
for (const [k, p] of Object.entries(alur.pola)) cek(alur.modal[p.modal] && ['kasir', 'uang', 'omzet', 'keluar'].every((x) => p[x]) && p.pantau.length === 3, `${k}: isi alur salah`);
for (const p of T.perangkat) p.cocok?.forEach((c) => cek(ALAT.has(c), `${p.kunci}: ${c} tidak ada`));
for (const s of T.set) for (const k of Object.keys(s.isi)) {
  cek(ALAT.has(k), `Set ${s.kunci}: ${k} tidak ada`);
  T.perangkat.find((p) => p.kunci === k)?.cocok?.forEach((c) => cek(s.isi[c], `Set ${s.kunci}: ${k} butuh ${c}`));
}
for (const [k, set] of Object.entries(T.kategori)) set.forEach((s) => cek(SET.has(s), `${k}: set ${s} tidak ada`));

/** Contoh hitungan. Semua angka rekaan dan dihitung di sini, bukan ditulis tangan. */
const rp = (n) => { cek(Number.isInteger(n), `Rupiah tidak bulat: ${n}`); return `${n < 0 ? '-' : ''}Rp${Math.abs(n).toLocaleString('id-ID')}`; };
const persen = (a, b) => `${((a / b) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
const contoh = [];
const tulis = (judul, ...isi) => contoh.push(`### ${judul}\n${isi.map((x) => `- ${x}`).join('\n')}`);
{
  const [modal, jual] = [14000, 16000];
  const gram = (g) => [jual * g / 1000, modal * g / 1000];
  const [j, m] = gram(250);
  tulis('Beras di toko kelontong', `Modal ${rp(modal)}/kg, jual ${rp(jual)}/kg.`, `Pembeli ambil ¼ kg: bayar ${rp(j)}, modal ${rp(m)}, untung ${rp(j - m)}.`, `Kalau harga khusus ¼ kg dibuat ${rp(4500)}, untungnya ${rp(4500 - m)}.`, `Pembeli bilang "beras ${rp(10000)}": sistem menghitung ${(10000 / jual * 1000).toLocaleString('id-ID')} gram.`);
}
{
  const [dus, isi, eceran, jualDus] = [112000, 40, 3500, 128000];
  tulis('Mi beli sedus, jual satuan', `Sedus ${rp(dus)} isi ${isi}, jadi modal ${rp(dus / isi)} per bungkus.`, `Jual satuan ${rp(eceran)}, untung ${rp(eceran - dus / isi)} per bungkus.`, `Jual sedus ${rp(jualDus)}, untung ${rp(jualDus - dus)}.`);
}
{
  const bahan = [['Kopi 18 g', 18 * 180], ['Susu 120 ml', 120 * 20], ['Gula aren 20 ml', 20 * 35], ['Gelas, tutup, sedotan', 1100]];
  const n = bahan.reduce((a, [, x]) => a + x, 0);
  const hpp = n * 105 / 100;
  const jual = 18000;
  tulis('HPP kopi susu di kafe', ...bahan.map(([k, x]) => `${k}: ${rp(x)}`), `Susut 5%: ${rp(hpp - n)}`, `**HPP ${rp(hpp)}**. Jual ${rp(jual)}, untung kotor ${rp(jual - hpp)} atau ${persen(jual - hpp, jual)} dari harga jual.`, `Diskon 10%: pembeli bayar ${rp(jual * 0.9)}, untung kotor jadi ${rp(jual * 0.9 - hpp)}.`);
}
{
  const [modal, dasar, jual] = [80000, 100000, 115000];
  tulis('Sales menjual di atas harga toko', `Modal ${rp(modal)}, harga toko ${rp(dasar)}, sales menjual ${rp(jual)}.`, `Selisih di atas harga toko ${rp(jual - dasar)}, untung kotor seluruhnya ${rp(jual - modal)}.`, `Kalau selisih jadi hak sales: toko ${rp(dasar - modal)}, sales ${rp(jual - dasar)}.`, `Kalau dijual ${rp(90000)}, itu diskon ${rp(dasar - 90000)} dan untung kotornya ${rp(90000 - modal)}.`);
}
{
  const baris = [40000 - 5000, 15000];
  const total = baris[0] + baris[1];
  const potong = total * 0.1;
  const bagi = baris.map((b) => b * potong / total);
  tulis('Dua diskon dalam satu nota', `Barang A 2 x ${rp(20000)}, diskon barang ${rp(5000)}: ${rp(baris[0])}. Barang B ${rp(baris[1])}.`, `Subtotal ${rp(total)}, diskon nota 10% ${rp(potong)}.`, `Diskon nota dibagi ke barang: A ${rp(bagi[0])}, B ${rp(bagi[1])}. Dengan begitu untung tiap barang tetap benar.`, `Pembeli bayar ${rp(total - potong)}.`);
}
{
  const [t, bahan, upah] = [7000 * 3.5, 900 * 3.5, 1500 * 3.5];
  tulis('Laundry 3,5 kg', `Tarif ${rp(7000)}/kg: ${rp(t)}.`, `Sabun, listrik, dan plastik ${rp(bahan)}, upah borongan ${rp(upah)}.`, `Sisa ${rp(t - bahan - upah)} sebelum sewa tempat dan biaya lain.`);
}
{
  const [part, modal, ongkos] = [60000, 42000, 35000];
  const upah = ongkos * 0.4;
  tulis('Bengkel, suku cadang dan jasa', `Kampas rem ${rp(part)} dengan modal ${rp(modal)}, ongkos pasang ${rp(ongkos)}.`, `Upah mekanik 40% dari ongkos: ${rp(upah)}.`, `Pelanggan bayar ${rp(part + ongkos)}. Untung barang ${rp(part - modal)}, untung jasa ${rp(ongkos - upah)}.`);
}
{
  const [sewa, jaminan, denda] = [2 * 150000, 500000, 3 * 25000];
  tulis('Sewa kamera dengan jaminan', `Dua hari ${rp(sewa)}, jaminan ${rp(jaminan)}. Jaminan bukan penjualan.`, `Telat tiga jam, denda ${rp(denda)} diambil dari jaminan.`, `Pendapatan ${rp(sewa + denda)}, uang jaminan kembali ${rp(jaminan - denda)}.`);
}
{
  const [pokok, admin, biaya] = [500000, 5000, 1500];
  tulis('Agen transfer', `Pelanggan menyerahkan ${rp(pokok + admin)}. Uang pokok ${rp(pokok)} cuma lewat.`, `Pendapatan ${rp(admin)}, biaya penyedia ${rp(biaya)}, untung ${rp(admin - biaya)}.`);
}

if (salah.length) { console.error(salah.join('\n')); process.exit(1); }

const nama = (d, k) => d.find((x) => x.kunci === k).nama;
const baris = (...s) => `| ${s.join(' | ')} |`;
const asal = '[alur-usaha.json](../../contracts/alur-usaha.json)';
const a = [`# Alur bisnis tiap jenis usaha
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Dibuat otomatis dari ${asal} oleh [tambahan.mjs](../../contracts/tambahan.mjs). Ubah JSON-nya, lalu jalankan ulang. Status: rancangan ${alur.tanggal}, belum diuji ke pemilik usaha.

Menu dan modul ada di [peta usaha](peta-usaha.md), aturan kasir dan untung di [kasir dan untung](kasir-dan-untung.md).

## Dari mana modalnya
| Cara hitung | Isi modal | Stok berkurang | Dipakai |
|---|---|---|---|`];
for (const [k, m] of Object.entries(alur.modal)) a.push(baris(`**${m.nama}**`, m.isi, m.potong, peta.pola.filter((p) => alur.pola[p.kunci].modal === k).map((p) => p.nama).join(', ')));
a.push('\nCara di tabel ini jadi pilihan awal. Tiap barang tetap boleh beda. Contoh: salon menghitung bahan dan upah untuk smoothing, tetapi harga beli untuk sampo yang dijual.\n\n## Contoh hitungan\nSemua angka rekaan. Hitungannya dijalankan ulang setiap kali dokumen dibuat.', ...contoh.map((c) => `\n${c}`), '\n## Alur 10 pola kerja');
for (const p of peta.pola) {
  const x = alur.pola[p.kunci];
  a.push(`\n### ${p.nama}\n- Tahap: ${p.alur.join(' → ')}\n- Di layar kasir: ${x.kasir}\n- Uang: ${x.uang}\n- Dihitung sebagai penjualan: ${x.omzet}\n- Jalan keluar: ${x.keluar}\n- Yang dipantau pemilik: ${x.pantau.join(', ').toLowerCase()}`);
}
a.push('\n## Cara jual 57 jenis usaha');
for (const k of peta.kategori) {
  a.push(`\n### ${k.nama}\n| Usaha | Harga per | Yang khas |\n|---|---|---|`);
  for (const s of k.subkategori) a.push(baris(`**${s.nama}**`, s.harga_per, s.khas));
}
writeFileSync(new URL('../docs/rancangan/alur-bisnis.md', import.meta.url), `${a.join('\n')}\n`);

const b = [`# Add-on, perangkat, dan layanan luar
> Bahan pelengkap. Acuan utama tetap [Blueprint v2](../blueprint-v2/README.md). Kalau berbeda, ikuti v2 dan [arahan pemilik](../project/ARAHAN_PEMILIK.md).

Dibuat otomatis dari [tambahan.json](../../contracts/tambahan.json) oleh [tambahan.mjs](../../contracts/tambahan.mjs). Status: rancangan ${T.tanggal}. Daftar dan harga usulan add-on ada di [peta usaha](peta-usaha.md), diambil dari [v2](../blueprint-v2/data/README.md). Harga perangkat sengaja kosong karena belum dicek.

## Sumber pendapatan
| Sumber | Cara bayar |
|---|---|
| Langganan | Bulanan, enam bulanan, tahunan. Lihat [01](../blueprint-v2/docs/01-produk.md) |
| Add-on bulanan, kredit, sekali beli, dan jasa | Lihat [harga v2](../blueprint-v2/bisnis/02-harga.md) |
| Perangkat | Beli satu set atau satuan, ongkir terpisah |

## Yang tidak dijual sebagai add-on
Kasir, diskon, harga per satuan, HPP, untung, nota, catat pembayaran manual, jualan saat offline, ekspor data, hak akses, dan keamanan akun. Ini kebutuhan dasar, jadi selalu ikut langganan. Menu wajib tiap usaha di [peta usaha](peta-usaha.md) juga tidak dikunci dengan add-on.

Contoh batasnya: daftar pesanan dapur dan nomor antrean sudah termasuk. Yang dijual adalah layar khusus tambahannya. Timbangan juga tetap bisa diisi manual tanpa add-on.

## Aturan add-on
1. Yang ditawarkan cuma add-on yang cocok dengan jenis usaha. Tawaran muncul di tempat yang relevan dan bisa ditutup.
2. Cuma pemilik yang boleh membeli atau berhenti. Harga, tanggal tagihan berikutnya, dan cara berhenti terlihat sebelum bayar.
3. Beli di tengah masa langganan dihitung sesuai sisa hari. Berhenti berlaku di akhir masa yang sudah dibayar.
4. Kalau berhenti, data lama tetap bisa dibaca dan diekspor. Cabang atau karyawan yang lewat jatah dipilih pemilik untuk diarsipkan.
5. Yang bayar sesuai pakai memakai saldo. Saldo ditahan saat mulai, dipotong saat berhasil, dan dikembalikan saat gagal. Saldo habis berarti fitur berhenti, bukan jadi utang.
6. Kasir tetap jalan walau add-on atau penyedianya bermasalah. Cadangannya ada di tabel layanan luar.
7. Server yang memeriksa hak add-on. Menyembunyikan tombol saja tidak cukup.

## Paling dekat dengan tiap jenis usaha
Maksimal tiga saran per usaha, sesuai v2.
`];
for (const k of peta.kategori) {
  b.push(`\n### ${k.nama}\n- Set perangkat: ${T.kategori[k.kunci].map((s) => nama(T.set, s)).join(' atau ')}\n\n| Usaha | Disarankan |\n|---|---|`);
  for (const s of k.subkategori) b.push(baris(s.nama, s.disarankan.map((x) => nama(peta.tambahan, x)).join(', ')));
}
b.push(`
## Perangkat satuan
| Perangkat | Gunanya | Perlu |
|---|---|---|`);
for (const p of T.perangkat) b.push(baris(`**${p.nama}**`, p.guna, p.cocok?.map((c) => nama(T.perangkat, c)).join(', ') ?? '·'));
b.push(`
## Satu set komplit
| Set | Cocok untuk | Isi |
|---|---|---|`);
for (const s of T.set) b.push(baris(`**${s.nama}**`, s.untuk, Object.entries(s.isi).map(([k, n]) => `${n} ${nama(T.perangkat, k)}`).join(', ')));
b.push(`
Isi set bisa ditambah atau dikurangi. Harga set ditampilkan bersama jumlah harga satuannya, jadi hematnya jelas. Sistem menolak pasangan yang tidak cocok, misalnya kertas 80 mm untuk printer 58 mm.

### Alur beli perangkat
Pilih set atau satuan → cek cocok dengan HP atau tablet yang sudah punya → alamat dan ongkir → bayar → disiapkan dan dipasangkan → dikirim → diterima → tes cetak → garansi aktif.

- Stok dan nomor seri perangkat milik BantuUMKM dicatat terpisah dari stok pedagang.
- Barang rusak: lapor → dicek jarak jauh → kirim balik → diperbaiki, diganti, atau uang kembali.
- Kertas habis bisa dibeli lagi dari menu Perangkat. Printer dari toko lain tetap boleh dipakai kalau modelnya sudah diuji.
- Sebelum dijual: uji tiap model, pilih pemasok, tentukan garansi, dan cek kewajiban sertifikasi perangkat.

## Layanan luar
Nama di kolom calon hanya bahan riset. Biaya, syarat, dan fiturnya **belum dicek**, jadi ini belum rekomendasi.

| Layanan | Dipakai untuk | Calon | Yang dinilai | Kalau mati atau belum ada |
|---|---|---|---|---|`);
for (const l of T.layanan) b.push(baris(`**${l.nama}**`, l.guna, l.calon.join(', '), l.nilai, l.cadangan));
b.push(`
### Dua aliran uang yang harus dipisah
1. **Pedagang ke BantuUMKM:** langganan, add-on, dan perangkat. Masuk ke rekening BantuUMKM.
2. **Pembeli ke pedagang:** hasil jualan. Langsung ke akun pedagang di penyedia pembayaran, tidak ditampung BantuUMKM. Menampung uang orang lain punya aturan izin sendiri dan perlu ditinjau ahlinya.

Pembayaran dinyatakan lunas hanya dari kabar penyedia yang sudah diverifikasi server, bukan dari tangkapan layar pembeli. Biaya penyedia dicatat sebagai biaya, jadi untung tetap benar.
`);
writeFileSync(new URL('../docs/rancangan/tambahan-perangkat-layanan.md', import.meta.url), b.join('\n'));
console.log(`Lolos: ${T.perangkat.length} perangkat, ${T.set.length} set, ${T.layanan.length} layanan, ${contoh.length} contoh hitungan`);
