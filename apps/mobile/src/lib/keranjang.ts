import { hitungTambahan, jumlahTambahan } from '@bantu/data/biaya-nota';
import { type CaraHarga, diubahHarganya, hargaBerlaku, hitungNota, jumlahSenilai, nilaiAwal } from '@bantu/data/harga';
import { dariRibu, idBaru, keRibu, modalIsi } from '@bantu/data/hitung';
import { PESANAN_APP } from '@bantu/data/khas';
import type { AturanNota as AturanBiaya, Barang, BarisNota, KirimJual, Potongan, Tahanan, Tambahan } from '@bantu/data/tipe';
import { desimal } from './format';
import { buatSimpanan } from './simpan';

/* Hitungannya sama dengan apps/dashboard/komponen/keranjang.tsx, dan saat dibayar tetap dihitung ulang oleh layanan. */
export type BarisKeranjang = { barang: Barang; satuan: string; jumlah: string; /** Pesan buat dapur, misalnya "nggak pedas". */ catatan?: string; diskon?: Potongan | null; harga?: string; alasan?: string; senilai?: string };
export type AturanNota = { diskon: Potongan | null; pelanggan: string; asal: string; sales: string; /** Nomor dari aplikasi pesan antar. */ app?: string; /** Nomor meja atau "Bungkus". Teks kosong berarti sengaja tanpa meja. */ meja?: string; /** Angka polos. */ ongkir?: string };
export const NOTA_POLOS: AturanNota = { diskon: null, pelanggan: '', asal: '', sales: '' };
export type HitunganKeranjang = { baris: BarisNota[]; awal: number; /** Harga barangnya aja. */ total: number; /** Layanan, ongkir, dan pajak. Pembulatan baru dihitung waktu milih cara bayar. */ tambahan: Tambahan[]; tagihan: number; salah: string | null };

export const rapikanPotongan = (p: Potongan | null | undefined): Potongan | null => (p && Number(desimal(p.nilai)) > 0 ? { jenis: p.jenis, nilai: desimal(p.nilai) } : null);
export const satuanBaris = (b: Pick<BarisKeranjang, 'barang' | 'satuan'>) => b.barang.satuan.find((s) => s.id === b.satuan)!;
export const jumlahSah = (n: string) => /^\d{1,6}([.,]\d{1,3})?$/.test(n) && keRibu(desimal(n)) > 0;
/** Satuan yang boleh dipecah. Sisanya, misalnya dus dan bungkus, cuma boleh utuh. */
export const TAKARAN = /^(kg|kilo|gram|gr|g|ons|liter|ltr|l|ml|meter|m)$/i;
export const bolehPecah = (satuan: string) => TAKARAN.test(satuan);
const pecahSalah = (b: BarisKeranjang) => !b.senilai && jumlahSah(b.jumlah) && !bolehPecah(satuanBaris(b).nama) && keRibu(desimal(b.jumlah)) % 1000 !== 0;
const barisSah = (b: BarisKeranjang) => !!Number(b.senilai) || (jumlahSah(b.jumlah) && !pecahSalah(b));
export const tambahSatu = (n: string, beda: number) => dariRibu(Math.max(keRibu(jumlahSah(n) ? desimal(n) : '0') + beda * 1000, 0)).replace('.', ',');
export const kirimBaris = (isi: BarisKeranjang[]) => isi.map((b) => ({ barang_id: b.barang.id, satuan_id: b.satuan, jumlah: b.senilai ? '0' : desimal(b.jumlah), ...(b.catatan?.trim() && { catatan: b.catatan }), diskon: rapikanPotongan(b.diskon), harga: b.harga || null, alasan: b.alasan, senilai: b.senilai || null }));
export const kirimNota = (isi: BarisKeranjang[], a: AturanNota): Pick<KirimJual, 'isi' | 'diskon' | 'pelanggan_id' | 'asal_harga' | 'ongkir'> => ({ isi: kirimBaris(isi), diskon: rapikanPotongan(a.diskon), pelanggan_id: a.pelanggan || null, asal_harga: a.asal || null, ...(Number(a.ongkir) > 0 && { ongkir: a.ongkir }) });
export const rincianNota = (a: AturanNota): Record<string, string> => ({ ...(a.app?.trim() && { [PESANAN_APP]: a.app.trim() }), ...(a.meja && { meja: a.meja }) });

export function hitungKeranjang(isi: BarisKeranjang[], a: AturanNota, cara: { bertingkat: boolean; kelompok?: string | null; ramai?: CaraHarga['ramai']; biaya?: AturanBiaya }): HitunganKeranjang {
  const baris = isi.map((b): BarisNota => {
    const s = satuanBaris(b);
    const toko = hargaBerlaku(b.barang, s, b.senilai || !jumlahSah(b.jumlah) ? '0' : desimal(b.jumlah), { ...cara, asal: a.asal || null });
    const harga = b.harga && b.harga !== '0' ? b.harga : toko.harga;
    const jumlah = b.senilai ? jumlahSenilai(harga, b.senilai) : jumlahSah(b.jumlah) ? desimal(b.jumlah) : '0';
    const minimal = !b.senilai && b.barang.minimum && s.faktor === '1' && jumlah !== '0' && keRibu(jumlah) < keRibu(b.barang.minimum) ? b.barang.minimum : null;
    const modal = b.barang.modal && b.barang.modal !== '0' ? String(modalIsi(b.barang.modal, s.faktor)) : null;
    const diskon = rapikanPotongan(b.diskon);
    return { barang_id: b.barang.id, nama: b.barang.nama, jumlah, satuan: s.nama, faktor: s.faktor, harga, total: '0', kembali: '0', modal, ...(toko.jenis !== 'jual' && { jenis_harga: toko.jenis }), ...(harga !== toko.harga && { harga_awal: toko.harga }), ...(b.senilai && { senilai: b.senilai }), ...((minimal ?? (harga === toko.harga && toko.ditagih)) && { ditagih: minimal ?? toko.ditagih }), ...(diskon && { diskon }) };
  });
  const awal = baris.reduce((t, b) => t + nilaiAwal(b), 0);
  const h = hitungNota(baris, rapikanPotongan(a.diskon));
  const tambahan = cara.biaya ? hitungTambahan('salah' in h ? awal : h.total, cara.biaya, Number(a.ongkir || 0)) : [];
  if ('salah' in h) return { baris: baris.map((b) => ({ ...b, total: String(nilaiAwal(b)) })), awal, total: awal, tambahan, tagihan: awal + jumlahTambahan(tambahan), salah: 'Diskonnya kelewat besar.' };
  const pecah = isi.find(pecahSalah);
  const salah = pecah ? `${pecah.barang.nama} dijual per ${satuanBaris(pecah).nama}, jadi nggak bisa setengah-setengah.` : !isi.every(barisSah) ? 'Ada jumlah yang belum benar.' : isi.some((b, i) => diubahHarganya(h.baris[i]!) && !b.alasan?.trim()) ? 'Tulis alasan harganya beda.' : null;
  return { baris: h.baris, awal, total: h.total, tambahan, tagihan: h.total + jumlahTambahan(tambahan), salah };
}

/* Keranjang yang belum dibayar ikut tersimpan, dipisah per usaha, cabang, dan petugas. Yang disimpan cuma pilihannya, harganya selalu dari katalog terbaru. */
type BarisDraf = Omit<BarisKeranjang, 'barang'> & { barang: string };
export type Draf = { isi: BarisDraf[]; aturan: AturanNota; tahan: string | null; /** Nomor kirimnya menempel ke keranjang, jadi menutup lalu membuka panel bayar nggak bikin nomor baru. */ id?: string };
const KOSONG: Draf = { isi: [], aturan: NOTA_POLOS, tahan: null };
const simpanan = buatSimpanan<Record<string, Draf>>('draf', {});
export function useDraf(kunci: string, barang: Barang[]) {
  const d = simpanan.usePakai()[kunci] ?? KOSONG;
  const ubah = (f: (d: Draf) => Draf) => simpanan.ubah((s) => ({ ...s, [kunci]: f(s[kunci] ?? KOSONG) }));
  const isi = d.isi.flatMap((x): BarisKeranjang[] => { const b = barang.find((y) => y.id === x.barang && !y.arsip); return b?.satuan.some((s) => s.id === x.satuan) ? [{ ...x, barang: b }] : []; });
  const keDraf = (b: BarisKeranjang): BarisDraf => ({ ...b, barang: b.barang.id });
  return {
    isi, aturan: d.aturan, tahan: d.tahan,
    aturIsi: (f: (lama: BarisKeranjang[]) => BarisKeranjang[]) => ubah((s) => ({ ...s, isi: f(isi).map(keDraf) })),
    aturAturan: (aturan: AturanNota) => ubah((s) => ({ ...s, aturan })),
    ganti: (baru: BarisKeranjang[], aturan: AturanNota, tahan: string | null) => ubah((s) => ({ isi: baru.map(keDraf), aturan, tahan, id: s.id })),
    nomor: d.id,
    /** Dibuat sekali waktu pertama mau bayar, dan baru ganti sesudah keranjangnya kosong. */
    siapkanNomor: () => { const id = simpanan.baca()[kunci]?.id ?? idBaru(); ubah((s) => ({ ...s, id })); return id; },
    kosongkan: () => ubah(() => KOSONG),
  };
}
/** Barang yang sudah tidak dijual dilewati. `hilang` supaya pemanggilnya bisa mengabari. */
export function bukaTahanan(t: Tahanan, barang: Barang[]): { isi: BarisKeranjang[]; aturan: AturanNota; hilang: boolean } {
  const isi = t.isi.flatMap((x): BarisKeranjang[] => { const b = barang.find((y) => y.id === x.barang_id && !y.arsip); return b?.satuan.some((s) => s.id === x.satuan_id) ? [{ barang: b, satuan: x.satuan_id, jumlah: x.senilai ? '1' : x.jumlah.replace('.', ','), catatan: x.catatan, diskon: x.diskon, harga: x.harga ?? undefined, alasan: x.alasan, senilai: x.senilai ?? undefined }] : []; });
  return { isi, aturan: { diskon: t.diskon, pelanggan: t.pelanggan_id ?? '', asal: t.asal_harga ?? '', sales: '', app: t.rincian[PESANAN_APP], meja: t.rincian.meja, ongkir: t.ongkir }, hilang: isi.length < t.isi.length };
}
