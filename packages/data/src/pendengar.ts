/**
 * Layar menunggu dikabari server, bukan bertanya terus. Kabarnya cuma nama bagian yang berubah, lalu isinya diambil sekali lewat jalur biasa.
 * Kalau sambungannya nggak bisa dibuka, cadangannya mengambil sekali semenit.
 */
import type { KabarUbah } from './tipe';

/** Kapan layarnya lagi dilihat orang. Yang ditutup nggak perlu didengarkan. */
export type Siaga = { dilihat: () => boolean; pantau: (f: () => void) => () => void };
export const SEMUA = '*';
const SEMENIT = 60000;
/** Server memberi denyut tiap 25 detik. Lewat dari ini sambungannya dianggap mati. */
const SUNYI = 65000;
/** Pindah tab sebentar nggak bikin sambungannya ditutup lalu dibuka lagi. */
const SEBENTAR = 20000;

export const siagaWeb: Siaga = {
  dilihat: () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  pantau(f) {
    if (typeof document === 'undefined') return () => {};
    document.addEventListener('visibilitychange', f); window.addEventListener('online', f);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('online', f); };
  },
};

type Aliran = { status: number; isi: ReadableStream<Uint8Array> | null };
type Waktu = { jam: () => number; acak: () => number };
/** Satu aliran yang dijaga tetap nyambung sampai dilepas. `buka` boleh gagal kapan saja. */
export function dengarAliran(buka: (batal: AbortSignal) => Promise<Aliran>, kabar: KabarUbah, siaga: Siaga = siagaWeb, { jam, acak }: Waktu = { jam: Date.now, acak: Math.random }): () => void {
  let lepas = false, gagal = 0, terakhir = jam();
  let batal: AbortController | null = null;
  let bangun: (() => void) | null = null;
  let tutup: ReturnType<typeof setTimeout> | undefined;
  const ambil = (bagian: string) => { terakhir = jam(); kabar.berubah(bagian); };
  const nanti = (ms: number) => new Promise<void>((r) => { const t = setTimeout(selesai, ms); function selesai() { clearTimeout(t); bangun = null; r(); } bangun = selesai; });

  async function baca(isi: ReadableStream<Uint8Array>, c: AbortController) {
    const pembaca = isi.getReader(), huruf = new TextDecoder();
    let sisa = '';
    let jaga = setTimeout(() => c.abort(), SUNYI);
    try {
      for (;;) {
        const { done, value } = await pembaca.read();
        if (done) return;
        clearTimeout(jaga); jaga = setTimeout(() => c.abort(), SUNYI);
        const baris = (sisa + huruf.decode(value, { stream: true })).split('\n');
        sisa = baris.pop()!.slice(-2000);
        const bagian = new Set(baris.flatMap((b) => (b.startsWith('data: ') ? b.slice(6).trim().split(',') : [])).filter(Boolean));
        if (!lepas) bagian.forEach(ambil);
      }
    } finally { clearTimeout(jaga); void pembaca.cancel().catch(() => {}); }
  }
  async function jalan() {
    while (!lepas) {
      if (!siaga.dilihat()) { await nanti(2 ** 31 - 1); continue; }
      const c = batal = new AbortController();
      let status = 0;
      try {
        const a = await buka(c.signal);
        status = a.status;
        if (status === 200 && a.isi && !lepas && !c.signal.aborted) {
          gagal = 0; kabar.sambung(true);
          /* Yang berubah selama belum nyambung nggak pernah dikabari, jadi isinya diambil sekali. */
          ambil(SEMUA);
          await baca(a.isi, c);
          status = 0;
        }
      } catch { /* Putus. Dicoba lagi di bawah. */ }
      c.abort();
      if (lepas) return;
      if (!siaga.dilihat()) continue;
      gagal += 1;
      if (gagal > 1) kabar.sambung(false);
      if (jam() - terakhir >= SEMENIT * 0.9) ambil(SEMUA);
      /* Ditolak atau penuh nggak berubah dalam hitungan detik. */
      await nanti((status >= 400 && status < 500 ? SEMENIT : Math.min(1000 * 2 ** Math.min(gagal - 1, 6), SEMENIT)) * (0.7 + acak() * 0.6));
    }
  }
  const lepasSiaga = siaga.pantau(() => {
    clearTimeout(tutup);
    if (siaga.dilihat()) bangun?.();
    else tutup = setTimeout(() => { if (!siaga.dilihat()) batal?.abort(); }, SEBENTAR);
  });
  void jalan();
  return () => { lepas = true; clearTimeout(tutup); lepasSiaga(); batal?.abort(); bangun?.(); };
}

/** Semua menu yang terbuka di satu cabang memakai satu sambungan yang sama. Pindah menu nggak membuka yang baru. */
export function buatPusat(dengar: (cabang: string, kabar: KabarUbah) => () => void, sisa = 5000) {
  type Ruang = { ikut: Set<{ bagian: string; f: () => void }>; lepas: () => void; jeda?: ReturnType<typeof setTimeout>; putus: boolean };
  const ruang = new Map<string, Ruang>();
  const pemantau = new Set<() => void>();
  return {
    ikut(cabang: string, bagian: string, f: () => void): () => void {
      let r = ruang.get(cabang);
      if (!r) {
        const baru: Ruang = { ikut: new Set(), lepas: () => {}, putus: false };
        r = baru; ruang.set(cabang, baru);
        baru.lepas = dengar(cabang, {
          berubah: (b) => { for (const x of [...baru.ikut]) if (b === SEMUA || x.bagian === b || b.startsWith(`${x.bagian}:`)) x.f(); },
          sambung: (ya) => { if (baru.putus === ya) { baru.putus = !ya; pemantau.forEach((g) => g()); } },
        });
      }
      const [x, rumah] = [{ bagian, f }, r];
      clearTimeout(rumah.jeda); rumah.ikut.add(x);
      return () => {
        rumah.ikut.delete(x);
        if (rumah.ikut.size) return;
        clearTimeout(rumah.jeda);
        rumah.jeda = setTimeout(() => { if (!rumah.ikut.size) { rumah.lepas(); ruang.delete(cabang); } }, sisa);
      };
    },
    putus: (cabang: string) => ruang.get(cabang)?.putus ?? false,
    pantau: (g: () => void) => { pemantau.add(g); return () => { pemantau.delete(g); }; },
  };
}

/** Buat yang nggak punya akun atau nunggu pihak lain, misalnya pembeli di meja dan halaman bayar. Tanyanya makin jarang, dan berhenti selama nggak dilihat. */
export function tanyaMelar(f: () => void, awal: number, paling: number, siaga: Siaga = siagaWeb): () => void {
  let jeda = awal, t: ReturnType<typeof setTimeout> | undefined;
  const pasang = () => { clearTimeout(t); if (siaga.dilihat()) t = setTimeout(() => { f(); jeda = Math.min(jeda * 1.35, paling); pasang(); }, jeda); };
  const lepas = siaga.pantau(() => { if (siaga.dilihat()) { f(); jeda = awal; } pasang(); });
  pasang();
  return () => { clearTimeout(t); lepas(); };
}
