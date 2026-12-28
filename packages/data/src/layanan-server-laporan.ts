/**
 * Beranda, laporan, aktivitas, dan absensi dari server. Isinya cuma penerjemah.
 * Angka, jam absen, dan siapa boleh melihat apa selalu diputuskan server.
 */
import { CARA, keTambahanLaporan, type Alat } from './layanan-server-toko';
import { cariPola, cariSub } from './peta';
import type { components } from './server.gen';
import type { Absen, Aktivitas, Halaman, Hasil, Laporan, LaporanDetail, Layanan, Periode, PeriodePanjang, Ringkasan } from './tipe';

type S = components['schemas'];
type Pinjam = Pick<Alat, 'minta' | 'di'> & { usahanya(bisnis: string): S['Business'] | undefined };

const PERIODE = { hari: 'day', minggu: 'week', bulan: 'month', kuartal: 'quarter' } as const satisfies Record<PeriodePanjang, string>;
const STATUS = { ok: 'sah', pending: 'menunggu', rejected: 'ditolak' } as const;
const JENIS = { present: 'hadir', leave: 'izin', sick: 'sakit' } as const;
const AKTIVITAS_TAMPIL = 100;
const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data });
const ubah = <A, B>(h: Hasil<A>, f: (a: A) => B): Hasil<B> => (h.ok ? ok(f(h.data)) : h);
const kosong = (h: Hasil<unknown>): Hasil<null> => (h.ok ? ok(null) : h);
const koma = (n: string) => n.replace('.', ',');
const tanya = (periode: Periode | PeriodePanjang, cabang: string | null) => `?period=${PERIODE[periode]}${cabang ? `&outlet_id=${encodeURIComponent(cabang)}` : ''}`;
const lebih = (n: string | undefined) => n !== undefined && Number(n) > 0;

function keRingkasan(r: S['Overview'], pola?: string): Ringkasan {
  const angka: Ringkasan['angka'] = [];
  const tambah = (kunci: string, label: string, nilai: string | number | undefined, satuan: 'rupiah' | 'jumlah', tautan: string) => { if (nilai !== undefined) angka.push({ kunci, label, nilai: String(nilai), satuan, pembanding: null, tautan }); };
  if (r.income) angka.push({ kunci: 'masuk', label: 'Uang masuk', nilai: r.income.amount, satuan: 'rupiah', pembanding: lebih(r.income.previous) ? r.income.previous : null, tautan: 'transaksi' });
  tambah('laci', 'Uang di laci', r.drawer, 'rupiah', 'kas');
  tambah('jalan', 'Masih dikerjain', r.open_orders, 'jumlah', (pola && cariPola(pola).papan) || r.late[0]?.module || 'pesanan');
  tambah('transaksi', 'Transaksi hari ini', r.sales_today, 'jumlah', 'transaksi');
  tambah('tipis', 'Barang mau habis', r.low_stock_count, 'jumlah', 'stok');
  if (lebih(r.debt)) tambah('belum', 'Pelanggan belum bayar', r.debt, 'rupiah', 'pelanggan');
  return {
    diperbarui: r.updated_at, angka,
    /* Hari yang uang keluarnya lebih banyak tetap digambar nol. Angkanya sendiri ada di laporan. */
    tren: r.trend.map((t) => ({ tanggal: t.hour === undefined ? t.day : `${t.day}T${String(t.hour).padStart(2, '0')}:00:00`, nilai: lebih(t.amount) ? t.amount : '0' })),
    perlu_dicek: [
      ...r.low_stock.map((b) => ({ id: b.id, modul: 'stok', teks: `${b.name} tinggal ${koma(b.quantity)} ${b.unit}`, tingkat: 'penting' as const, tautan: 'stok' })),
      ...r.expiring.map((b) => ({ id: `${b.id}k`, modul: 'katalog', teks: `${b.name} kedaluwarsa ${b.expires_on.split('-').reverse().join('/')}`, tingkat: 'penting' as const, tautan: 'katalog' })),
      ...r.late.map((k) => ({ id: k.id, modul: k.module, teks: `${k.title}${k.customer ? ` punya ${k.customer}` : ''} udah lewat waktunya`, tingkat: 'penting' as const, tautan: k.module })),
      ...r.awaited.map((b) => ({ id: b.id, modul: 'pembelian', teks: `Belanjaan dari ${b.supplier} belum datang`, tingkat: 'info' as const, tautan: 'pembelian' })),
    ],
  };
}
const keLaporan = (l: S['Report']): Laporan => ({
  jual: l.sales, modal: l.cost ?? null, modal_kurang: l.missing_cost, tanpa_modal: l.without_cost, pengeluaran: l.spent, upah_ganda: l.wages_in_cost ?? null, diskon: l.discount, susut: l.lost ?? null, uang_masuk: l.cash_in, uang_keluar: l.cash_out, tambahan: keTambahanLaporan(l.charges),
  cabang: l.outlets.map((c) => ({ id: c.id, nama: c.name, jual: c.sales, pengeluaran: c.spent, ...(c.notes !== undefined && { banding: { nota: c.notes, sisa: c.left ?? null } }) })),
  karyawan: l.people.map((k) => ({ nama: k.name, nota: k.notes, jual: k.sales, diskon: k.discount })), sales: l.salespeople.map((k) => ({ nama: k.name, selisih: k.difference, cair: k.paid, nunggu: k.waiting })),
  terlaris: l.top.map((t) => ({ nama: t.name, jumlah: t.quantity, satuan: t.unit, total: t.total })),
});
const keJumlah = (j: S['ReportSums']): LaporanDetail['total'] => ({ jual: j.sales, nota: j.notes, pengeluaran: j.spent, tanpa_modal: j.without_cost, modal: j.cost ?? null, sisa: j.left ?? null });
const keBagian = (x: S['ReportShare']) => ({ nama: x.name, jumlah: x.amount, banyak: x.count });
const keDetail = (l: S['ReportDetail']): LaporanDetail => ({
  total: keJumlah(l.total), sebelumnya: keJumlah(l.previous), hari: l.days.map((h) => ({ tanggal: h.day, jual: h.sales, nota: h.notes, pengeluaran: h.spent, modal: h.cost ?? null })),
  barang: l.products.map((b) => ({ nama: b.name, satuan: b.unit, kelompok: b.category, jumlah: b.quantity, total: b.total, modal: b.cost ?? null, modal_kurang: b.missing })), barang_lebih: l.products_more,
  tambahan: keTambahanLaporan(l.charges),
  cara: l.methods.map((x) => ({ ...keBagian(x), nama: CARA[x.name as keyof typeof CARA] ?? x.name })), jam: l.hours.map((x) => ({ hari: x.weekday, jam: x.hour, nota: x.notes, jual: x.sales })), pengeluaran: l.expenses.map(keBagian),
  diam: l.idle.map((x) => ({ nama: x.name, satuan: x.unit, jumlah: x.quantity, nilai: x.value ?? null })), pelanggan: l.customers?.map(keBagian) ?? null,
});
const keAbsen = (r: S['AttendanceRecord']): Absen => ({
  id: r.id, karyawan_id: r.staff_id, cabang_id: r.outlet_id, tanggal: r.day, jenis: JENIS[r.kind], masuk: r.in ?? null, pulang: r.out ?? null, telat: r.late_minutes, alasan: r.reason, status: STATUS[r.status],
  foto: { masuk: r.photo_in, pulang: r.photo_out }, tanpa_foto: { masuk: r.no_photo_in ?? null, pulang: r.no_photo_out ?? null },
  ubahan: r.fixes.map((u) => ({ waktu: u.at, oleh: u.actor, alasan: u.reason, masuk: u.in ?? null, pulang: u.out ?? null })),
});

export function buatLaporan({ minta, di, usahanya }: Pinjam): Partial<Layanan> {
  const absen = async (bisnis: string, jalur: string, isi: unknown) => ubah(await minta<S['AttendanceRecord']>('POST', di(bisnis, `/attendance${jalur}`), { isi, sekali: true }), keAbsen);
  return {
    ringkasan: async (bisnis, cabang, periode) => ubah(await minta<S['Overview']>('GET', di(bisnis, `/overview${tanya(periode, cabang)}`)), (r) => keRingkasan(r, cariSub(usahanya(bisnis)?.template_id ?? null)?.pola)),
    laporan: async (bisnis, cabang, periode) => ubah(await minta<S['Report']>('GET', di(bisnis, `/report${tanya(periode, cabang)}`)), keLaporan),
    laporanDetail: async (bisnis, cabang, periode) => ubah(await minta<S['ReportDetail']>('GET', di(bisnis, `/report/detail${tanya(periode, cabang)}`)), keDetail),
    tanyaLaporan: async (bisnis, cabang, periode, pertanyaan, sebelumnya) => ubah(await minta<S['AskReportResult']>('POST', di(bisnis, '/report/ask'), { isi: { question: pertanyaan, before: sebelumnya.slice(-2), period: PERIODE[periode], ...(cabang && { outlet_id: cabang }) } satisfies S['AskReportRequest'] }), (j) => ({ luar: j.off_topic, jawab: j.answer, saran: j.tips, fakta: j.facts, sisa: j.left })),
    async aktivitas(bisnis): Promise<Hasil<Halaman<Aktivitas>>> {
      const isi: Aktivitas[] = [];
      const banyak = (usahanya(bisnis)?.outlets.length ?? 1) > 1;
      let lanjut = '';
      do {
        const h = await minta<S['ActivityPage']>('GET', di(bisnis, `/activity${lanjut && `?cursor=${encodeURIComponent(lanjut)}`}`));
        if (!h.ok) return h;
        isi.push(...h.data.items.map((a) => ({ id: a.id, waktu: a.at, oleh: banyak && a.outlet ? `${a.actor}, ${a.outlet}` : a.actor, teks: a.text })));
        lanjut = h.data.items.length ? h.data.next ?? '' : '';
      } while (lanjut && isi.length < AKTIVITAS_TAMPIL);
      return ok({ isi: isi.slice(0, AKTIVITAS_TAMPIL), berikutnya: null });
    },

    async absensi(bisnis, bulan) {
      const cabang = new Map(usahanya(bisnis)?.outlets.map((o) => [o.id, o.name]));
      return ubah(await minta<S['AttendanceMonth']>('GET', di(bisnis, `/attendance?month=${encodeURIComponent(bulan)}`)), (d) => ({
        hari_ini: d.today, toleransi: d.tolerance, wajib_foto: d.photo_required, lama_foto: d.photo_days, setuju_foto: d.photo_agreed, aku: d.me ?? null,
        orang: d.people.map((o) => ({ id: o.id, nama: o.name, jabatan: o.title, cabang: cabang.get(o.outlet_id) ?? '', pin: o.pin_set, jam: o.schedule ? { hari: o.schedule.days, mulai: o.schedule.start, selesai: o.schedule.end } : null, sejak: o.since })),
        isi: d.records.map(keAbsen),
      }));
    },
    absenKerja: (bisnis, { aksi, pin, foto, setuju_foto, tanpa_foto }) => absen(bisnis, '/clock', { action: aksi === 'masuk' ? 'in' : 'out', pin, photo: foto, agree_photo: setuju_foto, no_photo_reason: tanpa_foto || undefined } satisfies S['ClockRequest']),
    aturPinAbsen: async (bisnis, { pin, lama }) => kosong(await minta('PUT', di(bisnis, '/attendance/pin'), { isi: { pin, current: lama } satisfies S['AttendancePinRequest'] })),
    hapusPinAbsen: async (bisnis, karyawan) => kosong(await minta('DELETE', di(bisnis, `/staff/${karyawan}/attendance-pin`))),
    fotoAbsen: async (bisnis, id, saat) => ubah(await minta<S['AttendancePhoto']>('GET', di(bisnis, `/attendance/${id}/photos/${saat === 'masuk' ? 'in' : 'out'}`)), (f) => `data:image/jpeg;base64,${f.jpeg}`),
    ajukanIzin: (bisnis, { tanggal, jenis, alasan }) => absen(bisnis, '/leave', { kind: jenis === 'izin' ? 'leave' : 'sick', day: tanggal, reason: alasan } satisfies S['LeaveRequest']),
    putuskanIzin: (bisnis, id, boleh) => absen(bisnis, `/${id}/decision`, { approve: boleh } satisfies S['AttendanceDecision']),
    betulinAbsen: (bisnis, { karyawan_id, tanggal, masuk, pulang, alasan }) => absen(bisnis, '/fixes', { staff_id: karyawan_id, day: tanggal, in: masuk, out: pulang || undefined, reason: alasan } satisfies S['AttendanceFixRequest']),
    aturAbsensi: async (bisnis, { toleransi, wajib_foto }) => (Number.isInteger(toleransi) ? kosong(await minta('PUT', di(bisnis, '/attendance/settings'), { isi: { tolerance: toleransi, photo_required: wajib_foto } satisfies S['AttendanceSettingsRequest'] })) : { ok: false, galat: { kode: 'isian_salah', pesan: 'Cek lagi isiannya.', isian: { toleransi: 'Isi angkanya, ya.' }, request_id: '' } }),
  };
}
