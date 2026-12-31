/**
 * Bagian toko dari layanan server: barang, stok, belanja, kasir, kas, pengeluaran, dan pelanggan.
 * Isinya cuma penerjemah. Harga, stok, dan izin selalu diputuskan server, dan angka uang nggak pernah dihitung di sini.
 */
import { NAMA_TAMBAHAN } from './biaya-nota';
import { statusBayar } from './hitung';
import { GAYA, keHias } from './layanan-server-bayar';
import { perSepuluhRibu } from './komisi';
import type { components } from './server.gen';
import { awalHari } from './waktu';
import type { Bawaan, PengajuanBeli, SlipGaji, AturanNota, BagianBayar, Barang, Belanja, Bisnis, CaraBayar, Halaman, Hasil, Kerjaan, KirimBarang, Layanan, Pelanggan, Pengeluaran, PilihBarang, Pindahan, Potongan, Shift, Tahanan, Tambahan, Transaksi } from './tipe';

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
const HARGA = { normal: 'jual', wholesale: 'grosir', group: 'kelompok', channel: 'aplikasi', promo: 'promo', peak: 'ramai', gift: 'gratis' } as const;
const TAMBAHAN = { service: 'layanan', delivery: 'ongkir', tax: 'pajak', rounding: 'bulat' } as const;
const KE_TAMBAHAN = { layanan: 'service', ongkir: 'delivery', pajak: 'tax', bulat: 'rounding' } as const;
const NOTA = { sale: 'jual', return: 'retur', debt_payment: 'pelunasan', deposit: 'titipan', order_payment: 'jual', order_refund: 'retur' } as const;
export const IZIN = { pending: 'menunggu', approved: 'disetujui', rejected: 'ditolak' } as const;
const BELANJA = { ordered: 'dipesan', partial: 'sebagian', received: 'diterima', cancelled: 'dibatalkan' } as const;
const PINDAH = { sent: 'jalan', received: 'sampai', cancelled: 'dibatalkan' } as const;
const BAGI = { shop: 'usaha', sales: 'sales', split: 'bagi' } as const;
const POIN = { earn: 'dapat', take: 'tarik', use: 'pakai', back: 'balik', expire: 'hangus' } as const;
const KOMISI = { earn: 'dapat', take: 'tarik', pay: 'bayar', void: 'batal' } as const;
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
export const keTambahan = (c: S['NoteCharge'][] | undefined): { tambahan?: Tambahan[] } => (c?.length ? { tambahan: c.map((x) => ({ jenis: TAMBAHAN[x.kind], nama: x.name, seratus: x.rate, jumlah: x.amount })) } : {});
export const dariTambahan = (t: Tambahan[] | undefined): S['OfflineCharge'][] | undefined => (t?.length ? t.map((x) => ({ kind: KE_TAMBAHAN[x.jenis], name: x.nama, rate: x.seratus, amount: x.jumlah })) : undefined);
export const keTambahanLaporan = (c: S['ReportCharge'][]) => c.map((x) => ({ jenis: TAMBAHAN[x.kind], nama: x.kind === 'tax' ? x.name : NAMA_TAMBAHAN[TAMBAHAN[x.kind]], jumlah: x.amount }));
export const keBiaya = (c: S['ChargeRules']): AturanNota => ({ layanan: c.service_rate, pajak_nama: c.tax_name, pajak: c.tax_rate, ongkir: c.delivery, bulat: c.rounding as AturanNota['bulat'], terdekat: c.nearest });
/** Aturan harga di tingkat usaha. Ikut dipasang waktu data usahanya dibaca. */
export const keAturan = (b: S['Business']): Pick<Bisnis, 'kelompok_harga' | 'sales' | 'wadah' | 'poin' | 'biaya'> => ({
  biaya: keBiaya(b.charges),
  kelompok_harga: b.price_groups.map((g) => ({ id: g.id, nama: g.name, asal: g.is_channel })), sales: { cara: BAGI[b.sales.mode], persen: b.sales.pct }, wadah: b.containers.map((w) => ({ nama: w.name, jaminan: w.deposit })), poin: { belanja: Number(b.points.spend), poin: b.points.each, nilai: b.points.worth, minimal: b.points.min, bulan: b.points.months },
});

function keBarang(p: S['Product']): Barang {
  const r = p.recipe;
  return {
    id: p.id, jenis: JENIS[p.kind], nama: p.name, kelompok: p.category ?? null, satuan_dasar: p.base_unit, satuan: p.units.map((u) => ({ id: u.id, nama: u.name, faktor: u.factor, harga: u.price, kode: u.barcode ?? null })),
    stok: p.stock ?? null, batas_menipis: p.low_stock ?? null, grosir: p.wholesale.map((g) => ({ min: g.min, harga: g.price })), kedaluwarsa: p.expires_on ?? null, resep: p.ingredients.map((x) => ({ barang_id: x.product_id, jumlah: x.quantity })), arsip: false, minimum: p.min_quantity ?? null,
    ...(p.batches.length > 0 && { batch: p.batches.map((x) => ({ id: x.id, kode: x.code, kedaluwarsa: x.expires_on ?? null, jumlah: x.quantity })) }),
    promo: p.promo ? { harga: p.promo.price, mulai: p.promo.from, selesai: p.promo.until } : null, gratis: p.gift ? { beli: p.gift.buy, gratis: p.gift.free, mulai: p.gift.from, selesai: p.gift.until } : null, harga_kelompok: Object.fromEntries(p.group_prices.map((g) => [g.group_id, g.price])), isi_paket: p.contents.map((x) => ({ barang_id: x.product_id, jumlah: x.quantity })),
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
    promo: k.promo === undefined ? lama?.promo : k.promo ? { price: k.promo.harga, from: k.promo.mulai, until: k.promo.selesai } : undefined, gift: k.gratis === undefined ? lama?.gift : k.gratis ? { buy: k.gratis.beli, free: k.gratis.gratis, from: k.gratis.mulai, until: k.gratis.selesai } : undefined, group_prices: k.harga_kelompok ? Object.entries(k.harga_kelompok).map(([group_id, price]) => ({ group_id, price })) : lama?.group_prices,
    expires_on: k.kedaluwarsa === undefined ? lama?.expires_on : isi(k.kedaluwarsa), ingredients: isiBagian(k.resep ?? []), contents: k.isi_paket ? isiBagian(k.isi_paket) : lama?.contents,
    ...(k.modal !== undefined && { cost: k.modal || '0' }),
    ...(k.hpp ? { recipe: { yield: k.hpp.hasil, waste: k.hpp.susut, items: k.hpp.biaya.map((x) => ({ kind: KE_BIAYA[x.jenis], name: x.nama, quantity: x.jumlah, unit: x.satuan, cost: x.biaya })) } } : k.hpp === null && !!lama?.recipe && { remove_recipe: true }),
  };
}

export const keBaris = (x: S['SaleLine']): Transaksi['baris'][number] => ({
  barang_id: x.product_id, nama: x.name, jumlah: x.quantity, satuan: x.unit, faktor: x.factor, harga: x.price, total: x.total, kembali: x.returned, jenis_harga: HARGA[x.price_kind],
  ...(x.list_price !== undefined && { harga_awal: x.list_price }), ...(x.discount && { diskon: kePotongan(x.discount) }), ...(x.note_discount !== '0' && { potong_nota: x.note_discount }), ...(x.points !== undefined && { poin: x.points }), ...(x.amount !== undefined && { senilai: x.amount }),
  ...(x.billed_quantity !== undefined && { ditagih: x.billed_quantity }), ...(x.reason && { alasan: x.reason }), ...(x.note && { catatan: x.note }),
});
const keNota = (t: S['Sale']): Transaksi => ({
  id: t.id, nomor: t.number, waktu: t.at, oleh: t.actor, ringkas: t.summary, total: t.total, cara_bayar: CARA[t.method], jenis: NOTA[t.kind], baris: t.lines.map(keBaris), rincian: t.details, pelanggan: t.customer ?? null, pelanggan_id: t.customer_id ?? null, kerjaan_id: t.order_id ?? null, asal: t.origin ?? null,
  catatan: t.note ?? null, status: t.refunded ? 'dikembalikan' : 'selesai', utang: t.debt, jatuh_tempo: t.due_on ?? null, diskon: t.discount ? kePotongan(t.discount) : null, penyetuju: t.approver ?? null, kelompok: t.group_id ?? null,
  ...(t.payments.length > 1 && { bayar: t.payments.map((b): BagianBayar => ({ cara: CARA[b.method], jumlah: b.amount })) }), ...(t.salesperson && { sales: { nama: t.salesperson.name, selisih: t.salesperson.difference, hak: t.salesperson.share } }), ...(t.points !== undefined && { poin: t.points }), ...(t.points_earned !== undefined && { poin_dapat: t.points_earned }), ...keTambahan(t.charges),
});
type IsiKeranjang = { isi: PilihBarang[]; diskon?: Potongan | null; pelanggan_id?: string | null; asal_harga?: string | null; ongkir?: string };
export const dariKeranjang = (k: IsiKeranjang): S['Cart'] => ({
  lines: k.isi.map((x) => ({ product_id: x.barang_id, unit_id: x.satuan_id, quantity: x.jumlah, amount: isi(x.senilai), price: x.harga ?? undefined, reason: isi(x.alasan), discount: dariPotongan(x.diskon), note: isi(x.catatan) })),
  discount: dariPotongan(k.diskon), customer_id: isi(k.pelanggan_id), channel_id: isi(k.asal_harga), delivery: isi(k.ongkir),
});
const keTahanan = (t: S['HeldCart']): Tahanan => ({
  id: t.id, nama: t.name, waktu: t.at, oleh: t.actor, diskon: t.cart.discount ? kePotongan(t.cart.discount) : null, pelanggan_id: t.cart.customer_id ?? null, asal_harga: t.cart.channel_id ?? null, ...(t.cart.delivery && { ongkir: t.cart.delivery }), rincian: t.details, ringkas: t.summary, awal: t.gross, total: t.total,
  isi: t.cart.lines.map((x) => ({ barang_id: x.product_id, satuan_id: x.unit_id, jumlah: x.quantity, ...(x.amount !== undefined && { senilai: x.amount }), ...(x.price !== undefined && { harga: x.price }), ...(x.reason && { alasan: x.reason }), ...(x.discount && { diskon: kePotongan(x.discount) }), ...(x.note && { catatan: x.note }) })),
  izin: t.approval ? { status: IZIN[t.approval.status], alasan: t.approval.reason, penyetuju: t.approval.approver ?? null, catatan: t.approval.note ?? null } : null,
});

const GAJI = { monthly: 'bulanan', daily: 'harian' } as const;
const keSlip = (x: S['Payslip']): SlipGaji => ({ id: x.id, karyawan_id: x.staff_id, nama: x.name, cabang: x.outlet, bulan: x.month, jenis: GAJI[x.kind], tarif: x.rate, hari: x.days ?? null, hari_absen: x.recorded_days ?? null, pokok: x.base, komisi: x.commission, baris: x.lines.map((l) => ({ nama: l.label, jumlah: l.amount })), total: x.total, cara: CARA[x.method], waktu: x.paid_at, batal: x.void });
const STATUS_AJUAN = { pending: 'menunggu', approved: 'disetujui', rejected: 'ditolak' } as const;
const kePengajuan = (x: S['PurchaseRequest']): PengajuanBeli => ({ id: x.id, status: STATUS_AJUAN[x.status], catatan: x.note, oleh: x.asker, punyaku: x.mine, waktu: x.created_at, pemutus: x.decider ?? null, alasan: x.decision_note ?? null, baris: x.lines.map((l) => ({ barang_id: l.product_id, nama: l.name, satuan: l.unit, jumlah: l.quantity })) });
const keBelanja = (b: S['Purchase']): Belanja => ({
  id: b.id, waktu: b.at, dari: b.supplier, pemasok_id: b.supplier_id, ringkas: b.summary, total: b.total, status: BELANJA[b.status], jatuh_tempo: b.due_on ?? null,
  baris: b.lines.map((x) => ({ barang_id: x.product_id, nama: x.name, satuan: x.unit, jumlah: x.quantity, total: x.total, datang: x.received, balik: x.returned })),
  bayar: b.payments.map((x) => ({ waktu: x.at, jumlah: x.amount, cara: CARA[x.method], oleh: x.actor })), retur: b.returns.map((x) => ({ waktu: x.at, alasan: x.reason, nilai: x.value, ringkas: x.summary })),
});
const keBawaan = (x: S['Carry']): Bawaan => ({
  id: x.id, nomor: x.number, alur: x.flow, pembawa: x.holder, pelanggan_id: x.customer_id ?? null, catatan: x.note, oleh: x.actor, waktu: x.created_at, selesai: x.ended_at ?? null,
  baris: x.lines.map((l) => ({ barang_id: l.product_id, nama: l.name, satuan: l.unit, harga: l.price, jumlah: l.quantity, laku: l.sold, balik: l.returned, hilang: l.lost })),
  cek: x.checks.map((c) => ({ waktu: c.at, oleh: c.actor, alasan: c.reason, nomor: c.number ?? null, total: c.total ?? null })),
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
  poin: p.points, poin_sampai: p.points_until ?? null, id: p.id, nama: p.name, nomor_wa: p.phone ? keWa(p.phone) : null, terakhir: p.last_seen_at, belum_bayar: p.debt, jatuh_tempo: p.debt_due_on ?? null, batas: p.credit_limit ?? null, kelompok: p.price_group_id ?? null, alamat: p.address ?? '', catatan: p.note, sisa_pesanan: p.order_debt ?? '0', wadah: p.containers.map((w) => ({ nama: w.name, sisa: w.held, jaminan: Number(w.deposit) })),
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
  const orangKomisi = (o: S['CommissionPerson']) => ({ id: o.id, nama: o.name, sisa: o.balance, kerja: o.working, aku: o.mine, dibayar: o.paid_at ?? null, dicek: o.check ? { waktu: o.check.at, oleh: o.check.by, cocok: o.check.current } : null });
  const kerjaanKomisi = (j: S['CommissionJob']) => ({ id: j.id, nomor: j.number, judul: j.title, total: j.total, versi: j.version, orang: j.people.map((o) => ({ karyawan_id: o.staff_id, nama: o.name, persen: o.percent, jumlah: o.amount })) });
  const pakai = <T extends { id: string; version: number }>(x: T): T => { versi.set(x.id, x.version); return x; };
  const lihat = (p: S['Product']): Barang => { barangLama.set(p.id, pakai(p)); return keBarang(p); };
  const pelanggan = (p: S['Customer']) => kePelanggan(pakai(p));

  const waktu = (x: { at: string }) => x.at;
  const versiBawaan = new Map<string, number>();
  const lihatBawaan = (x: S['Carry']): Bawaan => { versiBawaan.set(x.id, x.version); return keBawaan(x); };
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
    buatKode: async (cabang, satuan) => ubah(await minta<S['MakeCodesResult']>('POST', cab(cabang, '/product-codes'), { isi: { unit_ids: satuan } satisfies S['MakeCodesRequest'], isian: { unit_ids: 'semua' } }), (h) => h.codes.map((x) => ({ satuan_id: x.unit_id, kode: x.barcode }))),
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
    bawaan: async (cabang) => ubah(await minta<S['CarryList']>('GET', cab(cabang, '/carries')), (h) => halaman(h.items.map(lihatBawaan))),
    async bawaBarang(cabang, k) {
      let orang: string | undefined;
      if (k.petugas) {
        const h = await petugas(cabang);
        if (!h.ok) return h;
        orang = h.data.find((x) => x.nama === k.petugas)?.id;
        if (!orang) return gagal('isian_salah', 'Cek lagi isiannya.', { petugas: 'Pilih dari daftar karyawan.' });
      }
      const kirim: S['CarryInput'] = { flow: k.alur, member_id: orang, customer_id: isi(k.pelanggan_id), note: k.catatan, lines: k.baris.map((x) => ({ product_id: x.barang_id, quantity: x.jumlah, price: isi(x.harga) })) };
      return ubah(await minta<S['Carry']>('POST', cab(cabang, '/carries'), { isi: kirim, sekali: true, isian: { member_id: 'petugas', customer_id: 'pelanggan_id', note: 'catatan', lines: 'baris' } }), lihatBawaan);
    },
    async cekBawaan(cabang, id, k) {
      const kirim: S['CheckCarryRequest'] = { version: versiBawaan.get(id) ?? 1, lines: k.baris.map((x) => ({ sold: x.laku || '0', returned: x.balik || '0', lost: x.hilang || '0' })), customer_id: isi(k.pelanggan_id), method: KE_CARA[k.cara_bayar], payments: k.bayar?.map((b) => ({ method: KE_CARA[b.cara], amount: b.jumlah })), received: k.diterima || '0', billed: k.tagih, due_on: isi(k.jatuh_tempo), reason: k.alasan };
      return ubah(await minta<S['CarryResult']>('POST', cab(cabang, `/carries/${id}/checks`), { isi: kirim, sekali: true, isian: { lines: 'baris', reason: 'alasan', customer_id: 'pelanggan_id', due_on: 'jatuh_tempo' } }), (h) => ({ bawaan: lihatBawaan(h.carry), nota: h.sale ? keNota(h.sale) : null, kembalian: h.change }));
    },
    terimaStok: async (cabang, id, { diterima, alasan }) => ubah(await minta<S['Transfer']>('POST', cab(cabang, `/transfers/${id}/receive`), { isi: { received: diterima, reason: alasan } satisfies S['ReceiveStockRequest'], sekali: true }), kePindahan),
    batalkanPindahan: async (cabang, id) => ubah(await minta<S['Transfer']>('POST', cab(cabang, `/transfers/${id}/cancel`), { sekali: true }), kePindahan),

    /* Belanja */
    gajiCabang: async (cabang, bulan) => ubah(await minta<S['Payroll']>('GET', cab(cabang, `/payroll?month=${encodeURIComponent(bulan)}`)), (h) => ({
      bulan: h.month, berhenti: h.stopped, slip: h.payslips.map(keSlip),
      orang: h.people.map((x) => ({ id: x.id, nama: x.name, kerja: x.working, gaji: x.kind && x.amount ? { jenis: GAJI[x.kind], jumlah: x.amount } : null, hari: x.days ?? null, menunggu: x.pending, komisi: x.commission })),
    })),
    aturGaji: async (cabang, orang, x) => kosong(await minta('PUT', cab(cabang, `/payroll/${orang}`), { isi: { kind: x.jenis === 'harian' ? 'daily' : 'monthly', amount: x.jumlah } satisfies S['SalaryRequest'], isian: { amount: 'jumlah', kind: 'jenis' } })),
    bayarGaji: async (cabang, orang, x) => ubah(await minta<S['Payslip']>('POST', cab(cabang, `/payroll/${orang}/payslips`), { isi: { month: x.bulan, ...(x.hari !== null && { days: x.hari }), lines: x.baris.map((y) => ({ label: y.nama, amount: y.jumlah, cut: y.potong })), total: x.total, method: uang(x.cara) } satisfies S['PayPayslipRequest'], sekali: true, isian: { month: 'bulan', days: 'hari', lines: 'baris', method: 'cara' } }), keSlip),
    slipku: async (bisnis) => ubah(await minta<S['PayslipList']>('GET', di(bisnis, '/payslips')), (h) => h.items.map(keSlip)),
    rencanaBeli: async (cabang) => ubah(await minta<S['PurchasePlan']>('GET', cab(cabang, '/purchase-plan')), (h) => ({
      saran: h.items.map((x) => ({ barang_id: x.product_id, nama: x.name, satuan: x.unit, stok: x.stock, datang: x.incoming, batas: x.low_stock, sehari: x.daily, cukup: x.days_left ?? 0, lama_kirim: x.lead_days, jumlah: x.quantity, satuan_beli: x.buy_unit, jumlah_beli: x.buy_count, ...(x.estimate && { perkiraan: x.estimate }), pemasok: x.supplier, ...(x.spare_outlet_id && { pindah: { cabang_id: x.spare_outlet_id, nama: x.spare_outlet!, jumlah: x.spare! } }) })),
      aturan: h.rules.map((x) => ({ barang_id: x.product_id, satuan_id: x.unit_id, lama_kirim: x.lead_days })), pengajuan: h.requests.map(kePengajuan),
    })),
    aturBeli: async (cabang, barang, x) => kosong(await minta('PUT', cab(cabang, `/purchase-plan/products/${barang}`), { isi: { low_stock: x.batas || '0', unit_id: x.satuan_id, lead_days: x.lama_kirim } satisfies S['ReorderRuleRequest'], isian: { low_stock: 'batas', unit_id: 'satuan_id', lead_days: 'lama_kirim' } })),
    ajukanBeli: async (cabang, { catatan, baris }) => ubah(await minta<S['PurchaseRequest']>('POST', cab(cabang, '/purchase-requests'), { isi: { note: catatan, lines: baris.map((x) => ({ product_id: x.barang_id, quantity: x.jumlah })) } satisfies S['AskPurchaseRequest'], sekali: true }), kePengajuan),
    setujuiBeli: async (cabang, id, { dari, jatuh_tempo, baris }) => ubah(await minta<S['Purchase']>('POST', cab(cabang, `/purchase-requests/${id}/approve`), { isi: { supplier: dari, due_on: isi(jatuh_tempo), lines: baris.map((x) => ({ product_id: x.barang_id, quantity: x.jumlah, total: x.total })) } satisfies S['AddPurchaseRequest'] }), keBelanja),
    tolakBeli: async (cabang, id, alasan) => kosong(await minta('POST', cab(cabang, `/purchase-requests/${id}/reject`), { isi: { note: alasan } satisfies S['RejectPurchaseRequest'], isian: { note: 'alasan' } })),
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
        cart: dariKeranjang(k), flow: isi(k.alur), method: KE_CARA[k.cara_bayar], payments: k.bayar?.map((b) => ({ method: KE_CARA[b.cara], amount: b.jumlah })), received: k.diterima || '0', billed: k.tagih, due_on: isi(k.jatuh_tempo), points: isi(k.poin), held_id: isi(k.tahan_id), salesperson_id: sales, ...(Object.keys(rincian).length > 0 && { details: rincian }),
      };
      return ubah(await minta<S['SaleResult']>('POST', cab(cabang, '/sales'), { isi: kirim, sekali: true, kunci: k.id_kirim, isian: { flow: 'alur', due_on: 'jatuh_tempo' } }), (h) => ({ ...keNota(h.sale), kembalian: h.change }));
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
      return ubah(await (jenis === 'transaksi' ? minta<S['ReceiptLink']>('PUT', cab(cabang, `/sales/${id}/link`)) : minta<S['ReceiptLink']>('POST', cab(cabang, `/orders/${id}/link`))), (h) => ({ kode: h.code, ...(h.phone && { nomor: h.phone }) }));
    },
    cabutNota: async (cabang, jenis, id) => kosong(await minta('DELETE', cab(cabang, `/${jenis === 'transaksi' ? 'sales' : 'orders'}/${id}/link`))),
    async notaPublik(kode) {
      return ubah(await minta<S['PublicReceipt']>('POST', '/v1/receipts', { isi: { code: kode.trim() } satisfies S['OpenReceiptRequest'] }), (n) => ({
        usaha: n.business, tempat: n.place, telepon: n.phone, penutup: n.footer, nomor: n.number, waktu: n.at, zona_waktu: n.timezone, judul: n.title, baris: n.lines.map((x) => ({ nama: x.name, ket: x.detail, nilai: x.value, ...(x.price && { harga: x.price }) })), potongan: n.discount, lain: n.other, ...keTambahan(n.charges), poin: n.points, hias: n.identity && keHias(n.identity), logo: n.logo && `data:image/jpeg;base64,${n.logo}`, bayar: n.payments?.map((x) => ({ cara: CARA[x.method], jumlah: x.amount })), total: n.total, dibayar: n.paid, tahap: n.progress?.map((t) => ({ nama: t.name, lewat: t.passed })) ?? [], tenggat: n.ends_at ?? null, batal: n.cancelled, ...(n.design && { gaya: GAYA[n.design] }),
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
    aturPoin: async (bisnis, a) => bisnisBaru(bisnis, await minta('PUT', di(bisnis, '/points'), { isi: { spend: String(a.belanja), each: a.poin, worth: a.nilai, min: a.minimal, months: a.bulan, expected_version: versi.get(bisnis) ?? 1 } satisfies S['PointRulesRequest'], isian: { spend: 'belanja', each: 'poin', worth: 'nilai', min: 'minimal', months: 'bulan' } })),
    aturBiaya: async (bisnis, a) => bisnisBaru(bisnis, await minta('PUT', di(bisnis, '/charges'), { isi: { service_rate: a.layanan, tax_name: a.pajak_nama, tax_rate: a.pajak, delivery: a.ongkir, rounding: a.bulat, nearest: a.terdekat, expected_version: versi.get(bisnis) ?? 1 } satisfies S['ChargeRulesRequest'], isian: { service_rate: 'layanan', tax_name: 'pajak_nama', tax_rate: 'pajak', rounding: 'bulat' } })),
    poinDipegang: async (bisnis) => ubah(await minta<S['PointsHeld']>('GET', di(bisnis, '/points')), (x) => ({ poin: x.points, nilai: x.worth })),
    riwayatPoin: (bisnis, id) => ambil(di(bisnis, `/customers/${id}/points`), (x: S['PointEntry']) => ({ id: x.id, waktu: x.at, jenis: POIN[x.kind], poin: x.points, nomor: x.number ?? null })),
    aturanKomisi: async (bisnis) => ubah(await minta<S['CommissionRuleList']>('GET', di(bisnis, '/commission-rules')), (d) => d.items.map((a) => ({ id: a.id, dari: a.source === 'work' ? 'kerjaan' as const : 'jualan' as const, karyawan_id: a.staff_id ?? null, karyawan: a.staff ?? null, barang_id: a.product_id ?? null, barang: a.product ?? null, cabang_id: a.outlet_id ?? null, ...(a.percent_bp !== undefined ? { jenis: 'persen' as const, nilai: String(a.percent_bp / 100) } : { jenis: 'rupiah' as const, nilai: a.amount ?? '0' }) }))),
    aturKomisi: async (bisnis, daftar) => bisnisBaru(bisnis, await minta('PUT', di(bisnis, '/commission-rules'), { isi: { rules: daftar.map((a) => ({ source: a.dari === 'kerjaan' ? 'work' as const : 'sale' as const, staff_id: isi(a.karyawan_id), product_id: isi(a.barang_id), ...(a.jenis === 'persen' ? { percent_bp: perSepuluhRibu(a.nilai) || 0 } : { amount: a.nilai }) })), expected_version: versi.get(bisnis) ?? 1 } satisfies S['CommissionRulesRequest'], isian: { rules: 'aturan', ...Object.fromEntries(daftar.map((_, n) => [`rules.${n}`, `aturan.${n}`])) } })),
    komisi: async (cabang) => ubah(await minta<S['CommissionList']>('GET', cab(cabang, '/commissions')), (d) => ({ orang: d.people.map(orangKomisi), belum_ada: d.unassigned.map((j) => ({ id: j.id, nomor: j.number, judul: j.title, total: j.total, selesai: j.closed_at })), berhenti: d.stopped })),
    riwayatKomisi: (cabang, orang) => ambil(cab(cabang, `/commissions/${orang}`), (x: S['CommissionEntry']) => ({ id: x.id, waktu: x.at, jenis: KOMISI[x.kind], jumlah: x.amount, nomor: x.number ?? null, judul: x.title ?? null, kerjaan_id: x.order_id ?? null, cara: x.method ? CARA[x.method] : null })),
    kerjaanKomisi: async (cabang, id) => ubah(await minta<S['CommissionJob']>('GET', cab(cabang, `/commission-jobs/${id}`)), kerjaanKomisi),
    bagiKomisi: async (cabang, id, k) => ubah(await minta<S['CommissionJob']>('PUT', cab(cabang, `/commission-jobs/${id}`), { isi: { people: k.orang.map((o) => ({ staff_id: o.karyawan_id, percent: o.persen })), expected_version: k.versi } satisfies S['CommissionSplitRequest'], isian: { people: 'orang' } }), kerjaanKomisi),
    cekKomisi: async (cabang, orang, sisa) => kosong(await minta('POST', cab(cabang, `/commissions/${orang}/check`), { isi: { balance: sisa } satisfies S['CommissionCheckRequest'] })),
    bayarKomisi: async (cabang, orang, k) => kosong(await minta('POST', cab(cabang, `/commissions/${orang}/payments`), { isi: { balance: k.sisa, method: uang(k.cara) } satisfies S['CommissionPayRequest'], sekali: true })),
    catatWadah: async (cabang, k) => ubah(await minta<S['Customer']>('POST', cab(cabang, '/container-moves'), { isi: { customer_id: k.pelanggan_id, name: k.nama, given: k.keluar, back: k.kembali, lost: k.hilang, deposit: k.jaminan, method: uang(k.cara) } satisfies S['MoveContainersRequest'], sekali: true }), pelanggan),
    riwayatWadah: (bisnis, id) => ambil(di(bisnis, `/customers/${id}/containers`), (x: S['ContainerMove']) => ({ id: x.id, waktu: x.at, oleh: x.actor, cabang_id: x.outlet_id, pelanggan_id: id, nama: x.name, keluar: x.given, kembali: x.back, hilang: x.lost, jaminan: x.deposit })),
  };
  function keRutin(r: S['Recurring']) { pakai(r); return { id: r.id, untuk: r.description, kelompok: r.category, jumlah: r.amount, tiap: r.every === 'week' ? 'minggu' as const : 'bulan' as const, berikutnya: r.next_on }; }
  function dariRetur(k: Parameters<Layanan['kembalikan']>[2]): S['ReturnRequest'] { return { lines: k.baris?.map((x) => ({ line: x.urutan, quantity: x.jumlah })), sellable: k.layak, reason: k.alasan, method: k.cara && uang(k.cara) }; }
  function dariPelanggan(k: Parameters<Layanan['tambahPelanggan']>[1]): S['CustomerInput'] { return { name: k.nama, phone: isi(k.nomor_wa), address: isi(k.alamat), note: isi(k.catatan), credit_limit: isi(k.batas), price_group_id: isi(k.kelompok) }; }
}
