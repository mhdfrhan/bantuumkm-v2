/* Halaman harga, bantuan, dan kontak. */

const MASA = { 1: [0, 'per bulan'], 6: [1, 'untuk 6 bulan'], 12: [2, 'untuk 12 bulan'] };
const paket = pilih('#paket');
if (paket) {
  const tampilkanHarga = () => {
    const bulan = Number(nilai('masa'));
    const [i, teks] = MASA[bulan];
    for (const [nama, harga] of Object.entries(PENGATURAN.paket)) {
      cacah(`#p-${nama}`, harga[i]);
      pilih(`#k-${nama}`).textContent = bulan === 1 ? teks : `${teks}, sekitar ${rupiah(Math.round(harga[i] / bulan / 1000) * 1000)} sebulan`;
    }
    return teks;
  };
  pilih('#masa').addEventListener('change', () => { pilih('#kabar-harga').textContent = `Harga ${tampilkanHarga()} ditampilkan.`; });
  tampilkanHarga();
  if (!diam) {
    /* Tiap harga menghitung dari 0 saat kartunya terlihat. */
    Object.entries(PENGATURAN.paket).forEach(([nama, harga]) => {
      const id = `#p-${nama}`;
      const c = pencacah.get(id);
      cancelAnimationFrame(c.bingkai);
      pilih(id).textContent = 'Rp0';
      saatTerlihat(pilih(id), () => {
        c.kini = 0;
        cacah(id, harga[MASA[Number(nilai('masa'))][0]], rupiah, 900);
      }, 0.9);
    });
    saatDiam.push(tampilkanHarga);
  }
  addEventListener('pageshow', (e) => { if (e.persisted) tampilkanHarga(); });
}

/* Cari jawaban */
const cari = pilih('#cari');
if (cari) {
  pilih('.cari').hidden = false;
  const saring = () => {
    const kata = cari.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let ada = 0;
    semua('.kelompok').forEach((k) => {
      let isi = 0;
      semua('.tanya', k).forEach((t) => {
        const teks = t.textContent.toLowerCase();
        t.hidden = !kata.every((w) => teks.includes(w));
        if (!t.hidden) isi += 1;
      });
      k.hidden = !isi;
      ada += isi;
    });
    pilih('#kosong').hidden = ada > 0;
    pilih('#kabar-cari').textContent = kata.length ? `${ada} jawaban ditemukan.` : '';
  };
  cari.addEventListener('input', () => { bukaTanya(null); saring(); });
  pilih('.cari').addEventListener('submit', (e) => e.preventDefault());
  addEventListener('pageshow', saring);
}

/* Kontak: isian diperiksa di browser saja, tidak ada yang dikirim atau disimpan */
const surat = pilih('#surat');
if (surat) {
  const SALAH = {
    nama: (v) => (v ? '' : 'Namanya belum diisi nih.'),
    balas: (v) => {
      if (!v) return 'Isi nomor HP atau email dulu, biar bisa kami balas.';
      const hp = /^[+\d][\d\s-]*$/.test(v) && v.replace(/\D/g, '').length >= 9;
      return hp || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Kayaknya nomor HP atau emailnya belum lengkap.';
    },
    pesan: (v) => (v ? '' : 'Pesannya belum ditulis nih.'),
  };
  const periksa = (nama) => {
    const el = surat.elements[nama];
    const salah = SALAH[nama](el.value.trim());
    pilih(`#salah-${nama}`).textContent = salah;
    if (salah) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
    return !salah;
  };
  const nama = Object.keys(SALAH);
  nama.forEach((n) => surat.elements[n].addEventListener('input', () => { if (surat.elements[n].hasAttribute('aria-invalid')) periksa(n); }));
  surat.noValidate = true;
  surat.addEventListener('submit', (e) => {
    e.preventDefault();
    const gagal = nama.filter((n) => !periksa(n));
    if (gagal.length) { surat.elements[gagal[0]].focus(); return; }
    surat.hidden = true;
    pilih('#terkirim').hidden = false;
    pilih('#terkirim h2').focus();
  });
  pilih('#tulis-lagi').addEventListener('click', () => {
    surat.reset();
    surat.hidden = false;
    pilih('#terkirim').hidden = true;
    surat.elements.nama.focus();
  });
}
