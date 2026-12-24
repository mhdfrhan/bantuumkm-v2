import { contoh, layananContoh } from '@bantu/data/layanan-contoh';
import { dariRibu, idBaru, keRibu, ringkasBaris } from '@bantu/data/hitung';
import type { Barang, BarisNota, Hasil, KirimJual, Layanan, Transaksi } from '@bantu/data/tipe';
import { buatSimpanan } from './simpan';

/* Datanya masih di HP ini, jadi nggak ada server yang perlu ditunggu. */
contoh.aturJeda(0);

/**
 * Jualan tanpa internet, masih simulasi: "putus" dinyalakan sendiri dari menu Perangkat, dan servernya layanan contoh.
 * Aturannya dari docs/blueprint-v2/docs/09: cuma tunai, antreannya milik yang jualan, dan yang ditolak server masuk "perlu dicek".
 */
export type AntreNota = { id: string; bisnis: string; cabang: string; peran: string; oleh: string; waktu: string; isi: KirimJual; ringkas: string; baris: BarisNota[]; total: string; status: 'antre' | 'kirim' | 'periksa'; pesan?: string; /** Kode penolakan dari server. */ kode?: string };
export const antrean = buatSimpanan<{ putus: boolean; sejak: string | null; isi: AntreNota[] }>('antrean', { putus: false, sejak: null, isi: [] });
export const BATAS_JAM = 8;

const galat = (pesan: string, kode = 'tanpa_internet'): Hasil<never> => ({ ok: false, galat: { kode, pesan, request_id: '', isian: {} } });
const BUTUH = 'Bagian ini butuh internet. Sambungin dulu, ya.';
/** Yang tetap jalan tanpa internet: katalog, shift yang sudah dibuka, dan nota yang sudah pernah diambil. */
const BOLEH = new Set<keyof Layanan>(['sesi', 'modul', 'barang', 'shift', 'transaksi', 'hitungKeranjang', 'petugas', 'petaUsaha']);

async function jualPutus(cabang: string, isi: KirimJual): Promise<Hasil<Transaksi & { kembalian: string }>> {
  const s = antrean.baca();
  /* Nomor nota dari layar dipakai juga di antrean, jadi tombol yang ketekan dua kali tetap satu nota. */
  const id = isi.id_kirim ?? idBaru();
  const sudah = s.isi.find((x) => x.id === id);
  if (sudah) return { ok: true, data: { ...keTransaksi(sudah), kembalian: String(Number(isi.diterima) - Number(sudah.total)) } };
  const terakhir = Math.max(...[s.sejak, ...s.isi.map((x) => x.waktu)].map((x) => (x ? +new Date(x) : 0)));
  if (Date.now() < terakhir - 60000) return galat('Jam di HP ini mundur. Betulin dulu jamnya biar urutan catatannya nggak kacau.');
  if (s.sejak && Date.now() - +new Date(s.sejak) > BATAS_JAM * 3600000) return galat(`Udah lebih dari ${BATAS_JAM} jam tanpa internet. Sambungin dulu biar catatannya aman.`);
  if (isi.cara_bayar !== 'tunai' || isi.bayar?.some((b) => b.cara !== 'tunai' && Number(b.jumlah))) return galat('Tanpa internet cuma bisa terima tunai dulu, ya.');
  const [sesi, shift] = [await layananContoh.sesi(), await layananContoh.shift(cabang)];
  if (!sesi.ok) return sesi;
  if (!shift.ok) return shift;
  if (!shift.data || shift.data.ditutup) return galat('Kasirnya belum dibuka. Buka kasir butuh internet.');
  const h = await layananContoh.hitungKeranjang(cabang, isi);
  if (!h.ok) return h;
  if (h.data.perlu_izin) return galat('Harga khusus ini butuh persetujuan, jadi harus ada internet.');
  if (Number(isi.diterima) < Number(h.data.total)) return galat('Uangnya belum cukup.', 'uang_kurang');
  if (isi.tagih !== undefined && isi.tagih !== h.data.total) return galat('Harganya barusan berubah. Tutup dulu, terus cek lagi keranjangnya.', 'harga_berubah');
  const { data } = sesi;
  const baris = h.data.baris;
  /* Server belum bisa ditanya, jadi stoknya dicocokkan sama yang tersimpan di HP dikurangi nota yang masih antre. */
  const stok = await barangAntre(cabang, '');
  if (!stok.ok) return stok;
  const kurang = stokKurang(stok.data.isi, baris);
  if (kurang) return galat(kurang, 'stok_kurang');
  const ringkas = ringkasBaris(baris);
  const [waktu, oleh] = [new Date().toISOString(), data.pengguna.nama];
  const nota: AntreNota = { id, bisnis: data.bisnis[0]!.id, cabang, peran: data.penugasan[0]!.peran, oleh, waktu, isi: { ...isi, id_kirim: id, tagih: h.data.total, putus: { waktu, oleh } }, ringkas, baris, total: h.data.total, status: 'antre' };
  if (!antrean.ubah((a) => ({ ...a, isi: [...a.isi, nota] }))) return galat('Memori HP penuh, jadi notanya belum kesimpen. Jangan serahin barangnya dulu.');
  return { ok: true, data: { ...keTransaksi(nota), kembalian: String(Number(isi.diterima) - Number(nota.total)) } };
}
/** Nota di antrean ditampilkan seperti nota biasa, tapi belum punya nomor. */
export const keTransaksi = (n: AntreNota): Transaksi => ({ id: n.id, nomor: 'Belum terkirim', waktu: n.waktu, oleh: n.oleh, ringkas: n.ringkas, total: n.total, cara_bayar: 'tunai', jenis: 'jual', baris: n.baris, rincian: n.isi.rincian ?? {}, pelanggan: null, kerjaan_id: null, asal: null, catatan: null, status: 'selesai' });

/** Yang keluar dari stok per barang, dalam seperseribu satuan dasar. Paket dihitung dari isinya. */
function pakaiStok(semua: Barang[], baris: BarisNota[]): Map<string, number> {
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
/** Stok di layar ikut dikurangi yang masih di antrean, supaya tidak kejual dua kali. */
async function barangAntre(cabang: string, cari: string, lanjut?: string): ReturnType<Layanan['barang']> {
  const h = await layananContoh.barang(cabang, cari, lanjut);
  const antre = antrean.baca().isi.filter((x) => x.cabang === cabang);
  if (!h.ok || !antre.length) return h;
  const semua = cari ? await layananContoh.barang(cabang, '') : h;
  if (!semua.ok) return semua;
  const keluar = pakaiStok(semua.data.isi, antre.flatMap((x) => x.baris));
  return { ok: true, data: { ...h.data, isi: h.data.isi.map((b): Barang => (b.stok !== null && keluar.has(b.id) ? { ...b, stok: dariRibu(keRibu(b.stok) - keluar.get(b.id)!) } : b)) } };
}
/** Satu-satunya pintu data aplikasi. Saat server siap, `layananContoh` diganti layanan server. */
export const layanan = new Proxy(layananContoh, {
  get(asal, nama: keyof Layanan) {
    if (nama === 'barang') return barangAntre;
    if (nama === 'keluar' || nama === 'tutupShift') {
      const punya = antrean.baca().isi.length;
      if (punya) return async () => galat(`Masih ada ${punya} nota yang belum terkirim. Kirim dulu biar nggak hilang.`, 'masih_antre');
    }
    if (!antrean.baca().putus || BOLEH.has(nama)) return asal[nama];
    return nama === 'jual' ? jualPutus : async () => galat(BUTUH);
  },
}) as Layanan;

const tandai = (id: string, status: AntreNota['status'], pesan?: string, kode?: string) => antrean.ubah((a) => ({ ...a, isi: a.isi.map((x) => (x.id === id ? { ...x, status, pesan, kode } : x)) }));
const selesai = (id: string) => antrean.ubah((a) => ({ ...a, isi: a.isi.filter((x) => x.id !== id) }));
let mengirim = false;
/** Mengirim nota milik petugas yang sedang masuk, satu per satu dan urut waktunya. */
export async function kirimAntrean(): Promise<{ terkirim: number; periksa: number }> {
  if (mengirim || antrean.baca().putus) return { terkirim: 0, periksa: 0 };
  mengirim = true;
  const jumlah = { terkirim: 0, periksa: 0 };
  try {
    const sesi = await layananContoh.sesi();
    if (!sesi.ok) return jumlah;
    const { bisnis, penugasan } = sesi.data;
    for (const n of antrean.baca().isi.filter((x) => x.bisnis === bisnis[0]!.id && x.peran === penugasan[0]!.peran)) {
      if (antrean.baca().putus) break;
      tandai(n.id, 'kirim');
      const h = await layananContoh.jual(n.cabang, n.isi).catch(() => null);
      /* Nggak ada jawaban bukan berarti ditolak. Balik ke antrean, nanti dikirim lagi pakai kunci yang sama. */
      if (!h) { tandai(n.id, 'antre'); break; }
      if (h.ok) { selesai(n.id); jumlah.terkirim++; }
      else { tandai(n.id, 'periksa', h.galat.pesan, h.galat.kode); jumlah.periksa++; }
    }
  } finally { mengirim = false; }
  return jumlah;
}
/**
 * Uangnya sudah diterima, jadi notanya harus masuk sebesar yang ditagih walau harganya sudah ganti.
 * Cuma yang boleh ganti harga yang bisa, dan yang tercatat sebagai penjual tetap yang jualan.
 */
export async function beresinNota(n: AntreNota): Promise<Hasil<unknown>> {
  if (mengirim) return galat('Masih ada nota yang lagi dikirim. Tunggu sebentar, ya.');
  mengirim = true;
  try {
    const isi = n.isi.isi.map((x, i) => ({ ...x, harga: n.baris[i]!.harga, alasan: x.alasan || 'Harga waktu dijual tanpa internet' }));
    const h = await layananContoh.jual(n.cabang, { ...n.isi, isi });
    if (h.ok) selesai(n.id); else tandai(n.id, 'periksa', h.galat.pesan, h.galat.kode);
    return h;
  } catch { return galat('Koneksinya putus. Coba lagi, notanya nggak bakal dobel.'); } finally { mengirim = false; }
}
export function aturPutus(putus: boolean) { antrean.ubah((a) => ({ ...a, putus, sejak: putus ? new Date().toISOString() : null })); }

/** Pengaturan perangkat ini saja. Printer dan pindai kamera masih simulasi. */
/** Kunci otomatis mati dari awal supaya kasir yang ditinggal sebentar tetap bisa langsung melayani. */
export const perangkat = buatSimpanan<{ printer: '58' | '80' | null; kunciSetelah: number }>('perangkat', { printer: null, kunciSetelah: 0 });
export { contoh };
