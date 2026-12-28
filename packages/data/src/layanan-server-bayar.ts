/**
 * Paket, tagihan, fitur tambahan, bantuan, dan alat kasir dari server. Isinya cuma penerjemah.
 * Harga, potongan, jatah, dan status lunas selalu diputuskan server. Layar nggak pernah bisa bilang "udah dibayar".
 */
import { pecahAlat } from './alat';
import { PENGATURAN } from './pengaturan';
import type { components } from './server.gen';
import type { AlasanBalik, Bantuan, GayaNota, Hasil, HiasNota, Layanan, PaketKu, Pembayaran, PesananAlat, StatusAlat, TambahanKu, TambahanUsaha, TawaranKhusus, TawaranPaket, TawaranTambahan, TujuanBalik, UangBalikKu, UntukBayar } from './tipe';

/* Cuma tipe, jadi nggak bikin impornya muter. */
type Alat = import('./layanan-server-toko').Alat;
type S = components['schemas'];
type Pinjam = Pick<Alat, 'minta' | 'di'>;

const BAYAR = { pending: 'menunggu', review: 'dicek', paid: 'lunas', failed: 'gagal', expired: 'lewat', cancelled: 'batal', refunded: 'dikembalikan' } as const;
const SESI = { choosing: 'pilih', proposed: 'nunggu', offered: 'tawaran', set: 'terjadwal', running: 'jalan', checking: 'periksa', done: 'selesai', cancelled: 'batal' } as const;
const APA = { usul: 'propose', pilih: 'pick', ganti: 'move', jadwal_lagi: 'again', minta_balik: 'refund', beres: 'done', belum: 'undone' } as const;
const TIKET = { new: 'baru', working: 'proses', waiting: 'tunggu', done: 'selesai' } as const;
const KHUSUS = { offered: 'ditawarkan', building: 'dibuat', ready: 'siap', running: 'jalan', rejected: 'ditolak', awaiting: 'menunggu', trying: 'dicoba', failed: 'gagal' } as const;
const PESANAN: Record<string, StatusAlat> = { requested: 'diminta', quoted: 'menunggu', paid: 'dibayar', ordered: 'dibeli', preparing: 'disiapkan', shipped: 'dikirim', received: 'diterima', done: 'selesai', cancelled: 'batal' };
const KLAIM = { checking: 'dicek', remote: 'jauh', sending: 'kirim', repairing: 'diperbaiki', replaced: 'diganti', money: 'uang', rejected: 'ditolak', finished: 'selesai' } as const;
const RUSAK = { broken: 'rusak', wrong: 'salah', missing: 'kurang' } as const;
const KE_RUSAK = { rusak: 'broken', salah: 'wrong', kurang: 'missing' } as const;
const LAPOR = { kirim: 'send', jalan: 'working', ulang: 'again' } as const;
const LANGKAH_KHUSUS = { pas: 'fits', belum_pas: 'unfit', batal: 'cancel' } as const;
const ALASAN = { double: 'dobel', held: 'ditahan', changed: 'berubah', cancel_order: 'batal_alat', damaged: 'alat_rusak', broken: 'nggak_bisa', undelivered: 'nggak_jadi', other: 'lain' } as const satisfies Record<S['MoneyReturn']['reason'] & string, AlasanBalik>;
const KE_ALASAN = Object.fromEntries(Object.entries(ALASAN).map(([a, b]) => [b, a])) as Record<AlasanBalik, keyof typeof ALASAN>;
const MINTA_BALIK = { asked: 'diajukan', checking: 'dicek', approved: 'disetujui', sent: 'dikirim', refused: 'ditolak', cancelled: 'dibatalin' } as const;
const CAIR = { asked: 'diminta', approved: 'disetujui', sent: 'dikirim', refused: 'ditolak', failed: 'gagal', cancelled: 'dibatalin' } as const;
const GERAK = { refund: 'masuk', pay: 'bayar', withdraw: 'cair', back: 'balik' } as const;
const APA_BALIK = { batal: 'cancel', ulang: 'again', tujuan: 'target' } as const;
const keTujuan = (t: TujuanBalik) => (t === 'saldo' ? 'balance' : 'bank');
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
/** `simulated` ditulis di sini sampai server.gen.ts dibuat ulang dari contracts/openapi.yaml. */
const kePembayaran = (p: S['BillingPayment'] & { simulated?: boolean }): Pembayaran => ({
  id: p.id, nomor: p.number, dibuat: p.created_at, berlaku: p.expires_at, judul: p.lines[0]?.title ?? p.number, baris: keBaris(p.lines), total: p.total,
  /* Uangnya masuk tapi lagi diperiksa tim, jadi belum boleh dibilang beres. */ status: p.held ? 'dicek' : BAYAR[p.status],
  cara: p.method, dibayar: p.paid_at, untuk: keMinta(p.request), alamat_bayar: p.pay_url, simulasi: !!p.simulated,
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
  const punya: TambahanKu[] = b.addons.map((g) => ({ id: g.id, kunci: g.sku, cabang_id: g.outlet_id, dibeli: g.bought_at, sampai: g.until, perpanjang: g.remind, saldo: null, jumlah: g.quantity, isi: g.pack }));
  /* Kuota dompetnya satu per fitur, jadi nomornya pakai nama fiturnya. */
  const kuota: TambahanKu[] = b.credits.map((c) => ({ id: c.sku, kunci: c.sku, cabang_id: null, dibeli: '', sampai: null, perpanjang: false, saldo: c.balance, jumlah: 1 }));
  return { punya: [...punya, ...kuota], tagihan: b.payments.map(keTagihan), dijual: b.sellable, dibuka: b.open };
}
const keTawaranPaket = (q: S['BillingQuote']): TawaranPaket => ({ baris: keBaris(q.lines), total: q.total, mulai: q.start_at, sampai: q.until ?? q.start_at, langsung: q.direct, berlaku: q.valid_until, biaya: q.fee, bisa_bayar: q.payable, titipan: q.deposit });
const keBantuan = (t: S['Ticket']): Bantuan => ({
  id: t.id, nomor: t.number, judul: t.title, kelompok: t.category, status: TIKET[t.status], mendesak: t.urgent, dibuat: t.created_at,
  pesan: t.messages.map((m) => ({ id: m.id, waktu: m.created_at, dari: m.sender === 'team' ? 'tim' : 'pelanggan', oleh: m.name, isi: m.body })),
  ...(t.setups && { sesi: t.setups.map((x) => ({ id: x.id, urut: x.number, status: SESI[x.status], pilihan: x.options, mulai: x.starts_at ?? null, tim: x.team, beres: x.ticks, catatan: x.note, ganti: x.moves_left, dibayar: x.refundable, minta_balik: x.refund_asked, versi: x.version })) }),
  tawaran: t.offer ? keTawaranKhusus(t.offer) : null,
});
const keTawaranKhusus = (o: S['CustomOffer']): TawaranKhusus => ({
  nama: o.name, isi: o.items, sewa: o.rent, cabang: o.outlet_limit, karyawan: o.staff_limit, status: KHUSUS[o.status], alur: o.flow, tidak_termasuk: o.excludes, tanggal_jadi: o.due_on ?? null, berlaku: o.expires_at ?? null, lewat: o.expired, min_bulan: o.min_months, bayar_dulu: o.prepaid,
  jadi: o.built, kabar: o.news, kabar_pada: o.news_at ?? null, dicoba_sampai: o.trial_until ?? null, titipan: o.deposit_id ?? null,
});
const keUangBalik = (h: S['MoneyReturns']): UangBalikKu => ({
  daftar: h.items.map((x) => ({
    id: x.id, pembayaran: x.payment_id, nomor: x.number, judul: x.title, alasan: ALASAN[x.reason as keyof typeof ALASAN], cerita: x.story, tujuan: x.target === 'balance' ? 'saldo' : 'rekening', status: MINTA_BALIK[x.status], oleh_tim: x.by_team, dibuat: x.created_at,
    jumlah: x.amount, potongan: x.fee, biarkan: x.keep, jawaban: x.answer, cara: x.method, bukti: x.proof, dikirim: x.sent_at, terkunci: x.locked, gagal: x.failed_at, bisa_ulang: x.can_again, catatan_ulang: x.again_note, versi: x.version,
  })),
  rekening: h.account && { bank: h.account.bank, akhir: h.account.last4, siap: h.account.ready_at }, saldo: h.balance,
  gerak: h.entries.map((x) => ({ jenis: GERAK[x.kind], jumlah: x.amount, ket: x.note, waktu: x.created_at })),
  cair: h.withdrawals.map((x) => ({ id: x.id, jumlah: x.amount, status: CAIR[x.status], bank: x.bank, akhir: x.last4, dibuat: x.created_at, dikirim: x.sent_at, cara: x.method, bukti: x.proof, jawaban: x.answer })),
});
const kePesanan = (o: S['HardwareOrder']): PesananAlat => ({
  id: o.id, nomor: o.number, dibuat: o.created_at, baris: o.lines.map((b) => ({ nama: b.name, jumlah: b.qty, harga: b.price ?? '0' })), ongkir: o.shipping, datang: o.arrives_on ?? null, perkiraan: o.eta ?? null, lacak: o.track_url, seri: o.serials.map((x) => ({ alat: x.device, nomor: x.number })), uji: o.checks.map((x) => ({ alat: x.device, teks: x.text, beres: x.done })), isi: o.devices, alamat: o.address, catatan: o.note, total: o.total ?? null, status: PESANAN[o.status]!, kurir: o.courier, resi: o.tracking,
  garansi: o.warranties.map((g) => ({ alat: g.device, sampai: g.until })), klaim: o.claims.map((k) => ({ id: k.id, waktu: k.created_at, alat: k.device, masalah: k.problem, seri: k.serial, seri_baru: k.new_serial, jenis: k.kind === 'arrival' ? 'datang' : 'garansi', rusaknya: RUSAK[k.fault], status: KLAIM[k.status], jawaban: k.answer, kurir_pergi: k.out_courier, resi_pergi: k.out_tracking, kurir_pulang: k.home_courier, resi_pulang: k.home_tracking, bisa_ulang: k.can_again })),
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
    simulasiBayar: async (bisnis, id, lunas) => ubah(await minta<S['BillingPayment']>('POST', uang(bisnis, `/payments/${e(id)}/simulate`), { isi: { result: lunas ? 'paid' : 'failed' } }), kePembayaran),
    tawarAlat: async (bisnis, id) => ubah(await tawar(bisnis, { jenis: 'alat', pesanan: id }), keTawaranPaket),
    batalBayar: async (bisnis, id) => ubah(await minta<S['BillingPayment']>('POST', uang(bisnis, `/payments/${e(id)}/cancel`)), kePembayaran),

    bantuan: async (bisnis) => ubah(await minta<S['TicketList']>('GET', tiket(bisnis)), (h) => h.items.map(keBantuan)),
    kirimBantuan: async (bisnis, { kelompok, judul, isi, mendesak }) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis), { isi: { category: kelompok, title: judul, body: isi, urgent: !!mendesak } satisfies S['SendTicketRequest'], sekali: true, isian: { category: 'kelompok', title: 'judul', body: 'isi' } }), keBantuan),
    balasBantuan: async (bisnis, id, isi) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/messages`), { isi: { body: isi } satisfies S['ReplyTicketRequest'], sekali: true, isian: { body: 'isi' } }), keBantuan),
    tutupBantuan: async (bisnis, id) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/close`)), keBantuan),
    jawabKhusus: async (bisnis, id, setuju) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/offer-answer`), { isi: { agree: setuju } satisfies S['OfferAnswerRequest'] }), keBantuan),
    langkahKhusus: async (bisnis, id, { apa, catatan }) => ubah(await minta<S['Ticket']>('POST', tiket(bisnis, `/${e(id)}/offer-steps`), { isi: { action: LANGKAH_KHUSUS[apa], ...(catatan && { note: catatan }) } satisfies S['StepOfferRequest'], isian: { note: 'catatan' } }), keBantuan),
    langkahSesi: async (bisnis, id, sesi, { apa, waktu, catatan, versi }) => ubah(await minta<S['Ticket']>('PUT', tiket(bisnis, `/${e(id)}/setup`), { isi: { session_id: sesi, action: APA[apa], version: versi, ...(waktu && { times: waktu }), ...(catatan !== undefined && { note: catatan }) } satisfies S['ChangeSetupRequest'], isian: { times: 'waktu', note: 'catatan' } }), keBantuan),
    kabarTim: async (bisnis) => ubah(await minta<S['NoticeList']>('GET', di(bisnis, '/notices')), (h) => h.items.map((k) => ({ id: k.id, judul: k.title, isi: k.body, nada: k.important ? 'penting' : 'biasa' }))),

    pesananAlat: async (bisnis) => ubah(await minta<S['HardwareOrderList']>('GET', alat(bisnis)), (h) => h.items.map(kePesanan)),
    async pesanAlat(bisnis, { set, barang, alamat, catatan, yakin, id_kirim }) {
      if (!Object.values(pecahAlat({ set, barang })).some((n) => n > 0)) return { ok: false, galat: { kode: 'isian_salah', pesan: 'Pilih dulu alatnya.', isian: {}, request_id: '' } };
      const isi: S['OrderHardwareRequest'] = { bundles: set, items: barang, address: alamat, note: catatan, sure: !!yakin };
      return ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis), { isi, kunci: id_kirim, isian: { sure: 'yakin', items: 'barang', bundles: 'set' } }), kePesanan);
    },
    ubahPesananAlat: async (bisnis, id, aksi) => ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis, `/${e(id)}/actions`), { isi: { action: LANGKAH[aksi] } satisfies S['HardwareActionRequest'] }), kePesanan),
    klaimAlat: async (bisnis, id, { alat: k, masalah, seri = '', jenis = 'garansi', rusaknya = 'rusak' }) => ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis, `/${e(id)}/claims`), { isi: { device: k, problem: masalah, serial: seri, kind: jenis === 'datang' ? 'arrival' : 'warranty', fault: KE_RUSAK[rusaknya] } satisfies S['HardwareClaimRequest'], sekali: true, isian: { device: 'alat', problem: 'masalah', serial: 'seri', kind: 'jenis', fault: 'rusaknya' } }), kePesanan),
    langkahLapor: async (bisnis, id, klaim, { apa, kurir, resi, catatan }) => ubah(await minta<S['HardwareOrder']>('POST', alat(bisnis, `/${e(id)}/claims/${e(klaim)}/steps`), { isi: { action: LAPOR[apa], ...(kurir && { courier: kurir }), ...(resi && { tracking: resi }), ...(catatan && { note: catatan }) } satisfies S['StepClaimRequest'], isian: { courier: 'kurir', tracking: 'resi', note: 'catatan' } }), kePesanan),

    uangBalik: async (bisnis) => ubah(await minta<S['MoneyReturns']>('GET', uang(bisnis, '/refunds')), keUangBalik),
    mintaBalik: async (bisnis, { pembayaran, alasan, cerita, tujuan }) => ubah(await minta<S['MoneyReturns']>('POST', uang(bisnis, '/refunds'), { isi: { payment_id: pembayaran, reason: KE_ALASAN[alasan], story: cerita, target: keTujuan(tujuan) } satisfies S['AskReturnRequest'], sekali: true, isian: { reason: 'alasan', story: 'cerita', target: 'tujuan' } }), keUangBalik),
    langkahBalik: async (bisnis, id, { apa, catatan, tujuan, versi }) => ubah(await minta<S['MoneyReturns']>('POST', uang(bisnis, `/refunds/${e(id)}/steps`), { isi: { action: APA_BALIK[apa], version: versi, ...(catatan && { note: catatan }), ...(tujuan && { target: keTujuan(tujuan) }) } satisfies S['StepReturnRequest'], isian: { note: 'catatan', target: 'tujuan' } }), keUangBalik),
    aturRekening: async (bisnis, { bank, nomor, pemilik, kata_sandi }) => ubah(await minta<S['MoneyReturns']>('PUT', uang(bisnis, '/account'), { isi: { bank, number: nomor, holder: pemilik, password: kata_sandi } satisfies S['PayoutAccountRequest'], isian: { number: 'nomor', holder: 'pemilik', password: 'kata_sandi' } }), keUangBalik),
    cairkan: async (bisnis, { jumlah, kata_sandi, id_kirim }) => ubah(await minta<S['MoneyReturns']>('POST', uang(bisnis, '/withdrawals'), { isi: { amount: jumlah, password: kata_sandi } satisfies S['WithdrawRequest'], kunci: id_kirim, isian: { amount: 'jumlah', password: 'kata_sandi' } }), keUangBalik),
    batalCair: async (bisnis, id) => ubah(await minta<S['MoneyReturns']>('POST', uang(bisnis, `/withdrawals/${e(id)}/cancel`)), keUangBalik),
    bayarSaldo: async (bisnis, id, tagih) => ubah(await minta<S['BillingPayment']>('POST', uang(bisnis, `/payments/${e(id)}/balance`), { isi: { expected_total: tagih } satisfies S['BalancePaymentRequest'] }), kePembayaran),
  } satisfies Partial<Layanan>;
}
