/* Uji paket, tenggang, jatah, bantuan, alat, undangan, ganti jenis, dan cabang istirahat. */
import './uji-muat.mjs';
const gudang = new Map();
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v), removeItem: (k) => gudang.delete(k) };
const { layananContoh: L, contoh } = await import('./layanan-contoh.ts');
const { semuaSub, cariPola } = await import('./peta.ts');
const { hitungTelat, tanggalDi, rekap, menitKerja } = await import('./absensi.ts');
const { terkunci, tawarkanPaket, segarkan, jatahPaket, paketPas } = await import('./langganan.ts');
const { baca, tulis } = await import('./simpanan.ts');
const { ALAT, SET_ALAT } = await import('./alat.ts');
contoh.aturJeda(0);
let lolos = 0; const gagal = [];
const cek = (b, n) => { if (b) lolos++; else gagal.push(n); };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const HARI = 86400000; const kini = +new Date('2026-05-10T03:00:00Z');
const hari = (n) => new Date(kini + n * HARI).toISOString();

// Masa aktif
cek(segarkan({ paket: 'Mulai', status: 'aktif', berakhir: hari(1) }, kini).status === 'aktif', 'masih aktif');
cek(segarkan({ paket: 'Mulai', status: 'aktif', berakhir: hari(-1) }, kini).status === 'tenggang', 'tenggang');
cek(segarkan({ paket: 'Mulai', status: 'aktif', berakhir: hari(-3) }, kini).status === 'baca_saja', 'habis tenggang');
cek(segarkan({ paket: 'Mulai', status: 'coba', berakhir: hari(-1) }, kini).status === 'baca_saja', 'coba habis langsung baca saja');
const naik = segarkan({ paket: 'Maju', status: 'aktif', berakhir: hari(-1), berikut: { paket: 'Mulai', mulai: hari(-1), berakhir: hari(29) } }, kini);
cek(naik.paket === 'Mulai' && naik.status === 'aktif' && !naik.berikut, 'paket berikutnya jalan sendiri');
// Tawaran
const T = (m, l, d = { cabang: 1, karyawan: 1 }, p = []) => tawarkanPaket(m, l, d, p, new Date(kini));
const a = T({ paket: 'Tumbuh', lama: 6 }, { paket: 'Mulai', status: 'coba', berakhir: hari(5) });
cek(a.ok && a.tawaran.total === '859000' && a.tawaran.mulai === hari(5) && a.langganan.status === 'aktif', 'sisa coba nggak hangus');
const b = T({ paket: 'Mulai', lama: 1 }, { paket: 'Tumbuh', status: 'aktif', berakhir: hari(9) });
cek(b.ok && !b.tawaran.langsung && b.langganan.paket === 'Tumbuh' && b.langganan.berikut.paket === 'Mulai', 'turun paket nunggu masa habis');
const c = T({ paket: 'Tumbuh', lama: 1 }, { paket: 'Tumbuh', status: 'aktif', berakhir: hari(9) });
cek(c.ok && +new Date(c.langganan.berakhir) > +new Date(hari(36)), 'perpanjang nyambung');
const d = T({ paket: 'Mulai', lama: 1 }, { paket: 'Mulai', status: 'baca_saja', berakhir: hari(-40) });
cek(d.ok && d.tawaran.mulai === new Date(kini).toISOString(), 'yang lewat mulai hari ini');
cek(!T({ paket: 'Mulai', lama: 1 }, { paket: 'Maju', status: 'aktif', berakhir: hari(9) }, { cabang: 2, karyawan: 1 }).ok, 'kebanyakan cabang ditolak');
// Naik hari ini: 20 dari 30 hari belum kepakai jadi potongan
const l = { paket: 'Mulai', status: 'aktif', berakhir: hari(20), nilai: { harga: '69000', mulai: hari(-10) } };
const e = T({ paket: 'Tumbuh', lama: 1, sekarang: true }, l);
cek(e.ok && e.tawaran.total === String(159000 - 46000) && e.langganan.paket === 'Tumbuh' && e.tawaran.langsung, 'naik sekarang dipotong sisa');
cek(!T({ paket: 'Tumbuh', lama: 1, sekarang: true }, { ...l, nilai: { harga: '649000', mulai: hari(-10) } }).ok, 'potongan nggak boleh lebih besar dari harga');
cek(T({ paket: 'Mulai', lama: 1, sekarang: true }, { ...l, paket: 'Maju' }).langganan.berikut, 'turun tetap nunggu');
cek(terkunci('Mulai', 'absensi', 'kelontong') && !terkunci('Tumbuh', 'absensi', 'kelontong') && terkunci('Tumbuh', 'peran_sendiri', null), 'kunci fitur');
cek(terkunci('Mulai', 'banding_cabang', null)?.paket === 'Tumbuh' && !terkunci('Tumbuh', 'banding_cabang', null) && !terkunci('Maju', 'banding_cabang', null), 'bandingin cabang mulai Tumbuh');
for (const x of semuaSub) for (const m of [...x.modul_tambahan, ...cariPola(x.pola).modul]) cek(!terkunci('Mulai', m, x.kunci), `${x.kunci} kehilangan ${m}`);
cek(!T({ paket: 'Gratisan', lama: 1 }, { paket: 'Maju', status: 'aktif', berakhir: hari(9) }).ok, 'paket karangan');
cek(!T({ paket: 'Mulai', lama: 3 }, { paket: 'Mulai', status: 'aktif', berakhir: hari(9) }).ok, 'lama karangan');
cek(jatahPaket('Mulai').karyawan === 3 && paketPas(2, 1).nama === 'Tumbuh', 'jatah');

// Layanan
contoh.buka(contoh.usaha[0].kunci);
const s = (await L.sesi()).data; const u = s.bisnis[0]; const id = u.id; const cab = u.cabang[0].id;
const ruang = () => { const x = baca(); return x.ruang[x.aktif]; };
const atur = (f) => { const x = baca(); f(x.ruang[x.aktif], x); tulis(x); };
const p0 = (await L.paketKu(id)).data;
cek(p0.dipakai.cabang <= p0.jatah.cabang && p0.dipakai.karyawan <= p0.jatah.karyawan, 'usaha contoh muat di paketnya');
const minta = { paket: 'Maju', lama: 12 };
const tagih = (untuk, id_kirim, n) => L.mulaiBayar(id, { untuk, id_kirim, tagih: n });
cek(kode(await tagih({ jenis: 'paket', ...minta }, 'x1', '1')) === 'harga_berubah', 'harga dari layar nggak dipercaya');
await tagih({ jenis: 'paket', ...minta }, 'x1', '2799000');
const dua = await tagih({ jenis: 'paket', ...minta }, 'x1', '2799000');
cek(dua.ok && dua.data.status === 'menunggu' && (await L.paketKu(id)).data.langganan.status === 'coba', 'belum dibayar belum aktif');
cek(contoh.kabarBayar(id, 'x1', 'settlement', 'qris', '1') === null && (await L.paketKu(id)).data.langganan.status === 'coba', 'nominal beda ditolak');
contoh.kabarBayar(id, 'x1', 'settlement'); contoh.kabarBayar(id, 'x1', 'settlement'); contoh.kabarBayar(id, 'x1', 'expire');
const lunas = (await L.paketKu(id)).data;
cek(lunas.langganan.status === 'aktif' && lunas.langganan.paket === 'Maju' && lunas.tagihan.filter((t) => t.id === 'x1').length === 1 && (await L.cekBayar(id, 'x1')).data.status === 'lunas', 'kabar dobel dan telat');
// Tagihan lama yang ternyata kebayar masuk pemeriksaan, bukan dipasang diam-diam.
await tagih({ jenis: 'paket', paket: 'Maju', lama: 1 }, 'y1', '299000'); await tagih({ jenis: 'paket', paket: 'Maju', lama: 1 }, 'y2', '299000');
cek((await L.cekBayar(id, 'y1')).data.status === 'batal', 'tagihan lama ditutup');
const akhir = (await L.paketKu(id)).data.langganan.berakhir; contoh.kabarBayar(id, 'y1', 'settlement');
cek((await L.paketKu(id)).data.langganan.berakhir === akhir && (await L.bantuan(id)).data.some((x) => x.kelompok === 'Tagihan'), 'bayar telat dicek tim');
cek(kode(await L.batalBayar(id, 'y2')) === 'ok' && kode(await L.batalBayar(id, 'y2')) === 'dilarang', 'batal bayar');
cek(kode(await L.cobaPaket(id, 'Tumbuh')) === 'dilarang', 'ganti gratis cuma waktu coba');
// Jatah
atur((r) => { r.sesi.langganan.paket = 'Mulai'; });
cek(kode(await L.tambahCabang(id, { nama: 'Lebih', salin: null })) === 'jatah_habis', 'cabang lewat jatah');
atur((r) => { r.sesi.langganan.paket = 'Maju'; });
const baru = await L.tambahCabang(id, { nama: 'Lebih', salin: null }); cek(baru.ok, 'cabang muat');
cek((await L.istirahatkanCabang(id, baru.data.id, true)).ok, 'istirahatin');
cek(kode(await L.bukaShift(baru.data.id, '0')) === 'cabang_istirahat', 'cabang istirahat nggak bisa nyatet');
cek((await L.istirahatkanCabang(id, baru.data.id, false)).ok, 'buka lagi');
// Baca saja
atur((r) => { r.sesi.langganan = { paket: 'Maju', status: 'aktif', berakhir: new Date(Date.now() - 10 * HARI).toISOString() }; });
cek((await L.sesi()).data.langganan.status === 'baca_saja', 'status baca saja');
cek(kode(await L.tambahCabang(id, { nama: 'Z', salin: null })) === 'masa_habis', 'baca saja nggak bisa nulis');
cek((await L.barang(cab, '')).ok, 'baca saja masih bisa lihat');
cek((await tagih({ jenis: 'paket', paket: 'Maju', lama: 1 }, 'x2', '299000')).ok && contoh.kabarBayar(id, 'x2', 'settlement') && (await L.sesi()).data.langganan.status === 'aktif', 'bayar bikin aktif lagi');
// Bantuan
cek(kode(await L.kirimBantuan(id, { kelompok: 'Ngarang', judul: 'a', isi: 'b' })) === 'isian_salah', 'bantuan kosong');
const t = await L.kirimBantuan(id, { kelompok: 'Cara pakai', judul: 'Nambah meja', isi: 'Gimana cara nambah meja?' }); cek(t.ok, 'bantuan');
await L.tutupBantuan(id, t.data.id); cek((await L.balasBantuan(id, t.data.id, 'Masih belum')).data.status === 'proses', 'balas kebuka lagi');
// Alat
cek(ALAT.length === 16 && SET_ALAT.length === 8, 'katalog alat');
const kertas = ALAT.find((x) => x.cocok.length);
const alat = { set: {}, barang: { [kertas.kunci]: 1 }, alamat: 'Jalan Contoh nomor 10', catatan: '' };
cek((await L.pesanAlat(id, { ...alat, id_kirim: 'p1' })).galat?.isian.yakin, 'nggak cocok diingatkan');
const p = await L.pesanAlat(id, { ...alat, set: { [SET_ALAT[0].kunci]: 1 }, barang: {}, id_kirim: 'p1' }); cek(p.ok && p.data.total === null, 'pesan set');
cek((await L.pesanAlat(id, { ...alat, id_kirim: 'p1' })).data.nomor === p.data.nomor, 'pesanan dobel');
cek(kode(await L.ubahPesananAlat(id, 'p1', 'terima')) === 'dilarang', 'terima sebelum dikirim');
for (let n = 0; n < 5; n++) contoh.majukanAlat(id, 'p1');
cek((await L.pesananAlat(id)).data[0].riwayat.some((x) => x.status === 'dibeli') && (await L.pesananAlat(id)).data[0].uji.every((x) => x.beres), 'alat: dibeli dan dites dulu sebelum dikirim');
cek(kode(await L.ubahPesananAlat(id, 'p1', 'batal')) === 'dilarang', 'batal setelah dikirim');
await L.ubahPesananAlat(id, 'p1', 'terima'); const jadi = await L.ubahPesananAlat(id, 'p1', 'tes_cetak');
const g = jadi.data.garansi[0]?.alat; cek(jadi.ok && g, 'garansi jalan');
cek((await L.klaimAlat(id, 'p1', { alat: g, masalah: 'Kertasnya nyangkut terus' })).ok && !(await L.klaimAlat(id, 'p1', { alat: g, masalah: 'Kertasnya nyangkut terus' })).ok, 'klaim sekali');
const kl = (await L.pesananAlat(id)).data[0].klaim[0]; cek(kode(await L.langkahLapor(id, 'p1', kl.id, { apa: 'jalan' })) === 'dilarang' && kode(await L.langkahLapor(id, 'p1', kl.id, { apa: 'ulang', catatan: 'Masih rusak terus' })) === 'dilarang', 'laporan: nggak bisa lompat');
const lain2 = Object.keys(jadi.data.isi).find((k) => k !== g); cek((await L.klaimAlat(id, 'p1', { alat: lain2, masalah: 'Kurang satu dari kotaknya', jenis: 'datang', rusaknya: 'kurang' })).ok, 'laporan barang datang');
// Undangan

const o = await L.tambahKaryawan(id, { nama: 'Uji Kasir', nomor_wa: '081234500009', jabatan: 'Kasir', peran: 'kasir', cabang_id: cab }); cek(o.ok, 'karyawan ' + kode(o));
const u1 = (await L.undang(id, o.data.id)).data; const u2 = (await L.undang(id, o.data.id)).data;
cek(kode(await L.lihatUndangan(u1.kode)) === 'undangan_mati', 'undangan lama mati');
cek((await L.lihatUndangan(u2.kode)).data.nama === 'Uji Kasir', 'lihat undangan');
cek(kode(await L.terimaUndangan(u2.kode, '123')) === 'isian_salah', 'sandi lemah');
const m = await L.terimaUndangan(u2.kode, 'sandi-uji-panjang'); cek(m.ok && m.data.pengguna.nama === 'Uji Kasir' && m.data.penugasan[0].peran === 'kasir', 'masuk sebagai dirinya');
cek(kode(await L.terimaUndangan(u2.kode, 'sandi-uji-panjang')) === 'undangan_mati', 'sekali pakai');
for (const [n, h] of Object.entries({ paket: L.paketKu(id), bayar: tagih({ jenis: 'paket', ...minta }, 'z', '2799000'), bantuan: L.bantuan(id), alat: L.pesananAlat(id), jenis: L.gantiJenis(id, 'laundry_item'), undang: L.undang(id, o.data.id) })) cek(!(await h).ok, 'kasir nggak boleh ' + n);
contoh.gantiPeran('pemilik'); cek(kode(await L.undang(id, o.data.id)) === 'dilarang', 'udah gabung');
atur((r) => { const k = r.karyawan.find((x) => x.id === o.data.id); k.gabung = null; k.undangan = { kode: 'LAMA', sampai: new Date(Date.now() - 1).toISOString() }; });
cek(kode(await L.lihatUndangan('LAMA')) === 'undangan_mati', 'lewat waktu');
// Ganti jenis
const lihat = await L.pratinjauJenis(id, 'laundry_item'); cek(lihat.ok, 'pratinjau');
if (lihat.data.halangan) cek(kode(await L.gantiJenis(id, 'laundry_item')) === 'dilarang', 'yang ada halangan ditolak');
cek((await L.pratinjauJenis(id, u.subkategori)).data.halangan, 'jenis yang sama');
// Absensi
cek(hitungTelat({ hari: [0], mulai: '08:00', selesai: '16:00' }, '2026-05-10', '2026-05-10T01:11:00Z', 'Asia/Jakarta', 10) === 11, 'telat 11 menit');
cek(hitungTelat({ hari: [0], mulai: '08:00', selesai: '16:00' }, '2026-05-10', '2026-05-10T01:10:00Z', 'Asia/Jakarta', 10) === 0, 'masih toleransi');
cek(hitungTelat({ hari: [1], mulai: '08:00', selesai: '16:00' }, '2026-05-10', '2026-05-10T05:00:00Z', 'Asia/Jakarta', 10) === 0, 'hari libur nggak telat');
cek(tanggalDi('Asia/Jayapura', '2026-05-10T15:30:00Z') === '2026-05-11' && tanggalDi('Asia/Jakarta', '2026-05-10T15:30:00Z') === '2026-05-10', 'zona cabang');
const bln = tanggalDi('Asia/Jakarta').slice(0, 7);
contoh.buka(contoh.usaha.find((x) => x.kunci === 'bengkel').kunci); contoh.gantiPeran('pemilik');
const bk = (await L.sesi()).data.bisnis[0].id;
cek(kode(await L.absensi(bk, bln)) === 'perlu_paket' && kode(await L.aturFitur(bk, 'absensi', true)) === 'perlu_paket', 'absensi butuh Tumbuh');
await L.cobaPaket(bk, 'Tumbuh');
cek(kode(await L.absensi(bk, bln)) === 'belum_nyala' && !(await L.modul(bk, null)).data.some((m) => m.kunci === 'absensi'), 'absensi mati dari awal');
cek((await L.aturFitur(bk, 'absensi', true)).ok && (await L.absensi(bk, bln)).ok, 'absensi nyala');
const PIN = '480517';
cek(kode(await L.absenKerja(bk, { aksi: 'masuk', pin: PIN })) === 'dilarang' && kode(await L.aturPinAbsen(bk, { pin: PIN })) === 'dilarang', 'pemilik nggak absen');
cek((await L.absensi(bk, bln)).data.wajib_foto === false && (await L.aturAbsensi(bk, { toleransi: 10, wajib_foto: true })).ok, 'foto muka mati dari awal');
const orangKasir = ruang().karyawan.find((k) => k.aktif && k.peran === 'kasir') ?? ruang().karyawan.find((k) => k.aktif);
contoh.gantiPeran(orangKasir.peran);
const hakAbsen = ruang().daftarPeran.find((p) => p.id === orangKasir.peran).hak.absensi;
cek(kode(await L.absenKerja(bk, { aksi: 'masuk', pin: PIN })) === 'perlu_pin', 'bikin PIN dulu');
for (const x of ['12345', '123456', '111111', '121212']) cek(kode(await L.aturPinAbsen(bk, { pin: x })) === 'isian_salah', `PIN ${x}`);
cek((await L.aturPinAbsen(bk, { pin: PIN })).ok && kode(await L.aturPinAbsen(bk, { pin: '592038' })) === 'isian_salah', 'ganti PIN butuh yang lama');
cek(kode(await L.absenKerja(bk, { aksi: 'masuk', pin: PIN })) === 'perlu_foto' && kode(await L.absenKerja(bk, { aksi: 'masuk', pin: PIN, foto: 'AAAA' })) === 'perlu_setuju', 'foto wajib dan harus setuju');
cek(kode(await L.absenKerja(bk, { aksi: 'masuk', pin: '592038', foto: 'AAAA', setuju_foto: true })) === 'pin_salah', 'PIN salah');
const isiMasuk = { aksi: 'masuk', pin: PIN, foto: 'AAAA', setuju_foto: true };
cek(kode(await L.absenKerja(bk, { aksi: 'pulang', pin: PIN, foto: 'AAAA' , setuju_foto: true })) === 'dilarang', 'pulang sebelum masuk');
const ms = await L.absenKerja(bk, isiMasuk); cek(ms.ok && ms.data.foto.masuk && (await L.fotoAbsen(bk, ms.data.id, 'masuk')).data.endsWith('AAAA'), 'fotonya kesimpan'); cek(kode(await L.absenKerja(bk, isiMasuk)) === 'sudah_absen', 'masuk sekali');
cek((await L.absenKerja(bk, { aksi: 'pulang', pin: PIN, tanpa_foto: 'Kamera mati' })).data.tanpa_foto.pulang === 'Kamera mati' && kode(await L.absenKerja(bk, isiMasuk)) === 'sudah_absen', 'pulang tanpa foto');
const besok = tanggalDi('Asia/Jakarta', Date.now() + HARI);
const iz = await L.ajukanIzin(bk, { tanggal: besok, jenis: 'izin', alasan: 'Nikahan adik' }); cek(iz.ok && iz.data.status === 'menunggu', 'izin nunggu');
cek(!(await L.ajukanIzin(bk, { tanggal: besok, jenis: 'sakit', alasan: 'Demam' })).ok, 'izin dobel');
if (hakAbsen === 'sendiri') { const mine = (await L.absensi(bk, bln)).data; cek(mine.orang.length === 1 && mine.isi.every((x) => x.karyawan_id === mine.aku), 'cuma lihat punya sendiri'); }
cek(kode(await L.putuskanIzin(bk, iz.data.id, true)) === 'tidak_diizinkan' && kode(await L.betulinAbsen(bk, { karyawan_id: orangKasir.id, tanggal: ms.data.tanggal, masuk: '00:00', pulang: '', alasan: 'coba' })) === 'tidak_diizinkan', 'ngatur absen sendiri');
contoh.gantiPeran('pemilik');
cek((await L.putuskanIzin(bk, iz.data.id, true)).data.status === 'sah' && kode(await L.putuskanIzin(bk, iz.data.id, false)) === 'sudah_lewat', 'putuskan sekali');
const kmr = tanggalDi('Asia/Jakarta', Date.now() - HARI);
const bt = await L.betulinAbsen(bk, { karyawan_id: orangKasir.id, tanggal: kmr, masuk: '08:00', pulang: '16:30', alasan: 'Lupa absen' });
cek(bt.ok && menitKerja(bt.data) === 510 && bt.data.ubahan.length === 1, 'betulin jam');
cek(!(await L.betulinAbsen(bk, { karyawan_id: orangKasir.id, tanggal: besok, masuk: '08:00', pulang: '', alasan: 'x' })).ok, 'tanggal depan');
const rk = rekap((await L.absensi(bk, kmr.slice(0, 7))).data, kmr.slice(0, 7)).find((x) => x.orang.id === orangKasir.id); cek(rk.hadir >= 1 && rk.menit >= 510, 'rekap');
await L.cobaPaket(bk, 'Mulai');
cek(kode(await L.absensi(bk, bln)) === 'perlu_paket' && !(await L.modul(bk, null)).data.some((m) => m.kunci === 'absensi') && ruang().absen.length > 0, 'turun paket: kekunci, catatannya tetap ada');

// Paket Khusus: tawaran, setuju, siap, bayar, perpanjang
const { tawarkanKhusus, KHUSUS, naikPaket } = await import('./langganan.ts');
const KK = { nama: 'Sewa lift', sewa: '250000', cabang: 2, karyawan: 5, tiket: 't' };
const TK = (l, d = { cabang: 1, karyawan: 1 }) => tawarkanKhusus(KK, l, d, [], new Date(kini));
const k1 = TK({ paket: 'Mulai', status: 'coba', berakhir: hari(5) }); cek(k1.ok && k1.langganan.paket === KHUSUS && k1.tawaran.mulai === hari(5) && k1.tawaran.total === '250000', 'khusus: masa coba nggak hangus');
const k2 = TK({ paket: 'Mulai', status: 'aktif', berakhir: hari(15), nilai: { harga: '69000', mulai: hari(-15) } }); cek(k2.ok && k2.tawaran.total === '215500' && k2.tawaran.langsung && k2.langganan.paket === KHUSUS, 'khusus: sisa paket jadi potongan');
const k3 = TK({ paket: 'Maju', status: 'aktif', berakhir: hari(200), nilai: { harga: '2799000', mulai: hari(-165) } }); cek(k3.ok && !k3.tawaran.langsung && k3.langganan.paket === 'Maju' && k3.langganan.berikut.paket === KHUSUS && k3.tawaran.total === '250000', 'khusus: nunggu paket lama yang masih besar');
const k4 = segarkan(k3.langganan, +new Date(hari(201))); cek(k4.paket === KHUSUS && jatahPaket(k4).cabang === 2 && jatahPaket(k4).karyawan === 5 && k4.status === 'aktif', 'khusus: jatahnya ikut kesepakatan waktu mulai');
const k5 = tawarkanKhusus(KK, k2.langganan, { cabang: 1, karyawan: 1 }, [], new Date(kini)); cek(k5.ok && k5.tawaran.mulai === k2.langganan.berakhir && k5.langganan.berakhir > k2.langganan.berakhir, 'khusus: perpanjang nyambung');
cek(!TK({ paket: 'Mulai', status: 'coba', berakhir: hari(5) }, { cabang: 3, karyawan: 1 }).ok, 'khusus: lewat jatah'); cek(terkunci(KHUSUS, 'absensi', 'sembako') === null && naikPaket('Maju', KHUSUS) && !naikPaket(KHUSUS, 'Maju'), 'khusus: semua fitur kebuka');
contoh.buka('sembako'); const s5 = (await L.sesi()).data; const b5 = s5.bisnis[0].id;
const tk = (await L.kirimBantuan(b5, { kelompok: 'Modul khusus', judul: 'Alur beda', isi: 'Ceritanya panjang banget nih.' })).data;
const bayarK = async (tagih, id = crypto.randomUUID()) => L.mulaiBayar(b5, { untuk: { jenis: 'khusus', tiket: tk.id }, id_kirim: id, tagih });
cek(!(await L.jawabKhusus(b5, tk.id, true)).ok && !(await bayarK('250000')).ok, 'khusus: belum ada tawaran');
contoh.majukanKhusus(b5, tk.id); cek(!(await bayarK('250000')).ok, 'khusus: belum disetujui'); cek((await L.jawabKhusus(b5, tk.id, true)).data.tawaran.status === 'menunggu' && kode(await L.jawabKhusus(b5, tk.id, false)) === 'dilarang', 'khusus: setuju sekali aja');
cek(kode(await L.langkahKhusus(b5, tk.id, { apa: 'pas' })) === 'dilarang' && contoh.majukanKhusus(b5, tk.id) === null, 'khusus: belum dibayar belum dibikin'); cek(kode(await bayarK('1000')) === 'harga_berubah', 'khusus: harga dari layar ditolak');
const pk5 = await bayarK((await L.tawarKhusus(b5, tk.id)).data.total); cek(pk5.ok && (await L.paketKu(b5)).data.langganan.paket !== KHUSUS, 'khusus: belum lunas belum aktif'); contoh.kabarBayar(b5, pk5.data.id, 'settlement'); contoh.kabarBayar(b5, pk5.data.id, 'settlement');
const tw = async () => (await L.bantuan(b5)).data.find((x) => x.id === tk.id).tawaran; cek((await tw()).status === 'dibuat' && (await tw()).titipan === pk5.data.id && (await L.paketKu(b5)).data.langganan.paket !== KHUSUS, 'khusus: dibayar tapi masanya belum jalan');
contoh.majukanKhusus(b5, tk.id); cek(kode(await L.langkahKhusus(b5, tk.id, { apa: 'belum_pas', catatan: 'x' })) === 'isian_salah' && (await L.langkahKhusus(b5, tk.id, { apa: 'belum_pas', catatan: 'Jadwalnya masih ketuker' })).data.tawaran.status === 'dibuat', 'khusus: belum pas balik dibikin');
contoh.majukanKhusus(b5, tk.id); cek((await L.langkahKhusus(b5, tk.id, { apa: 'pas' })).data.tawaran.status === 'jalan' && kode(await L.langkahKhusus(b5, tk.id, { apa: 'pas' })) === 'dilarang', 'khusus: pas sekali aja');
const p5 = (await L.paketKu(b5)).data; cek(p5.langganan.paket === KHUSUS && p5.langganan.khusus.tiket === tk.id && (await L.bantuan(b5)).data.find((x) => x.id === tk.id).tawaran.status === 'jalan', 'khusus: jalan setelah dibilang pas');
// Fitur tambahan tetap bisa dibeli di Paket Khusus
const kt = (await L.tambahanUsaha(b5)).data; cek(!!kt, 'khusus: fitur tambahan kebaca');

// Uang balik, rekening, dan Saldo
const { PENGATURAN } = await import('./pengaturan.ts'); const { alasanBisa, bisaMintaBalik, aturanSebelumBayar, kabarBalik } = await import('./uang-balik.ts');
const bayarB = async (lama) => { const u = { jenis: 'paket', paket: 'Maju', lama }; const t = (await L.tawarPaket(b6, u)).data; const p = (await L.mulaiBayar(b6, { untuk: u, id_kirim: crypto.randomUUID(), tagih: t.total })).data; return p; };
contoh.buka('salon'); const b6 = (await L.sesi()).data.bisnis[0].id;
const pb = await bayarB(1); const mintaB = (o = {}) => L.mintaBalik(b6, { pembayaran: pb.id, alasan: 'berubah', cerita: '', tujuan: 'rekening', ...o });
cek(!(await mintaB()).ok, 'balik: belum dibayar'); contoh.kabarBayar(b6, pb.id, 'settlement');
cek(kode(await mintaB({ alasan: 'alat_rusak' })) === 'isian_salah' && kode(await mintaB({ alasan: 'lain', cerita: 'x' })) === 'isian_salah' && kode(await mintaB({ tujuan: 'saldo' })) === 'isian_salah', 'balik: isiannya dicek');
let ub = (await mintaB()).data; cek(ub.daftar.length === 1 && ub.daftar[0].status === 'diajukan' && kode(await mintaB({ alasan: 'lain', cerita: 'Mau dibatalin aja deh' })) === 'dilarang', 'balik: satu tagihan satu permintaan');
const idb = ub.daftar[0].id; cek(kode(await L.langkahBalik(b6, idb, { apa: 'batal', versi: 9 })) === 'berubah', 'balik: versi lama'); contoh.majukanBalik(b6, idb); contoh.majukanBalik(b6, idb, true);
ub = (await L.uangBalik(b6)).data; cek(ub.daftar[0].bisa_ulang && kode(await mintaB()) === 'dilarang', 'balik: ditolak nggak bisa diajukan lagi dengan alasan yang sama');
ub = (await L.langkahBalik(b6, idb, { apa: 'ulang', catatan: 'Aku belum pakai sama sekali', versi: ub.daftar[0].versi })).data; contoh.majukanBalik(b6, idb); contoh.majukanBalik(b6, idb); cek(contoh.majukanBalik(b6, idb) === null, 'balik: tanpa rekening nggak dikirim');
const rek = (o = {}) => L.aturRekening(b6, { bank: 'BCA', nomor: '123 456 7890', pemilik: 'Contoh', kata_sandi: 'contoh-sandi', ...o }); for (const bank of ['', 'Bank Karangan', 'bca', 'BANK INDONESIA']) cek(kode(await rek({ bank })) === 'isian_salah', `rekening: bank di luar daftar ditolak: ${bank}`); cek(kode(await rek({ nomor: '12a' })) === 'isian_salah' && kode(await rek({ kata_sandi: '' })) === 'isian_salah', 'rekening: dicek');
ub = (await rek()).data; cek(ub.rekening.akhir === '7890' && !JSON.stringify(localStorage.getItem('bantuumkm-contoh')).includes('1234567890'), 'rekening: nomornya nggak disimpan'); contoh.majukanBalik(b6, idb);
ub = (await L.uangBalik(b6)).data; const pbl = (await L.pembayaran(b6)).data.find((x) => x.id === pb.id); cek(ub.daftar[0].status === 'dikirim' && pbl.status === 'dikembalikan' && pbl.balik[0].bukti && !bisaMintaBalik(pbl, ub.daftar), 'balik: dikirim dan nggak bisa dua kali');
ub = (await rek({ nomor: '999999' })).data; cek(+new Date(ub.rekening.siap) > Date.now() + 23 * 3600000, 'rekening: ganti nunggu sehari');
PENGATURAN.saldo.nyala = true; const pb2 = await bayarB(1); contoh.kabarBayar(b6, pb2.id, 'settlement'); ub = (await L.mintaBalik(b6, { pembayaran: pb2.id, alasan: 'berubah', cerita: '', tujuan: 'saldo' })).data; for (let n = 0; n < 3; n++) contoh.majukanBalik(b6, ub.daftar[0].id);
ub = (await L.uangBalik(b6)).data; cek(ub.saldo === pb2.total && ub.gerak[0].jenis === 'masuk', 'saldo: masuk'); const cair = (jumlah, o = {}) => L.cairkan(b6, { jumlah, kata_sandi: 'contoh-sandi', id_kirim: crypto.randomUUID(), ...o });
cek(kode(await cair(String(Number(pb2.total) + 1))) === 'isian_salah' && kode(await cair('5000')) === 'isian_salah' && kode(await cair('50000')) === 'dilarang', 'saldo: cair dicek');
const pb3 = await bayarB(1); cek(kode(await L.bayarSaldo(b6, pb3.id, '1')) === 'harga_berubah' && (await L.bayarSaldo(b6, pb3.id, pb3.total)).data.status === 'lunas' && kode(await L.bayarSaldo(b6, pb3.id, pb3.total)) === 'dilarang', 'saldo: bayar sekali'); ub = (await L.uangBalik(b6)).data; cek(ub.saldo === '0' && ub.gerak.reduce((n, x) => n + Number(x.jumlah), 0) === 0, 'saldo: buku sama dengan isinya'); PENGATURAN.saldo.nyala = false;
contoh.gantiPeran('kasir'); cek(!(await L.uangBalik(b6)).ok && !(await mintaB()).ok && !(await rek()).ok && !(await cair('10000')).ok, 'balik: karyawan nggak bisa'); contoh.gantiPeran('pemilik');
cek(alasanBisa({ status: 'lunas', untuk: { jenis: 'alat', pesanan: 'x' } }).includes('alat_rusak') && ['paket', 'alat', 'khusus'].every((jenis) => aturanSebelumBayar({ jenis }).length > 20) && kabarBalik(ub.daftar[0], null).length > 5, 'balik: kata-katanya');
contoh.buka('sembako');

// Nota yang dibagikan, perbandingan cabang, dan kalender
const { hariSebulan, geserHari, geserBulan: gb } = await import('./absensi.ts');
cek(hariSebulan('2026-12').kosong === 1 && hariSebulan('2026-12').hari.length === 31 && hariSebulan('2028-02').hari.length === 29 && geserHari('2026-12-01', -1) === '2026-11-30' && gb('2026-01', -1) === '2025-12', 'kalender');
const cb5 = s5.bisnis[0].cabang[0].id; const nota = (await L.transaksi(cb5, '')).data.isi.find((x) => x.jenis !== 'titipan'); const tn = (await L.bagikanNota(cb5, 'transaksi', nota.id)).data; const np = (await L.notaPublik(tn.kode)).data;
cek(tn.kode.length === 20 && np.nomor === nota.nomor && (await L.bagikanNota(cb5, 'transaksi', nota.id)).data.kode === tn.kode && kode(await L.notaPublik('NGGAKADA')) !== 'ok', 'nota: satu tautan per nota'); cek(!/modal|untung|pelanggan_id|petugas_id/.test(JSON.stringify(np)), 'nota: modal dan data dalam nggak ikut');
if (gagal.length) { console.error('GAGAL:', gagal.join(' | ')); process.exit(1); }
console.log(`Lolos: ${lolos} pemeriksaan paket, alat, bantuan, dan undangan`);
