// Uji admin: masuk, izin, catatan, balikin, langganan, tagihan, dan data pelanggan. Jalankan: node src/uji-admin.mjs
import './uji-muat.mjs';
const kotak = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
globalThis.setTimeout = (f) => { queueMicrotask(f); return 0; };
globalThis.localStorage = kotak(); globalThis.sessionStorage = kotak();
let geser = 0;
const jamAsli = Date.now.bind(Date);
const DateAsli = Date;
globalThis.Date = class extends DateAsli { constructor(...x) { if (x.length) super(...x); else super(jamAsli() + geser); } static now() { return jamAsli() + geser; } };
const { layananAdminContoh: A, bukaDataUsaha, cobaAdmin, tambahBulan } = await import('./admin-contoh.ts');
const { peta } = await import('./peta.ts');
let [salah, jumlah] = [0, 0];
const cek = (benar, teks) => { jumlah += 1; if (!benar) { salah += 1; console.log('GAGAL', teks); } };
const kode = (h) => (h.ok ? 'ok' : h.galat.kode);
const harus = (h, k, teks) => { cek(kode(h) === k, `${teks}: ${kode(h)}, harusnya ${k}${h.ok ? '' : ` (${h.galat.pesan})`}`); return h.data; };
const masuk = async (n) => { await A.masuk(`${n}@contoh.test`, 'sandi-uji-coba'); return A.kodeMasuk('123456'); };
const MENIT = 60000;
const besok = new Date(jamAsli() + 86400000).toLocaleDateString('sv');

/* Masuk */
harus(await A.beranda(), 'belum_masuk', 'tanpa masuk');
harus(await A.semua('usaha'), 'belum_masuk', 'daftar tanpa masuk');
harus(await A.kodeMasuk('123456'), 'belum_masuk', 'kode tanpa sandi');
const g1 = await A.masuk('nggakada@contoh.test', 'sandi-uji-coba'); const g2 = await A.masuk('raka@contoh.test', 'x');
cek(g1.galat.pesan === g2.galat.pesan, 'pesan gagal masuk harus sama');
harus(await A.masuk('raka@contoh.test', 'sandi-uji-coba'), 'ok', 'sandi benar');
harus(await A.beranda(), 'belum_masuk', 'sandi saja belum cukup');
harus(await A.kodeMasuk('000000'), 'isian_salah', 'kode salah');
harus(await A.kodeMasuk('111111'), 'isian_salah', 'kode salah lagi');
harus(await A.kodeMasuk('222222'), 'terlalu_sering', 'lima kali salah dikunci');
harus(await A.kodeMasuk('123456'), 'terlalu_sering', 'kode benar tetap dikunci');
geser += 6 * MENIT;
harus(await A.kodeMasuk('123456'), 'ok', 'masuk setelah kunci lewat');

/* Data awal */
const usaha = harus(await A.daftarUsaha(), 'ok', 'daftar usaha');
cek(usaha.length === 10, 'ada sepuluh usaha');
for (const u of usaha) cek(u.cabang <= u.jatah.cabang && u.karyawan <= u.jatah.karyawan, `${u.profil.nama} lewat jatah`);
const status = Object.fromEntries(usaha.map((u) => [u.profil.nama, u.status]));
cek(new Set(Object.values(status)).size === 4, `status beragam: ${JSON.stringify(status)}`);
const tagihanAwal = harus(await A.semua('tagihan'), 'ok', 'tagihan');
cek(tagihanAwal.every((t) => Number(t.total) === t.baris.reduce((n, b) => n + Number(b.jumlah), 0)), 'total tagihan cocok');
const b0 = harus(await A.beranda(), 'ok', 'beranda');
cek(Object.values(b0.hitung).reduce((a, n) => a + n, 0) === 10 && Number(b0.belum_dibayar) === tagihanAwal.filter((t) => t.status === 'belum').reduce((n, t) => n + Number(t.total), 0), 'angka beranda cocok');

/* Ubah, catat, balikin */
const warung = usaha.find((u) => u.profil.nama === 'Toko Bu Sari'); const kopi = usaha.find((u) => u.profil.nama === 'Kopi Pojok');
const jenis = harus(await A.semua('jenis'), 'ok', 'jenis'); const kelontong = jenis.find((j) => j.id === 'kelontong');
const h1 = harus(await A.simpan('jenis', 'kelontong', { nama: 'Warung sembako' }), 'ok', 'ganti nama jenis');
cek(peta.kategori.flatMap((k) => k.subkategori).find((s) => s.kunci === 'kelontong').nama === 'Warung sembako', 'katalog ikut berubah');
harus(await A.kembalikan(h1.catatan), 'ok', 'balikin');
cek((await A.semua('jenis')).data.find((j) => j.id === 'kelontong').nama === kelontong.nama, 'nama kembali');
harus(await A.kembalikan(h1.catatan), 'sudah_berubah', 'balikin dua kali ditahan');
harus(await A.hapus('jenis', 'kelontong'), 'masih_dipakai', 'jenis terpakai');
harus(await A.simpan('jenis', 'kelontong', { pola: 'ngarang' }), 'isian_salah', 'cara kerja tidak ada');
const baru = harus(await A.simpan('jenis', null, { ...kelontong, nama: 'Toko ikan hias', kata_kunci: ['ikan hias'] }), 'ok', 'jenis baru');
cek(baru.item.id !== 'kelontong', 'id dibuat sendiri');
harus(await A.simpan('jenis', null, { ...kelontong, nama: 'toko ikan hias' }), 'isian_salah', 'nama kembar');
harus(await A.hapus('jenis', baru.item.id), 'ok', 'hapus jenis kosong');
harus(await A.simpan('sistem', null, { nama: 'x' }), 'dilarang', 'pengaturan tidak bisa ditambah');

/* Cara kerja */
const pola = (await A.semua('pola')).data; const jasa = pola.find((p) => p.id === 'work');
harus(await A.simpan('pola', 'work', { alur: jasa.alur.filter((a) => a !== 'Kerjakan') }), 'isian_salah', 'langkah sistem tidak bisa dihapus');
harus(await A.simpan('pola', 'work', { alur: ['Terima barang', 'Terima barang', ...jasa.alur] }), 'isian_salah', 'langkah kembar');
harus(await A.simpan('pola', 'work', { menu_utama: [] }), 'isian_salah', 'menu kosong');
const sisip = [...jasa.alur.slice(0, 5), 'Foto hasil', ...jasa.alur.slice(5)];
harus(await A.simpan('pola', 'work', { alur: sisip }), 'ok', 'sisip langkah');
cek(peta.pola.find((p) => p.kunci === 'work').alur.includes('Foto hasil'), 'langkah baru dipakai');
const balikUrut = [...jasa.alur]; const [x, y] = [balikUrut.indexOf('Kerjakan'), balikUrut.indexOf('Periksa')]; [balikUrut[x], balikUrut[y]] = [balikUrut[y], balikUrut[x]];
harus(await A.simpan('pola', 'work', { alur: balikUrut }), 'isian_salah', 'urutan langkah sistem dikunci');

/* Fitur buatan admin */
const fb = harus(await A.simpan('modul', null, { nama: 'Warna kain', guna: 'Catat warna.', nyala: true, hanya: [], isian: { label: 'Warna', contoh: 'Merah', jenis: 'teks', di: ['papan'] }, hak: { kasir: 'kelola' }, halaman: true }), 'ok', 'fitur baru');
cek(!fb.item.halaman && !Object.keys(fb.item.hak).length, 'hak dan halaman tidak dari layar');
harus(await A.simpan('modul', 'kasir', { hak: {} , nama: 'Kasir' }), 'ok', 'kolom terkunci diabaikan');
cek(Object.keys(peta.modul.find((m) => m.kunci === 'kasir').hak).length > 0, 'hak bawaan tidak hilang');
harus(await A.hapus('modul', 'kasir'), 'masih_dipakai', 'fitur bawaan');

/* Harga, promo, tagihan */
harus(await A.simpan('paket', 'mulai', { harga: { 1: '0', 6: 'x', 12: '1' } }), 'isian_salah', 'harga ngawur');
const hargaLama = (await A.daftarUsaha()).data.find((u) => u.id === warung.id).harga;
const hargaNaik = { harga: { 1: '199000', 6: '999000', 12: '1899000' } }, lusa = (n) => ({ mulai: new Date(Date.now() + n * 86400000).toISOString() });
/** Seolah pengumumannya sudah 31 hari lalu. */
const majukan = async () => { const v = JSON.parse(localStorage.getItem('bantuumkm-admin')); for (const q of v.antrean) { q.mulai = new Date(Date.now() - 1000).toISOString(); if (q.diumumkan) q.diumumkan = lusa(-31).mulai; } localStorage.setItem('bantuumkm-admin', JSON.stringify(v)); await A.sesi(); };
harus(await A.simpan('paket', warung.paket, hargaNaik), 'dilarang', 'harga naik mendadak'); harus(await A.simpan('paket', warung.paket, hargaNaik, lusa(29)), 'dilarang', 'harga naik 29 hari');
harus(await A.simpan('paket', warung.paket, hargaNaik, lusa(31)), 'ok', 'harga naik diumumkan'); harus(await A.putuskan((await A.antrean()).data[0].id, false), 'ok', 'naiknya batal'); cek(!(await A.antrean()).data.length, 'antreannya kosong');
harus(await A.simpan('paket', warung.paket, hargaNaik, lusa(31)), 'ok', 'ganti harga'); await majukan();
cek((await A.daftarUsaha()).data.find((u) => u.id === warung.id).harga === hargaLama, 'yang sudah bayar tidak berubah');
harus(await A.hapus('paket', warung.paket), 'masih_dipakai', 'paket terpakai');
const kini = new Date().toLocaleDateString('sv');
harus(await A.simpan('promo', null, { id: 'HEMAT20', nama: 'Hemat', jenis: 'persen', nilai: '20', paket: [], mulai: kini, selesai: besok, jatah: 1, nyala: true }), 'ok', 'promo');
harus(await A.simpan('promo', null, { id: 'HEMAT20', nama: 'Hemat', jenis: 'persen', nilai: '20', paket: [], mulai: kini, selesai: besok, jatah: 1, nyala: true }), 'isian_salah', 'promo kembar');
harus(await A.simpan('promo', null, { id: 'LEBIH', nama: 'L', jenis: 'persen', nilai: '120', paket: [], mulai: kini, selesai: besok, jatah: null, nyala: true }), 'isian_salah', 'promo lewat 100');
const t1 = harus(await A.terbitkan({ usaha_id: kopi.id, jatuh_tempo: besok, promo: 'hemat20', jenis: 'paket', paket: 'tumbuh', siklus: '1' }), 'ok', 'tagihan');
cek(t1.total === '159200' && t1.baris.length === 2, `potongan promo ${t1.total}`);
harus(await A.terbitkan({ usaha_id: kopi.id, jatuh_tempo: besok, promo: '', jenis: 'paket', paket: 'tumbuh', siklus: '1' }), 'isian_salah', 'tagihan paket dobel');
harus(await A.terbitkan({ usaha_id: warung.id, jatuh_tempo: besok, promo: 'HEMAT20', jenis: 'lain', nama: 'Bantu', jumlah: '1000' }), 'isian_salah', 'jatah promo habis');
harus(await A.terbitkan({ usaha_id: warung.id, jatuh_tempo: besok, promo: '', jenis: 'paket', paket: 'mulai', siklus: '1' }), 'isian_salah', 'paket terlalu kecil');
harus(await A.simpan('tagihan', t1.id, { total: '1' }), 'dilarang', 'tagihan tidak bisa disunting');
harus(await A.hapus('tagihan', t1.id), 'masih_dipakai', 'tagihan tidak bisa dihapus');
harus(await A.lunasi(t1.id, 'Transfer bank'), 'ok', 'lunas');
harus(await A.lunasi(t1.id, 'Transfer bank'), 'dilarang', 'lunas dua kali');
const k2 = (await A.daftarUsaha()).data.find((u) => u.id === kopi.id);
cek(k2.status === 'aktif' && k2.paket === 'tumbuh' && !k2.coba && k2.harga === '199000', `langganan ikut lunas ${k2.status} ${k2.paket} ${k2.harga}`);
cek(k2.jatah.cabang === 3 && k2.jatah.karyawan === 15, `jatah ikut paket baru ${JSON.stringify(k2.jatah)}`);
cek(Math.abs(+new Date(k2.berakhir) - +tambahBulan(new Date(kopi.berakhir), 1)) < 5000, 'sisa masa coba nggak hangus');
const lawan = harus(await A.batalkanTagihan(t1.id, 'Dobel transfer'), 'ok', 'uang balik');
cek(lawan.total === '-159200' && lawan.lawan === t1.id, 'catatan lawan');
harus(await A.batalkanTagihan(t1.id, 'Lagi'), 'dilarang', 'uang balik dua kali');
harus(await A.batalkanTagihan(lawan.id, 'Lawan'), 'dilarang', 'catatan lawan tidak bisa dibatalkan');
cek(tambahBulan(new DateAsli(2027, 0, 31), 1).getDate() === 28, '31 Januari jadi akhir Februari');

/* Langganan */
harus(await A.simpan('usaha', warung.id, { berakhir: '2999-01-01T00:00:00Z' }), 'dilarang', 'masa aktif lewat pintu belakang');
harus(await A.hentikan(warung.id, ''), 'isian_salah', 'henti tanpa alasan');
harus(await A.hentikan(warung.id, 'Uji'), 'ok', 'henti'); cek((await A.daftarUsaha()).data.find((u) => u.id === warung.id).status === 'berhenti', 'status berhenti');
harus(await A.lanjutkan(warung.id), 'ok', 'lanjut'); harus(await A.pindahPaket(warung.id, 'mulai', '1', 'Uji'), 'isian_salah', 'pindah ke paket kekecilan');
harus(await A.hapusUsaha(warung.id, 'Uji'), 'ok', 'hapus usaha'); harus(await A.pulihkanUsaha(warung.id), 'ok', 'pulihkan');
harus(await A.perpanjang(warung.id, 400, 'Uji'), 'isian_salah', 'perpanjang kelewatan');
const ub = harus(await A.buatUsaha({ nama: 'Warung Uji', pemilik: 'Uji', nomor_wa: '0812 7777 8888', email: '', jenis: 'kelontong', paket: 'mulai' }), 'ok', 'buat usaha');
harus(await A.buatUsaha({ nama: 'Lain', pemilik: 'Uji', nomor_wa: '081277778888', email: '', jenis: 'kelontong', paket: 'mulai' }), 'isian_salah', 'nomor kembar');
const laundry = usaha.find((u) => u.profil.nama === 'Laundry Bersih');
harus(await A.simpan('profil', laundry.id, { jenis: 'shoes' }), 'ok', 'ganti jenis usaha');
harus(await A.simpan('profil', ub.id, { email: 'salah' }), 'isian_salah', 'email salah');

/* Data pelanggan */
const db = harus(await bukaDataUsaha(warung.id), 'ok', 'buka data'); const c = db.bisnis.cabang[0].id; const D = A.data(warung.id);
const barang = harus(await D.barang(c, ''), 'ok', 'barang').isi; const telur = barang.find((b) => b.nama === 'Telur ayam');
harus(await D.ubahStok(c, telur.id, '20', 'Salah hitung'), 'ok', 'betulin stok');
cek((await D.barang(c, '')).data.isi.find((b) => b.id === telur.id).stok === '20', 'stok berubah');
harus(await D.jual(c, {}), 'dilarang', 'admin tidak berjualan'); harus(await D.tutupShift(c, '0', null), 'dilarang', 'admin tidak tutup kasir'); harus(await D.sesi(), 'dilarang', 'sesi pemilik tertutup');
harus(await D.karyawan(db.bisnis.id), 'ok', 'karyawan'); harus(await D.barang('cabang-lain', ''), 'tidak_diizinkan', 'cabang usaha lain');
harus(await D.barang(kopi.id, ''), 'tidak_diizinkan', 'id usaha lain');
const akt = harus(await D.aktivitas(db.bisnis.id), 'ok', 'aktivitas').isi; cek(akt.some((a) => a.oleh.startsWith('Raka, tim BantuUMKM') && a.teks.startsWith('Buka data')), 'pemilik bisa melihat siapa yang masuk');
const kt = await D.tambahKaryawan(ub.id, {}); cek(!kt.ok, 'karyawan usaha lain ditolak');
const DU = A.data(ub.id); harus(await DU.tambahCabang(ub.id, { nama: 'Dua', salin: null }), 'jatah_habis', 'jatah cabang');

/* Kode, kunci layar */
geser += 11 * MENIT;
harus(await D.barang(c, ''), 'perlu_kode', 'data perlu kode baru'); harus(await A.simpan('paket', 'mulai', { nama: 'Awal' }), 'perlu_kode', 'harga perlu kode baru'); harus(await A.simpan('tulisan', 'depan.tombol', { nilai: 'Coba yuk' }), 'ok', 'tulisan tidak ditanya kode');
harus(await A.kodeBaru('999999'), 'isian_salah', 'kode baru salah'); harus(await A.kodeBaru('123456'), 'ok', 'kode baru'); harus(await D.barang(c, ''), 'ok', 'data kebuka lagi');
geser += 16 * MENIT;
harus(await A.beranda(), 'terkunci', 'layar terkunci'); cek((await A.sesi()).data.terkunci, 'sesi menandai terkunci'); harus(await A.kodeBaru('123456'), 'ok', 'buka kunci');

/* Tim */
const tim = (await A.semua('anggota')).data; const raka = tim.find((a) => a.nama === 'Raka'); const dewi = tim.find((a) => a.nama === 'Dewi');
harus(await A.simpan('anggota', raka.id, { peran: 'konten' }), 'isian_salah', 'ubah peran sendiri'); harus(await A.hapus('anggota', raka.id), 'masih_dipakai', 'hapus akun sendiri');
harus(await A.simpan('peran', 'utama', { hak: {} }), 'isian_salah', 'Admin Utama tetap'); harus(await A.hapus('peran', 'konten'), 'masih_dipakai', 'peran bawaan');
const pt = harus(await A.simpan('peran', null, { nama: 'Penyelia', keterangan: '', hak: { tim: 'atur', tiket: 'lihat' }, khusus: [], bawaan: true }), 'ok', 'peran baru'); cek(pt.item.bawaan === false, 'bawaan tidak dari layar');
harus(await A.simpan('anggota', dewi.id, { peran: pt.item.id }), 'ok', 'Dewi jadi penyelia');
harus(await A.simpan('sistem', 'dua_orang', { nilai: 'ya' }), 'ok', 'nyalain dua orang');
harus(await A.simpan('sistem', 'trial_hari', { nilai: '900' }), 'isian_salah', 'masa coba kelewatan');
harus(await A.simpan('sambungan', 'pembayaran', { status: 'nyala', penyedia: 'Midtrans' }), 'isian_salah', 'nyala tanpa kunci');
const sk = harus(await A.simpan('sambungan', 'pembayaran', { status: 'uji', penyedia: 'Midtrans', kunci_diganti: 'ya' }), 'ok', 'pasang kunci'); cek(sk.item.kunci_diganti !== 'ya', 'waktu dari server');
await masuk('dewi');
harus(await A.simpan('anggota', null, { nama: 'Z', email: 'z@contoh.test', peran: 'utama', aktif: true }), 'isian_salah', 'tidak bisa bikin Admin Utama');
harus(await A.simpan('anggota', raka.id, { aktif: false }), 'isian_salah', 'tidak bisa matiin Admin Utama');
harus(await A.simpan('peran', 'dukungan', { hak: { tagihan: 'atur' } }), 'isian_salah', 'akses melebihi miliknya');
harus(await A.simpan('peran', pt.item.id, { nama: 'Bos' }), 'isian_salah', 'ubah peran sendiri lewat peran');
harus(await bukaDataUsaha(warung.id), 'tidak_diizinkan', 'data tanpa izin khusus'); harus(await A.data(warung.id).barang(c, ''), 'tidak_diizinkan', 'proxy tanpa izin khusus');
harus(await A.semua('tagihan'), 'tidak_diizinkan', 'tagihan tertutup'); harus(await A.catatan(), 'tidak_diizinkan', 'catatan tertutup');
await masuk('gilang');
harus(await A.simpan('jenis', 'kelontong', { khas: 'Uji' }), 'ok', 'konten ubah jenis'); harus(await A.hapus('jenis', 'bread'), 'tidak_diizinkan', 'konten tidak bisa hapus jenis');
harus(await A.simpan('paket', 'mulai', { nama: 'x' }), 'tidak_diizinkan', 'konten tidak atur harga'); harus(await A.daftarUsaha(), 'tidak_diizinkan', 'konten tidak lihat usaha'); harus(await A.lunasi(t1.id, 'x'), 'tidak_diizinkan', 'konten tidak terima uang'); harus(await A.catatUnduh('x'), 'tidak_diizinkan', 'konten tidak unduh');

/* Persetujuan dan jadwal */
await masuk('raka');
harus(await A.simpan('peran', pt.item.id, { hak: { paket: 'atur', tim: 'lihat' } }), 'ok', 'penyelia boleh atur paket');
cek((await A.simpan('paket', 'maju', { nama: 'Jaya' })).data?.antre === 'setuju', 'harga menunggu');
cek((await A.semua('paket')).data.find((p) => p.id === 'maju').nama === 'Maju', 'belum berubah');
const q = (await A.antrean()).data[0]; harus(await A.putuskan(q.id, true), 'dilarang', 'setujui punya sendiri');
await masuk('dewi'); harus(await A.putuskan(q.id, true), 'ok', 'disetujui Dewi'); cek((await A.semua('paket')).data.find((p) => p.id === 'maju').nama === 'Jaya', 'sudah berubah');
await masuk('raka');
cek((await A.simpan('tulisan', 'depan.tombol', { nilai: 'Mulai coba' }, { mulai: new Date(Date.now() + 5 * MENIT).toISOString() })).data.antre === 'waktu', 'dijadwalkan');
await A.sesi(); cek((await A.semua('tulisan')).data.find((t) => t.id === 'depan.tombol').nilai === 'Coba yuk', 'belum waktunya');
geser += 6 * MENIT; await A.sesi(); cek((await A.semua('tulisan')).data.find((t) => t.id === 'depan.tombol').nilai === 'Mulai coba', 'sudah waktunya');

/* Tiket: obrolan cuma bisa ditambah */
const tk = (await A.semua('tiket')).data[0];
const tb = harus(await A.simpan('tiket', tk.id, { pesan: [{ isi: 'diganti', oleh: 'Palsu' }, ...tk.pesan.slice(1), { isi: 'Siap, kami cek', oleh: 'Palsu', dari: 'pelanggan' }] }), 'ok', 'balas tiket').item;
cek(tb.pesan[0].isi === tk.pesan[0].isi && tb.pesan.at(-1).oleh === 'Raka' && tb.pesan.at(-1).dari === 'tim', 'obrolan lama tetap, nama dari sesi');
harus(await A.simpan('pesan', 'kode_sandi', { isi: 'Halo' }), 'isian_salah', 'kode di pesan wajib ada');
cek((await A.catatan()).data.every((x) => !JSON.stringify(x).includes('123456')), 'kode tidak ikut tercatat');
/* Fitur tambahan: aturannya sama dengan planning */
cobaAdmin.ulangi(); await masuk('raka');
const { readFileSync } = await import('node:fs');
const baca = (n) => JSON.parse(readFileSync(new URL(`../../../docs/blueprint-v2/data/${n}.json`, import.meta.url), 'utf8'));
const { geserBulan, lengkapi, KEMAMPUAN } = await import('./admin-tambahan.ts');
const dasar = baca('addons').map((t) => lengkapi({ id: t.id, nama: t.name, guna: '', tagihan: t.billing, harga: String(t.price_idr), per: t.unit, butuh: t.requires, dijual: false }));
const PERAN = { owner: 'pemilik', manager: 'manajer', cashier: 'kasir', operator: 'pemesan', inventory: 'stok', finance: 'keuangan' };
for (const r of baca('rules')) { const t = dasar.find((x) => x.id === r.id); cek(t && { usaha: 'business', cabang: 'outlet', ruang: 'tenant' }[t.lingkup] === r.scope && t.isi === r.quantity && r.roles.every((x) => t.peran.includes(PERAN[x])) && t.butuh.length === 1 && t.hasil && t.berhenti && t.rilis === 'draf', `aturan ${r.id} beda dengan planning`); }
cek(geserBulan(new Date(2027, 0, 31), 1, 31).getDate() === 28 && geserBulan(new Date(2027, 1, 28), 1, 31).getDate() === 31, 'tanggal jangkar balik ke 31');

const U = async (n) => (await A.daftarUsaha()).data.find((u) => u.profil.nama === n);
const T = async (id) => (await A.semua('tambahan')).data.find((t) => t.id === id);
const punya = async (u, id) => (await A.pantauTambahan()).data.punya.filter((p) => p.usaha_id === u.id && p.tambahan === id && p.status !== 'lepas');
const saldo = async (u, id) => (await A.pantauTambahan()).data.dompet.find((d) => d.usaha_id === u.id && d.tambahan === id)?.saldo ?? 0;
const tagih = (u, tambahan, lebih = {}) => A.terbitkan({ usaha_id: u.id, jatuh_tempo: new Date(Date.now() + 86400000).toLocaleDateString('sv'), promo: '', jenis: 'tambahan', tambahan, ...lebih });
const toko = await U('Toko Bu Sari'), grosir = await U('Grosir Sumber Jaya'), kafe = await U('Kopi Pojok');
const cabangToko = (await bukaDataUsaha(toko.id)).data.bisnis.cabang.map((x) => x.id);
const awalP = harus(await A.pantauTambahan(), 'ok', 'pantauan');
cek(awalP.punya.length >= 6 && awalP.punya.every((p) => p.status === 'aktif'), `contoh aktif: ${awalP.punya.map((p) => p.tambahan + p.status)}`);
cek(awalP.dompet.length === 1 && awalP.dompet[0].saldo === 11 && awalP.dompet[0].saldo === awalP.dompet[0].buku.reduce((n, b) => n + b.jumlah, 0), 'saldo sama dengan bukunya');
cek(Number(awalP.uang.loyalty) === 58000, `uang masuk poin ${awalP.uang.loyalty}`);
cek(grosir.jatah.karyawan === (grosir.batas?.karyawan ?? 40) + 5 || grosir.jatah.karyawan === 45, `jatah karyawan ikut nambah ${grosir.jatah.karyawan}`);

/* Rilis dan syarat */
harus(await tagih(toko, 'storefront'), 'isian_salah', 'draf tidak bisa ditagih');
harus(await A.pasangTambahan(toko.id, { tambahan: 'storefront', cabang: [], jumlah: 1, hari: 7, alasan: 'x' }), 'isian_salah', 'draf tidak bisa dikasih');
harus(await A.simpan('tambahan', 'storefront', { dijual: true }), 'isian_salah', 'draf tidak bisa dijual');
harus(await A.simpan('tambahan', 'storefront', { rilis: 'uji', peserta: [] }), 'isian_salah', 'uji coba tanpa peserta');
harus(await A.simpan('tambahan', 'storefront', { rilis: 'uji', peserta: [grosir.id], dijual: true }), 'ok', 'uji coba');
harus(await tagih(toko, 'storefront'), 'isian_salah', 'bukan peserta');
harus(await A.simpan('tambahan', 'storefront', { rilis: 'umum' }), 'ok', 'rilis umum');
harus(await A.simpan('tambahan', 'delivery', { butuh: ['ai_dispatch'] }), 'isian_salah', 'syarat muter');
harus(await A.simpan('tambahan', 'delivery', { butuh: ['ngawur'] }), 'isian_salah', 'syarat tidak ada');
harus(await A.simpan('tambahan', 'qr_order', { rilis: 'umum', dijual: true }), 'ok', 'qr dibuka');
harus(await tagih(toko, 'qr_order', { cabang: [cabangToko[0]] }), 'isian_salah', 'toko tidak punya meja');
harus(await A.simpan('tambahan', 'ai_dispatch', { rilis: 'umum', dijual: true }), 'ok', 'ai kurir dibuka');
harus(await tagih(toko, 'ai_dispatch', { jumlah: 1 }), 'isian_salah', 'induknya belum punya');
harus(await tagih(kafe, 'storefront'), 'isian_salah', 'masa coba tidak bisa beli');
harus(await A.simpan('tambahan', 'storefront', { paket: ['maju'] }), 'ok', 'khusus paket Maju'); harus(await tagih(toko, 'storefront'), 'isian_salah', 'paketnya tidak termasuk');
harus(await A.simpan('tambahan', 'storefront', { paket: [], jenis: ['bread'] }), 'ok', 'khusus jenis'); harus(await tagih(toko, 'storefront'), 'isian_salah', 'jenisnya tidak termasuk');
harus(await A.simpan('tambahan', 'storefront', { paket: [], jenis: [] }), 'ok', 'buat semua');

/* Beli bulanan, perpanjang, uang balik */
const ts = harus(await tagih(toko, 'storefront'), 'ok', 'tagih toko online'); cek(ts.total === '39000', 'harga dari katalog');
harus(await tagih(toko, 'storefront'), 'isian_salah', 'tagihan dobel'); cek(!(await punya(toko, 'storefront')).length, 'belum lunas belum dapat');
harus(await A.simpan('tambahan', 'storefront', { harga: '99000' }), 'dilarang', 'fitur naik mendadak'); harus(await A.simpan('tambahan', 'storefront', { harga: '99000' }, lusa(31)), 'ok', 'harga naik'); await majukan();
harus(await A.lunasi(ts.id, 'QRIS'), 'ok', 'lunas'); let [ps] = await punya(toko, 'storefront');
cek(ps.harga === '39000' && !ps.gratis && ps.status === 'aktif' && (await U('Toko Bu Sari')).tambahan.includes('storefront'), 'dapat dengan harga lama');
const satu = geserBulan(new Date(), 1, new Date().getDate()); cek(Math.abs(+new Date(ps.sampai) - +satu) < 5000, 'aktif sebulan');
const tp = harus(await tagih(toko, 'storefront'), 'ok', 'perpanjang'); cek(tp.total === '99000', 'perpanjang harga baru'); harus(await A.lunasi(tp.id, 'QRIS'), 'ok', 'lunas perpanjang');
const semuaS = await punya(toko, 'storefront'); cek(semuaS.length === 1 && Math.abs(+new Date(semuaS[0].sampai) - +geserBulan(satu, 1, new Date().getDate())) < 5000, 'nyambung, bukan dobel');
cek((await A.pantauTambahan()).data.harga.storefront[0].ke === '99000', 'riwayat harga');
harus(await A.batalkanTagihan(tp.id, 'Salah', true), 'ok', 'uang balik'); [ps] = await punya(toko, 'storefront'); cek(Math.abs(+new Date(ps.sampai) - +satu) < 5000, 'mundur sebulan');
cek((await A.pantauTambahan()).data.uang.storefront === '39000', 'uang balik ikut dikurangi');
harus(await A.batalkanTagihan(ts.id, 'Salah', true), 'ok', 'uang balik awal'); cek(!(await punya(toko, 'storefront')).length, 'fiturnya dilepas');

/* Per cabang */
harus(await A.simpan('tambahan', 'kds', { butuh: ['inventory'], rilis: 'umum' }), 'ok', 'syarat bisa diganti'); 
harus(await A.simpan('tambahan', 'kds', { lingkup: 'usaha' }), 'isian_salah', 'berlakunya dikunci kalau ada yang punya'); harus(await A.simpan('tambahan', 'kds', { rilis: 'draf', dijual: false }), 'isian_salah', 'tidak balik ke draf');
harus(await tagih(toko, 'kds'), 'isian_salah', 'cabang kosong'); harus(await tagih(toko, 'kds', { cabang: ['cabang-lain'] }), 'isian_salah', 'cabang usaha lain');
const tk1 = harus(await tagih(toko, 'kds', { cabang: cabangToko }), 'ok', 'tagih semua cabang'); cek(Number(tk1.total) === 25000 * cabangToko.length, 'harga kali cabang'); harus(await A.lunasi(tk1.id, 'QRIS'), 'ok', 'lunas cabang');
cek((await punya(toko, 'kds')).length === cabangToko.length, 'satu hak per cabang');

/* Tahan, lanjut, lepas, tambah hari */
const [pl] = await punya(toko, 'loyalty');
harus(await A.aturPunya(pl.id, 'tahan', { alasan: '' }), 'isian_salah', 'tahan tanpa alasan'); harus(await A.aturPunya(pl.id, 'tahan', { alasan: 'Dicek' }), 'ok', 'tahan'); cek(!(await U('Toko Bu Sari')).tambahan.includes('loyalty'), 'ditahan tidak bisa dipakai');
harus(await tagih(toko, 'loyalty'), 'isian_salah', 'ditahan tidak bisa diperpanjang'); harus(await A.aturPunya(pl.id, 'lanjut', { alasan: 'Beres' }), 'ok', 'lanjut'); harus(await A.aturPunya(pl.id, 'lanjut', { alasan: 'Beres' }), 'dilarang', 'lanjut dua kali');
harus(await A.aturPunya(pl.id, 'tambah_hari', { alasan: 'Bonus', hari: 0 }), 'isian_salah', 'nol hari'); harus(await A.aturPunya(pl.id, 'tambah_hari', { alasan: 'Bonus', hari: 5 }), 'ok', 'tambah hari');
harus(await A.aturPunya(pl.id, 'lepas', { alasan: 'Uji' }), 'ok', 'lepas'); harus(await A.aturPunya(pl.id, 'tahan', { alasan: 'x' }), 'dilarang', 'yang lepas tidak bisa ditahan');
const cl = (await A.catatan()).data.find((x) => x.koleksi === 'punya'); harus(await A.kembalikan(cl.id), 'ok', 'lepas dibalikin'); cek((await punya(toko, 'loyalty')).length === 1, 'balik lagi');
harus(await A.simpan('punya', pl.id, { sampai: null }), 'dilarang', 'hak lewat pintu belakang'); harus(await A.simpan('kuota', null, { jumlah: 999 }), 'dilarang', 'kuota lewat pintu belakang'); harus(await A.hapus('kuota', awalP.dompet[0].buku[0].id), 'masih_dipakai', 'buku kuota tidak bisa dihapus');

/* Kuota, dan berhenti kalau induknya mati */
harus(await A.koreksiKuota(toko.id, 'wa_credits', -12, 'Salah'), 'isian_salah', 'saldo minus'); harus(await A.koreksiKuota(toko.id, 'wa_credits', 5, ''), 'isian_salah', 'koreksi tanpa alasan'); harus(await A.koreksiKuota(toko.id, 'wa_credits', 4, 'Ganti rugi'), 'ok', 'koreksi'); cek(await saldo(toko, 'wa_credits') === 15, 'saldo 15');
const tq = harus(await tagih(toko, 'wa_credits', { jumlah: 3 }), 'ok', 'beli tiga'); cek(tq.total === '147000', 'harga kali tiga'); harus(await A.lunasi(tq.id, 'QRIS'), 'ok', 'lunas kredit'); cek(await saldo(toko, 'wa_credits') === 315, 'saldo 315');
harus(await A.koreksiKuota(toko.id, 'wa_credits', -115, 'Kepakai'), 'ok', 'kepakai'); harus(await A.batalkanTagihan(tq.id, 'Batal', true), 'ok', 'kredit balik'); cek(await saldo(toko, 'wa_credits') === 0, 'ditarik sesisanya, tidak minus');
harus(await A.koreksiKuota(toko.id, 'wa_credits', 10, 'Uji'), 'ok', 'isi lagi'); const [pw] = await punya(toko, 'wa_auto'); harus(await A.aturPunya(pw.id, 'tahan', { alasan: 'Uji' }), 'ok', 'induk ditahan'); cek((await A.pantauTambahan()).data.dompet.find((d) => d.usaha_id === toko.id).beku, 'kredit ikut beku'); harus(await A.aturPunya(pw.id, 'lanjut', { alasan: 'Uji' }), 'ok', 'induk lanjut');
harus(await A.hentikan(toko.id, 'Uji'), 'ok', 'usaha berhenti'); cek((await punya(toko, 'loyalty'))[0].status === 'beku' && !(await U('Toko Bu Sari')).tambahan.length, 'semua beku'); harus(await A.lanjutkan(toko.id), 'ok', 'usaha lanjut'); cek((await punya(toko, 'loyalty'))[0].status === 'aktif', 'jalan lagi');

/* Jatah, sekali beli, jasa */
harus(await A.simpan('tambahan', 'staff5', { rilis: 'umum' }), 'ok', 'jatah dibuka'); const jt = (await U('Toko Bu Sari')).jatah.karyawan; const tj = harus(await tagih(toko, 'staff5', { jumlah: 2 }), 'ok', 'jatah dua'); harus(await A.lunasi(tj.id, 'QRIS'), 'ok', 'lunas jatah'); cek((await U('Toko Bu Sari')).jatah.karyawan === jt + 10, 'jatah tambah sepuluh');
const [pj] = await punya(toko, 'staff5'); const tj2 = harus(await tagih(toko, 'staff5', { punya: pj.id }), 'ok', 'perpanjang satu'); cek(tj2.total === '19000', 'cuma satu yang diperpanjang'); harus(await A.lunasi(tj2.id, 'QRIS'), 'ok', 'lunas satu'); cek((await U('Toko Bu Sari')).jatah.karyawan === jt + 10, 'jatah tidak dobel');
harus(await tagih(toko, 'labels'), 'isian_salah', 'sekali beli cukup sekali');
harus(await A.simpan('tambahan', 'setup', { rilis: 'umum', dijual: true }), 'ok', 'jasa dibuka'); const nt = (await A.semua('tiket')).data.length; const tz = harus(await tagih(toko, 'setup'), 'ok', 'jasa'); harus(await A.lunasi(tz.id, 'QRIS'), 'ok', 'lunas jasa'); cek((await A.semua('tiket')).data.length === nt + 1 && !(await punya(toko, 'setup')).length, 'jasa jadi tiket, bukan hak');

/* Kasih gratis, tawaran, hapus */
harus(await A.pasangTambahan(kafe.id, { tambahan: 'storefront', cabang: [], jumlah: 1, hari: 14, alasan: 'Coba' }), 'ok', 'gratis buat masa coba'); cek((await punya(kafe, 'storefront'))[0].gratis, 'ditandai gratis'); harus(await A.pasangTambahan(kafe.id, { tambahan: 'storefront', cabang: [], jumlah: 1, hari: 14, alasan: '' }), 'isian_salah', 'gratis tanpa alasan');
harus(await A.simpan('jenis', 'kelontong', { disarankan: ['labels', 'loyalty', 'storefront', 'setup'] }), 'isian_salah', 'empat tawaran'); harus(await A.simpan('jenis', 'kelontong', { disarankan: ['labels', 'loyalty', 'staff5'] }), 'ok', 'tiga tawaran'); harus(await A.aturSaran('storefront', ['kelontong']), 'isian_salah', 'jenisnya sudah penuh'); harus(await A.aturSaran('qr_order', ['kelontong']), 'isian_salah', 'tawaran tidak cocok'); harus(await A.aturSaran('staff5', []), 'ok', 'tawaran dicabut'); cek(!(await A.semua('jenis')).data.some((j) => j.disarankan.includes('staff5')), 'tidak ditawarin lagi');
harus(await A.hapus('tambahan', 'storefront'), 'masih_dipakai', 'fitur yang dipakai'); harus(await A.hapus('tambahan', 'delivery'), 'masih_dipakai', 'jadi syarat fitur lain');
const tb1 = harus(await A.simpan('tambahan', null, { ...(await T('labels')), id: undefined, nama: 'Fitur uji', rilis: 'draf', dijual: false, peserta: [] }), 'ok', 'fitur baru').item; harus(await A.simpan('tambahan', tb1.id, { tagihan: 'kredit', lingkup: 'cabang' }), 'isian_salah', 'kredit per cabang'); harus(await A.hapus('tambahan', tb1.id), 'ok', 'hapus fitur baru');

/* Paket habis sebelum fiturnya */
const mepet = (await A.daftarUsaha()).data.find((u) => u.status === 'aktif' && +new Date(u.berakhir) - Date.now() < 28 * 86400000); cek((await tagih(mepet, 'storefront')).galat?.isian.tambahan?.includes('habis duluan'), 'paketnya habis duluan');

/* Perangkat */
const besok2 = new Date(Date.now() + 86400000).toLocaleDateString('sv');
harus(await A.simpan('set', 'ringkas', { dijual: true }), 'isian_salah', 'set tanpa harga');
for (const [id, harga, stok] of [['hp', '1500000', 5], ['printer58', '250000', 3], ['kertas58', '5000', 100], ['printer80', '900000', 2], ['kertas80', '9000', 50]]) harus(await A.simpan('perangkat', id, { harga, stok, dijual: true }), 'ok', `harga ${id}`);
harus(await A.simpan('set', 'ringkas', { dijual: true }), 'ok', 'set dijual'); harus(await A.simpan('perangkat', 'hp', { harga: null, dijual: false }), 'isian_salah', 'harga dipakai set'); harus(await A.simpan('set', null, { nama: 'Kosong', untuk: 'x', isi: {}, harga: null, pola: [], dijual: false }), 'isian_salah', 'set kosong');
const pesan = (lebih) => A.bikinPesanan({ usaha_id: toko.id, barang: {}, set: {}, alamat: 'Jalan Contoh nomor 1, Pekanbaru', ongkir: '30000', jatuh_tempo: besok2, perkiraan: besok2, ...lebih });
harus(await pesan({}), 'isian_salah', 'pesanan kosong'); harus(await pesan({ set: { ringkas: 4 } }), 'isian_salah', 'stok kurang'); cek((await pesan({ barang: { printer58: 1, kertas80: 1 } })).galat.isian.yakin, 'kertas tidak cocok'); harus(await pesan({ barang: { tablet: 1 } }), 'isian_salah', 'tidak dijual'); harus(await pesan({ set: { ringkas: 1 }, alamat: '' }), 'isian_salah', 'tanpa alamat');
const po = harus(await pesan({ set: { ringkas: 1 }, barang: { printer58: 1 } }), 'ok', 'pesanan'); cek(po.total === String(1500000 + 250000 + 50000 + 250000 + 30000), `total pesanan ${po.total}`);
harus(await A.majukanPesanan(po.id, {}), 'dilarang', 'belum lunas'); const stok = async (id) => (await A.semua('perangkat')).data.find((p) => p.id === id).stok; cek(await stok('printer58') === 3, 'belum lunas belum potong stok');
harus(await A.lunasi(po.tagihan_id, 'Transfer bank'), 'ok', 'pesanan lunas'); cek(await stok('printer58') === 3, 'lunas belum potong stok');
harus(await A.majukanPesanan(po.id, { seri: [{ perangkat: 'hp', nomor: 'H1' }] }), 'isian_salah', 'seri kurang'); harus(await A.majukanPesanan(po.id, { seri: [{ perangkat: 'hp', nomor: 'H1' }, { perangkat: 'printer58', nomor: 'P1' }, { perangkat: 'printer58', nomor: 'p1' }] }), 'isian_salah', 'seri kembar');
harus(await A.majukanPesanan(po.id, { seri: [{ perangkat: 'hp', nomor: 'H1' }, { perangkat: 'printer58', nomor: 'P1' }, { perangkat: 'printer58', nomor: 'P2' }] }), 'ok', 'disiapkan'); cek(await stok('printer58') === 1 && await stok('kertas58') === 90, 'stok terpotong waktu disetel');
harus(await A.majukanPesanan(po.id, { kurir: 'JNE', resi: 'R1' }), 'dilarang', 'belum lulus uji'); const uji = (await A.semua('pesanan')).data.find((x) => x.id === po.id).uji; cek(uji.length > 5, 'daftar uji disalin'); for (let n = 0; n < uji.length; n++) harus(await A.centangUji(po.id, n, true), 'ok', 'centang');
harus(await A.majukanPesanan(po.id, { kurir: 'JNE', resi: 'R1', lacak: 'http://x.com' }), 'isian_salah', 'link bukan https'); harus(await A.majukanPesanan(po.id, { kurir: 'JNE' }), 'isian_salah', 'tanpa resi'); harus(await A.majukanPesanan(po.id, { kurir: 'JNE', resi: 'R1' }), 'ok', 'dikirim');
harus(await A.batalkanTagihan(po.tagihan_id, 'x'), 'isian_salah', 'sudah dikirim'); harus(await A.klaimGaransi(po.id, { perangkat: 'hp', seri: 'H1', masalah: 'Mati' }), 'dilarang', 'belum diterima'); harus(await A.majukanPesanan(po.id, {}), 'ok', 'diterima'); const pd = harus(await A.majukanPesanan(po.id, {}), 'ok', 'selesai'); cek(pd.garansi.length === 2, 'garansi mulai');
harus(await A.klaimGaransi(po.id, { perangkat: 'kertas58', seri: '', masalah: 'Kertasnya sobek semua' }), 'isian_salah', 'kertas tidak bergaransi'); harus(await A.klaimGaransi(po.id, { perangkat: 'printer58', seri: 'SALAH', masalah: 'x' }), 'isian_salah', 'seri lain');
const pk = harus(await A.klaimGaransi(po.id, { perangkat: 'printer58', seri: 'P1', masalah: 'Macet terus tiap dicetak' }), 'ok', 'klaim'); harus(await A.jawabKlaim(po.id, pk.klaim[0].id, { status: 'diganti', jawaban: 'Diganti', seri_baru: 'P2' }), 'isian_salah', 'seri pengganti dobel'); const pg = harus(await A.jawabKlaim(po.id, pk.klaim[0].id, { status: 'diganti', jawaban: 'Diganti', seri_baru: 'P9' }), 'ok', 'diganti'); cek(pg.seri.some((x) => x.nomor === 'P9') && !pg.seri.some((x) => x.nomor === 'P1') && await stok('printer58') === 0, 'seri dan stok ikut');
const p2 = harus(await pesan({ barang: { kertas80: 5 }, yakin: true }), 'ok', 'isi ulang kertas'); harus(await A.lunasi(p2.tagihan_id, 'QRIS'), 'ok', 'lunas kertas'); harus(await A.majukanPesanan(p2.id, {}), 'ok', 'setel kertas'); cek(await stok('kertas80') === 45, 'kertas terpotong'); harus(await A.batalkanTagihan(p2.tagihan_id, 'Batal'), 'ok', 'batal sebelum kirim'); cek(await stok('kertas80') === 50 && (await A.semua('pesanan')).data.find((x) => x.id === p2.id).status === 'batal', 'stok balik');
const p3 = harus(await pesan({ barang: { kertas80: 5 }, yakin: true }), 'ok', 'pesan lewat pemasok'); await A.lunasi(p3.tagihan_id, 'QRIS'); harus(await A.majukanPesanan(p3.id, { ke: 'dibeli', pemasok: 'Toko A' }), 'isian_salah', 'beli tanpa modal'); harus(await A.majukanPesanan(p3.id, { ke: 'dibeli', pemasok: 'Toko A', modal: '30000', datang: besok2 }), 'ok', 'dibeli'); harus(await A.betulinBeli(p3.id, { pemasok: 'Toko B', modal: '31000', datang: besok2 }), 'ok', 'betulin beli'); await A.majukanPesanan(p3.id, {}); cek(await stok('kertas80') === 50, 'yang dibeli nggak motong stok');
harus(await A.simpan('pesanan', po.id, { total: '1' }), 'dilarang', 'pesanan lewat pintu belakang');

/* Pendapatan cocok dengan tagihan */
const pdp = harus(await A.pendapatan(), 'ok', 'pendapatan'); const semuaT = (await A.semua('tagihan')).data; const bln = new Date().toLocaleDateString('sv').slice(0, 7);
cek(Object.values(pdp.bulan.at(-1).uang).reduce((n, x) => n + Number(x), 0) === semuaT.filter((t) => t.dibayar && new Date(t.dibayar.waktu).toLocaleDateString('sv').startsWith(bln)).reduce((n, t) => n + Number(t.total), 0), 'uang bulan ini sama dengan tagihan'); cek(Number(pdp.bulan.at(-1).uang.lain) === 0, 'uang balik masuk jenis asalnya');
cek(Number((await A.beranda()).data.langganan_bulan_ini) === Object.values(pdp.bulan.at(-1).uang).reduce((n, x) => n + Number(x), 0), 'Beranda dan Pendapatan sama');

/* Izin */
await masuk('bimo'); harus(await A.pasangTambahan(toko.id, { tambahan: 'storefront', cabang: [], jumlah: 1, hari: 7, alasan: 'x' }), 'tidak_diizinkan', 'dukungan tidak kasih gratis'); harus(await A.koreksiKuota(toko.id, 'wa_credits', 5, 'x'), 'tidak_diizinkan', 'dukungan tidak koreksi'); harus(await A.bikinPesanan({ usaha_id: toko.id, barang: { hp: 1 }, set: {}, alamat: 'Jalan Contoh nomor 1', ongkir: '0', jatuh_tempo: besok2 }), 'tidak_diizinkan', 'dukungan tidak bikin pesanan'); harus(await A.pendapatan(), 'tidak_diizinkan', 'pendapatan tertutup'); cek(!Object.keys((await A.pantauTambahan()).data.uang).length, 'uang tidak ikut dikirim');
await masuk('dewi'); harus(await A.aturPunya((await punya(toko, 'loyalty'))[0].id, 'lepas', { alasan: 'x' }), 'tidak_diizinkan', 'operasional tidak melepas'); await masuk('gilang'); harus(await A.pantauTambahan(), 'tidak_diizinkan', 'konten tidak lihat pembeli');

/* Modul khusus, isi paket, kabar bayar, dan pesanan pelanggan */
cobaAdmin.ulangi(); await masuk('raka'); const cariU = async (n) => (await A.daftarUsaha()).data.find((x) => x.profil.nama === n); const ambilK = async (id) => (await A.semua('khusus')).data.find((x) => x.id === id);
const [lb, ls] = [await cariU('Laundry Bersih'), await cariU('Lensa Sewa')]; const kh = (await A.semua('khusus')).data.find((x) => x.usaha_id === lb.id);
harus(await A.majukanKhusus(kh.id, 'ditawarkan'), 'isian_salah', 'tawaran tanpa harga'); harus(await A.simpan('khusus', kh.id, { sewa: '250000', status: 'jalan' }), 'ok', 'isi harga'); cek((await ambilK(kh.id)).status === 'baru', 'status nggak bisa dilompatin dari formulir');
harus(await A.majukanKhusus(kh.id, 'siap'), 'dilarang', 'belum disetujui'); harus(await A.majukanKhusus(kh.id, 'ditawarkan'), 'isian_salah', 'tawaran belum jelas'); harus(await A.simpan('khusus', kh.id, { alur: 'Dijemput, dicuci, diantar', tidak_termasuk: ['Kurir', ''], tanggal_jadi: besok }), 'ok', 'isi alur'); cek((await ambilK(kh.id)).tidak_termasuk.length === 1, 'baris kosong dibuang'); harus(await A.majukanKhusus(kh.id, 'ditawarkan'), 'ok', 'tawarkan'); cek((await A.semua('tiket')).data.find((x) => x.id === kh.tiket).pesan.at(-1).isi.includes('250.000'), 'pelanggan dikabarin');
harus(await A.simpan('khusus', kh.id, { sewa: '1000' }), 'isian_salah', 'harga dikunci setelah ditawarkan'); harus(await A.simpan('khusus', kh.id, { catatan: 'x' }), 'ok', 'catatan tetap bisa');
const tagihK = (id) => A.terbitkan({ usaha_id: lb.id, jatuh_tempo: besok, promo: '', jenis: 'khusus', khusus: id }); harus(await tagihK(kh.id), 'isian_salah', 'belum setuju belum ditagih'); harus(await A.majukanKhusus(kh.id, 'dibuat'), 'dilarang', 'nggak bisa dibikin sebelum dibayar'); harus(await A.majukanKhusus(kh.id, 'menunggu'), 'ok', 'setuju');
for (const t of (await A.semua('tagihan')).data.filter((x) => x.usaha_id === lb.id && x.status === 'belum')) await A.batalkanTagihan(t.id, 'ganti'); const bk = harus(await tagihK(kh.id), 'ok', 'tagihan khusus'); harus(await A.lunasi(bk.id, 'QRIS'), 'ok', 'lunas khusus'); const lb2 = await cariU('Laundry Bersih');
cek(lb2.nama_paket !== 'Khusus' && (await ambilK(kh.id)).status === 'dibuat' && (await ambilK(kh.id)).titipan === bk.id && bk.total === '250000', 'dibayar dulu, masanya belum jalan');
harus(await A.majukanKhusus(kh.id, 'dicoba'), 'dilarang', 'isinya belum jadi'); harus(await A.kerjakanKhusus(kh.id, { jadi: [0], kabar: '', tanggal_jadi: new Date(Date.now() + 9 * 86400000).toLocaleDateString('sv') }), 'isian_salah', 'geser tanggal tanpa alasan'); harus(await A.kerjakanKhusus(kh.id, { jadi: [0, 1], kabar: 'Udah jadi semua', tanggal_jadi: besok }), 'ok', 'kemajuan'); harus(await A.majukanKhusus(kh.id, 'dicoba'), 'ok', 'dicoba');
harus(await A.majukanKhusus(kh.id, 'gagal'), 'isian_salah', 'gagal tanpa alasan'); harus(await A.majukanKhusus(kh.id, 'gagal', 'Alurnya nggak kekejar'), 'ok', 'gagal');
/* Uang balik: dicek, diputuskan, baru dikirim */
const cariB = async (f) => (await A.daftarUangBalik()).data.find(f); let bg = await cariB((x) => x.tagihan_id === bk.id); cek(bg?.oleh_tim && bg.alasan === 'nggak_jadi' && bg.status === 'diajukan', 'gagal langsung jadi pengajuan'); const bu = harus(await A.bukaUangBalik(bg.id), 'ok', 'buka pengajuan'); cek(bu.usulan.hasil === 'layak' && bu.usulan.jumlah === '250000', 'usulannya penuh');
const putus = (o) => A.putuskanUangBalik(bg.id, { apa: 'setuju', jumlah: '250000', alasan: 'Nggak jadi dikerjain', versi: bg.versi, ...o }); harus(await putus({}), 'dilarang', 'belum diambil'); harus(await A.ambilUangBalik(bg.id, 99), 'sudah_berubah', 'versi lama'); bg = harus(await A.ambilUangBalik(bg.id, bg.versi), 'ok', 'ambil');
harus(await putus({ jumlah: '999999999' }), 'isian_salah', 'lebih dari uangnya'); harus(await putus({ alasan: '' }), 'isian_salah', 'tanpa alasan'); bg = harus(await putus({}), 'ok', 'setuju'); cek(bg.status === 'disetujui' && (await A.semua('tagihan')).data.some((x) => x.lawan === bk.id && x.total === '-250000'), 'catatan lawannya ada'); harus(await A.bukaRekening(bg.id), 'dilarang', 'rekening belum diisi');
bg = await cariB((x) => !x.oleh_tim && x.status === 'diajukan'); bg = harus(await A.ambilUangBalik(bg.id, bg.versi), 'ok', 'ambil dua'); await masuk('bimo'); harus(await A.daftarUangBalik(), 'tidak_diizinkan', 'dukungan nggak lihat uang balik'); await masuk('raka'); bg = harus(await putus({ jumlah: '10000', cabut: false }), 'ok', 'sebagian');
harus(await A.kirimUangBalik(bg.balik_id, 'Transfer', 'TRF1'), 'dilarang', 'rekening belum dibuka'); const rk = harus(await A.bukaRekening(bg.id), 'ok', 'buka rekening'); cek(rk.nomor.length > 6 && !JSON.stringify((await A.catatan()).data).includes(rk.nomor), 'nomor rekening nggak masuk catatan'); harus(await A.kirimUangBalik(bg.balik_id, 'Transfer', 'TRF1'), 'ok', 'kirim'); harus(await A.kirimUangBalik(bg.balik_id, 'Transfer', 'TRF2'), 'dilarang', 'nggak dikirim dua kali');
/* Tawaran lama yang bayarnya di akhir tetap jalan */
const kl = (await A.semua('khusus')).data.find((x) => x.usaha_id === ls.id); harus(await A.majukanKhusus(kl.id, 'siap'), 'ok', 'cara lama siap'); for (const t of (await A.semua('tagihan')).data.filter((x) => x.usaha_id === ls.id && x.status === 'belum')) await A.batalkanTagihan(t.id, 'ganti'); const tagihL = () => A.terbitkan({ usaha_id: ls.id, jatuh_tempo: besok, promo: '', jenis: 'khusus', khusus: kl.id }); const bl = harus(await tagihL(), 'ok', 'tagihan cara lama'); harus(await A.lunasi(bl.id, 'QRIS'), 'ok', 'lunas cara lama'); const ls2 = await cariU('Lensa Sewa');
cek(ls2.nama_paket === 'Khusus' && ls2.jatah.karyawan >= kl.karyawan && ls2.didahulukan && (await ambilK(kl.id)).status === 'jalan', 'paket khusus jalan'); cek(Number(bl.total) <= 275000 && Number(bl.total) > 0, `sisa paket jadi potongan ${bl.total}`);
const bk2 = harus(await tagihL(), 'ok', 'perpanjang khusus'); cek(bk2.total === '275000', 'perpanjang harga penuh'); harus(await A.lunasi(bk2.id, 'QRIS'), 'ok', 'lunas perpanjang'); cek(+new Date((await cariU('Lensa Sewa')).berakhir) - +new Date(ls2.berakhir) > 27 * 86400000, 'masa aktif nyambung');
const pdK = (await A.pendapatan()).data; cek(Number(pdK.bulan.at(-1).uang.khusus) === Number(bl.total) + 275000 && pdK.per_paket.at(-1).nama === 'Khusus', 'uang khusus kecatat sendiri');
/* Pindah paket nggak boleh ngubah sisa hari murah jadi paket mahal */
const gr = (await A.daftarUsaha()).data.find((x) => x.paket === 'tumbuh' && x.siklus === '12' && x.status === 'aktif'); const pp = harus(await A.terbitkan({ usaha_id: gr.id, jatuh_tempo: besok, promo: '', jenis: 'paket', paket: 'maju', siklus: '12' }), 'ok', 'tagihan naik paket'); cek(pp.baris.length === 2 && Number(pp.baris[1].jumlah) < 0 && Number(pp.total) + Number(pp.dapat.potong) === 2799000, 'sisa paket kelihatan di tagihan');
harus(await A.lunasi(pp.id, 'QRIS'), 'ok', 'lunas naik'); cek(+new Date((await cariU(gr.profil.nama)).berakhir) - Date.now() < 367 * 86400000, 'sisa hari nggak dobel'); harus(await A.terbitkan({ usaha_id: gr.id, jatuh_tempo: besok, promo: '', jenis: 'paket', paket: 'tumbuh', siklus: '1' }), 'isian_salah', 'turun waktu sisanya masih besar');
harus(await A.simpan('fitur_paket', 'absensi', { paket: 'maju' }), 'ok', 'pindah isi paket'); harus(await A.simpan('fitur_paket', 'absensi', { paket: 'nggakada' }), 'isian_salah', 'paket nggak ada'); harus(await A.hapus('fitur_paket', 'absensi'), 'masih_dipakai', 'isi paket nggak dihapus');
const tahan = (await A.semua('tagihan')).data.find((x) => x.bayar?.status === 'ditinjau'); cek((await A.beranda()).data.perlu.some((x) => x.id === `m${tahan.id}`), 'yang ditahan muncul di Beranda'); const ck = harus(await A.cekBayar(tahan.id), 'ok', 'cek penyedia bayar'); cek(ck.status === 'lunas' && ck.dibayar.cara.startsWith('Simulasi'), 'lunas dari penyedia bayar'); harus(await A.cekBayar(tahan.id), 'dilarang', 'nggak lunas dua kali');
const mt = (await A.semua('pesanan')).data.find((x) => x.status === 'diminta'); const hrg = (o = {}) => A.hargaiPesanan(mt.id, { ongkir: '15000', jatuh_tempo: besok, perkiraan: besok, ...o }); harus(await hrg(), 'isian_salah', 'barang belum ada harganya'); for (const [id, h] of [['printer58', '200000'], ['kertas58', '5000']]) await A.simpan('perangkat', id, { harga: h, dijual: true });
const mh = harus(await hrg(), 'ok', 'pesanan dihargai'); cek(mh.total === '225000' && mh.status === 'menunggu' && (await A.semua('tagihan')).data.find((x) => x.id === mh.tagihan_id).total === '225000', 'tagihannya jadi'); harus(await hrg(), 'dilarang', 'nggak dihargai dua kali'); harus(await A.tolakPesanan(mt.id, 'x'), 'dilarang', 'yang ada tagihannya lewat Tagihan');
await masuk('bimo'); harus(await A.majukanKhusus(kh.id, 'siap'), 'tidak_diizinkan', 'dukungan nggak majuin'); harus(await A.cekBayar(tahan.id), 'tidak_diizinkan', 'dukungan nggak cek uang'); await masuk('raka');
/* Data versi 2 dilengkapi */
{ const v2 = JSON.parse(localStorage.getItem('bantuumkm-admin')); v2.versi = 2; delete v2.isi.khusus; delete v2.isi.fitur_paket; const n = v2.isi.usaha[0].catatan = 'masih ada'; localStorage.setItem('bantuumkm-admin', JSON.stringify(v2)); harus(await A.semua('fitur_paket'), 'ok', 'versi 2 dilengkapi'); cek((await A.semua('usaha')).data[0].catatan === n, 'isinya nggak hilang'); }

/* Harga awal Paket Khusus yang lama ikut naik, yang diganti sendiri tetap */
for (const [nilai, jadi] of [['120000', '250000'], ['300000', '300000']]) { const v = JSON.parse(localStorage.getItem('bantuumkm-admin')); Object.assign(v.isi.sistem.find((x) => x.id === 'khusus_dari'), { awal: '120000', nilai }); localStorage.setItem('bantuumkm-admin', JSON.stringify(v)); const x = (await A.semua('sistem')).data.find((y) => y.id === 'khusus_dari'); cek(x.nilai === jadi && x.awal === '250000', `harga khusus lama ${nilai}`); }

/* Data lama dilengkapi, bukan dibuang */
await masuk('raka'); const simpan = JSON.parse(localStorage.getItem('bantuumkm-admin')); simpan.versi = 1; simpan.isi.usaha[0].tambahan = ['loyalty']; for (const n of ['punya', 'kuota', 'set', 'pesanan']) delete simpan.isi[n]; simpan.isi.tambahan = simpan.isi.tambahan.map(({ id, nama, guna, tagihan, harga, per }) => ({ id, nama, guna, tagihan, harga, per, butuh: 'online', dijual: false })); simpan.isi.peran.forEach((p) => { delete p.hak.perangkat; }); simpan.isi.tagihan = simpan.isi.tagihan.filter((t) => t.dapat.jenis !== 'perangkat');
localStorage.setItem('bantuumkm-admin', JSON.stringify(simpan)); await masuk('raka'); const naik = harus(await A.pantauTambahan(), 'ok', 'data lama terbaca'); cek(naik.punya.length === 1 && naik.punya[0].tambahan === 'loyalty', 'fitur lama ikut pindah'); harus(await A.semua('set'), 'ok', 'set ada'); harus(await A.semua('pesanan'), 'ok', 'menu baru terbuka');
{ // Isi paket lama di browser ikut diperbarui sekali, lalu pilihan admin yang menang.
  const K = 'bantuumkm-admin', ambil = () => JSON.parse(localStorage.getItem(K)); cobaAdmin.ulangi(); await masuk('raka');
  const v = ambil(); delete v.paket26; v.isi.fitur_paket = v.isi.fitur_paket.filter((f) => !['laporan_detail', 'tanya_ai'].includes(f.id)); v.isi.fitur_paket.find((f) => f.id === 'banding_cabang').paket = 'maju'; localStorage.setItem(K, JSON.stringify(v));
  const f = harus(await A.semua('fitur_paket'), 'ok', 'isi paket lama'); cek(f.find((x) => x.id === 'banding_cabang').paket === 'tumbuh' && f.some((x) => x.id === 'tanya_ai') && f.some((x) => x.id === 'laporan_detail'), 'isi paket diperbarui');
  const w = ambil(); w.paket26 = true; w.isi.fitur_paket.find((x) => x.id === 'banding_cabang').paket = 'maju'; localStorage.setItem(K, JSON.stringify(w)); cek((await A.semua('fitur_paket')).data.find((x) => x.id === 'banding_cabang').paket === 'maju', 'pilihan admin tidak ditimpa');
}
cobaAdmin.ulangi(); await masuk('raka'); cek(!(await A.semua('pola')).data.find((p) => p.id === 'work').alur.includes('Foto hasil'), 'ulangi balik ke awal');
console.log(salah ? `${salah} dari ${jumlah} gagal` : `Lolos: ${jumlah} pemeriksaan admin`); process.exit(salah ? 1 : 0);
