/** Layar data contoh dengan jawaban AI asli, buat dicoba di laptop sendiri. Lawan bicaranya apps/api/cmd/ai-lokal. AI-nya mati berarti balik ke jawaban contoh. */
import { buatLayananServer } from './layanan-server';
import type { components } from './server.gen';
import type { JawabanAI, LaporanDetail, Layanan, PeriodePanjang } from './tipe';

type S = components['schemas'];
const PERIODE = { hari: 'day', minggu: 'week', bulan: 'month', kuartal: 'quarter' } as const satisfies Record<PeriodePanjang, string>;
const jumlah = (j: LaporanDetail['total']): S['ReportSums'] => ({ sales: j.jual, notes: j.nota, spent: j.pengeluaran, without_cost: j.tanpa_modal, cost: j.modal ?? undefined, left: j.sisa ?? undefined });
const TAMBAHAN = { layanan: 'service', ongkir: 'delivery', pajak: 'tax', bulat: 'rounding' } as const;
const bagian = (x: { nama: string; jumlah: string; banyak: number }): S['ReportShare'] => ({ name: x.nama, amount: x.jumlah, count: x.banyak });
const laporan = (d: LaporanDetail): S['ReportDetail'] => ({
  total: jumlah(d.total), previous: jumlah(d.sebelumnya), days: d.hari.map((h) => ({ day: h.tanggal, sales: h.jual, notes: h.nota, spent: h.pengeluaran, without_cost: '0', cost: h.modal ?? undefined })),
  products: d.barang.map((b) => ({ name: b.nama, unit: b.satuan, category: b.kelompok, quantity: b.jumlah, total: b.total, cost: b.modal ?? undefined, missing: b.modal_kurang })), products_more: d.barang_lebih,
  charges: (d.tambahan ?? []).map((x) => ({ kind: TAMBAHAN[x.jenis], name: x.nama, amount: x.jumlah })),
  methods: d.cara.map(bagian), hours: d.jam.map((x) => ({ weekday: x.hari, hour: x.jam, notes: x.nota, sales: x.jual })), expenses: d.pengeluaran.map(bagian),
  idle: d.diam.map((x) => ({ name: x.nama, unit: x.satuan, quantity: x.jumlah, value: x.nilai ?? undefined })),
});
export function denganAiLokal(asal: Layanan, alamat: string): Layanan {
  const server = buatLayananServer(alamat);
  return new Proxy(asal, { get(t, k) {
    if (k === 'ceritakan') return server.ceritakan;
    /* Izin, paket, dan jatahnya tetap diputuskan data contoh. */
    if (k === 'tanyaLaporan') return async (...x: Parameters<Layanan['tanyaLaporan']>) => {
      const [bisnis, cabang, periode, question, before] = x;
      const contoh = await t.tanyaLaporan(...x);
      const d = contoh.ok ? await t.laporanDetail(bisnis, cabang, periode) : null;
      if (!contoh.ok || !d?.ok) return contoh;
      try {
        const r = await fetch(`${alamat}/coba/tanya`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, before: before.slice(-2), period: PERIODE[periode], report: laporan(d.data) }), signal: AbortSignal.timeout(25000) });
        if (!r.ok) return contoh;
        const j = await r.json() as S['AskReportResult'];
        return { ok: true, data: { luar: j.off_topic, jawab: j.answer, saran: j.tips, fakta: j.facts, sisa: contoh.data.sisa } satisfies JawabanAI };
      } catch { return contoh; }
    };
    return Reflect.get(t, k) as unknown;
  } });
}
