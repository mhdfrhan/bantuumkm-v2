'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOffIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import type { Hasil, IsiLayar, Kerjaan } from '@bantu/data/tipe';
import { pakaiZona } from '@bantu/data/waktu';
import { PapanDapur } from '@/halaman/kerja/dapur';
import { layanan } from '@/komponen/layanan';

/** Cuma selama angkanya tampil dan nunggu dimasukin di HP pemilik. Sesudah terpasang, layarnya dikabari server. */
const CEK_PASANG = 5000;
const PILIHAN = 'bantu-layar-bagian';
const bacaPilihan = (): string[] => { try { const x = JSON.parse(localStorage.getItem(PILIHAN) ?? '[]'); return Array.isArray(x) ? x.filter((n) => typeof n === 'string') : []; } catch { return []; } };

/** Tablet dapur. Nggak pakai akun, cuma kunci yang disimpan browsernya sendiri. */
export default function Layar() {
  const [isi, aturIsi] = useState<IsiLayar | null>(null);
  const [galat, aturGalat] = useState<{ kode: string; pesan: string } | null>(null);
  const [kode, aturKode] = useState<{ kode: string; sampai: string } | null>(null);
  const [sibuk, aturSibuk] = useState<string | null>(null);
  const [bagian, aturBagian] = useState<string[]>([]);
  const [putus, aturPutus] = useState(false);
  const jalan = useRef(false);
  const lagi = useRef(false);
  const terpasang = isi !== null;

  const mintaKode = useCallback(async () => { const h = await layanan.mintaKodeLayar(); if (h.ok) { aturKode(h.data); aturGalat(null); } else aturGalat(h.galat); }, []);
  const ambil = useCallback(async () => {
    /* Ada yang berubah waktu isinya lagi diambil, jadi diambil sekali lagi sesudahnya. */
    if (jalan.current) { lagi.current = true; return; }
    jalan.current = true;
    let h: Hasil<IsiLayar>;
    do { lagi.current = false; h = await layanan.isiLayar(); } while (lagi.current);
    jalan.current = false;
    if (!h.ok) { if (h.galat.kode === 'layar_tidak_ada') aturIsi(null); aturGalat(h.galat); return; }
    aturGalat(null);
    if (!h.data.terpasang) { aturIsi(null); return; }
    pakaiZona(h.data.zona_waktu); aturKode(null); aturIsi(h.data);
  }, []);
  useEffect(() => {
    aturBagian(bacaPilihan());
    void ambil();
  }, [ambil]);
  useEffect(() => (terpasang ? layanan.dengar(null, { berubah: () => void ambil(), sambung: (ya) => aturPutus(!ya) }) : undefined), [terpasang, ambil]);
  useEffect(() => {
    if (terpasang || !kode) return;
    const t = setInterval(() => { if (+new Date(kode.sampai) > Date.now()) void ambil(); else { clearInterval(t); aturKode({ ...kode }); } }, CEK_PASANG);
    return () => clearInterval(t);
  }, [terpasang, kode, ambil]);
  /* Layarnya jangan mati sendiri selama dipajang di dapur. */
  useEffect(() => {
    let kunci: WakeLockSentinel | null = null;
    const pasang = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((k) => { kunci = k; }).catch(() => {}); };
    pasang(); document.addEventListener('visibilitychange', pasang);
    return () => { document.removeEventListener('visibilitychange', pasang); void kunci?.release(); };
  }, []);

  async function kirim(k: Kerjaan, janji: Promise<Hasil<null>>, pesan?: string) {
    aturSibuk(k.id);
    const h = await janji;
    aturSibuk(null);
    if (h.ok) { if (pesan) kabari(pesan); } else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
    await ambil();
  }

  if (!isi) {
    const lewat = !!kode && +new Date(kode.sampai) < Date.now();
    if (kode && !lewat) return (
      <main className="grid min-h-dvh place-items-center p-6 text-center"><div className="grid gap-5">
        <h1 className="text-3xl font-extrabold tracking-[-0.045em]">Masukin angka ini di HP pemilik</h1>
        <p className="text-[clamp(4rem,17vw,9rem)] leading-none font-extrabold tracking-[-0.03em] tabular-nums" aria-label={[...kode.kode].join(' ')}>{kode.kode.slice(0, 3)} {kode.kode.slice(3)}</p>
        <p className="text-lg text-sekunder">Buka Dapur, tekan Layar dapur. Angkanya berlaku 10 menit.</p>
      </div></main>);
    if (!galat && !kode) return <main className="grid min-h-dvh place-items-center"><Memuat teks="Lagi disambungin" /></main>;
    const pasang = lewat || !galat || galat.kode === 'layar_tidak_ada';
    return <main className="grid min-h-dvh place-items-center p-6"><Keadaan gambar="kopi" judul={pasang ? 'Pasang layar dapur' : 'Belum bisa dibuka'} tindakan={<Button size="lg" onClick={() => void (pasang ? mintaKode() : ambil())}>{pasang ? 'Tampilin angkanya' : 'Coba lagi'}</Button>}>{pasang ? 'Tablet ini bakal nampilin pesanan yang harus dibikin, tanpa perlu masuk akun.' : galat!.pesan}</Keadaan></main>;
  }
  const dipilih = bagian.filter((b) => isi.kelompok.includes(b));
  const punyaku = (k: Kerjaan, n: number) => !dipilih.length || dipilih.includes(isi.bagian[k.id]?.[n] ?? '');
  const tampil = isi.tiket.filter((k) => !dipilih.length || k.barang.some((_, n) => punyaku(k, n)));
  const pilih = (baru: string[]) => { aturBagian(baru); try { localStorage.setItem(PILIHAN, JSON.stringify(baru)); } catch { /* Nanti dipilih lagi. */ } };
  return (
    <main className="min-h-dvh p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-5">
        <h1 className="text-3xl font-extrabold tracking-[-0.045em]">{isi.nama}<span className="block text-base font-medium tracking-normal text-sekunder">{isi.cabang === isi.usaha ? isi.usaha : `${isi.usaha}, ${isi.cabang}`}</span></h1>
        {isi.kelompok.length > 1 && <div role="group" aria-label="Bagian yang dibikin di sini" className="flex flex-wrap gap-2">{['', ...isi.kelompok].map((b) => <button key={b} type="button" aria-pressed={b ? dipilih.includes(b) : !dipilih.length} onClick={() => pilih(!b ? [] : dipilih.includes(b) ? dipilih.filter((x) => x !== b) : [...dipilih, b])} className="min-h-12 rounded-full bg-white px-5 font-bold transition-[background-color,color,scale] active:scale-95 aria-pressed:bg-hijau aria-pressed:text-white">{b || 'Semua'}</button>)}</div>}
      </header>
      {(galat || putus) && <p role="alert" className="mb-5 flex items-center gap-4 rounded-[2rem] bg-bahaya px-7 py-6 text-4xl font-extrabold tracking-[-0.045em] text-white"><WifiOffIcon className="size-10 shrink-0" aria-hidden /><span>{!galat || galat.kode === 'jaringan' ? 'Terputus' : 'Berhenti'}<span className="block text-lg font-medium tracking-normal">{!galat || galat.kode === 'jaringan' ? 'Pesanan baru belum tentu kelihatan. Cek internetnya.' : galat.pesan}</span></span></p>}
      <PapanDapur isi={tampil} kerja={{ bisaGerak: galat === null, sibuk, antar: false, punyaku, majukan: (k, tahap, pesan) => void kirim(k, layanan.geserTiket(k.id, { tahap }), pesan), catat: (k, x) => void kirim(k, layanan.geserTiket(k.id, x)) }} />
    </main>
  );
}
