/* Khusus landing page. Dimuat setelah umum.js. */

/* Gerak yang mengikuti guliran dan penunjuk */
let ayun = 0;
let lajuAyun = 0;
const penunjuk = { x: 0, y: 0, tx: 0, ty: 0 };
const panggung = pilih('#panggung');
const benda = semua('.benda').map((el, i) => ({ el, dalam: Number(el.dataset.dalam), arah: i % 2 ? 1 : -1 }));
const mulai = pilih('.mulai');
const lekat = pilih('.mulai__lekat');
const jalan = pilih('.jalan');
const langkah = semua('.langkah');
const kemasan = pilih('.kemasan');
const sisaMi = pilih('#sisa-mi');
const label = pilih('.harga__gambar img');
const barisan = pilih('.barisan');
const isiBarisan = semua('.barisan > div');
function gambarLangkah(p) {
  jalan.style.setProperty('--p', p.toFixed(4));
  langkah.forEach((l, i) => l.classList.toggle('langkah--aktif', p >= 0.12 + i * 0.25));
}

function gambarGulir(beda) {
  penunjuk.x += (penunjuk.tx - penunjuk.x) * 0.09;
  penunjuk.y += (penunjuk.ty - penunjuk.y) * 0.09;
  lajuAyun = (lajuAyun - ayun * 0.045 + beda * 0.004) * 0.93;
  ayun = Math.max(-22, Math.min(22, ayun + lajuAyun));
  const berayun = Math.abs(ayun) + Math.abs(lajuAyun) >= 0.02;
  if (!berayun) { ayun = 0; lajuAyun = 0; }
  label.style.transform = `rotate(${ayun.toFixed(2)}deg)`;
  if (posisi < innerHeight * 1.5) {
    /* Di ponsel benda bergeser sedikit saja supaya tidak menutupi isi layar HP. */
    const g = posisi / innerHeight * (innerWidth < 768 ? 0.15 : 1);
    for (const { el, dalam, arah } of benda) {
      el.style.transform = `translate3d(${(penunjuk.x * dalam * 22).toFixed(1)}px, ${(penunjuk.y * dalam * 14 - g * dalam * 110).toFixed(1)}px, 0) rotate(${(g * arah * 12 + penunjuk.x * 3).toFixed(2)}deg)`;
    }
  }
  const r = mulai.getBoundingClientRect();
  gambarLangkah(getComputedStyle(lekat).position === 'sticky'
    ? batasi((-atasLayar(mulai) / (r.height - innerHeight)) * 1.1 + 0.08)
    : maju(jalan, 0.72, 0.12));
  sisaMi.textContent = Math.round(200 - 47 * maju(kemasan, 0.6, 0.34));
  const b = maju(barisan, 1.02, 0.5);
  isiBarisan.forEach((el, i) => {
    const t = batasi(b * 1.7 - Math.abs(i - 3) * 0.2);
    const sisa = (1 - t) ** 3;
    el.style.transform = `translateY(${(sisa * 85).toFixed(1)}%) rotate(${(sisa * (i - 3) * 12).toFixed(1)}deg)`;
  });
  return berayun || Math.abs(penunjuk.tx - penunjuk.x) + Math.abs(penunjuk.ty - penunjuk.y) >= 0.002;
}
gulir.push(gambarGulir);
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  pilih('.pembuka').addEventListener('pointermove', (e) => {
    const r = panggung.getBoundingClientRect();
    penunjuk.tx = (e.clientX - r.left) / r.width * 2 - 1;
    penunjuk.ty = (e.clientY - r.top) / r.height * 2 - 1;
    bangunkan();
  });
}

/* Jenis usaha. Isi mengikuti docs/10-modul.md, tahap mengikuti docs/01-produk.md. */
const DULUAN = 'Ini yang kami bikin duluan.';
const MENYUSUL = 'Menyusul setelah toko.';
const NANTI = 'Udah masuk rencana kami.';
const MODUL = {
  toko: ['toko', 'mint', DULUAN, 'Toko dan warung', 'Jual per bungkus, per kilo, atau per meter? Bisa semua.',
    ['Kasir', 'Belanjaan sama kembalian langsung kehitung.'], ['Stok barang', 'Tahu duluan barang mana yang mau habis.'], ['Belanja barang', 'Barang baru datang? Tinggal catat.']],
  kafe: ['kopi', 'peach', MENYUSUL, 'Kafe dan warung makan', 'Pesanan dicatat di depan, dapur langsung tahu.',
    ['Pesanan', 'Makan di tempat atau bungkus, bebas.'], ['Dapur', 'Pesanan masuk berurutan, nggak ketuker.'], ['Bahan', 'Stok bahan berkurang ngikutin resep.']],
  laundry: ['cuci', 'biru', MENYUSUL, 'Laundry', 'Cucian siapa, udah sampai mana, udah bayar belum.',
    ['Terima cucian', 'Timbang dulu, terus catat uang mukanya.'], ['Proses', 'Dari dicuci sampai siap diambil, kelihatan semua.'], ['Belum diambil', 'Tahu cucian mana yang masih nunggu pemiliknya.']],
  pakaian: ['baju', 'krem', DULUAN, 'Toko baju dan elektronik', 'Satu barang bisa punya banyak ukuran dan warna.',
    ['Ukuran dan warna', 'Stoknya dihitung satu per satu.'], ['Nomor seri', 'Ada yang klaim garansi? Gampang dicari.'], ['Kasir', 'Pilih ukuran, terima uang, selesai.']],
  salon: ['gunting', 'mint', NANTI, 'Salon dan barbershop', 'Jadwal rapi, pelanggan nggak bentrok.',
    ['Jadwal', 'Jam berapa dan siapa yang pegang.'], ['Antrean', 'Tahu siapa giliran berikutnya.'], ['Bagi hasil', 'Bagian tiap pegawai langsung kehitung.']],
  servis: ['servis', 'biru', NANTI, 'Bengkel dan servis', 'Barang masuk, dicek, dibenerin, terus diambil.',
    ['Barang masuk', 'Catat kerusakannya, simpan fotonya.'], ['Biaya', 'Pelanggan oke dulu, baru dikerjain.'], ['Satu nota', 'Suku cadang dan ongkos jadi satu.']],
  rental: ['kamera', 'krem', NANTI, 'Rental', 'Tahu mana yang kosong dan mana yang belum balik.',
    ['Jadwal sewa', 'Lihat tanggal yang masih kosong.'], ['Uang jaminan', 'Dicatat terpisah, nggak kecampur pendapatan.'], ['Pengembalian', 'Cek kondisi dan hitung denda.']],
  grosir: ['truk', 'mint', NANTI, 'Grosir', 'Beli banyak, harganya beda dong.',
    ['Harga grosir', 'Atur sendiri harga buat yang borong.'], ['Kirim barang', 'Lengkap dengan surat jalan.'], ['Tagihan', 'Siapa yang belum bayar dan kapan harus lunas.']],
  produksi: ['roti', 'peach', NANTI, 'Usaha produksi', 'Dari bahan mentah sampai jadi barang jualan.',
    ['Bahan', 'Berapa yang kepakai sekali bikin.'], ['Hasil', 'Berapa yang jadi, berapa yang gagal.'], ['Modal', 'Tahu modal asli tiap produk.']],
  jasa: ['laptop', 'biru', NANTI, 'Jasa lainnya', 'Desain, foto, dan pekerjaan lain yang dibayar per proyek.',
    ['Pekerjaan', 'Cek mana yang lagi dikerjain.'], ['Persetujuan', 'Pelanggan cek dulu sebelum lanjut.'], ['Tagihan', 'Bisa dibayar bertahap.']],
};
const modul = pilih('#modul');
const gambarModul = pilih('.modul__gambar img');
function gantiModul(bergerak) {
  const [gambar, warna, tahap, nama, ringkas, ...isi] = MODUL[nilai('jenis')];
  modul.dataset.warna = warna;
  gambarModul.src = `gambar/${gambar}.webp`;
  pilih('#m-nama').textContent = nama;
  pilih('#m-ringkas').textContent = ringkas;
  pilih('#m-tahap').textContent = tahap;
  pilih('#m-tautan').href = `jenis-usaha.html#${nilai('jenis')}`;
  semua('#m-daftar > div').forEach((el, i) => {
    pilih('dt', el).textContent = isi[i][0];
    pilih('dd', el).textContent = isi[i][1];
  });
  if (!bergerak || diam) return;
  gambarModul.animate([{ transform: 'translateX(-30%) rotate(-26deg) scale(0.55)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: PEGAS });
  semua('.modul__teks > h3, .modul__teks > p, #m-daftar > div').forEach((el, i) => el.animate([{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(34px)' }, { clipPath: 'inset(-10% 0 -20% 0)', transform: 'none' }], { duration: 620, delay: i * 45, easing: LEPAS, fill: 'backwards' }));
}
pilih('.modul__daftar').addEventListener('change', (e) => {
  gantiModul(true);
  const kartu = e.target.closest('.jenis');
  const daftar = kartu.parentElement;
  if (daftar.scrollWidth > daftar.clientWidth) daftar.scrollTo({ left: kartu.offsetLeft - (daftar.clientWidth - kartu.offsetWidth) / 2, behavior: diam ? 'instant' : 'smooth' });
  pilih('#m-kabar').textContent = `${pilih('#m-nama').textContent}. ${pilih('#m-ringkas').textContent}`;
});

/* Uang laci */
const HARUSNYA = 535000;
let laciTerlihat = diam;
function hitungLaci() {
  const beda = Number(nilai('laci')) - HARUSNYA;
  pilih('#t-selisih').textContent = beda === 0 ? 'Pas, selisihnya' : beda < 0 ? 'Kurang' : 'Lebih';
  if (laciTerlihat) cacah('#n-selisih', Math.abs(beda), rupiah, 800);
}
pilih('.lembar--uang').addEventListener('change', hitungLaci);

/* Hak karyawan mengikuti docs/03-akses.md */
const HAK = {
  pemilik: { omzet: 'Semua cabang', jual: 'Boleh', stok: 'Boleh', modal: 'Boleh', keluar: 'Boleh', staf: 'Boleh' },
  manajer: { omzet: 'Cabangnya saja', jual: 'Boleh', stok: 'Boleh', modal: 'Kalau diizinkan', keluar: 'Boleh' },
  kasir: { omzet: 'Punya sendiri', jual: 'Boleh' },
  stok: { stok: 'Boleh' },
  keuangan: { omzet: 'Yang ditugaskan', modal: 'Lihat saja', keluar: 'Boleh' },
};
function gantiPeran() {
  const hak = HAK[nilai('peran')];
  semua('#hak li').forEach((li, i) => {
    const isi = hak[li.dataset.hak];
    const b = pilih('b', li);
    li.classList.toggle('tutup', !isi);
    if (b.textContent === (isi ?? 'Nggak')) return;
    b.textContent = isi ?? 'Nggak';
    if (!diam) b.animate([{ transform: 'scale(0.5)' }, { transform: 'none' }], { duration: 420, delay: i * 35, easing: PEGAS, fill: 'backwards' });
  });
}
pilih('#peran').addEventListener('change', () => {
  gantiPeran();
  pilih('#kabar-hak').textContent = semua('#hak li').map((li) => `${pilih('span', li).textContent}: ${pilih('b', li).textContent}`).join('. ');
});

/* Cabang */
const CABANG = { semua: [3090000, 2101000], pasar: [1850000, 1295000], kampus: [1240000, 806000] };
/* Grafik dan angkanya mulai dari 0 saat pertama kali terlihat. */
const batang = pilih('.batang');
let cabangTerlihat = diam;
function gantiCabang() {
  if (!cabangTerlihat) return;
  const [jual, modal] = CABANG[nilai('cabang')];
  for (const [k, n] of Object.entries({ jual, modal, laba: jual - modal })) {
    cacah(`#c-${k}`, n, rupiah, 1100);
    pilih(`#b-${k}`).style.setProperty('--n', n / CABANG.semua[0]);
  }
}
pilih('.lembar--cabang').addEventListener('change', () => {
  gantiCabang();
  const [jual, modal] = CABANG[nilai('cabang')];
  pilih('#kabar-cabang').textContent = `Hasil jualan ${rupiah(jual)}, untung kotor ${rupiah(jual - modal)}.`;
});

/* Coba kasir */
const BARANG = {
  beras: { usaha: 'Toko Bu Sari', satuan: 'kg', nama: 'Beras', harga: 16000, tanya: 'Berapa banyak?', ukuran: [[0.1, '100 g'], [0.25, '250 g'], [0.5, '500 g'], [1, '1 kg']] },
  kopi: { usaha: 'Kopi Pojok', satuan: 'gelas', nama: 'Kopi susu', harga: 18000, tanya: 'Berapa gelas?', ukuran: [[1, '1 gelas'], [2, '2 gelas'], [3, '3 gelas'], [4, '4 gelas']] },
  cuci: { usaha: 'Laundry Bersih', satuan: 'kg', nama: 'Cuci baju', harga: 7000, tanya: 'Berapa kilo?', ukuran: [[2, '2 kg'], [3.5, '3,5 kg'], [5, '5 kg'], [8, '8 kg']] },
};
const meja = pilih('#meja');
const nota = pilih('#nota');
const teksSimpan = pilih('#teks-simpan');
let tersimpan = false;

function pasangUkuran() {
  const b = BARANG[nilai('barang')];
  pilih('#t-banyak').textContent = b.tanya;
  semua('#banyak label').forEach((l, i) => {
    const r = pilih('input', l);
    [r.value] = b.ukuran[i];
    pilih('span', l).textContent = b.ukuran[i][1];
    r.checked = i === 1;
  });
}
function hitung() {
  const b = BARANG[nilai('barang')];
  const banyak = Number(nilai('banyak'));
  const total = Math.round(b.harga * banyak);
  const uang = nilai('uang') === 'pas' ? total : Number(nilai('uang'));
  const cukup = uang >= total;
  pilih('#salah-uang').textContent = cukup ? '' : `Uangnya kurang ${rupiah(total - uang)}. Pilih yang lebih gede, ya.`;
  pilih('#n-usaha').textContent = b.usaha;
  pilih('#n-barang').textContent = b.nama;
  pilih('#n-rinci').textContent = `${b.ukuran.find(([n]) => n === banyak)[1]}, ${rupiah(b.harga)} per ${b.satuan}`;
  cacah('#n-harga', total);
  cacah('#n-total', total);
  cacah('#n-uang', uang);
  cacah('#n-kembali', cukup ? uang - total : null);
  return { cukup, kabar: cukup ? `Total ${rupiah(total)}, kembalian ${rupiah(uang - total)}.` : '' };
}
function bukaNota() {
  nota.classList.remove('nota--buka');
  nota.offsetWidth;
  nota.classList.add('nota--buka');
}
function ubah() { pilih('#kabar').textContent = hitung().kabar; }
function uangAwal() {
  const awal = nilai('barang') === 'beras' ? '10000' : '50000';
  pilih(`input[name="uang"][value="${awal}"]`).checked = true;
}
function aturSimpan(simpan) {
  tersimpan = simpan;
  nota.classList.toggle('nota--simpan', simpan);
  semua('fieldset', meja).forEach((f) => { f.disabled = simpan; });
  teksSimpan.textContent = simpan ? 'Pembeli berikutnya' : 'Terima uangnya';
  teksSimpan.dataset.teks = teksSimpan.textContent;
}
meja.addEventListener('change', (e) => {
  if (e.target.name === 'barang') { pasangUkuran(); uangAwal(); bukaNota(); }
  ubah();
});
meja.addEventListener('submit', (e) => {
  e.preventDefault();
  if (tersimpan) {
    aturSimpan(false);
    meja.reset();
    pasangUkuran();
    bukaNota();
    ubah();
    return;
  }
  const h = hitung();
  if (!h.cukup) { pilih('input[name="uang"]:checked').focus(); return; }
  aturSimpan(true);
  pilih('#kabar').textContent = `Lunas. ${h.kabar}`;
});

/* Browser bisa mengembalikan pilihan lama saat halaman dibuka lagi, jadi tampilan disusun dari pilihan yang ada. */
pilih('#coba').hidden = false;
meja.reset();
pasangUkuran();
addEventListener('pageshow', () => { gantiModul(false); hitungLaci(); gantiPeran(); gantiCabang(); });
if (diam) hitung();
else {
  ['#c-jual', '#c-modal', '#c-laba', '#n-selisih'].forEach((id) => { pilih(id).textContent = 'Rp0'; });
  batang.classList.add('batang--kosong');
}
const bukaCabang = () => { cabangTerlihat = true; batang.classList.remove('batang--kosong'); gantiCabang(); };
const bukaLaci = () => { laciTerlihat = true; hitungLaci(); };
saatTerlihat(batang, bukaCabang, 0.45);
saatTerlihat(pilih('.hasil'), bukaLaci, 0.9);
saatDiam.push(bukaCabang, bukaLaci);
new IntersectionObserver((daftar, o) => {
  if (!daftar.some((d) => d.isIntersecting)) return;
  o.disconnect();
  bukaNota();
  setTimeout(hitung, diam ? 0 : 420);
}, { threshold: 0.35 }).observe(nota);

saatDiam.push(() => {
  [...benda.map((b) => b.el), ...isiBarisan, label].forEach((el) => { el.style.transform = ''; });
  sisaMi.textContent = '153';
  gambarLangkah(1);
});
gambarLangkah(1);
bangunkan();
