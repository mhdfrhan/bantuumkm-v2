/**
 * Bagian papan kerja dari layanan server: pesanan, dapur, servis, jadwal, sewa, produksi, proyek, dan kelas.
 * Isinya cuma penerjemah. Urutan tahap, harga, stok, dan boleh tidaknya selalu diputuskan server.
 */
import { statusBayar } from './hitung';
import { CARA, alatCabang, dariKeranjang, dariPotongan, isi, IZIN, keBaris, kePotongan, kosong, ok, uang, ubah, type Alat } from './layanan-server-toko';
import type { components } from './server.gen';
import type { AreaMeja, Bisnis, Hasil, Kelas, Kerjaan, KirimKerjaan, Layanan } from './tipe';

type S = components['schemas'];
type Pinjam = Alat & { /** Cabang yang boleh dibuka orang ini. */ cabangTugas(bisnis: string): S['Outlet'][]; /** Kelas yang terakhir dibaca bareng papannya. */ kelas: Map<string, S['Class']> };

/** Nama isian di layar kerja. */
const ISIAN = { title: 'judul', customer: 'pelanggan', customer_id: 'pelanggan', lines: 'barang', starts_at: 'mulai', ends_at: 'tenggat', assignee_id: 'petugas', flow: 'alur', terms: 'termin', paid: 'dibayar', fee: 'biaya', penalty: 'denda', class_id: 'kelas_id', origin_id: 'asal_id' };
const ISIAN_KELAS = { capacity: 'kapasitas', days: 'hari', until: 'jam', teacher_id: 'pengajar' };
const TANPA_DISKON: S['Discount'] = { kind: 'amount', value: '0' };

const keKerjaan = (cabang: string, o: S['Order']): Kerjaan => ({
  id: o.id, cabang_id: cabang, modul: o.module, nomor: o.number, judul: o.title, pelanggan: o.customer || null, tahap: o.stage, mulai: o.starts_at ?? null, tenggat: o.ends_at ?? null, petugas: o.assignee ?? null, barang: o.lines.map(keBaris), rincian: o.details,
  total: o.total, dibayar: o.paid, status_bayar: statusBayar(Number(o.paid), Number(o.total)), stok_keluar: o.stock_out, stok_masuk: o.stock_in, dibuat: o.created_at, jejak: Object.fromEntries(o.trail.map((t) => [t.stage, t.at])), centang: o.ticks,
  diskon: o.discount ? kePotongan(o.discount) : null, biaya_lain: o.extra, asal_harga: o.group_id ?? null, kelas_id: o.class_id ?? null, asal_id: o.origin_id ?? null, revisi: o.revisions ?? 0,
  ...(o.shipments?.length && { kiriman: o.shipments.map((x) => ({ waktu: x.at, jumlah: x.quantities })) }), ...(o.returns?.length && { kembali: o.returns.map((x) => ({ waktu: x.at, oleh: x.actor, jumlah: x.quantities, rawat: x.care, hilang: x.lost })) }),
  ...(o.pickups?.length && { diambil: o.pickups.map((x) => ({ waktu: x.at, oleh: x.actor, jumlah: x.quantities })) }), ...(o.attended && { hadir: o.attended }), ...(o.terms?.length && { termin: o.terms.map((t) => ({ nama: t.name, jumlah: t.amount })) }),
  titipan: o.deposit ? { jumlah: o.deposit.amount, cara: CARA[o.deposit.method], kembali: o.deposit.returned ?? null } : null, izin_harga: o.approval ? { status: IZIN[o.approval.status], oleh: o.approval.actor, alasan: o.approval.reason, penyetuju: o.approval.approver ?? null } : null,
  ...(o.flow && { alur: o.flow }), tahapan: o.stages, ...(o.planned?.length && { rencana: o.planned }),
  dibatalkan: o.cancelled ? { waktu: o.cancelled.at, oleh: o.cancelled.actor, alasan: o.cancelled.reason } : null,
});
export const keKelas = (cabang: string, k: S['Class']): Kelas => ({ id: k.id, cabang_id: cabang, nama: k.name, kapasitas: k.capacity, pengajar: k.teacher ?? null, hari: k.days, mulai: k.from, selesai: k.until });
/** Pengaturan papan yang disimpan di tingkat usaha. */
export const keArea = (b: S['Board']): AreaMeja[] => b.areas.map((x) => ({ nama: x.name, meja: x.tables }));
export const kePapan = (b: S['Board']): Pick<Bisnis, 'jeda' | 'jam_ramai'> => ({
  jeda: b.gap_minutes, jam_ramai: b.peak_hours.map((x) => ({ hari: x.days, mulai: x.from, selesai: x.until, jenis: x.kind === 'percent' ? 'persen' : 'rupiah', nilai: x.value })),
});

export function buatKerja(alat: Pinjam): Partial<Layanan> {
  const { minta, petugas, gagal, cabangTugas, kelas } = alat;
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
    title: k.judul, customer: k.pelanggan, total: k.total, reason: isi(k.alasan), starts_at: isi(k.mulai), ends_at: isi(k.tenggat), assignee_id: petugasnya, class_id: isi(k.kelas_id),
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
      const kirim: S['AddOrderRequest'] = { module: modul, flow: isi(k.alur), ...isiKirim(k, o.data), ...(k.asal_id && { origin_id: k.asal_id }), discount: dariPotongan(k.diskon), ...(Number(k.dibayar) !== 0 && { paid: k.dibayar, method: uang(k.cara_bayar) as 'cash' }) };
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
