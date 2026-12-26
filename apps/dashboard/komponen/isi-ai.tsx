'use client';
import { useEffect, useRef, useState } from 'react';
import { MicIcon, SparklesIcon, SquareIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { IsianPanjang } from '@bantu/ui/components/isian';
import { CONTOH_AI, MAKS_TULISAN } from '@bantu/data/isi-ai';
import type { FormAI, IsiAI as Hasil } from '@bantu/data/tipe';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { useRuang } from './ruang';

/* Bagian dari Web Speech API yang dipakai. Belum ada di tipe bawaan TypeScript. */
interface Pendengar { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const pendengar = () => { const w = window as unknown as { SpeechRecognition?: new () => Pendengar; webkitSpeechRecognition?: new () => Pendengar }; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
const SALAH_SUARA: Record<string, string> = {
  'not-allowed': 'Mikrofonnya belum diizinin. Buka izin situs di browser-mu, atau ketik aja.',
  'service-not-allowed': 'Browser ini nggak ngizinin suara. Ketik aja, ya.',
  'audio-capture': 'Mikrofonnya nggak ketemu. Ketik aja, ya.',
  'no-speech': 'Belum kedengeran apa-apa. Coba ngomong lebih dekat.',
  network: 'Browser ini belum bisa ngubah suara jadi tulisan. Buka lewat Google Chrome, atau ketik aja.',
  luring: 'Internetmu lagi putus, jadi suaranya belum bisa diubah. Ketik aja dulu, ya.',
};

/** Tulis atau ngomong bebas, terus dibaca jadi isian. Tidak ada yang tersimpan sebelum orangnya memeriksa dan menekan Simpan. */
export function IsiAI({ form, tombol = 'Baca tulisanku', teksAwal = '', onHasil }: { form: FormAI; tombol?: string; teksAwal?: string; onHasil: (h: Hasil, teks: string) => void }) {
  const { cabang } = useRuang();
  const [teks, aturTeks] = useState(teksAwal);
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [dengar, aturDengar] = useState(false);
  const [bisaSuara, aturBisaSuara] = useState(false);
  const alat = useRef<Pendengar | null>(null);
  useEffect(() => { aturBisaSuara(!!pendengar()); return () => { const a = alat.current; alat.current = null; a?.abort(); }; }, []);
  /* Layanan suara browser kadang putus di percobaan pertama, jadi dicoba sekali lagi per kalimat sebelum nyerah. */
  function bicara(ulang = false) {
    if (dengar && !ulang) { alat.current?.stop(); return; }
    const Alat = pendengar();
    if (!Alat) return;
    const a = new Alat();
    const awal = teks.trim();
    let [masuk, lagi] = [false, false];
    Object.assign(a, { lang: 'id-ID', continuous: !ulang, interimResults: true });
    a.onresult = (e) => { masuk = true; aturTeks([awal, Array.from(e.results, (r) => r[0]!.transcript.trim()).join(' ')].filter(Boolean).join(' ').slice(0, MAKS_TULISAN)); };
    a.onerror = (e) => {
      if (e.error === 'aborted') return;
      if (e.error === 'network' && navigator.onLine && !ulang && !masuk) { lagi = true; return; }
      aturGalat(SALAH_SUARA[e.error === 'network' && !navigator.onLine ? 'luring' : e.error] ?? 'Suaranya belum kebaca. Coba lagi, atau ketik aja.');
    };
    a.onend = () => { if (lagi && alat.current === a) bicara(true); else aturDengar(false); };
    alat.current = a;
    aturGalat(null);
    try { a.start(); aturDengar(true); } catch { aturGalat('Mikrofonnya lagi dipakai. Coba lagi sebentar.'); }
  }
  async function baca() {
    if (teks.trim().length < 3) { aturGalat('Tulis atau ngomong dulu isinya.'); return; }
    alat.current?.stop();
    aturSibuk(true); aturGalat(null);
    const h = await layanan.isiOtomatis(cabang, form, teks.trim());
    aturSibuk(false);
    if (h.ok) onHasil(h.data, teks.trim()); else aturGalat(h.galat.isian.teks ?? h.galat.pesan);
  }
  return (
    <div className="grid gap-4">
      <IsianPanjang label="Tulis atau ngomong aja" maxLength={MAKS_TULISAN} placeholder={CONTOH_AI[form]} value={teks} onChange={(e) => aturTeks(e.target.value)} className="[&_textarea]:min-h-32" bantu={dengar ? 'Lagi dengerin. Ngomong aja kayak biasa.' : 'Boleh banyak sekaligus. Jangan tulis nomor HP atau data pribadi, soalnya dibaca layanan AI dari luar.'} />
      <GalatUmum pesan={galat} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="lg" className="flex-1" disabled={sibuk} onClick={baca}><SparklesIcon />{sibuk ? 'Lagi dibaca' : tombol}</Button>
        {bisaSuara && <Button type="button" size="lg" variant={dengar ? 'default' : 'secondary'} disabled={sibuk} aria-pressed={dengar} onClick={() => bicara()}>{dengar ? <SquareIcon /> : <MicIcon />}{dengar ? 'Selesai' : 'Ngomong'}</Button>}
      </div>
    </div>
  );
}

/** Dipakai di dalam form biasa. Hasilnya langsung masuk ke kolom-kolomnya, dan tetap harus ditekan Simpan. */
export function PakaiAI({ form, onHasil }: { form: FormAI; onHasil: (h: Hasil) => void }) {
  const [buka, aturBuka] = useState(false);
  const [teks, aturTeks] = useState('');
  const [hasil, aturHasil] = useState<Hasil | null>(null);
  if (buka) return <div className="grid gap-2 rounded-3xl bg-abu p-4"><IsiAI form={form} teksAwal={teks} onHasil={(h, t) => { aturTeks(t); aturHasil(h); aturBuka(false); onHasil(h); }} /><Button type="button" variant="ghost" onClick={() => aturBuka(false)}>Isi manual aja</Button></div>;
  return <div className="grid gap-3"><Button type="button" variant="secondary" onClick={() => aturBuka(true)}><SparklesIcon />{hasil ? 'Tulis ulang pakai AI' : 'Isi pakai AI'}</Button>{hasil && <KabarAI h={hasil} />}</div>;
}

/** Keterangan sesudah dibaca: siapa yang baca, dan apa yang perlu dicek. */
export function KabarAI({ h }: { h: Hasil }) {
  const isi = [
    h.tiruan && 'Ini cuma peragaan di data contoh, belum AI asli.',
    h.cadangan && 'AI utamanya lagi sibuk, jadi ini dibaca AI cadangan. Ceknya lebih teliti, ya.',
    h.dilewati > 0 && `${h.dilewati} dilewatin karena nggak jelas di tulisanmu.`,
  ].filter(Boolean);
  return <p role="status" className="rounded-3xl bg-biru px-5 py-4"><b>Cek dulu sebelum disimpan.</b> {isi.join(' ')}</p>;
}
