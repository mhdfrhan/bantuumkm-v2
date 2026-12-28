/**
 * Jualan tanpa internet. Aturannya di docs/blueprint-v2/docs/09-offline.md dan docs/rancangan/rencana-fase-8-aplikasi.md bagian D.
 * Berkas ini nggak kenal HP atau browser, jadi bisa diuji dengan SQLite asli: node src/uji-putus.mjs
 *
 * Tiga janji:
 * 1. Layar baru bilang beres sesudah notanya tersimpan. Gagal menyimpan berarti barangnya belum boleh diserahkan.
 * 2. Satu nota satu nomor, lewat jalur mana pun. Dikirim berapa kali pun tetap satu.
 * 3. Nota cuma hilang dari HP sesudah jawaban akhir server tersimpan.
 */
import { barisBulat, hitungTambahan, jumlahTambahan, salahOngkir, selisihBulat, TANPA_ATURAN } from './biaya-nota';
import { hargaBerlaku, hitungNota, jumlahSenilai } from './harga';
import { dariRibu, idBaru, kaliRupiah, keRibu, ringkasBaris } from './hitung';
import type { AturanNota, Barang, BarisNota, Hasil, HasilPutus, IzinPutus, KirimJual, Layanan, NotaPutus, PilihBarang, Shift, Transaksi } from './tipe';

/** Penyimpanan di HP. `tulis` sekaligus semua atau nggak sama sekali, dan melempar galat kalau gagal. */
export type Kotak = { baca(kunci: string): string | null; daftar(awalan: string): [string, string][]; tulis(isi: Record<string, string | null>): void };
export type SiapaPutus = { user: string; nama: string; bisnis: string; cabang: string };
export type AntreNota = NotaPutus & { izin: string; user: string; oleh: string; bisnis: string; cabang: string; ringkas: string; rinci: BarisNota[]; tahan: string | null; rincian: Record<string, string>; status: 'antre' | 'kirim' | 'periksa'; pesan?: string; kode?: string };
type Izin = IzinPutus & { user: string; cabang: string; /** Jam server dikurangi jam HP waktu izinnya terbit. */ selisih: number; urut: number; jumlah: number; total: number };
export type HasilSimpan = HasilPutus & { waktu: string; ringkas: string; total: string; user: string };

export const BATAS_JAM = 8;
/** Izinnya diperbarui selama masih tersambung, supaya waktu putus sisanya masih panjang. */
export const PERBARUI = 3600000;
const PER_KIRIM = 20, MUNDUR = 60000, SEMINGGU = 7 * 86400000;
const galat = (pesan: string, kode = 'tanpa_internet'): Hasil<never> => ({ ok: false, galat: { kode, pesan, request_id: '', isian: {} } });
const isi = <T>(t: string | null): T | null => { if (t === null) return null; try { return JSON.parse(t) as T; } catch { return null; } };

/* Hitungan */
/** Yang keluar dari stok per barang, dalam seperseribu satuan dasar. Paket dihitung dari isinya. */
export function pakaiStok(semua: Barang[], baris: Pick<BarisNota, 'barang_id' | 'jumlah' | 'faktor'>[]): Map<string, number> {
  const keluar = new Map<string, number>();
  const ambil = (id: string | null | undefined, n: number, jalur: string[]) => {
    const b = semua.find((x) => x.id === id);
    if (!b || jalur.includes(b.id)) return;
    if (b.isi_paket?.length) b.isi_paket.forEach((x) => ambil(x.barang_id, Math.round(keRibu(x.jumlah) * n / 1000), [...jalur, b.id]));
    else if (b.stok !== null) keluar.set(b.id, (keluar.get(b.id) ?? 0) + n);
  };
  baris.forEach((x) => ambil(x.barang_id, Math.round(keRibu(x.jumlah) * keRibu(x.faktor) / 1000), []));
  return keluar;
}
/** Pesan kalau isinya melebihi stok yang ada, atau null kalau cukup. */
export function stokKurang(semua: Barang[], baris: BarisNota[]): string | null {
  for (const [id, perlu] of pakaiStok(semua, baris)) {
    const b = semua.find((x) => x.id === id)!;
    if (keRibu(b.stok!) < perlu) return `Stok ${b.nama} tinggal ${dariRibu(Math.max(keRibu(b.stok!), 0)).replace('.', ',')} ${b.satuan_dasar}.`;
  }
  return null;
}
export const kurangiStok = (semua: Barang[], keluar: Map<string, number>): Barang[] => (keluar.size ? semua.map((b) => (b.stok !== null && keluar.has(b.id) ? { ...b, stok: dariRibu(keRibu(b.stok) - keluar.get(b.id)!) } : b)) : semua);
/** Harga dari katalog yang tersimpan, tanpa diskon, kelompok harga, atau aplikasi pesan antar. */
export function hitungPutus(semua: Barang[], pilih: PilihBarang[], bertingkat: boolean): Hasil<{ baris: BarisNota[]; total: number }> {
  const baris: BarisNota[] = [];
  for (const x of pilih) {
    const b = semua.find((y) => y.id === x.barang_id && !y.arsip);
    const s = b?.satuan.find((y) => y.id === x.satuan_id);
    if (!b || !s) return galat('Ada barang yang belum kesimpan di HP ini. Keluarin dulu dari keranjang, ya.');
    if (x.diskon || x.harga) return galat('Diskon dan ganti harga butuh internet.');
    const senilai = x.senilai && x.senilai !== '0' ? x.senilai : null;
    const { harga, jenis, ditagih } = hargaBerlaku(b, s, senilai ? '0' : x.jumlah, { bertingkat, kelompok: null, asal: null });
    const jumlah = senilai ? jumlahSenilai(harga, senilai) : x.jumlah;
    if (!(keRibu(jumlah) > 0) || !(Number(harga) >= 0)) return galat('Ada jumlah yang belum benar.');
    if (senilai && String(kaliRupiah(harga, jumlah)) !== senilai) return galat(`${b.nama} dibeli pas uangnya. Tanpa internet, isi beratnya aja, ya.`);
    const minimal = b.minimum && s.faktor === '1' && keRibu(jumlah) < keRibu(b.minimum) ? b.minimum : null;
    baris.push({ barang_id: b.id, nama: b.nama, jumlah, satuan: s.nama, faktor: s.faktor, harga, total: '0', kembali: '0', modal: null, ...(jenis !== 'jual' && { jenis_harga: jenis }), ...((minimal ?? ditagih) && { ditagih: minimal ?? ditagih }) });
  }
  if (!baris.length) return galat('Keranjangnya masih kosong.');
  const h = hitungNota(baris, null);
  return 'salah' in h ? galat('Ada jumlah yang belum benar.') : { ok: true, data: { baris: h.baris, total: h.total } };
}
/** Sebabnya kalau nota ini nggak bisa dicatat tanpa internet, atau null kalau bisa. */
export function sebabNggakBisa(k: KirimJual): string | null {
  if (k.cara_bayar !== 'tunai' || k.bayar?.some((b) => b.cara !== 'tunai' && Number(b.jumlah))) return 'Tanpa internet cuma bisa terima tunai dulu, ya.';
  if ((k.diskon && Number(k.diskon.nilai)) || k.isi.some((x) => (x.diskon && Number(x.diskon.nilai)) || (x.harga && x.harga !== '0'))) return 'Diskon dan ganti harga butuh internet.';
  if (k.pelanggan_id || Number(k.poin ?? 0)) return 'Nota atas nama pelanggan butuh internet. Lepas dulu nama pelanggannya, ya.';
  if (k.asal_harga) return 'Harga aplikasi pesan antar butuh internet.';
  if (k.sales) return 'Nota lewat sales butuh internet.';
  if (Object.entries(k.rincian ?? {}).some(([kunci, n]) => kunci !== 'meja' && n?.trim())) return 'Catatan tambahan di nota ini butuh internet. Kosongin dulu, ya.';
  return null;
}
/** Nota di antrean ditampilkan seperti nota biasa, tapi belum punya nomor. */
export const keTransaksi = (n: AntreNota): Transaksi => ({ id: n.id, nomor: 'Belum terkirim', waktu: n.waktu, oleh: n.oleh, ringkas: n.ringkas, total: n.total, cara_bayar: 'tunai', jenis: 'jual', baris: n.rinci, rincian: n.rincian, pelanggan: null, kerjaan_id: null, asal: null, catatan: null, status: 'selesai', ...(n.tambahan?.length && { tambahan: n.tambahan }) });

export function buatPutus({ kirim: layanan, jam = Date.now }: { kirim: Pick<Layanan, 'izinPutus' | 'kirimPutus'>; jam?: () => number }) {
  const nota = (k: Kotak) => k.daftar('nota:').flatMap(([, t]) => isi<AntreNota>(t) ?? []).sort((a, b) => a.waktu.localeCompare(b.waktu) || a.urut - b.urut);
  const semuaIzin = (k: Kotak) => k.daftar('izin:').flatMap(([, t]) => isi<Izin>(t) ?? []);
  const izinKu = (k: Kotak, user: string): Izin | null => semuaIzin(k).filter((x) => x.user === user).sort((a, b) => b.terbit.localeCompare(a.terbit))[0] ?? null;
  const jamServer = (z: Izin) => jam() + z.selisih;
  /** Jam HP boleh salah, tapi nggak boleh mundur. */
  const mundur = (k: Kotak) => jam() < Number(k.baca('jam') ?? 0) - MUNDUR;

  /** null berarti bisa jualan tanpa internet sekarang juga. */
  function halangan(k: Kotak | null, user: string): string | null {
    if (!k) return 'HP ini belum bisa nyimpen catatan dengan aman, jadi jualannya butuh internet.';
    const z = izinKu(k, user);
    if (!z) return 'Kasirnya belum siap buat jualan tanpa internet. Sambungin dulu, ya.';
    if (mundur(k)) return 'Jam di HP ini mundur. Betulin dulu jamnya, terus sambungin internetnya.';
    if (jamServer(z) >= +new Date(z.habis)) return `Udah ${BATAS_JAM} jam tanpa internet. Sambungin dulu biar catatannya aman.`;
    if (z.jumlah >= z.maks_nota) return `Udah ${z.maks_nota} nota tanpa internet. Sambungin dulu, ya.`;
    return null;
  }
  function simpanIzin(k: Kotak, s: SiapaPutus, z: IzinPutus) {
    const dipakai = new Set(nota(k).map((x) => x.izin));
    const buang = semuaIzin(k).filter((x) => x.id !== z.id && !dipakai.has(x.id) && (x.user === s.user || jam() + x.selisih >= +new Date(x.habis))).map((x) => [`izin:${x.id}`, null]);
    /* Izin baru berarti baru saja disapa server, jadi jam HP yang sekarang jadi patokan baru. */
    k.tulis({ ...Object.fromEntries(buang), [`izin:${z.id}`]: JSON.stringify({ ...z, user: s.user, cabang: s.cabang, selisih: +new Date(z.terbit) - jam(), urut: 0, jumlah: 0, total: 0 } satisfies Izin), jam: String(jam()) });
  }
  return {
    nota, halangan,
    /** Izin yang lagi dipegang orang ini, buat tahu kapan harus diperbarui. */
    perluIzin(k: Kotak, user: string, shift: Shift | null): boolean {
      if (!shift || shift.ditutup) return false;
      const z = izinKu(k, user);
      return !z || z.shift_id !== shift.id || mundur(k) || jamServer(z) - +new Date(z.terbit) > PERBARUI || jamServer(z) < +new Date(z.terbit) - MUNDUR || z.jumlah > 0 && !nota(k).some((x) => x.izin === z.id);
    },
    async mintaIzin(k: Kotak, s: SiapaPutus, perangkat: string): Promise<Hasil<null>> {
      const h = await layanan.izinPutus(s.cabang, perangkat);
      if (!h.ok) return h;
      try { simpanIzin(k, s, h.data); } catch { return galat('Memori HP penuh, jadi jualan tanpa internetnya belum siap.', 'gagal_simpan'); }
      return { ok: true, data: null };
    },
    /** Kasirnya udah ditutup, jadi izinnya nggak berlaku lagi. Izin yang notanya belum terkirim tetap disimpan. */
    buangIzin(k: Kotak) { const dipakai = new Set(nota(k).map((x) => x.izin)); k.tulis(Object.fromEntries(semuaIzin(k).filter((x) => !dipakai.has(x.id)).map((x) => [`izin:${x.id}`, null]))); },
    /**
     * Mencatat nota di HP. `id_kirim` wajib yang sama dengan percobaan lewat internet, karena server mengenali nota dobel dari situ.
     * `yakin` dipakai kalau notanya mungkin sudah masuk lewat internet: stoknya nggak dicek lagi, supaya nggak ditolak gara-gara dirinya sendiri.
     */
    jual(k: Kotak | null, s: SiapaPutus, kiriman: KirimJual, barang: Barang[], bertingkat: boolean, yakin = false, biaya: AturanNota = TANPA_ATURAN): Hasil<Transaksi & { kembalian: string }> {
      if (!k) return galat(halangan(null, s.user)!);
      const id = kiriman.id_kirim ?? idBaru();
      const sudah = isi<AntreNota>(k.baca(`nota:${id}`));
      if (sudah) return { ok: true, data: { ...keTransaksi(sudah), kembalian: String(Number(sudah.diterima) - Number(sudah.total)) } };
      if (k.baca(`hasil:${id}`)) return galat('Nota ini udah kecatat. Cek di Riwayat, ya.', 'sudah_ada');
      const tahan = halangan(k, s.user) ?? sebabNggakBisa(kiriman);
      if (tahan) return galat(tahan);
      const h = hitungPutus(barang, kiriman.isi, bertingkat);
      if (!h.ok) return h;
      const { baris } = h.data, ongkirSalah = salahOngkir(kiriman.ongkir, biaya.ongkir);
      if (ongkirSalah) return galat(ongkirSalah);
      /* Tanpa internet selalu tunai, jadi pembulatannya ikut. */
      const tambahan = hitungTambahan(h.data.total, biaya, Number(kiriman.ongkir || 0));
      tambahan.push(...barisBulat(selisihBulat(h.data.total + jumlahTambahan(tambahan), biaya)));
      const total = h.data.total + jumlahTambahan(tambahan);
      if (kiriman.tagih !== undefined && kiriman.tagih !== String(total)) return galat('Harganya barusan berubah. Tutup dulu, terus cek lagi keranjangnya.', 'harga_berubah');
      if (!/^\d{1,15}$/.test(kiriman.diterima) || Number(kiriman.diterima) < total) return galat('Uangnya belum cukup.', 'uang_kurang');
      const kurang = yakin ? null : stokKurang(barang, baris);
      if (kurang) return galat(kurang, 'stok_kurang');
      const z = izinKu(k, s.user)!;
      if (z.total + total > Number(z.maks_total)) return galat('Jualan tanpa internetnya udah sampai batas. Sambungin dulu, ya.');
      /* Jam server, bukan jam HP. Selalu naik supaya urutan notanya nggak kebalik. */
      const waktu = new Date(Math.max(jamServer(z), +new Date(z.terbit))).toISOString();
      const n: AntreNota = {
        id, urut: z.urut + 1, waktu, total: String(total), diterima: kiriman.diterima, izin: z.id, user: s.user, oleh: s.nama, bisnis: s.bisnis, cabang: s.cabang, ringkas: ringkasBaris(baris), rinci: baris, tahan: kiriman.tahan_id ?? null, rincian: kiriman.rincian ?? {}, status: 'antre', ...(tambahan.length > 0 && { tambahan }),
        baris: baris.map((x, i) => ({ barang_id: x.barang_id!, satuan_id: kiriman.isi[i]!.satuan_id, jumlah: x.jumlah, nama: x.nama, satuan: x.satuan, harga: x.harga, ...(x.jenis_harga === 'gratis' && { ditagih: x.ditagih }) })),
      };
      try { k.tulis({ [`nota:${id}`]: JSON.stringify(n), [`izin:${z.id}`]: JSON.stringify({ ...z, urut: n.urut, jumlah: z.jumlah + 1, total: z.total + total } satisfies Izin), jam: String(jam()) }); } catch { return galat('Memori HP penuh, jadi notanya belum kesimpen. Jangan serahin barangnya dulu.', 'gagal_simpan'); }
      return { ok: true, data: { ...keTransaksi(n), kembalian: String(Number(n.diterima) - total) } };
    },
    /**
     * Mengirim nota milik orang ini, urut. `lain` cuma buat pemilik yang menyelamatkan nota orang yang aksesnya sudah dicabut:
     * server selalu menahannya buat dicek, nggak pernah langsung mencatat.
     */
    async kirim(k: Kotak, s: SiapaPutus, lain = false): Promise<{ masuk: AntreNota[]; dicek: number; periksa: number; macet: { kode: string; pesan: string } | null }> {
      const jadi = { masuk: [] as AntreNota[], dicek: 0, periksa: 0, macet: null as { kode: string; pesan: string } | null };
      const punya = nota(k).filter((x) => x.status !== 'periksa' && (lain ? x.user !== s.user : x.user === s.user));
      const tandai = (daftar: AntreNota[], ubah: Partial<AntreNota>) => k.tulis(Object.fromEntries(daftar.map((x) => [`nota:${x.id}`, JSON.stringify({ ...x, pesan: undefined, kode: undefined, ...ubah })])));
      const izin = new Map(semuaIzin(k).map((z) => [z.id, z]));
      for (const z of [...new Set(punya.map((x) => x.izin))]) {
        const grup = punya.filter((x) => x.izin === z).sort((a, b) => a.urut - b.urut);
        const kunci = izin.get(z)?.kunci;
        if (!kunci) { tandai(grup, { status: 'periksa', kode: 'izin_hilang', pesan: 'Tanda izinnya hilang dari HP ini. Hubungi bantuan, ya.' }); jadi.periksa += grup.length; continue; }
        let sekali = PER_KIRIM;
        for (let i = 0; i < grup.length;) {
          const bagian = grup.slice(i, i + sekali);
          tandai(bagian, { status: 'kirim' });
          const h = await layanan.kirimPutus(s.cabang, { izin_id: z, kunci, isi: bagian.map(({ id, urut, waktu, total, diterima, baris }) => ({ id, urut, waktu, total, diterima, baris })) }).catch((): Hasil<HasilPutus[]> => galat('Koneksinya putus.', 'jaringan'));
          if (!h.ok) {
            /* Satu nota yang rusak nggak boleh menahan yang lain, jadi dicoba satu-satu. */
            if (h.galat.kode === 'isian_salah' && sekali > 1) { tandai(bagian, { status: 'antre' }); sekali = 1; continue; }
            if (h.galat.kode === 'isian_salah' || h.galat.kode === 'permit_invalid') { tandai(bagian, { status: 'periksa', kode: h.galat.kode, pesan: h.galat.pesan }); jadi.periksa += bagian.length; i += bagian.length; continue; }
            /* Nggak ada jawaban, sibuk, masa paket habis, atau aksesnya dicabut: balik antre dengan nomor yang sama. */
            tandai(bagian, { status: 'antre' });
            jadi.macet = { kode: h.galat.kode, pesan: h.galat.pesan };
            return jadi;
          }
          const tulis: Record<string, string | null> = {};
          for (const n of bagian) {
            const x = h.data.find((y) => y.id === n.id);
            if (!x) tulis[`nota:${n.id}`] = JSON.stringify({ ...n, status: 'antre' });
            else if (x.status === 'bentrok') { tulis[`nota:${n.id}`] = JSON.stringify({ ...n, status: 'periksa', kode: x.kode ?? undefined, pesan: x.pesan ?? undefined }); jadi.periksa += 1; }
            else { tulis[`nota:${n.id}`] = null; tulis[`hasil:${n.id}`] = JSON.stringify({ ...x, waktu: n.waktu, ringkas: n.ringkas, total: n.total, user: n.user } satisfies HasilSimpan); if (x.status === 'masuk') jadi.masuk.push(n); else jadi.dicek += 1; }
          }
          k.tulis(tulis);
          /* Ada yang nggak dijawab. Berhenti dulu, biar nggak muter terus di nota yang sama. */
          if (bagian.some((n) => !h.data.some((y) => y.id === n.id))) { jadi.macet = { kode: 'jaringan', pesan: 'Jawaban servernya nggak lengkap. Dicoba lagi sebentar lagi.' }; return jadi; }
          i += bagian.length;
        }
      }
      const lama = new Date(jam() - SEMINGGU).toISOString();
      const basi = k.daftar('hasil:').filter(([, t]) => (isi<HasilSimpan>(t)?.waktu ?? '') < lama);
      if (basi.length) k.tulis(Object.fromEntries(basi.map(([n]) => [n, null])));
      return jadi;
    },
    /** Yang ditekan "coba lagi" oleh orangnya. Notanya balik antre, isinya nggak pernah berubah. */
    cobaLagi(k: Kotak, user: string) { k.tulis(Object.fromEntries(nota(k).filter((x) => x.status === 'periksa' && x.user === user).map((x) => [`nota:${x.id}`, JSON.stringify({ ...x, status: 'antre', pesan: undefined, kode: undefined })]))); },
    hasil: (k: Kotak, user: string) => k.daftar('hasil:').flatMap(([, t]) => isi<HasilSimpan>(t) ?? []).filter((x) => x.user === user && x.status !== 'masuk').sort((a, b) => b.waktu.localeCompare(a.waktu)),
    simpanSalinan(k: Kotak, kunci: string, data: unknown) { k.tulis({ [`salin:${kunci}`]: JSON.stringify(data) }); },
    ambilSalinan: <T>(k: Kotak, kunci: string) => isi<T>(k.baca(`salin:${kunci}`)),
  };
}
export type Putus = ReturnType<typeof buatPutus>;
