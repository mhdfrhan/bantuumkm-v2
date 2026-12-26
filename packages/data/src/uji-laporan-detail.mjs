/* Uji laporan detail di mode contoh: angkanya sama dengan laporan biasa, paketnya dijaga, dan Excel-nya aman. Isi folder tujuan buat menyimpan contoh Excel-nya. */
import './uji-muat.mjs';
import { writeFileSync } from 'node:fs';
const gudang = new Map();
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { baca, tulis } = await import('./simpanan.ts');
const { excelLaporan, excelAbsensi, simpulan } = await import('./laporan-detail.ts');
const { buatExcel } = await import('./excel.ts');
contoh.aturJeda(0);
let lolos = 0; const gagal = [];
const cek = (b, n) => { if (b) lolos++; else gagal.push(n); };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const jumlah = (n) => n.reduce((a, b) => a + Number(b), 0);
const paket = (p) => { const x = baca(); x.ruang[x.aktif].sesi.langganan = { paket: p, status: 'aktif', berakhir: '2099-01-01T00:00:00Z' }; tulis(x); };
const simpan = process.argv[2];
for (const u of contoh.usaha) {
  contoh.buka(u.kunci); contoh.gantiPeran('pemilik'); paket('Maju');
  const id = (await L.sesi()).data.bisnis[0].id;
  for (const p of ['hari', 'minggu', 'bulan']) {
    const [a, b] = [(await L.laporan(id, null, p)).data, (await L.laporanDetail(id, null, p)).data], n = `${u.kunci} ${p}`;
    for (const k of ['jual', 'modal', 'pengeluaran', 'tanpa_modal']) cek(b.total[k] === a[k], `${n} ${k}: ${b.total[k]} bukan ${a[k]}`);
    const sisa = Number(a.jual) - Number(a.tanpa_modal) - Number(a.modal) - Number(a.pengeluaran) - Number(a.susut) + Number(a.upah_ganda);
    cek(Number(b.total.sisa) === sisa, `${n} sisa: ${b.total.sisa} bukan ${sisa}`);
    cek(jumlah(b.hari.map((h) => h.jual)) === Number(a.jual) && b.hari.length === { hari: 1, minggu: 7, bulan: 30 }[p], `${n} jumlah hari`);
    cek(a.terlaris[0]?.nama === b.barang[0]?.nama && a.terlaris[0]?.total === b.barang[0]?.total, `${n} terlaris: ${b.barang[0]?.nama} ${b.barang[0]?.total} bukan ${a.terlaris[0]?.nama} ${a.terlaris[0]?.total}`);
    cek(jumlah(b.barang.map((x) => x.total)) <= Number(a.jual) * 1.02 + 1000, `${n} jumlah barang ${jumlah(b.barang.map((x) => x.total))} dari ${a.jual}`);
    cek(jumlah(b.pengeluaran.map((x) => x.jumlah)) === Number(a.pengeluaran), `${n} pengeluaran`);
    cek(!/NaN|undefined|null/.test(simpulan(b, p).join()) && !JSON.stringify(b).includes('NaN'), `${n} ada NaN`);
    if (simpan && p === 'bulan' && ['warung', 'bengkel'].includes(u.kunci)) writeFileSync(`${simpan}/laporan-${u.kunci}.xlsx`, excelLaporan(b, { usaha: 'Toko <Uji> & "Rapi"', tempat: 'Semua cabang', periode: p }));
  }
}
contoh.buka('sembako'); contoh.gantiPeran('pemilik'); paket('Maju');
const id = (await L.sesi()).data.bisnis[0].id;
const j = async (t) => (await L.tanyaLaporan(id, null, 'bulan', t, [])).data;
cek(!(await j('Apa yang paling laku?')).luar && (await j('buatin puisi cinta')).luar && (await j('siapa presiden')).luar, 'di luar usaha');
cek(kode(await L.tanyaLaporan(id, null, 'bulan', ' ', [])) === 'isian_salah' || !(await L.tanyaLaporan(id, null, 'bulan', 'a'.repeat(301), [])).ok, 'pertanyaan kosong');
for (let n = 0; n < 20; n++) await j('apa yang laku');
cek(kode(await L.tanyaLaporan(id, null, 'bulan', 'apa yang laku', [])) === 'ai_habis', 'jatah habis');
for (const p of ['Mulai', 'Tumbuh']) { paket(p); cek(kode(await L.laporanDetail(id, null, 'minggu')) === 'perlu_paket' && kode(await L.tanyaLaporan(id, null, 'minggu', 'apa yang laku', [])) === 'perlu_paket' && (await L.laporan(id, null, 'minggu')).ok, `terkunci di ${p}`); }
paket('Maju'); contoh.gantiPeran('kasir'); cek(!(await L.laporanDetail(id, null, 'minggu')).ok, 'kasir ditolak');
const jahat = new TextDecoder().decode(buatExcel([{ nama: 'A', judul: '=1+1', ket: '', kolom: [{ judul: 'Nama', jenis: 'teks' }, { judul: 'Uang', jenis: 'rupiah' }], baris: [['=HYPERLINK("http://x","y")', 5], ['</t><script>\u0000', Number.NaN]] }]));
for (const [b, n] of [[/<f>/, 'rumus'], [/<script>/, 'tag'], [/NaN/, 'bukan angka']]) cek(!b.test(jahat), n);
cek(!/<f>[^<]*HYPERLINK/.test(jahat) && !jahat.includes('<script>') && !jahat.includes('NaN'), 'isi berbahaya di Excel');
if (simpan) writeFileSync(`${simpan}/absensi.xlsx`, excelAbsensi('Toko Uji', 'Desember 2026', [{ nama: '=Rina', jabatan: 'Kasir', cabang: 'Pusat', hadir: 20, telat: 1, izin: 1, bolong: 0, menit: 9630 }, { nama: 'Budi', jabatan: 'Kasir', cabang: 'Pusat', hadir: 18, telat: 0, izin: 2, bolong: 1, menit: 8640 }]));
console.log(`Laporan detail: ${lolos} lolos, ${gagal.length} gagal`); gagal.slice(0, 25).forEach((g) => console.log(' -', g)); process.exit(gagal.length ? 1 : 0);
