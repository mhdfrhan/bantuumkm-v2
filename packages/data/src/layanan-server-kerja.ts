/**
 * Bagian papan kerja dari layanan server: pesanan, dapur, servis, jadwal, sewa, produksi, proyek, dan kelas.
 * Isinya cuma penerjemah. Urutan tahap, harga, stok, dan boleh tidaknya selalu diputuskan server.
 */
import { statusBayar } from './hitung';
import { CARA, alatCabang, dariKeranjang, dariPotongan, isi, IZIN, keBaris, keBiaya, keTambahan, kePotongan, kosong, ok, uang, ubah, type Alat } from './layanan-server-toko';
import { keHias } from './layanan-server-bayar';
import type { components } from './server.gen';
import type { BahanTitipan, Bulanan, KeadaanBooking, BookingCabang, PesananMeja, KodeMeja, AturanDokumen, Dokumen, DokumenPublik, IsiDokumen, AreaMeja, Bisnis, Hasil, Kelas, Kerjaan, KirimKerjaan, Layanan, LayarDapur } from './tipe';

type S = components['schemas'];
type Pinjam = Alat & { /** Cabang yang boleh dibuka orang ini. */ cabangTugas(bisnis: string): S['Outlet'][]; /** Kelas yang terakhir dibaca bareng papannya. */ kelas: Map<string, S['Class']> };

/** Nama isian di layar kerja. */
const ISIAN = { title: 'judul', customer: 'pelanggan', customer_id: 'pelanggan', lines: 'barang', starts_at: 'mulai', ends_at: 'tenggat', assignee_id: 'petugas', flow: 'alur', terms: 'termin', paid: 'dibayar', fee: 'biaya', penalty: 'denda', class_id: 'kelas_id', origin_id: 'asal_id', delivery: 'ongkir', materials: 'bahan' };
const STATUS_BULANAN = { active: 'jalan', paused: 'jeda', ended: 'berhenti' } as const;
const KE_BULANAN = { jalan: 'active', jeda: 'paused', berhenti: 'ended' } as const;
const ISIAN_BULANAN = { title: 'judul', customer_id: 'pelanggan_id', assignee_id: 'petugas', price: 'harga', bill_day: 'tanggal' };
const keBulanan = (x: S['Subscription']): Bulanan => ({ id: x.id, alur: x.flow, judul: x.title, pelanggan_id: x.customer_id, pelanggan: x.customer, petugas: x.assignee ?? null, harga: x.price, tanggal: x.bill_day, status: STATUS_BULANAN[x.status], berikutnya: x.next_on, tagihan: x.bills, belum_bayar: x.unpaid });
const dariBahan = (b: BahanTitipan[]): S['MaterialInput'][] => b.map((x) => ({ name: x.nama, unit: x.satuan, received: x.diterima, ...(x.dipakai && { used: x.dipakai }), ...(x.sisa && { left: x.sisa }), ...(x.rusak && { damaged: x.rusak }) }));
const STATUS_BOOKING = { pending: 'menunggu', approved: 'diterima', rejected: 'ditolak', expired: 'lewat', cancelled: 'dibatalkan' } as const;
const keKeadaanBooking = (x: S['BookingState']): KeadaanBooking => ({ id: x.id, status: STATUS_BOOKING[x.status], layanan: x.service, mulai: x.starts_at, selesai: x.ends_at, total: x.total, alasan: x.reason ?? null });
const keBooking = (h: S['Bookings']): BookingCabang => ({
  aturan: h.settings ? { buka: h.settings.open, hari: h.settings.days, mulai: h.settings.from, selesai: h.settings.to, bareng: h.settings.capacity, mepet: h.settings.notice_hours, jauh: h.settings.horizon_days, aturan: h.settings.terms, layanan: h.settings.services.map((x) => ({ barang_id: x.product_id, satuan_id: x.unit_id, menit: x.minutes })), versi: h.settings.version } : null,
  kode: h.code ?? null, tutup: h.closed_days,
  isi: h.items.map((x) => ({ id: x.id, status: STATUS_BOOKING[x.status], layanan: x.service, nama: x.name, nomor_wa: x.phone ?? null, catatan: x.note, mulai: x.starts_at, selesai: x.ends_at, total: x.total, total_kini: x.current_total ?? null, waktu: x.at, alasan: x.reason ?? null, pemutus: x.decider ?? null, kerjaan_id: x.order_id ?? null })),
});
const STATUS_MEJA = { pending: 'menunggu', approved: 'diterima', rejected: 'ditolak' } as const;
const keBarisMeja = (l: S['TableOrderLine']) => ({ nama: l.name, satuan: l.unit, jumlah: l.quantity, total: l.total, catatan: l.note });
const kePesanan = (x: S['TableOrderState']): PesananMeja => ({ id: x.id, status: x.status === 'expired' ? 'lewat' : STATUS_MEJA[x.status], alasan: x.reason ?? null, total: x.total, waktu: x.at, baris: x.lines.map(keBarisMeja) });
const keKodeMeja = (h: S['TableCodes']): KodeMeja[] => h.items.map((x) => ({ meja: x.table, area: x.area, kode: x.code ?? null }));
const ISIAN_KELAS = { capacity: 'kapasitas', days: 'hari', until: 'jam', teacher_id: 'pengajar' };
const TANPA_DISKON: S['Discount'] = { kind: 'amount', value: '0' };

const keKerjaan = (cabang: string, o: S['Order']): Kerjaan => ({
  id: o.id, cabang_id: cabang, modul: o.module, nomor: o.number, judul: o.title, pelanggan: o.customer || null, tahap: o.stage, mulai: o.starts_at ?? null, tenggat: o.ends_at ?? null, petugas: o.assignee ?? null, barang: o.lines.map(keBaris), rincian: o.details,
  total: o.total, dibayar: o.paid, status_bayar: statusBayar(Number(o.paid), Number(o.total)), stok_keluar: o.stock_out, stok_masuk: o.stock_in, dibuat: o.created_at, jejak: Object.fromEntries(o.trail.map((t) => [t.stage, t.at])), centang: o.ticks,
  diskon: o.discount ? kePotongan(o.discount) : null, biaya_lain: o.extra, ...keTambahan(o.charges), asal_harga: o.group_id ?? null, kelas_id: o.class_id ?? null, asal_id: o.origin_id ?? null, revisi: o.revisions ?? 0,
  ...(o.shipments?.length && { kiriman: o.shipments.map((x) => ({ waktu: x.at, jumlah: x.quantities })) }), ...(o.returns?.length && { kembali: o.returns.map((x) => ({ waktu: x.at, oleh: x.actor, jumlah: x.quantities, rawat: x.care, hilang: x.lost })) }),
  ...(o.pickups?.length && { diambil: o.pickups.map((x) => ({ waktu: x.at, oleh: x.actor, jumlah: x.quantities })) }), ...(o.attended && { hadir: o.attended }), ...(o.terms?.length && { termin: o.terms.map((t) => ({ nama: t.name, jumlah: t.amount })) }),
  titipan: o.deposit ? { jumlah: o.deposit.amount, cara: CARA[o.deposit.method], kembali: o.deposit.returned ?? null } : null, izin_harga: o.approval ? { status: IZIN[o.approval.status], oleh: o.approval.actor, alasan: o.approval.reason, penyetuju: o.approval.approver ?? null } : null,
  ...(o.subscription_id && { bulanan_id: o.subscription_id }), ...(o.materials?.length && { bahan: o.materials.map((x) => ({ nama: x.name, satuan: x.unit, diterima: x.received, ...(x.used !== undefined && { dipakai: x.used, sisa: x.left ?? '0', rusak: x.damaged ?? '0' }) })) }),
  ...(o.ingredients?.length && { bahan_keluar: o.ingredients.map((x) => ({ nama: x.name, satuan: x.unit, jumlah: x.quantity })) }),
  ...(o.flow && { alur: o.flow }), tahapan: o.stages, ...(o.planned?.length && { rencana: o.planned }),
  dibatalkan: o.cancelled ? { waktu: o.cancelled.at, oleh: o.cancelled.actor, alasan: o.cancelled.reason } : null,
});
export const keKelas = (cabang: string, k: S['Class']): Kelas => ({ id: k.id, cabang_id: cabang, nama: k.name, kapasitas: k.capacity, pengajar: k.teacher ?? null, hari: k.days, mulai: k.from, selesai: k.until });
/** Pengaturan papan yang disimpan di tingkat usaha. */
export const keArea = (b: S['Board']): AreaMeja[] => b.areas.map((x) => ({ nama: x.name, meja: x.tables }));
export const kePapan = (b: S['Board']): Pick<Bisnis, 'jeda' | 'jam_ramai'> => ({
  jeda: b.gap_minutes, jam_ramai: b.peak_hours.map((x) => ({ hari: x.days, mulai: x.from, selesai: x.until, jenis: x.kind === 'percent' ? 'persen' : 'rupiah', nilai: x.value })),
});

const keTiket = (t: S['ScreenTicket']): Kerjaan => ({
  id: t.id, cabang_id: '', modul: 'dapur', nomor: t.number, judul: '', pelanggan: null, tahap: t.stage, mulai: null, tenggat: null, petugas: null, rincian: t.details, total: '0', dibayar: '0', status_bayar: 'belum', stok_keluar: false, stok_masuk: false,
  barang: t.lines.map((l) => ({ barang_id: null, nama: l.name, jumlah: l.quantity, satuan: l.unit, faktor: '1', harga: '0', total: '0', kembali: '0', ...(l.note && { catatan: l.note }) })),
  dibuat: t.created_at, ...(t.queued_at && { jejak: { Konfirmasi: t.queued_at } }), centang: t.ticks, ...(t.flow && { alur: t.flow }), dibatalkan: null,
});
const DOKUMEN = { penawaran: 'quote', surat_kerja: 'work', serah_terima: 'handover' } as const;
const JENIS_DOKUMEN = { quote: 'penawaran', work: 'surat_kerja', handover: 'serah_terima' } as const;
const keIsiDokumen = (c: S['DocumentContent']): IsiDokumen => ({
  usaha: c.business, tempat: c.place, telepon: c.phone, ...(c.recipient && { penerima: c.recipient }), nomor_pesanan: c.order_number, judul: c.title, baris: c.lines.map((x) => ({ nama: x.name, ket: x.detail, nilai: x.value, ...(x.price && { harga: x.price }) })),
  ...(c.discount && { potongan: c.discount }), ...(c.other && { lain: c.other }), ...keTambahan(c.charges), total: c.total, catatan: c.note, syarat: c.terms, penanda: c.signer,
});
const inti = (d: S['BusinessDocument'] | S['PublicDocument']) => ({ jenis: JENIS_DOKUMEN[d.kind], nomor: d.number, versi: d.revision, isi: keIsiDokumen(d.content), berlaku: d.valid_until ?? null, dibuat: d.created_at, disetujui: d.accepted_at ?? null });
const keDokumen = (d: S['BusinessDocument']): Dokumen => ({ ...inti(d), id: d.id, oleh: d.maker, dibagikan: d.shared });
const keUmum = (d: S['PublicDocument']): DokumenPublik => ({ ...inti(d), terbaru: d.latest, lewat: d.expired, batal: d.cancelled, zona_waktu: d.timezone, ...(d.identity && { hias: keHias(d.identity) }), ...(d.logo && { logo: `data:image/jpeg;base64,${d.logo}` }) });
const keAturan = (x: S['DocumentSettings']): AturanDokumen => ({ syarat: x.terms, penanda: x.signer, versi: x.version });
const keLayar = (x: S['KitchenScreen']): LayarDapur => ({ id: x.id, nama: x.name, dipasang: x.created_at, terlihat: x.last_seen_at ?? null });

export function buatKerja(alat: Pinjam): Partial<Layanan> {
  const versiTiket = new Map<string, number>(), langganan = new Map<string, S['Subscription']>();
  const lihatBulanan = (x: S['Subscription']): Bulanan => { langganan.set(x.id, x); return keBulanan(x); };
  const { minta, di, petugas, gagal, cabangTugas, kelas } = alat;
  const { cab, ambil, bisnisBaru } = alatCabang(alat);
  /** Yang terakhir dilihat layar. Perubahannya selalu dikirim bersama versi ini, jadi yang basi ditolak server. */
  const terakhir = new Map<string, S['Order']>();
  const lihat = (cabang: string) => (o: S['Order']): Kerjaan => { terakhir.set(o.id, o); return keKerjaan(cabang, o); };
  const lihatKelas = (cabang: string) => (k: S['Class']): Kelas => { kelas.set(k.id, k); return keKelas(cabang, k); };

  async function dapat(cabang: string, id: string): Promise<Hasil<S['Order']>> {
    const o = terakhir.get(id);
    if (o) return ok(o);
    const h = await minta<S['Order']>('GET', cab(cabang, `/orders/${id}`));
    if (h.ok) terakhir.set(id, h.data);
    return h;
  }
  /** Semua perubahan satu kerjaan lewat sini. */
  async function ubahan(cabang: string, id: string, sisa: string, kirim: object, isian: Record<string, string> = ISIAN): Promise<Hasil<Kerjaan>> {
    const o = await dapat(cabang, id);
    if (!o.ok) return o;
    return ubah(await minta<S['Order']>(sisa ? 'POST' : 'PUT', cab(cabang, `/orders/${id}${sisa}`), { isi: { ...kirim, version: o.data.version }, sekali: true, isian }), lihat(cabang));
  }
  /** Layar mengenal orang dari namanya, server dari nomornya. */
  async function orang(cabang: string, nama: string | null | undefined, kolom: string, lama?: { nama?: string; id?: string }): Promise<Hasil<string | undefined>> {
    if (!nama) return ok(undefined);
    if (lama?.id && lama.nama === nama) return ok(lama.id);
    const h = await petugas(cabang);
    if (!h.ok) return h;
    const id = h.data.find((x) => x.nama === nama)?.id;
    return id ? ok(id) : gagal('isian_salah', 'Cek lagi isiannya.', { [kolom]: 'Pilih dari daftar karyawan.' });
  }
  const isiKirim = (k: Omit<KirimKerjaan, 'dibayar' | 'cara_bayar'>, petugasnya: string | undefined) => ({
    title: k.judul, customer: k.pelanggan, total: k.total, delivery: k.ongkir, reason: isi(k.alasan), starts_at: isi(k.mulai), ends_at: isi(k.tenggat), assignee_id: petugasnya, class_id: isi(k.kelas_id),
    ...(k.barang && { lines: dariKeranjang({ isi: k.barang }).lines }), ...(k.rincian && { details: Object.fromEntries(Object.entries(k.rincian).filter(([, n]) => n)) }), ...(k.termin && { terms: k.termin.map((t) => ({ name: t.nama, amount: t.jumlah })) }),
  });
  const pindah = async (cabang: string, id: string, tahap: string): Promise<Hasil<Kerjaan>> => {
    /* Estimasi yang diubah sudah otomatis balik ke tahap ini, jadi tidak perlu dipindah lagi. */
    const o = await dapat(cabang, id);
    if (o.ok && o.data.stage === tahap && !o.data.cancelled) return ok(keKerjaan(cabang, o.data));
    return ubahan(cabang, id, '/move', { to: tahap } satisfies Omit<S['MoveOrderRequest'], 'version'>);
  };
  async function aturPapan(bisnis: string, bagian: string, kirim: unknown, isian: Record<string, string>): Promise<Hasil<Bisnis>> {
    const cabang = cabangTugas(bisnis);
    const c = cabang.find((x) => !x.resting && x.kind !== 'warehouse') ?? cabang[0];
    return bisnisBaru(bisnis, await minta('PUT', cab(c?.id ?? '-', `/board/${bagian}`), { isi: kirim, isian }));
  }

  return {
    dokumen: async (cabang, kerjaan) => ubah(await minta<S['BusinessDocuments']>('GET', cab(cabang, `/orders/${kerjaan}/documents`)), (h) => ({ isi: h.items.map(keDokumen), syarat: h.terms })),
    buatDokumen: async (cabang, kerjaan, x) => ubah(await minta<S['BusinessDocument']>('POST', cab(cabang, `/orders/${kerjaan}/documents`), { isi: { kind: DOKUMEN[x.jenis], note: x.catatan, terms: x.syarat, ...(x.berlaku && x.jenis === 'penawaran' && { valid_until: x.berlaku }), expected_revision: x.versi } satisfies S['AddDocumentRequest'], isian: { note: 'catatan', terms: 'syarat', valid_until: 'berlaku' } }), keDokumen),
    bagikanDokumen: async (cabang, kerjaan, id) => ubah(await minta<S['ReceiptLink']>('POST', cab(cabang, `/orders/${kerjaan}/documents/${id}/link`)), (h) => ({ kode: h.code })),
    cabutDokumen: async (cabang, kerjaan, id) => kosong(await minta('DELETE', cab(cabang, `/orders/${kerjaan}/documents/${id}/link`))),
    aturanDokumen: async (bisnis) => ubah(await minta<S['DocumentSettings']>('GET', di(bisnis, '/document-settings')), keAturan),
    aturDokumen: async (bisnis, x) => ubah(await minta<S['DocumentSettings']>('PUT', di(bisnis, '/document-settings'), { isi: { terms: x.syarat, signer: x.penanda, expected_version: x.versi } satisfies S['DocumentSettingsRequest'], isian: { terms: 'syarat', signer: 'penanda' } }), keAturan),
    halamanBooking: async (kode) => ubah(await minta<S['BookingPage']>('POST', '/v1/booking-page', { isi: { code: kode.trim() } satisfies S['BookingCodeRequest'] }), (h) => ({ usaha: h.business, cabang: h.outlet, zona_waktu: h.timezone, aturan: h.terms, ...(h.tax_name && { pajak_nama: h.tax_name }), hari: h.days, layanan: h.services.map((x) => ({ barang_id: x.product_id, satuan_id: x.unit_id, nama: x.name, satuan: x.unit, harga: x.price, menit: x.minutes })) })),
    jamBooking: async (kode, barang, satuan, hari) => ubah(await minta<S['BookingSlots']>('POST', '/v1/booking-slots', { isi: { code: kode.trim(), product_id: barang, unit_id: satuan, day: hari } satisfies S['BookingSlotsRequest'], isian: { product_id: 'layanan', day: 'hari' } }), (h) => h.items.map((x) => ({ waktu: x.at, kosong: x.free, harga: x.price }))),
    kirimBooking: async (x) => ubah(await minta<S['BookingState']>('POST', '/v1/bookings', { isi: { code: x.kode.trim(), id: x.id, product_id: x.barang_id, unit_id: x.satuan_id, starts_at: x.mulai, name: x.nama, phone: x.nomor_wa, note: x.catatan, total: x.total } satisfies S['SendBookingRequest'], isian: { product_id: 'layanan', name: 'nama', phone: 'nomor_wa', note: 'catatan' } }), keKeadaanBooking),
    keadaanBooking: async (kode, id) => ubah(await minta<S['BookingState']>('POST', '/v1/bookings/status', { isi: { code: kode.trim(), id } satisfies S['BookingStatusRequest'] }), keKeadaanBooking),
    booking: async (cabang) => ubah(await minta<S['Bookings']>('GET', cab(cabang, '/bookings')), keBooking),
    aturBooking: async (cabang, a) => ubah(await minta<S['Bookings']>('PUT', cab(cabang, '/bookings/settings'), { isi: { open: a.buka, days: a.hari, from: a.mulai, to: a.selesai, capacity: a.bareng, notice_hours: a.mepet, horizon_days: a.jauh, terms: a.aturan, services: a.layanan.map((l) => ({ product_id: l.barang_id, unit_id: l.satuan_id, minutes: l.menit })), expected_version: a.versi } satisfies S['BookingSettingsRequest'],
      isian: { from: 'mulai', capacity: 'bareng', notice_hours: 'mepet', horizon_days: 'jauh', terms: 'aturan', services: 'layanan' } }), keBooking),
    gantiTautanBooking: async (cabang) => ubah(await minta<S['Bookings']>('POST', cab(cabang, '/bookings/link')), keBooking),
    terimaBooking: async (cabang, id, { total, petugas: nama, ruangan }) => {
      const o = await orang(cabang, nama, 'petugas');
      if (!o.ok) return o;
      return kosong(await minta('POST', cab(cabang, `/bookings/${id}/approve`), { isi: { total, ...(o.data && { assignee_id: o.data }), ...(ruangan && { place: ruangan }) } satisfies S['ApproveBookingRequest'], isian: { assignee_id: 'petugas', 'details.ruangan': 'ruangan' } }));
    },
    tolakBooking: async (cabang, id, alasan) => kosong(await minta('POST', cab(cabang, `/bookings/${id}/reject`), { isi: { note: alasan } satisfies S['RejectPurchaseRequest'], isian: { note: 'alasan' } })),
    tutupHari: async (cabang, x) => ubah(await minta<S['BookingClosure']>('POST', cab(cabang, '/bookings/closures'), { isi: { day: x.hari, closed: x.tutup, reason: x.alasan } satisfies S['BookingClosureRequest'], isian: { day: 'hari', reason: 'alasan' } }), (h) => h.items.map((y) => ({ nama: y.name, nomor_wa: y.phone ?? null, judul: y.title, mulai: y.starts_at, dibatalin: y.cancelled }))),
    menuMeja: async (kode) => ubah(await minta<S['TableMenu']>('POST', '/v1/table-menu', { isi: { code: kode.trim() } satisfies S['TableMenuRequest'] }), (h) => ({ usaha: h.business, cabang: h.outlet, meja: h.table, biaya: keBiaya(h.charges), menu: h.items.map((x) => ({ id: x.id, nama: x.name, kelompok: x.category, satuan: x.units.map((u) => ({ id: u.id, nama: u.name, harga: u.price })) })) })),
    pesanMeja: async (x) => ubah(await minta<S['TableOrderState']>('POST', '/v1/table-orders', { isi: { code: x.kode.trim(), id: x.id, total: x.total, lines: x.baris.map((b) => ({ product_id: b.barang_id, unit_id: b.satuan_id, quantity: b.jumlah, note: b.catatan })) } satisfies S['SendTableOrderRequest'], isian: { lines: 'baris' } }), kePesanan),
    pesananMeja: async (kode, id) => ubah(await minta<S['TableOrderState']>('POST', '/v1/table-orders/status', { isi: { code: kode.trim(), id } satisfies S['TableOrderStatusRequest'] }), kePesanan),
    permintaanMeja: async (cabang) => ubah(await minta<S['TableOrders']>('GET', cab(cabang, '/table-orders')), (h) => ({ buka: h.open, siap: h.ready, isi: h.items.map((x) => ({ id: x.id, meja: x.table, area: x.area, status: STATUS_MEJA[x.status], waktu: x.at, baris: x.lines.map(keBarisMeja), total: x.total, total_kini: x.current_total ?? null, alasan: x.reason ?? null, pemutus: x.decider ?? null })) })),
    bukaPesanMeja: async (cabang, buka) => kosong(await minta('PUT', cab(cabang, '/table-orders/open'), { isi: { open: buka } satisfies S['OpenTableOrdersRequest'] })),
    terimaMeja: async (cabang, id, total) => ubah(await minta<S['TableOrderResult']>('POST', cab(cabang, `/table-orders/${id}/approve`), { isi: { total } satisfies S['ApproveTableOrderRequest'] }), (h) => ({ ke: h.order_id ? 'dapur' as const : 'kasir' as const })),
    tolakMeja: async (cabang, id, alasan) => kosong(await minta('POST', cab(cabang, `/table-orders/${id}/reject`), { isi: { note: alasan } satisfies S['RejectPurchaseRequest'], isian: { note: 'alasan' } })),
    kodeMeja: async (cabang) => ubah(await minta<S['TableCodes']>('GET', cab(cabang, '/table-codes')), keKodeMeja),
    gantiKodeMeja: async (cabang, meja) => ubah(await minta<S['TableCodes']>('POST', cab(cabang, '/table-codes'), { isi: { tables: meja } satisfies S['RenewTableCodesRequest'], isian: { tables: 'meja' } }), keKodeMeja),
    dokumenPublik: async (kode) => ubah(await minta<S['PublicDocument']>('POST', '/v1/documents', { isi: { code: kode.trim() } satisfies S['OpenDocumentRequest'] }), keUmum),
    setujuiDokumen: async (kode) => ubah(await minta<S['PublicDocument']>('POST', '/v1/documents/accept', { isi: { code: kode.trim() } satisfies S['OpenDocumentRequest'] }), keUmum),
    layarDapur: async (cabang) => ubah(await minta<S['KitchenScreens']>('GET', cab(cabang, '/kitchen-screens')), (h) => h.items.map(keLayar)),
    pasangLayar: async (cabang, { kode, nama }) => ubah(await minta<S['KitchenScreen']>('POST', cab(cabang, '/kitchen-screens'), { isi: { code: kode, name: nama } satisfies S['AddKitchenScreenRequest'], isian: { code: 'kode', name: 'nama' } }), keLayar),
    cabutLayar: async (cabang, id) => kosong(await minta('DELETE', cab(cabang, `/kitchen-screens/${id}`))),
    mintaKodeLayar: async () => ubah(await minta<S['ScreenCode']>('POST', '/v1/kitchen-screen/code'), (h) => ({ kode: h.code, sampai: h.expires_at })),
    isiLayar: async () => ubah(await minta<S['ScreenState']>('GET', '/v1/kitchen-screen'), (h) => {
      h.tickets.forEach((t) => versiTiket.set(t.id, t.version));
      return { terpasang: h.ready, nama: h.name, usaha: h.business, cabang: h.outlet, zona_waktu: h.timezone, kelompok: h.categories, tiket: h.tickets.map(keTiket), bagian: Object.fromEntries(h.tickets.map((t) => [t.id, t.lines.map((l) => l.category ?? null)])) };
    }),
    async geserTiket(id, isi) {
      const h = await minta<S['ScreenTicket']>('PUT', '/v1/kitchen-screen/ticket', { isi: { order_id: id, version: versiTiket.get(id) ?? 0, ...('tahap' in isi ? { to: isi.tahap } : { ticks: isi.centang }) } satisfies S['UpdateScreenTicketRequest'], isian: { to: 'tahap', ticks: 'centang' } });
      if (h.ok) versiTiket.set(id, h.data.version);
      return kosong(h);
    },
    async kerjaan(cabang, modul) {
      const daftar = (keadaan: string, cukup?: (o: S['Order']) => string) => ambil<S['Order'], S['Order']>(cab(cabang, `/orders?module=${encodeURIComponent(modul)}&state=${keadaan}`), (o) => o, cukup);
      const [jalan, selesai] = await Promise.all([daftar('open'), daftar('done', (o) => o.created_at)]);
      if (!jalan.ok) return jalan;
      if (!selesai.ok) return selesai;
      /* Yang baru saja selesai bisa kebaca di dua-duanya. */
      const semua = new Map<string, S['Order']>();
      for (const o of [...jalan.data.isi, ...selesai.data.isi]) if ((semua.get(o.id)?.version ?? 0) < o.version) semua.set(o.id, o);
      return ok({ isi: [...semua.values()].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).map(lihat(cabang)), berikutnya: null });
    },
    async tambahKerjaan(cabang, modul, k) {
      const o = await orang(cabang, k.petugas, 'petugas');
      if (!o.ok) return o;
      const kirim: S['AddOrderRequest'] = { module: modul, flow: isi(k.alur), ...isiKirim(k, o.data), ...(k.asal_id && { origin_id: k.asal_id }), discount: dariPotongan(k.diskon), ...(k.bahan && { materials: dariBahan(k.bahan) }), ...(Number(k.dibayar) !== 0 && { paid: k.dibayar, method: uang(k.cara_bayar) as 'cash' }) };
      return ubah(await minta<S['Order']>('POST', cab(cabang, '/orders'), { isi: kirim, sekali: true, isian: ISIAN }), lihat(cabang));
    },
    async ubahKerjaan(cabang, id, k) {
      const lama = await dapat(cabang, id);
      if (!lama.ok) return lama;
      const o = await orang(cabang, k.petugas, 'petugas', { nama: lama.data.assignee, id: lama.data.assignee_id });
      if (!o.ok) return o;
      return ubahan(cabang, id, '', { ...isiKirim(k, o.data), ...(k.diskon !== undefined && { discount: dariPotongan(k.diskon) ?? TANPA_DISKON }) } satisfies Omit<S['UpdateOrderRequest'], 'version'>);
    },
    ubahTahap: pindah,
    majukan: pindah,
    catatKerjaan: (cabang, id, { centang, rincian, revisi }) => ubahan(cabang, id, '/notes', { ticks: centang, details: rincian, revisions: revisi } satisfies Omit<S['NoteOrderRequest'], 'version'>),
    catatBahan: (cabang, id, bahan) => ubahan(cabang, id, '/materials', { materials: dariBahan(bahan) } satisfies Omit<S['OrderMaterialsRequest'], 'version'>),
    bulanan: async (cabang, modul) => ubah(await minta<S['SubscriptionList']>('GET', cab(cabang, `/subscriptions?module=${encodeURIComponent(modul)}`)), (h) => ({ isi: h.items.map(lihatBulanan), berikutnya: null })),
    async tambahBulanan(cabang, modul, k) {
      const o = await orang(cabang, k.petugas, 'petugas');
      if (!o.ok) return o;
      return ubah(await minta<S['Subscription']>('POST', cab(cabang, '/subscriptions'), { isi: { module: modul, title: k.judul, customer_id: k.pelanggan_id, assignee_id: o.data, price: k.harga, bill_day: Number.isInteger(k.tanggal) ? k.tanggal : 0 } satisfies S['SubscriptionInput'], sekali: true, isian: ISIAN_BULANAN }), lihatBulanan);
    },
    async ubahBulanan(cabang, id, k) {
      const lama = langganan.get(id);
      const o = await orang(cabang, k.petugas, 'petugas', { nama: lama?.assignee, id: lama?.assignee_id });
      if (!o.ok) return o;
      return ubah(await minta<S['Subscription']>('PUT', cab(cabang, `/subscriptions/${id}`), { isi: { version: lama?.version ?? 1, title: k.judul, assignee_id: o.data, price: k.harga, bill_day: Number.isInteger(k.tanggal) ? k.tanggal : 0, status: KE_BULANAN[k.status] } satisfies S['UpdateSubscriptionRequest'], sekali: true, isian: ISIAN_BULANAN }), lihatBulanan);
    },
    tambahPesanan: (cabang, id, baris) => ubahan(cabang, id, '/lines', { lines: dariKeranjang({ isi: baris }).lines } satisfies Omit<S['AddOrderLinesRequest'], 'version'>),
    kirimBarang: (cabang, id, jumlah) => ubahan(cabang, id, '/shipments', { quantities: jumlah } satisfies Omit<S['QuantitiesRequest'], 'version'>),
    terimaKiriman: (cabang, id, { jumlah, alasan, cara }) => ubahan(cabang, id, '/receipt', { quantities: jumlah, reason: alasan, ...(cara && { refund_method: uang(cara) as 'cash' }) } satisfies Omit<S['ReceiveOrderRequest'], 'version'>, { refund_method: 'cara' }),
    serahkanSewa: (cabang, id, { jaminan, cara, kondisi, centang }) => ubahan(cabang, id, '/handover', { condition: kondisi, ticks: centang, ...(Number(jaminan || 0) !== 0 && { deposit: jaminan, method: uang(cara) as 'cash' }) } satisfies Omit<S['HandOverRequest'], 'version'>),
    terimaSewa: (cabang, id, { denda, alasan, cara, centang, rawat, jumlah, hilang }) => ubahan(cabang, id, '/return', { care: rawat, lost: !!hilang, penalty: denda || '0', reason: alasan, method: uang(cara) as 'cash', ticks: centang, quantities: jumlah } satisfies Omit<S['ReturnRentalRequest'], 'version'>),
    siapSewa: (cabang, id) => ubahan(cabang, id, '/ready', {}),
    ambilSebagian: (cabang, id, jumlah) => ubahan(cabang, id, '/pickups', { quantities: jumlah } satisfies Omit<S['QuantitiesRequest'], 'version'>),
    absen: (cabang, id, tanggal, batal = false) => ubahan(cabang, id, '/attendance', { day: tanggal, undo: batal } satisfies Omit<S['AttendOrderRequest'], 'version'>),
    rencanakan: (cabang, id) => ubahan(cabang, id, '/production', {}),
    bayarKerjaan: (cabang, id, jumlah, cara) => ubahan(cabang, id, '/payments', { amount: jumlah, method: uang(cara) as 'cash' } satisfies Omit<S['PayOrderRequest'], 'version'>),
    batalkanKerjaan: (cabang, id, { alasan, uang_kembali, biaya, terpakai }) => ubahan(cabang, id, '/cancel', { reason: alasan, used: !!terpakai, fee: isi(biaya), ...(uang_kembali && { refund_method: uang(uang_kembali) as 'cash' }) } satisfies Omit<S['CancelOrderRequest'], 'version'>),
    aturDiskon: (cabang, id, { diskon, alasan }) => ubahan(cabang, id, '/discount', { discount: dariPotongan(diskon), reason: isi(alasan) } satisfies Omit<S['DiscountOrderRequest'], 'version'>),
    async hapusKerjaan(cabang, id) {
      const o = await dapat(cabang, id);
      if (!o.ok) return o;
      const h = await minta('DELETE', cab(cabang, `/orders/${id}?expected_version=${o.data.version}`));
      if (h.ok) terakhir.delete(id);
      return kosong(h);
    },
    async pesan(cabang, k) {
      const rincian = Object.fromEntries(Object.entries(k.rincian ?? {}).filter(([, n]) => n));
      return ubah(await minta<S['Order']>('POST', cab(cabang, '/kitchen-orders'), { isi: { cart: dariKeranjang(k), details: rincian, flow: isi(k.alur) } satisfies S['KitchenOrderRequest'], sekali: true, isian: { flow: 'alur' } }), lihat(cabang));
    },

    async simpanKelas(cabang, id, k) {
      const lama = id ? kelas.get(id) : undefined;
      const o = await orang(cabang, k.pengajar, 'pengajar', { nama: lama?.teacher, id: lama?.teacher_id });
      if (!o.ok) return o;
      /* Isian yang kosong tidak bisa dikirim sebagai angka, jadi dikirim nol supaya server yang menolak. */
      const kirim: S['ClassInput'] = { name: k.nama, capacity: Number.isInteger(k.kapasitas) ? k.kapasitas : 0, days: k.hari, from: k.mulai, until: k.selesai, teacher_id: o.data };
      return ubah(await minta<S['Class']>(id ? 'PUT' : 'POST', cab(cabang, id ? `/classes/${id}?expected_version=${lama?.version ?? 1}` : '/classes'), { isi: kirim, sekali: !id, isian: ISIAN_KELAS }), lihatKelas(cabang));
    },
    hapusKelas: async (cabang, id) => kosong(await minta('DELETE', cab(cabang, `/classes/${id}?expected_version=${kelas.get(id)?.version ?? 1}`))),
    async isiOtomatis(cabang, form, teks) {
      const CEK = { price: 'harga', cost: 'modal', quantity: 'jumlah', total: 'total', tiers: 'tingkat' } as const;
      return ubah(await minta<S['AssistResult']>('POST', cab(cabang, '/assist'), { isi: { form: ({ barang: 'products', belanja: 'purchase', meja: 'tables' } as const)[form], text: teks } satisfies S['AssistRequest'], isian: { text: 'teks' } }), (h) => ({
        cadangan: h.backup, dilewati: h.skipped, pemasok: h.supplier, area: h.areas.map((x) => ({ nama: x.name, banyak: x.count, mulai: x.first ?? null })),
        baris: h.items.map((x) => ({ nama: x.name, satuan: x.unit, kelompok: x.category, harga: x.price ?? null, modal: x.cost ?? null, jumlah: x.quantity ?? null, total: x.total ?? null, tingkat: x.tiers.map((t) => ({ min: t.min, harga: t.price })), cek: x.check.flatMap((k) => CEK[k as keyof typeof CEK] ?? []) })),
      }));
    },
    aturMeja: async (cabang, area) => bisnisBaru(alat.bisnisDari(cabang)?.id ?? '-', await minta('PUT', cab(cabang, '/board/tables'), { isi: { areas: area.map((x) => ({ name: x.nama, tables: x.meja })) } satisfies S['SetTablesRequest'] })),
    aturJeda: (bisnis, menit) => (Number.isInteger(menit) ? aturPapan(bisnis, 'gap', { minutes: menit } satisfies S['SetGapRequest'], { minutes: 'jeda' }) : Promise.resolve(gagal('isian_salah', 'Cek lagi isiannya.', { jeda: 'Isi 0 sampai 120 menit.' }))),
    aturJamRamai: (bisnis, aturan) => aturPapan(bisnis, 'peak-hours', { rules: aturan.map((x) => ({ days: x.hari, from: x.mulai, until: x.selesai, kind: x.jenis === 'persen' ? 'percent' as const : 'amount' as const, value: x.nilai })) } satisfies S['SetPeakHoursRequest'],
      { rules: 'ramai', ...Object.fromEntries(aturan.map((_, n) => [`rules.${n}`, `ramai.${n}`])) }),
  };
}
