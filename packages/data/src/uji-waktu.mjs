// Jam di layar ikut zona cabang, bukan zona perangkat. Jalankan dengan TZ apa pun: TZ=America/New_York node src/uji-waktu.mjs
import './uji-muat.mjs';
const W = await import('./waktu.ts');
const { sesiBerikut } = await import('./kelas.ts');
let salah = 0;
const cek = (nama, dapat, harap) => { if (JSON.stringify(dapat) !== JSON.stringify(harap)) { salah += 1; console.log('GAGAL', nama, dapat, 'harusnya', harap); } };
const saat = '2026-12-24T16:30:00.000Z'; // 23.30 WIB, 00.30 WITA, 01.30 WIT
for (const [z, hari, jam, awal, tulis] of [['Asia/Jakarta', '2026-12-24', '23:30', '2026-12-23T17:00:00.000Z', '24 Des'], ['Asia/Makassar', '2026-12-25', '00:30', '2026-12-24T16:00:00.000Z', '25 Des'], ['Asia/Jayapura', '2026-12-25', '01:30', '2026-12-24T15:00:00.000Z', '25 Des']]) {
  W.pakaiZona(z);
  cek(z, [W.hariIniTeks(saat), W.pukul(saat), new Date(W.awalHari(saat)).toISOString(), W.formatTanggal(saat), W.formatJam(saat)], [hari, jam, awal, tulis, jam.replace(':', '.')]);
  cek(`${z} bolak-balik`, W.dariKolom(W.keKolom(saat)), saat);
  cek(`${z} ganti bulan`, new Date(W.awalHari('2026-12-31T10:00:00Z', 1)).toISOString().slice(0, 10), '2026-12-31');
  cek(`${z} tanggal polos`, [W.formatTanggal('2026-12-24'), W.formatPanjang('2026-12-24T00:00:00'), W.formatJam('2026-12-24T09:00:00'), W.hariMinggu('2026-12-24')], ['24 Des', '24 Desember 2026', '09.00', 4]);
  const k = sesiBerikut({ hari: [5], mulai: '08:00', selesai: '09:00' }, +new Date(saat));
  cek(`${z} kelas Jumat`, W.keKolom(k.mulai), '2026-12-25T08:00');
}
cek('isian kosong', [W.dariKolom(''), W.dariKolom('ngawur'), W.keKolom(null)], [null, null, '']);
W.pakaiZona(null);
cek('tanpa cabang ikut perangkat', W.dariKolom(W.keKolom(saat)), saat);
console.log(salah ? `${salah} gagal` : 'Uji waktu beres'); process.exit(salah ? 1 : 0);
