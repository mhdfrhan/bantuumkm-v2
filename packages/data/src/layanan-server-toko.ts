/**
 * Bagian toko dari layanan server: barang, stok, belanja, kasir, kas, pengeluaran, dan pelanggan.
 * Isinya cuma penerjemah. Harga, stok, dan izin selalu diputuskan server, dan angka uang nggak pernah dihitung di sini.
 */
import { statusBayar } from './hitung';
import { GAYA, keHias } from './layanan-server-bayar';
import type { components } from './server.gen';
import { awalHari } from './waktu';
import type { BagianBayar, Barang, Belanja, Bisnis, CaraBayar, Halaman, Hasil, Kerjaan, KirimBarang, Layanan, Pelanggan, Pengeluaran, PilihBarang, Pindahan, Potongan, Shift, Tahanan, Transaksi } from './tipe';

type S = components['schemas'];
export type Metode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type Pilihan = {
  isi?: unknown; /** Dipakai untuk yang membuat data baru, supaya kiriman ulang tidak jadi dua. */ sekali?: boolean; /** Nomor kirim dari layar, kalau layarnya sudah punya. */ kunci?: string;
  /** Nama isian yang di layar ini beda dari biasanya. */ isian?: Record<string, string>;
};
/** Yang dipinjamkan `layanan-server.ts`. */
export type Alat = {
  minta<T>(metode: Metode, jalur: string, pilihan?: Pilihan): Promise<Hasil<T>>;
  di(bisnis: string, sisa?: string): string;
  /** Versi terakhir yang dilihat layar. */ versi: Map<string, number>;
  bisnisDari(cabang: string): S['Business'] | undefined;
  petugas(cabang: string): Promise<Hasil<{ id: string; nama: string }[]>>;
  semuaBisnis(): Promise<Hasil<Bisnis[]>>;
  gagal(kode: string, pesan: string, isian?: Record<string, string>): Hasil<never>;
};
type Uang = Exclude<CaraBayar, 'nanti'>;

export const CARA = { cash: 'tunai', qris: 'qris', transfer: 'transfer', credit: 'nanti' } as const;
const KE_CARA = { tunai: 'cash', qris: 'qris', transfer: 'transfer', nanti: 'credit' } as const;
const JENIS = { goods: 'barang', service: 'jasa', bundle: 'paket', ingredient: 'bahan' } as const;
const KE_JENIS = { barang: 'goods', jasa: 'service', paket: 'bundle', bahan: 'ingredient' } as const;
const BIAYA = { material: 'bahan', packaging: 'kemasan', labor: 'upah', vendor: 'pihak_lain', other: 'lain' } as const;
const KE_BIAYA = { bahan: 'material', kemasan: 'packaging', upah: 'labor', pihak_lain: 'vendor', lain: 'other' } as const;
const HARGA = { normal: 'jual', wholesale: 'grosir', group: 'kelompok', channel: 'aplikasi', promo: 'promo', peak: 'ramai' } as const;
const NOTA = { sale: 'jual', return: 'retur', debt_payment: 'pelunasan', deposit: 'titipan', order_payment: 'jual', order_refund: 'retur' } as const;
export const IZIN = { pending: 'menunggu', approved: 'disetujui', rejected: 'ditolak' } as const;
const BELANJA = { ordered: 'dipesan', partial: 'sebagian', received: 'diterima', cancelled: 'dibatalkan' } as const;
const PINDAH = { sent: 'jalan', received: 'sampai', cancelled: 'dibatalkan' } as const;
const BAGI = { shop: 'usaha', sales: 'sales', split: 'bagi' } as const;
const KE_BAGI = { usaha: 'shop', sales: 'sales', bagi: 'split' } as const;

export const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data });
const keWa = (n: string) => n.replace(/^\+62/, '0');
export const isi = (t: string | null | undefined) => t || undefined;
export const uang = (c: CaraBayar | undefined) => KE_CARA[(c ?? 'tunai') as Uang];
export const kosong = (h: Hasil<unknown>): Hasil<null> => (h.ok ? ok(null) : h);
export const ubah = <A, B>(h: Hasil<A>, f: (a: A) => B): Hasil<B> => (h.ok ? ok(f(h.data)) : h);
const halaman = <T,>(x: T[]): Halaman<T> => ({ isi: x, berikutnya: null });

export const kePotongan = (d: S['Discount']): Potongan => ({ jenis: d.kind === 'percent' ? 'persen' : 'rupiah', nilai: d.value });
export const dariPotongan = (p: Potongan | null | undefined): S['Discount'] | undefined => (p ? { kind: p.jenis === 'persen' ? 'percent' : 'amount', value: p.nilai } : undefined);
/** Aturan harga di tingkat usaha. Ikut dipasang waktu data usahanya dibaca. */
export const keAturan = (b: S['Business']): Pick<Bisnis, 'kelompok_harga' | 'sales' | 'wadah'> => ({
  kelompok_harga: b.price_groups.map((g) => ({ id: g.id, nama: g.name, asal: g.is_channel })), sales: { cara: BAGI[b.sales.mode], persen: b.sales.pct }, wadah: b.containers.map((w) => ({ nama: w.name, jaminan: w.deposit })),
});

function keBarang(p: S['Product']): Barang {
  const r = p.recipe;
  return {
    id: p.id, jenis: JENIS[p.kind], nama: p.name, kelompok: p.category ?? null, satuan_dasar: p.base_unit, satuan: p.units.map((u) => ({ id: u.id, nama: u.name, faktor: u.factor, harga: u.price, kode: u.barcode ?? null })),
    stok: p.stock ?? null, batas_menipis: p.low_stock ?? null, grosir: p.wholesale.map((g) => ({ min: g.min, harga: g.price })), kedaluwarsa: p.expires_on ?? null, resep: p.ingredients.map((x) => ({ barang_id: x.product_id, jumlah: x.quantity })), arsip: false, minimum: p.min_quantity ?? null,
    ...(p.batches.length > 0 && { batch: p.batches.map((x) => ({ id: x.id, kode: x.code, kedaluwarsa: x.expires_on ?? null, jumlah: x.quantity })) }),
    promo: p.promo ? { harga: p.promo.price, mulai: p.promo.from, selesai: p.promo.until } : null, harga_kelompok: Object.fromEntries(p.group_prices.map((g) => [g.group_id, g.price])), isi_paket: p.contents.map((x) => ({ barang_id: x.product_id, jumlah: x.quantity })),
    ...(r?.costing ? { hpp: { biaya: r.costing.items.map((x) => ({ jenis: BIAYA[x.kind], nama: x.name, jumlah: x.quantity, satuan: x.unit, biaya: x.cost })), susut: r.waste, hasil: r.yield, versi: r.costing.version, patokan: r.costing.benchmark ?? null } } : r && { bikin: { hasil: r.yield, susut: r.waste } }),
    ...(p.cost !== undefined && { modal: p.cost }),
  };
}
const isiBagian = (x: { barang_id: string; jumlah: string }[]): S['PartInput'][] => x.map((r) => ({ product_id: r.barang_id, quantity: r.jumlah }));
/** Server mengosongkan yang tidak dikirim, jadi yang tidak diubah layar diisi dari isi lamanya. */
function dariBarang(k: Omit<KirimBarang, 'stok' | 'varian'>, lama?: S['Product']): S['ProductInput'] {
  const kode = (baru: string | null | undefined, cocok: (u: S['ProductUnit']) => boolean) => (baru === undefined ? lama?.units.find(cocok)?.barcode : isi(baru));
  return {
    kind: KE_JENIS[k.jenis], name: k.nama, base_unit: k.satuan_dasar, price: k.harga, category: isi(k.kelompok), low_stock: isi(k.batas_menipis), min_quantity: isi(k.minimum), barcode: kode(k.kode, (u) => u.factor === '1'),
    other_units: k.satuan_lain?.map((s) => ({ name: s.nama, factor: s.faktor, price: s.harga, barcode: kode(s.kode, (u) => u.factor !== '1' && u.name === s.nama.trim()) })), wholesale: k.grosir?.map((g) => ({ min: g.min, price: g.harga })),
    promo: k.promo === undefined ? lama?.promo : k.promo ? { price: k.promo.harga, from: k.promo.mulai, until: k.promo.selesai } : undefined, group_prices: k.harga_kelompok ? Object.entries(k.harga_kelompok).map(([group_id, price]) => ({ group_id, price })) : lama?.group_prices,
    expires_on: k.kedaluwarsa === undefined ? lama?.expires_on : isi(k.kedaluwarsa), ingredients: isiBagian(k.resep ?? []), contents: k.isi_paket ? isiBagian(k.isi_paket) : lama?.contents,
    ...(k.modal !== undefined && { cost: k.modal || '0' }),
    ...(k.hpp ? { recipe: { yield: k.hpp.hasil, waste: k.hpp.susut, items: k.hpp.biaya.map((x) => ({ kind: KE_BIAYA[x.jenis], name: x.nama, quantity: x.jumlah, unit: x.satuan, cost: x.biaya })) } } : k.hpp === null && !!lama?.recipe && { remove_recipe: true }),
  };
}

export const keBaris = (x: S['SaleLine']): Transaksi['baris'][number] => ({
  barang_id: x.product_id, nama: x.name, jumlah: x.quantity, satuan: x.unit, faktor: x.factor, harga: x.price, total: x.total, kembali: x.returned, jenis_harga: HARGA[x.price_kind],
  ...(x.list_price !== undefined && { harga_awal: x.list_price }), ...(x.discount && { diskon: kePotongan(x.discount) }), ...(x.note_discount !== '0' && { potong_nota: x.note_discount }), ...(x.amount !== undefined && { senilai: x.amount }),
  ...(x.billed_quantity !== undefined && { ditagih: x.billed_quantity }), ...(x.reason && { alasan: x.reason }), ...(x.note && { catatan: x.note }),
});
const keNota = (t: S['Sale']): Transaksi => ({
  id: t.id, nomor: t.number, waktu: t.at, oleh: t.actor, ringkas: t.summary, total: t.total, cara_bayar: CARA[t.method], jenis: NOTA[t.kind], baris: t.lines.map(keBaris), rincian: t.details, pelanggan: t.customer ?? null, pelanggan_id: t.customer_id ?? null, kerjaan_id: t.order_id ?? null, asal: t.origin ?? null,
  catatan: t.note ?? null, status: t.refunded ? 'dikembalikan' : 'selesai', utang: t.debt, diskon: t.discount ? kePotongan(t.discount) : null, penyetuju: t.approver ?? null, kelompok: t.group_id ?? null,
  ...(t.payments.length > 1 && { bayar: t.payments.map((b): BagianBayar => ({ cara: CARA[b.method], jumlah: b.amount })) }), ...(t.salesperson && { sales: { nama: t.salesperson.name, selisih: t.salesperson.difference, hak: t.salesperson.share } }),
});
type IsiKeranjang = { isi: PilihBarang[]; diskon?: Potongan | null; pelanggan_id?: string | null; asal_harga?: string | null };
export const dariKeranjang = (k: IsiKeranjang): S['Cart'] => ({
  lines: k.isi.map((x) => ({ product_id: x.barang_id, unit_id: x.satuan_id, quantity: x.jumlah, amount: isi(x.senilai), price: x.harga ?? undefined, reason: isi(x.alasan), discount: dariPotongan(x.diskon), note: isi(x.catatan) })),
  discount: dariPotongan(k.diskon), customer_id: isi(k.pelanggan_id), channel_id: isi(k.asal_harga),
});
const keTahanan = (t: S['HeldCart']): Tahanan => ({
  id: t.id, nama: t.name, waktu: t.at, oleh: t.actor, diskon: t.cart.discount ? kePotongan(t.cart.discount) : null, pelanggan_id: t.cart.customer_id ?? null, asal_harga: t.cart.channel_id ?? null, rincian: t.details, ringkas: t.summary, awal: t.gross, total: t.total,
  isi: t.cart.lines.map((x) => ({ barang_id: x.product_id, satuan_id: x.unit_id, jumlah: x.quantity, ...(x.amount !== undefined && { senilai: x.amount }), ...(x.price !== undefined && { harga: x.price }), ...(x.reason && { alasan: x.reason }), ...(x.discount && { diskon: kePotongan(x.discount) }), ...(x.note && { catatan: x.note }) })),
  izin: t.approval ? { status: IZIN[t.approval.status], alasan: t.approval.reason, penyetuju: t.approval.approver ?? null, catatan: t.approval.note ?? null } : null,
});

const keBelanja = (b: S['Purchase']): Belanja => ({
  id: b.id, waktu: b.at, dari: b.supplier, pemasok_id: b.supplier_id, ringkas: b.summary, total: b.total, status: BELANJA[b.status], jatuh_tempo: b.due_on ?? null,
  baris: b.lines.map((x) => ({ barang_id: x.product_id, nama: x.name, satuan: x.unit, jumlah: x.quantity, total: x.total, datang: x.received, balik: x.returned })),
  bayar: b.payments.map((x) => ({ waktu: x.at, jumlah: x.amount, cara: CARA[x.method], oleh: x.actor })), retur: b.returns.map((x) => ({ waktu: x.at, alasan: x.reason, nilai: x.value, ringkas: x.summary })),
});
const kePindahan = (p: S['Transfer']): Pindahan => ({
  id: p.id, nomor: p.number, waktu: p.at, oleh: p.actor, dari: p.from_outlet_id, ke: p.to_outlet_id, nama_dari: p.from_name, nama_ke: p.to_name, status: PINDAH[p.status], catatan: p.note, selisih: p.difference ?? null,
  baris: p.lines.map((x) => ({ barang_id: x.product_id, nama: x.name, satuan: x.unit, jumlah: x.quantity, diterima: x.received ?? null })),
});
const keShift = (s: S['Shift']): Shift => ({
  id: s.id, dibuka: s.opened_at, oleh: s.actor, modal_awal: s.opening_cash, tunai_masuk: s.cash_in, tunai_keluar: s.cash_out, seharusnya: s.expected, ditutup: s.closed ? { waktu: s.closed.at, dihitung: s.closed.counted, alasan: s.closed.reason ?? null } : null,
  laci: s.moves.map((x) => ({ id: x.id, waktu: x.at, jenis: x.kind === 'top_up' ? 'setor' : 'ambil', jumlah: x.amount, alasan: x.reason, oleh: x.actor })),
});
const keKeluar = (p: S['Expense']): Pengeluaran => ({ id: p.id, waktu: p.at, untuk: p.description, kelompok: p.category, jumlah: p.amount, oleh: p.actor, cara: CARA[p.method], rutin_id: p.recurring_id ?? null, kerjaan_id: p.order_id ?? null, dibatalkan: p.cancel_reason ?? null });
const kePelanggan = (p: S['Customer']): Pelanggan => ({
  id: p.id, nama: p.name, nomor_wa: p.phone ? keWa(p.phone) : null, terakhir: p.last_seen_at, belum_bayar: p.debt, batas: p.credit_limit ?? null, kelompok: p.price_group_id ?? null, alamat: p.address ?? '', catatan: p.note, sisa_pesanan: p.order_debt ?? '0', wadah: p.containers.map((w) => ({ nama: w.name, sisa: w.held, jaminan: Number(w.deposit) })),
});

/** Riwayat pelanggan cuma membawa ringkasnya. */
const keRiwayat = (o: S['CustomerOrder']): Kerjaan => ({
  id: o.id, cabang_id: o.outlet_id, modul: o.module, nomor: o.number, judul: o.title, pelanggan: null, tahap: o.stage, mulai: null, tenggat: o.ends_at ?? null, petugas: null, barang: [], rincian: {}, total: o.total, dibayar: o.paid, status_bayar: statusBayar(Number(o.paid), Number(o.total)),
  stok_keluar: false, stok_masuk: false, dibuat: o.created_at, dibatalkan: o.cancelled ? { waktu: o.created_at, oleh: '', alasan: '' } : null,
});

/** Catatan yang makin panjang cukup diambil yang terbaru, asal hari ini selalu lengkap karena layar menjumlahkannya. */
const [CUKUP, PALING_BANYAK, PALING_HALAMAN] = [300, 5000, 400];

/** Yang dipakai bareng oleh toko dan papan kerja. */
export function alatCabang({ minta, di, bisnisDari, semuaBisnis, gagal }: Alat) {
  const HILANG = () => gagal('tidak_ada', 'Datanya udah nggak ada. Muat ulang dulu, ya.');
  /** Jalur di satu cabang. Kalau cabangnya nggak dikenal, servernya yang menolak. */
  const cab = (cabang: string, sisa: string) => di(bisnisDari(cabang)?.id ?? '-', `/outlets/${encodeURIComponent(cabang)}${sisa}`);
  async function ambil<T, U>(jalur: string, f: (x: T) => U, cukup?: (x: T) => string): Promise<Hasil<Halaman<U>>> {
    const semua: T[] = [];
    let lanjut: string | undefined;
    for (let n = 0; n < PALING_HALAMAN; n += 1) {
      const h = await minta<{ items: T[]; next?: string }>('GET', lanjut ? `${jalur}${jalur.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(lanjut)}` : jalur);
      if (!h.ok) return h;
      semua.push(...h.data.items);
      lanjut = h.data.next;
      const akhir = semua.at(-1);
      if (!lanjut || (cukup && akhir && semua.length >= CUKUP && (+new Date(cukup(akhir)) < awalHari() || semua.length >= PALING_BANYAK))) break;
    }
    return ok(halaman(semua.map(f)));
  }
  async function bisnisBaru(bisnis: string, h: Hasil<unknown>): Promise<Hasil<Bisnis>> {
    if (!h.ok) return h;
    const s = await semuaBisnis();
    if (!s.ok) return s;
    const b = s.data.find((x) => x.id === bisnis);
    return b ? ok(b) : HILANG();
  }
  return { cab, ambil, bisnisBaru, HILANG };
}

export function buatToko(alat: Alat): Partial<Layanan> {
  const { minta, di, versi, bisnisDari, petugas, semuaBisnis, gagal } = alat;
  const barangLama = new Map<string, S['Product']>();
  const { cab, ambil, bisnisBaru, HILANG } = alatCabang(alat);
  const pakai = <T extends { id: string; version: number }>(x: T): T => { versi.set(x.id, x.version); return x; };
  const lihat = (p: S['Product']): Barang => { barangLama.set(p.id, pakai(p)); return keBarang(p); };
  const pelanggan = (p: S['Customer']) => kePelanggan(pakai(p));

  const waktu = (x: { at: string }) => x.at;
  const semuaBarang = (cabang: string, cari = '') => ambil<S['Product'], Barang>(cab(cabang, `/products${cari.trim() ? `?search=${encodeURIComponent(cari.trim())}` : ''}`), lihat);
  async function lama(cabang: string, id: string): Promise<S['Product'] | null> {
    if (!barangLama.has(id)) await semuaBarang(cabang);
    return barangLama.get(id) ?? null;
  }
  const belanja = async (metode: Metode, cabang: string, sisa: string, kirim?: unknown, isian?: Record<string, string>) => ubah(await minta<S['Purchase']>(metode, cab(cabang, `/purchases${sisa}`), { isi: kirim, sekali: true, isian }), keBelanja);

  return {
    /* Barang */
    barang: (cabang, cari) => semuaBarang(cabang, cari),
    async tambahBarang(cabang, { stok, varian, ...k }) {
      const kirim: S['AddProductRequest'] = { product: dariBarang(k), stock: stok ?? undefined, variants: varian };
      return ubah(await minta<S['Product']>('POST', cab(cabang, '/products'), { isi: kirim, sekali: true }), lihat);
    },
    async ubahBarang(cabang, id, k) {
      const p = await lama(cabang, id);
      return p ? ubah(await minta<S['Product']>('PUT', cab(cabang, `/products/${id}`), { isi: { product: dariBarang(k, p), expected_version: p.version } satisfies S['UpdateProductRequest'] }), lihat) : HILANG();
    },
    async hapusBarang(cabang, id) { const h = await minta('DELETE', cab(cabang, `/products/${id}`)); if (h.ok) barangLama.delete(id); return ubah(h, () => ({ diarsipkan: false })); },
    async pulihkanBarang(cabang, id) {
      const h = await minta('POST', di(bisnisDari(cabang)?.id ?? '-', `/trash/product/${id}/restore`));
      if (!h.ok) return h;
      const p = await lama(cabang, id);
      return p ? ok(keBarang(p)) : HILANG();
    },
    async imporBarang(cabang, daftar) {
      const kirim: S['ImportRequest'] = { items: daftar.map(({ stok, varian: _, ...k }) => ({ product: dariBarang(k), stock: stok ?? undefined })) };
      return ubah(await minta<S['ImportResult']>('POST', cab(cabang, '/products/import'), { isi: kirim, sekali: true }), (h) => ({ masuk: h.added, ditolak: h.rejected.map((x) => ({ nama: x.name, sebab: x.reason })) }));
    },
    async aturHarga(bisnis, { kelompok, sales }) {
      const ada = new Set((await semuaBisnis().then((h) => (h.ok ? h.data.find((b) => b.id === bisnis)?.kelompok_harga : [])))?.map((k) => k.id));
      const kirim: S['PricingRequest'] = { groups: kelompok.map((k) => ({ id: ada.has(k.id) ? k.id : undefined, name: k.nama, is_channel: k.asal })), sales: { mode: KE_BAGI[sales.cara], pct: sales.persen }, expected_version: versi.get(bisnis) ?? 1 };
      return bisnisBaru(bisnis, await minta('PUT', di(bisnis, '/pricing'), { isi: kirim }));
    },

    /* Stok */
    async ubahStok(cabang, id, stok, alasan) {
      const p = await lama(cabang, id);
      return p ? ubah(await minta<S['Product']>('PUT', cab(cabang, `/products/${id}/stock`), { isi: { quantity: stok, expected_quantity: p.stock ?? '0', reason: alasan } satisfies S['SetStockRequest'], isian: { quantity: 'stok', expected_quantity: 'stok' } }), lihat) : HILANG();
    },
    riwayatStok: (cabang, id) => ambil(cab(cabang, `/stock-movements${id ? `?product_id=${id}` : ''}`), (x: S['Movement']) => ({ id: x.id, waktu: x.at, barang_id: x.product_id, nama: x.name, satuan: x.unit, jumlah: x.quantity, sisa: x.balance, sebab: x.reason, oleh: x.actor, rujukan: x.reference ?? null, nilai: x.value ?? null }), waktu),
    catatRusak: async (cabang, id, jumlah, alasan, batch) => ubah(await minta<S['Product']>('POST', cab(cabang, `/products/${id}/damage`), { isi: { quantity: jumlah, reason: alasan, batch_id: isi(batch) } satisfies S['DamageRequest'], sekali: true }), lihat),
    async hitungFisik(cabang, daftar) {
      return ubah(await minta<S['CountResult']>('POST', cab(cabang, '/stock-counts'), { isi: { items: daftar.map((x) => ({ product_id: x.barang_id, quantity: x.stok })) } satisfies S['CountRequest'], sekali: true, isian: { items: 'semua', quantity: 'semua' } }), (h) => ({ beda: h.changed }));
    },
    async aturBatch(cabang, id, daftar, alasan) {
      const p = await lama(cabang, id);
      const kirim: S['SetBatchesRequest'] = { batches: daftar.map((x) => ({ id: isi(x.id), code: x.kode, expires_on: isi(x.kedaluwarsa), quantity: x.jumlah })), expected_quantity: p?.stock ?? '0', reason: alasan };
      return p ? ubah(await minta<S['Product']>('PUT', cab(cabang, `/products/${id}/batches`), { isi: kirim, isian: { expected_quantity: 'batch' } }), lihat) : HILANG();
    },
    pindahan: (cabang) => ambil<S['Transfer'], Pindahan>(cab(cabang, '/transfers'), kePindahan, waktu),
    kirimStok: async (cabang, { ke, catatan, baris }) => ubah(await minta<S['Transfer']>('POST', cab(cabang, '/transfers'), { isi: { to_outlet_id: ke, note: catatan, lines: isiBagian(baris) } satisfies S['SendStockRequest'], sekali: true }), kePindahan),
    terimaStok: async (cabang, id, { diterima, alasan }) => ubah(await minta<S['Transfer']>('POST', cab(cabang, `/transfers/${id}/receive`), { isi: { received: diterima, reason: alasan } satisfies S['ReceiveStockRequest'], sekali: true }), kePindahan),
    batalkanPindahan: async (cabang, id) => ubah(await minta<S['Transfer']>('POST', cab(cabang, `/transfers/${id}/cancel`), { sekali: true }), kePindahan),

    /* Belanja */
    belanja: (cabang) => ambil<S['Purchase'], Belanja>(cab(cabang, '/purchases'), keBelanja, waktu),
    tambahBelanja: (cabang, { dari, jatuh_tempo, baris }) => belanja('POST', cabang, '', { supplier: dari, due_on: isi(jatuh_tempo), lines: baris.map((x) => ({ product_id: x.barang_id, quantity: x.jumlah, total: x.total })) } satisfies S['AddPurchaseRequest']),
    terimaBelanja: (cabang, id, jumlah, batch) => belanja('POST', cabang, `/${id}/receive`, { received: jumlah, batches: batch?.map((x) => ({ code: x.kode, expires_on: isi(x.kedaluwarsa) })) } satisfies S['ReceivePurchaseRequest'], { received: 'jumlah' }),
    bayarBelanja: (cabang, id, jumlah, cara) => belanja('POST', cabang, `/${id}/pay`, { amount: jumlah, method: uang(cara) } satisfies S['PayRequest']),
    uangBalikPemasok: (cabang, id, jumlah, cara) => belanja('POST', cabang, `/${id}/refund`, { amount: jumlah, method: uang(cara) } satisfies S['PayRequest']),
    returBelanja: (cabang, id, { jumlah, alasan }) => belanja('POST', cabang, `/${id}/return`, { quantities: jumlah, reason: alasan } satisfies S['ReturnPurchaseRequest']),
    batalkanBelanja: (cabang, id, cara) => belanja('POST', cabang, `/${id}/cancel`, { refund_method: cara && uang(cara) } satisfies S['CancelPurchaseRequest']),
    pemasok: (bisnis) => ambil(di(bisnis, '/suppliers'), (p: S['Supplier']) => { pakai(p); return { id: p.id, nama: p.name, nomor_wa: p.phone ? keWa(p.phone) : null, catatan: p.note, tagihan: p.owed }; }),
    async simpanPemasok(bisnis, id, { nama, nomor_wa, catatan }) {
      const kirim: S['SupplierInput'] = { name: nama, phone: isi(nomor_wa), note: catatan, ...(id && { expected_version: versi.get(id) ?? 1 }) };
      return ubah(await minta<S['Supplier']>(id ? 'PUT' : 'POST', di(bisnis, id ? `/suppliers/${id}` : '/suppliers'), { isi: kirim, sekali: !id }), (p) => { pakai(p); return { id: p.id, nama: p.name, nomor_wa: p.phone ? keWa(p.phone) : null, catatan: p.note }; });
    },
    hapusPemasok: async (bisnis, id) => kosong(await minta('DELETE', di(bisnis, `/suppliers/${id}`))),

    /* Kasir */
    async hitungKeranjang(cabang, k) {
      return ubah(await minta<S['Quote']>('POST', cab(cabang, '/quotes'), { isi: dariKeranjang(k) }), (h) => ({ baris: h.lines.map(keBaris), awal: h.gross, total: h.total, persen: h.discount_bp / 100, perlu_izin: h.needs_approval }));
    },
    async jual(cabang, k) {
      /* Servernya udah siap nerima (Fase 4). Pengirimannya dari HP disambungkan di Fase 8. */
      if (k.putus) return gagal('belum_siap', 'Nota yang dicatat waktu internet putus belum bisa dikirim.');
      let sales: string | undefined;
      if (k.sales) {
        const h = await petugas(cabang);
        if (!h.ok) return h;
        sales = h.data.find((x) => x.nama === k.sales)?.id;
        if (!sales) return gagal('isian_salah', 'Cek lagi isiannya.', { sales: 'Pilih dari daftar karyawan.' });
      }
      const rincian = Object.fromEntries(Object.entries(k.rincian ?? {}).filter(([, n]) => n));
      const kirim: S['SellRequest'] = {
        cart: dariKeranjang(k), flow: isi(k.alur), method: KE_CARA[k.cara_bayar], payments: k.bayar?.map((b) => ({ method: KE_CARA[b.cara], amount: b.jumlah })), received: k.diterima || '0', billed: k.tagih, held_id: isi(k.tahan_id), salesperson_id: sales, ...(Object.keys(rincian).length > 0 && { details: rincian }),
      };
      return ubah(await minta<S['SaleResult']>('POST', cab(cabang, '/sales'), { isi: kirim, sekali: true, kunci: k.id_kirim, isian: { flow: 'alur' } }), (h) => ({ ...keNota(h.sale), kembalian: h.change }));
    },
    transaksi: (cabang) => ambil<S['Sale'], Transaksi>(cab(cabang, '/sales'), keNota, waktu),
    async kembalikan(cabang, id, k) { return ubah(await minta<S['Sale']>('POST', cab(cabang, `/sales/${id}/returns`), { isi: dariRetur(k), sekali: true }), keNota); },
    ajukanRetur: async (cabang, id, k) => kosong(await minta('POST', cab(cabang, `/sales/${id}/return-requests`), { isi: dariRetur(k), sekali: true })),
    tahanan: (cabang) => ambil<S['HeldCart'], Tahanan>(cab(cabang, '/held-carts'), keTahanan),
    async tahan(cabang, k) {
      const kirim: S['HoldCartRequest'] = { name: k.nama, cart: dariKeranjang(k), ...(Object.keys(k.rincian).length > 0 && { details: k.rincian }), reason: isi(k.alasan) };
      return ubah(await minta<S['HeldCart']>('POST', cab(cabang, '/held-carts'), { isi: kirim, sekali: true }), keTahanan);
    },
    hapusTahanan: async (cabang, id) => kosong(await minta('DELETE', cab(cabang, `/held-carts/${id}`))),
    permintaan: (cabang) => ambil(cab(cabang, '/approvals'), (x: S['Approval']) => ({ id: x.id, jenis: x.kind === 'return' ? 'retur' as const : x.kind === 'offline' ? 'putus' as const : 'harga' as const, waktu: x.at, oleh: x.actor, judul: x.title, alasan: x.reason, awal: x.gross, total: x.total, persen: x.discount_bp / 100, boleh: x.can_decide })),
    putuskan: async (cabang, id, setuju, catatan) => kosong(await minta('POST', cab(cabang, `/approvals/${id}`), { isi: { approve: setuju, note: catatan } satisfies S['DecideRequest'], sekali: true })),
    async bagikanNota(cabang, jenis, id) {
      return ubah(await (jenis === 'transaksi' ? minta<S['ReceiptLink']>('PUT', cab(cabang, `/sales/${id}/link`)) : minta<S['ReceiptLink']>('POST', cab(cabang, `/orders/${id}/link`))), (h) => ({ kode: h.code }));
    },
    cabutNota: async (cabang, jenis, id) => kosong(await minta('DELETE', cab(cabang, `/${jenis === 'transaksi' ? 'sales' : 'orders'}/${id}/link`))),
    async notaPublik(kode) {
      return ubah(await minta<S['PublicReceipt']>('POST', '/v1/receipts', { isi: { code: kode.trim() } satisfies S['OpenReceiptRequest'] }), (n) => ({
        usaha: n.business, tempat: n.place, telepon: n.phone, penutup: n.footer, nomor: n.number, waktu: n.at, zona_waktu: n.timezone, judul: n.title, baris: n.lines.map((x) => ({ nama: x.name, ket: x.detail, nilai: x.value, ...(x.price && { harga: x.price }) })), potongan: n.discount, lain: n.other, hias: n.identity && keHias(n.identity), logo: n.logo && `data:image/jpeg;base64,${n.logo}`, bayar: n.payments?.map((x) => ({ cara: CARA[x.method], jumlah: x.amount })), total: n.total, dibayar: n.paid, tahap: n.progress?.map((t) => ({ nama: t.name, lewat: t.passed })) ?? [], tenggat: n.ends_at ?? null, batal: n.cancelled, ...(n.design && { gaya: GAYA[n.design] }),
      }));
    },

    /* Kas dan pengeluaran */
    shift: async (cabang) => ubah(await minta<S['ShiftState']>('GET', cab(cabang, '/shift')), (h) => (h.shift ? keShift(h.shift) : null)),
    riwayatShift: (cabang) => ambil<S['Shift'], Shift>(cab(cabang, '/shifts'), keShift, (x) => x.opened_at),
    bukaShift: async (cabang, modal) => ubah(await minta<S['Shift']>('POST', cab(cabang, '/shifts'), { isi: { opening_cash: modal } satisfies S['OpenShiftRequest'], sekali: true }), keShift),
    tutupShift: async (cabang, dihitung, alasan) => ubah(await minta<S['Shift']>('POST', cab(cabang, '/shifts/close'), { isi: { counted: dihitung, reason: isi(alasan) } satisfies S['CloseShiftRequest'], sekali: true }), keShift),
    catatLaci: async (cabang, { jenis, jumlah, alasan }) => ubah(await minta<S['Shift']>('POST', cab(cabang, '/cash-moves'), { isi: { kind: jenis === 'setor' ? 'top_up' : 'withdraw', amount: jumlah, reason: alasan } satisfies S['MoveCashRequest'], sekali: true }), keShift),
    pengeluaran: (cabang) => ambil<S['Expense'], Pengeluaran>(cab(cabang, '/expenses'), keKeluar, waktu),
    async catatPengeluaran(cabang, { untuk, kelompok, jumlah, cara, kerjaan_id, rutin_id }) {
      return ubah(await minta<S['Expense']>('POST', cab(cabang, '/expenses'), { isi: { description: untuk, category: kelompok, amount: jumlah, method: uang(cara), recurring_id: isi(rutin_id), order_id: isi(kerjaan_id) } satisfies S['AddExpenseRequest'], sekali: true }), keKeluar);
    },
    batalkanPengeluaran: async (cabang, id, alasan) => ubah(await minta<S['Expense']>('POST', cab(cabang, `/expenses/${id}/cancel`), { isi: { reason: alasan } satisfies S['ReasonRequest'], sekali: true }), keKeluar),
    biayaRutin: (cabang) => ambil(cab(cabang, '/recurring-costs'), keRutin),
    async simpanRutin(cabang, id, r) {
      const kirim: S['RecurringInput'] = { description: r.untuk, category: r.kelompok, amount: r.jumlah, every: r.tiap === 'minggu' ? 'week' : 'month', next_on: r.berikutnya, ...(id && { expected_version: versi.get(id) ?? 1 }) };
      return ubah(await minta<S['Recurring']>(id ? 'PUT' : 'POST', cab(cabang, id ? `/recurring-costs/${id}` : '/recurring-costs'), { isi: kirim, sekali: !id }), keRutin);
    },
    hapusRutin: async (cabang, id) => kosong(await minta('DELETE', cab(cabang, `/recurring-costs/${id}`))),

    /* Pelanggan */
    pelanggan: (bisnis) => ambil<S['Customer'], Pelanggan>(di(bisnis, '/customers'), pelanggan),
    tambahPelanggan: async (bisnis, k) => ubah(await minta<S['Customer']>('POST', di(bisnis, '/customers'), { isi: dariPelanggan(k), sekali: true }), pelanggan),
    ubahPelanggan: async (bisnis, id, k) => ubah(await minta<S['Customer']>('PUT', di(bisnis, `/customers/${id}`), { isi: { ...dariPelanggan(k), expected_version: versi.get(id) ?? 1 } }), pelanggan),
    hapusPelanggan: async (bisnis, id) => kosong(await minta('DELETE', di(bisnis, `/customers/${id}`))),
    bayarUtang: async (cabang, id, jumlah, cara) => ubah(await minta<S['Customer']>('POST', cab(cabang, `/customers/${id}/payments`), { isi: { amount: jumlah, method: uang(cara) } satisfies S['PayRequest'], sekali: true }), pelanggan),
    riwayatPelanggan: async (bisnis, id) => ubah(await minta<S['CustomerHistory']>('GET', di(bisnis, `/customers/${id}/history`)), (h) => ({ pelanggan: pelanggan(h.customer), kali: h.visits, total: h.total, nota: h.sales.map(keNota), kerjaan: h.orders.map(keRiwayat) })),
    aturWadah: async (bisnis, daftar) => bisnisBaru(bisnis, await minta('PUT', di(bisnis, '/containers'), { isi: { containers: daftar.map((w) => ({ name: w.nama, deposit: w.jaminan })), expected_version: versi.get(bisnis) ?? 1 } satisfies S['ContainersRequest'] })),
    catatWadah: async (cabang, k) => ubah(await minta<S['Customer']>('POST', cab(cabang, '/container-moves'), { isi: { customer_id: k.pelanggan_id, name: k.nama, given: k.keluar, back: k.kembali, lost: k.hilang, deposit: k.jaminan, method: uang(k.cara) } satisfies S['MoveContainersRequest'], sekali: true }), pelanggan),
    riwayatWadah: (bisnis, id) => ambil(di(bisnis, `/customers/${id}/containers`), (x: S['ContainerMove']) => ({ id: x.id, waktu: x.at, oleh: x.actor, cabang_id: x.outlet_id, pelanggan_id: id, nama: x.name, keluar: x.given, kembali: x.back, hilang: x.lost, jaminan: x.deposit })),
  };
  function keRutin(r: S['Recurring']) { pakai(r); return { id: r.id, untuk: r.description, kelompok: r.category, jumlah: r.amount, tiap: r.every === 'week' ? 'minggu' as const : 'bulan' as const, berikutnya: r.next_on }; }
  function dariRetur(k: Parameters<Layanan['kembalikan']>[2]): S['ReturnRequest'] { return { lines: k.baris?.map((x) => ({ line: x.urutan, quantity: x.jumlah })), sellable: k.layak, reason: k.alasan, method: k.cara && uang(k.cara) }; }
  function dariPelanggan(k: Parameters<Layanan['tambahPelanggan']>[1]): S['CustomerInput'] { return { name: k.nama, phone: isi(k.nomor_wa), address: isi(k.alamat), note: isi(k.catatan), credit_limit: isi(k.batas), price_group_id: isi(k.kelompok) }; }
}
