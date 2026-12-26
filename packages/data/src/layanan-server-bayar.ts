/**
 * Paket, tagihan, fitur tambahan, bantuan, dan alat kasir dari server. Isinya cuma penerjemah.
 * Harga, potongan, jatah, dan status lunas selalu diputuskan server. Layar nggak pernah bisa bilang "udah dibayar".
 */
import { pecahAlat } from './alat';
import { PENGATURAN } from './pengaturan';
import type { components } from './server.gen';
import type { Bantuan, GayaNota, Hasil, HiasNota, Layanan, PaketKu, Pembayaran, PesananAlat, StatusAlat, TambahanKu, TambahanUsaha, TawaranPaket, TawaranTambahan, UntukBayar } from './tipe';

/* Cuma tipe, jadi nggak bikin impornya muter. */
type Alat = import('./layanan-server-toko').Alat;
type S = components['schemas'];
type Pinjam = Pick<Alat, 'minta' | 'di'>;

const BAYAR = { pending: 'menunggu', review: 'dicek', paid: 'lunas', failed: 'gagal', expired: 'lewat', cancelled: 'batal', refunded: 'dikembalikan' } as const;
const SESI = { choosing: 'pilih', proposed: 'nunggu', offered: 'tawaran', set: 'terjadwal', running: 'jalan', checking: 'periksa', done: 'selesai', cancelled: 'batal' } as const;
const APA = { usul: 'propose', pilih: 'pick', ganti: 'move', jadwal_lagi: 'again', minta_balik: 'refund', beres: 'done', belum: 'undone' } as const;
const TIKET = { new: 'baru', working: 'proses', waiting: 'tunggu', done: 'selesai' } as const;
const KHUSUS = { offered: 'ditawarkan', building: 'dibuat', ready: 'siap', running: 'jalan', rejected: 'ditolak' } as const;
const PESANAN: Record<string, StatusAlat> = { requested: 'diminta', quoted: 'menunggu', paid: 'dibayar', preparing: 'disiapkan', shipped: 'dikirim', received: 'diterima', done: 'selesai', cancelled: 'batal' };
const KLAIM = { checking: 'dicek', repairing: 'diperbaiki', replaced: 'diganti', rejected: 'ditolak' } as const;
const LANGKAH = { batal: 'cancel', terima: 'receive', tes_cetak: 'test_print' } as const;
export const GAYA = { standard: 'biasa', tint: 'lembut', bold: 'tebal', neat: 'rapi', framed: 'bingkai' } as const satisfies Record<string, GayaNota>;
export const keHias = (h: S['ReceiptIdentity']): HiasNota => ({ tagline: h.tagline, instagram: h.instagram, tiktok: h.tiktok, facebook: h.facebook, web: h.website, bentuk: h.shape === 'torn' ? 'gerigi' : 'halus' });
export const dariHias = (h: HiasNota): S['ReceiptIdentity'] => ({ tagline: h.tagline, instagram: h.instagram, tiktok: h.tiktok, facebook: h.facebook, website: h.web, shape: h.bentuk === 'gerigi' ? 'torn' : 'soft' });
export const KE_GAYA = { biasa: 'standard', lembut: 'tint', tebal: 'bold', rapi: 'neat', bingkai: 'framed' } as const satisfies Record<GayaNota, string>;

const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data });
const ubah = <A, B>(h: Hasil<A>, f: (a: A) => B): Hasil<B> => (h.ok ? ok(f(h.data)) : h);
/* Namanya bisa diganti tim dari admin, jadi dibaca tiap dipakai. */
const PAKET = (): { kunci: string; nama: string }[] => [...PENGATURAN.paket, PENGATURAN.khusus];
const kunciPaket = (nama: string) => PAKET().find((p) => p.nama === nama)?.kunci ?? nama;
const namaPaket = (kunci: string) => PAKET().find((p) => p.kunci === kunci)?.nama ?? kunci;

const keBaris = (b: S['BillingLine'][]) => b.map((x) => ({ judul: x.title, ket: x.note, jumlah: x.amount }));
function dariMinta(u: UntukBayar): S['BillingRequest'] {
  switch (u.jenis) {
    case 'paket': return { kind: 'plan', plan: kunciPaket(u.paket), months: u.lama, now: !!u.sekarang };
    case 'tambahan': return { kind: 'addon', addon: u.kunci, outlets: u.punya ? [] : u.cabang, count: u.jumlah, remind: u.perpanjang, ...(u.punya && { grant_id: u.punya }) };
    case 'alat': return { kind: 'hardware', order_id: u.pesanan };
    case 'khusus': return { kind: 'custom', ticket_id: u.tiket };
  }
}
function keMinta(r: S['BillingRequest']): UntukBayar {
  switch (r.kind) {
    case 'plan': return { jenis: 'paket', paket: namaPaket(r.plan ?? ''), lama: (r.months ?? 1) as 1 | 6 | 12, sekarang: r.now };
    case 'custom': return { jenis: 'khusus', tiket: r.ticket_id ?? '' };
    case 'hardware': return { jenis: 'alat', pesanan: r.order_id ?? '' };
    default: return { jenis: 'tambahan', kunci: r.addon ?? '', cabang: r.outlets ?? [], jumlah: r.count ?? 1, perpanjang: r.remind ?? false, punya: r.grant_id ?? null };
  }
}
const kePembayaran = (p: S['BillingPayment']): Pembayaran => ({
  id: p.id, nomor: p.number, dibuat: p.created_at, berlaku: p.expires_at, judul: p.lines[0]?.title ?? p.number, baris: keBaris(p.lines), total: p.total,
  /* Uangnya masuk tapi lagi diperiksa tim, jadi belum boleh dibilang beres. */ status: p.held ? 'dicek' : BAYAR[p.status],
  cara: p.method, dibayar: p.paid_at, untuk: keMinta(p.request), alamat_bayar: p.pay_url,
  biaya: p.fee, bisa_bayar: p.payable, kode_bayar: p.pay_code, kode_sampai: p.pay_until,
  balik: p.refunds.map((b) => ({ jumlah: b.amount, status: b.status === 'sent' ? 'dikirim' : 'proses', cara: b.method, bukti: b.proof, dibuat: b.created_at, dikirim: b.sent_at })),
});
const keTagihan = (p: S['BillingPayment']) => ({ id: p.id, nomor: p.number, waktu: p.paid_at ?? p.created_at, baris: keBaris(p.lines), total: p.total });
const kePaketKu = (b: S['Billing']): PaketKu => ({
  langganan: {
    paket: b.plan.name, status: ({ trial: 'coba', active: 'aktif', grace: 'tenggang', read_only: 'baca_saja' } as const)[b.plan.status], berakhir: b.plan.end_at,
    ...(b.paid && { nilai: { harga: b.paid.price, mulai: b.paid.from } }),
    ...(b.next && { berikut: { paket: namaPaket(b.next.key), mulai: b.next.start_at, berakhir: b.next.end_at, nilai: { harga: b.next.price, mulai: b.next.from } } }),
    ...(b.custom && { khusus: { nama: b.custom.name, sewa: b.custom.rent, cabang: b.custom.outlet_limit, karyawan: b.custom.staff_limit, tiket: b.custom.ticket_id } }),
  },
  dipakai: { cabang: b.outlets, karyawan: b.staff }, jatah: { cabang: b.plan.outlet_limit, karyawan: b.plan.staff_limit }, tagihan: b.payments.map(keTagihan), dibuka: b.open,
});
function keTambahan(b: S['Billing']): TambahanUsaha {
  const punya: TambahanKu[] = b.addons.map((g) => ({ id: g.id, kunci: g.sku, cabang_id: g.outlet_id, dibeli: g.bought_at, sampai: g.until, perpanjang: g.remind, saldo: null, jumlah: g.quantity }));
  /* Kuota dompetnya satu per fitur, jadi nomornya pakai nama fiturnya. */
  const kuota: TambahanKu[] = b.credits.map((c) => ({ id: c.sku, kunci: c.sku, cabang_id: null, dibeli: '', sampai: null, perpanjang: false, saldo: c.balance, jumlah: 1 }));
  return { punya: [...punya, ...kuota], tagihan: b.payments.map(keTagihan), dijual: b.sellable, dibuka: b.open };
}
const keTawaranPaket = (q: S['BillingQuote']): TawaranPaket => ({ baris: keBaris(q.lines), total: q.total, mulai: q.start_at, sampai: q.until ?? q.start_at, langsung: q.direct, berlaku: q.valid_until, biaya: q.fee, bisa_bayar: q.payable });
const keBantuan = (t: S['Ticket']): Bantuan => ({
  id: t.id, nomor: t.number, judul: t.title, kelompok: t.category, status: TIKET[t.status], mendesak: t.urgent, dibuat: t.created_at,
  pesan: t.messages.map((m) => ({ id: m.id, waktu: m.created_at, dari: m.sender === 'team' ? 'tim' : 'pelanggan', oleh: m.name, isi: m.body })),
  ...(t.setups && { sesi: t.setups.map((x) => ({ id: x.id, urut: x.number, status: SESI[x.status], pilihan: x.options, mulai: x.starts_at ?? null, tim: x.team, beres: x.ticks, catatan: x.note, ganti: x.moves_left, dibayar: x.refundable, minta_balik: x.refund_asked, versi: x.version })) }),
  tawaran: t.offer ? { nama: t.offer.name, isi: t.offer.items, sewa: t.offer.rent, cabang: t.offer.outlet_limit, karyawan: t.offer.staff_limit, status: KHUSUS[t.offer.status] } : null,
});
const kePesanan = (o: S['HardwareOrder']): PesananAlat => ({
  id: o.id, nomor: o.number, dibuat: o.created_at, baris: o.lines.map((b) => ({ nama: b.name, jumlah: b.qty })), isi: o.devices, alamat: o.address, catatan: o.note, total: o.total ?? null, status: PESANAN[o.status]!, kurir: o.courier, resi: o.tracking,
  garansi: o.warranties.map((g) => ({ alat: g.device, sampai: g.until })), klaim: o.claims.map((k) => ({ id: k.id, waktu: k.created_at, alat: k.device, masalah: k.problem, status: KLAIM[k.status], jawaban: k.answer })),
  riwayat: o.history.flatMap((r) => (PESANAN[r.status] ? [{ waktu: r.at, status: PESANAN[r.status]! }] : [])),
});

export function buatBayar({ minta, di }: Pinjam) {
  const uang = (bisnis: string, sisa = '') => di(bisnis, `/billing${sisa}`);
  const tiket = (bisnis: string, sisa = '') => di(bisnis, `/support/tickets${sisa}`);
  const alat = (bisnis: string, sisa = '') => di(bisnis, `/hardware/orders${sisa}`);
  const e = encodeURIComponent;
  const buka = (bisnis: string) => minta<S['Billing']>('GET', uang(bisnis));
  const tawar = (bisnis: string, u: UntukBayar) => minta<S['BillingQuote']>('POST', uang(bisnis, '/quotes'), { isi: dariMinta(u), sekali: true });
  return {
    paketKu: async (bisnis) => ubah(await buka(bisnis), kePaketKu),
    tambahanUsaha: async (bisnis) => ubah(await buka(bisnis), keTambahan),
    tawarPaket: async (bisnis, isi) => ubah(await tawar(bisnis, { jenis: 'paket', ...isi }), keTawaranPaket),
    tawarKhusus: async (bisnis, id) => ubah(await tawar(bisnis, { jenis: 'khusus', tiket: id }), keTawaranPaket),
    tawarTambahan: async (bisnis, isi) => ubah(await tawar(bisnis, { jenis: 'tambahan', ...isi }), (q): TawaranTambahan => ({
      baris: keBaris(q.lines), total: q.total, sampai: q.until, berikutnya: q.next_at ? { tanggal: q.next_at, jumlah: q.next_amount } : null, biaya_lain: null, berlaku: q.valid_until, biaya: q.fee, bisa_bayar: q.payable,
    })),
    cobaPaket: async (bisnis, paket) => ubah(await minta<S['Billing']>('PUT', uang(bisnis, '/trial-plan'), { isi: { plan: kunciPaket(paket) } satisfies S['TrialPlanRequest'] }), kePaketKu),
    aturPerpanjang: async (bisnis, id, nyala) => ubah(await minta<S['Billing']>('PUT', uang(bisnis, `/addons/${e(id)}/reminder`), { isi: { enabled: nyala } satisfies S['ReminderRequest'] }), keTambahan),
    pembayaran: async (bisnis) => ubah(await minta<S['BillingPaymentList']>('GET', uang(bisnis, '/payments')), (h) => h.items.map(kePembayaran)),
    mulaiBayar: async (bisnis, { untuk, id_kirim, tagih }) => ubah(await minta<S['BillingPayment']>('POST', uang(bisnis, '/payments'), { isi: { request: dariMinta(untuk), expected_total: tagih } satisfies S['StartPaymentRequest'], kunci: id_kirim }), kePembayaran),
    cekBayar: async (bisnis, id) => ubah(await minta<S['BillingPayment']>('GET', uang(bisnis, `/payments/${e(id)}`)), kePembayaran),
    bukaBayar: async (bisnis, id) => ubah(await minta<S['BillingPayment']>('POST', uang(bisnis, `/payments/${e(id)}/page`)), kePembayaran),
    tawarAlat: async (bisnis, id) => ubah(await tawar(bisnis, { jenis: 'alat', pesanan: id }), keTawaranPaket),
    batalBayar: async (bisnis, id) => ubah(await minta<S['BillingPayment']>('POST', uang(bisnis, `/payments/${e(id)}/cancel`)), kePembayaran),

    bantuan: async (bisnis) => ubah(await minta<S['TicketList']>('GET', tiket(bisnis)), (h) => h.items.map(keBantuan)),
    kirimBantuan: async (bisnis, { kelompok, judul, isi, mendesak }) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis), { isi: { category: kelompok, title: judul, body: isi, urgent: !!mendesak } satisfies S['SendTicketRequest'], sekali: true, isian: { category: 'kelompok', title: 'judul', body: 'isi' } }), keBantuan),
    balasBantuan: async (bisnis, id, isi) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/messages`), { isi: { body: isi } satisfies S['ReplyTicketRequest'], sekali: true, isian: { body: 'isi' } }), keBantuan),
    tutupBantuan: async (bisnis, id) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/close`)), keBantuan),
    jawabKhusus: async (bisnis, id, setuju) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/offer-answer`), { isi: { agree: setuju } satisfies S['OfferAnswerRequest'] }), keBantuan),
    langkahSesi: async (bisnis, id, sesi, { apa, waktu, catatan, versi }) => ubah(await minta<S['Ticket']>('PUT', tiket(bisnis, `/${e(id)}/setup`), { isi: { session_id: sesi, action: APA[apa], version: versi, ...(waktu && { times: waktu }), ...(catatan !== undefined && { note: catatan }) } satisfies S['ChangeSetupRequest'], isian: { times: 'waktu', note: 'catatan' } }), keBantuan),
    kabarTim: async (bisnis) => ubah(await minta<S['NoticeList']>('GET', di(bisnis, '/notices')), (h) => h.items.map((k) => ({ id: k.id, judul: k.title, isi: k.body, nada: k.important ? 'penting' : 'biasa' }))),

    pesananAlat: async (bisnis) => ubah(await minta<S['HardwareOrderList']>('GET', alat(bisnis)), (h) => h.items.map(kePesanan)),
    async pesanAlat(bisnis, { set, barang, alamat, catatan, yakin, id_kirim }) {
      if (!Object.values(pecahAlat({ set, barang })).some((n) => n > 0)) return { ok: false, galat: { kode: 'isian_salah', pesan: 'Pilih dulu alatnya.', isian: {}, request_id: '' } };
      const isi: S['OrderHardwareRequest'] = { bundles: set, items: barang, address: alamat, note: catatan, sure: !!yakin };
      return ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis), { isi, kunci: id_kirim, isian: { sure: 'yakin', items: 'barang', bundles: 'set' } }), kePesanan);
    },
    ubahPesananAlat: async (bisnis, id, aksi) => ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis, `/${e(id)}/actions`), { isi: { action: LANGKAH[aksi] } satisfies S['HardwareActionRequest'] }), kePesanan),
    klaimAlat: async (bisnis, id, { alat: k, masalah }) => ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis, `/${e(id)}/claims`), { isi: { device: k, problem: masalah } satisfies S['HardwareClaimRequest'], sekali: true, isian: { device: 'alat', problem: 'masalah' } }), kePesanan),
  } satisfies Partial<Layanan>;
}
