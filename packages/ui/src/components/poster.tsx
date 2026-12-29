'use client';
import { useEffect, useRef, useState } from 'react';
import { Dialog as Dasar } from 'radix-ui';
import { XIcon } from 'lucide-react';
import { Centang } from '@bantu/ui/components/checkbox';

export type IsiPoster = { id: string; gambar: string; teks: string; /** Kosong berarti gambarnya nggak bisa ditekan. */ tautan: string };

const KUNCI = 'bantuumkm-poster';
/** Yang udah ditutup nggak muncul lagi waktu pindah halaman. Muat ulang berarti kunjungan baru. */
const ditutup = new Set<string>();
const hariIni = () => new Date().toLocaleDateString('sv');
/** Browser yang nggak ngizinin nyimpen tetap bisa menutup posternya, cuma nggak keingat. */
function diam(): Record<string, string> {
  try { const x: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? '{}'); return x && typeof x === 'object' ? x as Record<string, string> : {}; } catch { return {}; }
}
const siap = async (alamat: string) => { const g = new Image(); g.src = alamat; try { await g.decode(); return true; } catch { return false; } };

/** Menunggu orangnya mulai menggulir, atau 8 detik kalau diam. */
const mulaiGulir = (batal: AbortSignal) => new Promise<void>((jadi) => {
  const t = setTimeout(jadi, 8000);
  addEventListener('scroll', () => { clearTimeout(t); jadi(); }, { once: true, passive: true, signal: batal });
  batal.addEventListener('abort', () => clearTimeout(t));
});

/** Poster dari tim. Cuma satu yang muncul, dan baru muncul sesudah gambarnya kebuka. `sesudahGulir` buat situs publik, supaya isi halamannya kelihatan duluan dan nggak langsung ketutup. */
export function Poster({ semua, sesudahGulir }: { semua: IsiPoster[]; sesudahGulir?: boolean }) {
  const [isi, aturIsi] = useState<IsiPoster | null>(null);
  const [buka, aturBuka] = useState(false);
  const [centang, aturCentang] = useState(false);
  const sudah = useRef(false);
  useEffect(() => {
    if (sudah.current) return;
    const d = diam(), p = semua.find((x) => !ditutup.has(x.id) && d[x.id] !== hariIni());
    if (!p) return;
    const batal = new AbortController();
    void Promise.all([siap(p.gambar), sesudahGulir && mulaiGulir(batal.signal)]).then(([ya]) => { if (ya && !batal.signal.aborted) { sudah.current = true; aturIsi(p); aturBuka(true); } });
    return () => batal.abort();
  }, [semua, sesudahGulir]);
  function tutup() {
    if (isi) {
      semua.forEach((x) => ditutup.add(x.id));
      /* Yang disimpan cuma hari ini, jadi catatannya nggak menumpuk. */
      if (centang) try { localStorage.setItem(KUNCI, JSON.stringify({ ...Object.fromEntries(Object.entries(diam()).filter(([, h]) => h === hariIni())), [isi.id]: hariIni() })); } catch { /* Muncul lagi nanti. */ }
    }
    aturBuka(false);
  }
  if (!isi) return null;
  const gambar = <img src={isi.gambar} alt={isi.teks} className="block h-auto max-h-[calc(100dvh-9.5rem)] w-auto max-w-full rounded-[2rem] bg-abu" />;
  return (
    <Dasar.Root open={buka} onOpenChange={(b) => { if (!b) tutup(); }}>
      <Dasar.Portal>
        <Dasar.Overlay className="fixed inset-0 z-50 bg-black/55 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none!" />
        <Dasar.Content aria-describedby={undefined} className="fixed top-1/2 left-1/2 z-50 grid w-max max-w-[min(30rem,calc(100vw-2.5rem))] -translate-x-1/2 -translate-y-1/2 gap-3 outline-none duration-300 ease-lepas data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none!">
          <Dasar.Title className="sr-only">Pengumuman</Dasar.Title>
          <div className="relative">
            {isi.tautan ? <a href={isi.tautan} target="_blank" rel="noopener noreferrer" className="block rounded-[2rem]">{gambar}</a> : gambar}
            <Dasar.Close aria-label="Tutup" className="absolute top-3 right-3 grid size-12 cursor-pointer place-items-center rounded-full bg-white text-teks transition-[scale] duration-200 ease-pegas active:scale-90"><XIcon className="size-6" aria-hidden /></Dasar.Close>
          </div>
          <Centang nyala={centang} onUbah={aturCentang} className="bg-white has-aria-checked:bg-mint">Jangan tampilkan hari ini</Centang>
        </Dasar.Content>
      </Dasar.Portal>
    </Dasar.Root>
  );
}
