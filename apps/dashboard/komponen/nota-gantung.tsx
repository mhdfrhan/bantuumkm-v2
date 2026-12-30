'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { buatNotaGantung, type Ditolak, type NotaGantung } from '@bantu/data/nota-gantung';
import { layanan, MODE_CONTOH } from './layanan';
import { useRuang } from './ruang';

/* Usaha contoh ada di alamat yang sama, jadi catatannya dipisah dari usaha asli. */
const KUNCI = MODE_CONTOH ? 'bantuumkm-contoh-nota-gantung' : 'bantuumkm-nota-gantung', KOSONG: NotaGantung[] = [];
const pendengar = new Set<() => void>();
let teks: string | null = null, isi = KOSONG;
function baca(): NotaGantung[] {
  try {
    const t = localStorage.getItem(KUNCI);
    if (t !== teks) { teks = t; const x: unknown = t ? JSON.parse(t) : []; isi = Array.isArray(x) && x.length ? x as NotaGantung[] : KOSONG; }
  } catch { isi = KOSONG; }
  return isi;
}
const tulis = (n: NotaGantung[]) => {
  try { if (n.length) localStorage.setItem(KUNCI, JSON.stringify(n)); else localStorage.removeItem(KUNCI); } catch { return false; }
  pendengar.forEach((f) => f());
  return true;
};
const dengar = (f: () => void) => { pendengar.add(f); window.addEventListener('storage', f); return () => { pendengar.delete(f); window.removeEventListener('storage', f); }; };
export const notaGantung = buatNotaGantung({ baca, tulis }, (cabang, k) => layanan.jual(cabang, k));
export function useNotaGantung() {
  const { cabang, sesi } = useRuang();
  return useSyncExternalStore(dengar, baca, () => KOSONG).filter((x) => x.user === sesi.pengguna.id && x.cabang === cabang);
}

/** Nota yang jawabannya hilang di jalan. Dikirim ulang dengan nomor yang sama, jadi nggak mungkin dobel. */
export function BelumJelas({ jeda, onMasuk }: { /** Panel bayarnya lagi kebuka, jadi yang ngurus panel itu. */ jeda: boolean; onMasuk: (nomor: string[]) => void }) {
  const { cabang, sesi } = useRuang();
  const user = sesi.pengguna.id;
  const nunggu = useNotaGantung();
  const ada = nunggu.length > 0;
  const [ditolak, aturDitolak] = useState<Ditolak[]>([]);
  const [sibuk, aturSibuk] = useState(false);
  const beres = useRef(onMasuk);
  useEffect(() => { beres.current = onMasuk; });
  const cek = useCallback(async (diam: boolean) => {
    const h = await notaGantung.cek(user, cabang);
    if (h.ditolak.length) aturDitolak((d) => [...d, ...h.ditolak]);
    if (h.masuk.length) { kabari(`${h.masuk.length} nota ternyata udah kecatat`); beres.current(h.masuk); }
    else if (h.sisa && !diam) ingatkan('Belum ada jawaban dari server. Coba lagi sebentar, ya.');
  }, [user, cabang]);
  useEffect(() => {
    if (!ada || jeda) return;
    const ulang = () => void cek(true);
    const t = setTimeout(ulang, 4000);
    window.addEventListener('online', ulang);
    return () => { clearTimeout(t); window.removeEventListener('online', ulang); };
  }, [ada, jeda, cek]);
  if (!ada && !ditolak.length) return null;
  return (
    <section role="status" className="mb-3 grid gap-3 rounded-3xl bg-peach p-5">
      {ada && <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60"><b className="block">{nunggu.length} nota belum jelas kecatat</b>{nunggu.map((x) => rupiah(Number(x.total))).join(', ')}. Jangan dicatat ulang dulu.</p><Button type="button" variant="putih" disabled={sibuk} onClick={async () => { aturSibuk(true); await cek(false); aturSibuk(false); }}>{sibuk ? 'Lagi dicek' : 'Cek lagi'}</Button></div>}
      {ditolak.map((x, n) => <div key={n} className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-60"><b className="block">Nota {rupiah(Number(x.total))} {x.ragu ? 'belum jelas kecatat' : 'nggak kecatat'}</b>{x.pesan}{!x.ragu && ' Kalau barangnya udah diserahin, catat lagi dari awal.'}</p><Button type="button" variant="putih" onClick={() => aturDitolak((d) => d.filter((_, i) => i !== n))}>Oke, ngerti</Button></div>)}
    </section>
  );
}
