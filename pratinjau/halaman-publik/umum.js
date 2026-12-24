/* Dipakai semua halaman: menu, judul yang muncul, angka berjalan, tanya jawab, dan gerak saat digulir. */
const akar = document.documentElement;
const pilih = (s, asal = document) => asal.querySelector(s);
const semua = (s, asal = document) => [...asal.querySelectorAll(s)];
const batasi = (n) => Math.min(1, Math.max(0, n));
const nilai = (nama) => pilih(`input[name="${nama}"]:checked`)?.value;
const angka = new Intl.NumberFormat('id-ID');
const rupiah = (n) => `Rp${angka.format(n)}`;
const mediaKurangi = matchMedia('(prefers-reduced-motion: reduce)');
const LEPAS = 'cubic-bezier(0.16, 1, 0.3, 1)';
const PEGAS = 'cubic-bezier(0.34, 1.5, 0.64, 1)';
let diam = mediaKurangi.matches;
akar.classList.add('js');
akar.classList.toggle('gerak', !diam);

/* Menu */
const tombolMenu = pilih('.tombol-menu');
const menu = pilih('#menu');
const alasMenu = pilih('.menu__alas');
tombolMenu.hidden = false;
const menuTerbuka = () => tombolMenu.getAttribute('aria-expanded') === 'true';
function aturMenu(buka) {
  tombolMenu.setAttribute('aria-expanded', String(buka));
  pilih('.tombol-menu__teks').textContent = buka ? 'Tutup' : 'Menu';
  menu.classList.toggle('menu--buka', buka);
}
tombolMenu.addEventListener('click', () => aturMenu(!menuTerbuka()));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menuTerbuka()) { aturMenu(false); tombolMenu.focus(); }
});
document.addEventListener('pointerdown', (e) => {
  if (menuTerbuka() && !e.target.closest('.atas')) aturMenu(false);
});
semua('a', menu).forEach((a) => {
  const sorot = () => {
    alasMenu.style.width = `${a.offsetWidth}px`;
    alasMenu.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  a.addEventListener('click', () => aturMenu(false));
  a.addEventListener('pointerenter', sorot);
  a.addEventListener('focus', sorot);
});

/* Angka yang berjalan ke nilai baru */
const pencacah = new Map();
function cacah(id, tujuan, format = rupiah, lama = 520) {
  const el = pilih(id);
  const c = pencacah.get(id) ?? { kini: 0, bingkai: 0 };
  pencacah.set(id, c);
  cancelAnimationFrame(c.bingkai);
  if (tujuan === null) { el.textContent = 'Belum cukup'; return; }
  if (diam) { c.kini = tujuan; el.textContent = format(tujuan); return; }
  const awal = c.kini;
  let t0 = null;
  const maju = (t) => {
    t0 ??= t;
    const p = batasi((t - t0) / lama);
    c.kini = Math.round(awal + (tujuan - awal) * (1 - (1 - p) ** 3));
    el.textContent = format(c.kini);
    if (p < 1) c.bingkai = requestAnimationFrame(maju);
  };
  c.bingkai = requestAnimationFrame(maju);
}

/* Satu putaran gambar untuk semua gerak. Fungsi di gulir mengembalikan true bila masih perlu bergerak. */
const gulir = [];
const saatDiam = [];
let posisi = scrollY;
let bingkai = 0;
const atasLayar = (el) => el.getBoundingClientRect().top + scrollY - posisi;
const maju = (el, dari, sampai) => batasi((dari * innerHeight - atasLayar(el)) / ((dari - sampai) * innerHeight));
function putar() {
  bingkai = 0;
  if (diam) return;
  const beda = scrollY - posisi;
  posisi = Math.abs(beda) < 0.3 ? scrollY : posisi + beda * 0.16;
  let lanjut = posisi !== scrollY;
  for (const f of gulir) if (f(beda) === true) lanjut = true;
  if (lanjut) bangunkan();
}
function bangunkan() { if (!bingkai) bingkai = requestAnimationFrame(putar); }
addEventListener('scroll', bangunkan, { passive: true });
addEventListener('resize', bangunkan);

const kataBesar = pilih('.kata-besar');
const huruf = semua('.huruf');
gulir.push(() => {
  const k = kataBesar.getBoundingClientRect();
  const w = batasi((innerHeight - atasLayar(kataBesar)) / (k.height + 60));
  huruf.forEach((h, i) => {
    h.style.transform = `translateY(${((1 - batasi(w * 1.9 - i * 0.1)) ** 3 * 110).toFixed(1)}px)`;
  });
});
saatDiam.push(() => huruf.forEach((h) => { h.style.transform = ''; }));

const pengamat = new IntersectionObserver((daftar) => {
  for (const { target, isIntersecting } of daftar) {
    if (!isIntersecting) continue;
    target.classList.add('tampak');
    pengamat.unobserve(target);
  }
}, { rootMargin: '0px 0px -14% 0px' });
semua('[data-tampak]').forEach((el) => pengamat.observe(el));

/* Menjalankan fungsi sekali, saat elemen pertama kali terlihat */
function saatTerlihat(el, fungsi, bagian = 0.35) {
  const o = new IntersectionObserver((daftar) => {
    if (!daftar.some((d) => d.isIntersecting)) return;
    o.disconnect();
    fungsi();
  }, { threshold: bagian });
  o.observe(el);
}

/* Isi halaman masuk bergantian. Yang terlihat bersamaan diberi jeda berurutan. */
const MASUK = {
  naik: '.ringkas, .modul__isi, .lembar__teks > :not(img), .harusnya, .lembar__alat .pilih, .hasil, .batang > div, .meja > fieldset, .meja > .tombol, .tanya, .lanjut, .harga .tombol, .penutup > .tombol, .penutup > p, .kaki__atas > p, .kaki nav > div, .usaha > div > :not(ol), .guna > div > :not(ul, img), .paket li, .jejer > div, .samping, .isi > h2, .kelompok h2, .panduan h2, .naskah section, .surat > *, .cari, .ajak .tombol, .masa, .trial__isi > *, .trial li',
  samping: '.hak li, .usaha li, .guna li, .urutan li, .panduan li, .daftar-isi a',
  muncul: '.jenis, .loncat a, .barang label, .pintu a, .cetak__mesin',
};
const pengurut = new IntersectionObserver((daftar) => {
  daftar.filter((d) => d.isIntersecting).forEach(({ target }, i) => {
    target.style.setProperty('--u', Math.min(i, 9));
    target.classList.add('tiba');
    pengurut.unobserve(target);
  });
}, { rootMargin: '0px 0px -7% 0px' });
for (const [cara, sasaran] of Object.entries(MASUK)) {
  semua(sasaran).forEach((el) => {
    el.dataset.masuk = cara;
    pengurut.observe(el);
  });
}

/* Gambar melayang pelan mengikuti guliran */
const melayang = semua('.modul__gambar, .lembar__ikon, .kemasan li, .guna__alas img, .usaha > img, .sampul__gambar')
  .map((el, i) => ({ el, jauh: el.matches('.kemasan li') ? 14 + (i % 3) * 14 : 34 }));
gulir.push(() => {
  for (const { el, jauh } of melayang) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -120 || r.top > innerHeight + 120) continue;
    const letak = (r.top + r.height / 2 + scrollY - posisi) / innerHeight - 0.5;
    el.style.translate = `0 ${(Math.max(-0.7, Math.min(0.7, letak)) * jauh).toFixed(1)}px`;
  }
});
saatDiam.push(() => melayang.forEach(({ el }) => { el.style.translate = ''; }));

/* Masa coba mengikuti pengaturan.js */
const HARI = PENGATURAN.trialHari;
semua('[data-trial]').forEach((el) => { el.textContent = HARI; });
semua('.trial__hari').forEach((el) => {
  el.replaceChildren(...Array.from({ length: HARI }, (_, i) => {
    const kotak = document.createElement('i');
    kotak.style.setProperty('--h', i / HARI);
    return kotak;
  }));
  const jalan = () => {
    el.classList.add('trial__hari--jalan');
    cacah('#trial-angka', HARI, String, 1500);
  };
  if (!diam) pilih('#trial-angka').textContent = '0';
  saatTerlihat(el, jalan, 0.6);
  saatDiam.push(jalan);
});

/* Tanya jawab: hanya satu yang terbuka */
const tanya = semua('.tanya');
function bukaTanya(terpilih) {
  tanya.forEach((t) => {
    const buka = t === terpilih;
    t.classList.toggle('tanya--buka', buka);
    pilih('button', t).setAttribute('aria-expanded', String(buka));
  });
}
bukaTanya(null);
tanya.forEach((t) => pilih('button', t).addEventListener('click', () => bukaTanya(t.classList.contains('tanya--buka') ? null : t)));

mediaKurangi.addEventListener('change', () => {
  diam = mediaKurangi.matches;
  akar.classList.toggle('gerak', !diam);
  if (diam) saatDiam.forEach((f) => f());
  bangunkan();
});
bangunkan();
