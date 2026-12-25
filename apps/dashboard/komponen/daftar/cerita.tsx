'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpIcon, CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { cariModul, cariSub, modulAktif, peta } from '@bantu/data/peta';
import type { IsianUsaha } from '@bantu/data/tipe';
import { DARI_SERVER, layanan } from '@/komponen/layanan';
import { temaPola } from '@/komponen/tema';

type Pesan = { dari: 'kami' | 'kamu'; teks: string };
const PEMBUKA: Pesan = { dari: 'kami', teks: 'Halo! Ceritain usahamu, bebas pakai bahasa sehari-hari. Jual apa, di mana, ada berapa cabang?' };
const PANCINGAN = ['Punya warung sembako di pasar, namanya Toko Bu Sari', 'Buka kedai kopi kecil, bisa makan di tempat', 'Laundry kiloan, cabangnya dua, bisa antar jemput', 'Bengkel motor, mekaniknya tiga orang'];

export function Cerita({ isian: awal, onSelesai, onManual }: { isian: IsianUsaha; onSelesai: (i: IsianUsaha) => void; onManual: (i: IsianUsaha) => void }) {
  const [obrolan, aturObrolan] = useState<Pesan[]>([PEMBUKA]);
  const [isian, aturIsian] = useState(awal);
  const [pilihan, aturPilihan] = useState<string[]>([]);
  const [sesi, aturSesi] = useState<string | null>(null);
  const [status, aturStatus] = useState<'siap' | 'mikir' | 'cukup' | 'buntu'>('siap');
  const [teks, aturTeks] = useState('');
  const gulung = useRef<HTMLDivElement>(null);
  const kolom = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { gulung.current?.scrollTo({ top: gulung.current.scrollHeight, behavior: 'smooth' }); }, [obrolan, status, pilihan]);

  async function kirim(pesan: string) {
    if (!pesan.trim() || status === 'mikir') return;
    aturObrolan((o) => [...o, { dari: 'kamu', teks: pesan.trim() }]);
    aturTeks(''); aturPilihan([]); aturStatus('mikir');
    const h = await layanan.ceritakan({ sesi, pesan, isian });
    const balas = (t: string) => aturObrolan((o) => [...o, { dari: 'kami', teks: t }]);
    if (!h.ok) { balas(h.galat.pesan); aturStatus('siap'); return; }
    const j = h.data;
    aturIsian(j.isian);
    if (j.status === 'tanya') { aturSesi(j.sesi); balas(j.pertanyaan.teks); aturPilihan(j.pertanyaan.pilihan); aturStatus('siap'); kolom.current?.focus(); }
    else if (j.status === 'cukup') { balas('Sip, udah kebayang! Cek dulu datanya, ya. Masih bisa kamu ubah.'); aturStatus('cukup'); }
    else { balas('Usahamu belum ketemu di daftar kami. Coba cari sendiri, atau ajukan biar kami tambahin.'); aturStatus('buntu'); }
  }
  const kirimForm = (e: FormEvent) => { e.preventDefault(); void kirim(teks); };
  return (
    <div className="grid flex-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
      <section className="flex min-h-[520px] flex-col overflow-hidden rounded-[2rem] bg-abu lg:h-[calc(100dvh-150px)]" aria-label="Obrolan">
        <h1 className="sr-only">Cerita soal usahamu</h1>
        <div ref={gulung} className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-5 sm:p-7" aria-live="polite">
          {obrolan.map((p, i) => <p key={i} className={cn('max-w-[34ch] animate-lompat rounded-3xl px-5 py-3.5 sm:max-w-[42ch]', p.dari === 'kamu' ? 'origin-bottom-right self-end rounded-br-lg bg-hijau text-white' : 'origin-bottom-left self-start rounded-bl-lg bg-white')}>{p.teks}</p>)}
          {status === 'mikir' && <p className="flex animate-lompat gap-1.5 self-start rounded-3xl rounded-bl-lg bg-white px-5 py-5"><span className="sr-only">Lagi dibaca</span>{[0, 1, 2].map((n) => <span key={n} className="size-2.5 animate-denyut rounded-full bg-hijau" style={{ animationDelay: `${n * 180}ms` }} />)}</p>}
          {obrolan.length === 1 && (
            <div className="mt-auto grid justify-items-start gap-2 pt-8">
              <p className="animate-naik text-base text-sekunder" style={urut(3)}>Bingung mulai dari mana? Coba salah satu:</p>
              {PANCINGAN.map((c, n) => <button key={c} type="button" onClick={() => { aturTeks(c); kolom.current?.focus(); }} style={urut(n + 4)} className="min-h-11 animate-naik rounded-2xl bg-white px-4 py-2 text-left font-bold transition-[scale,background-color] ease-pegas hover:bg-mint active:scale-97">{c}</button>)}
            </div>
          )}
          {pilihan.length > 0 && <div className="flex flex-wrap gap-2">{pilihan.map((p, n) => <Button key={p} variant="secondary" className="h-auto min-h-12 animate-lompat py-2 whitespace-normal" style={urut(n + 3)} onClick={() => kirim(p)}>{p}</Button>)}</div>}
        </div>
        <div className="bg-abu p-3 sm:p-5 sm:pt-2">
          {status === 'cukup' ? <Button size="lg" className="w-full animate-lompat" onClick={() => onSelesai(isian)}>Cek datanya</Button>
            : status === 'buntu' ? <Button size="lg" className="w-full animate-lompat" onClick={() => onManual(isian)}>Cari di daftar</Button>
              : (
                <form onSubmit={kirimForm} className="flex items-end gap-2 rounded-[28px] bg-white p-2 pl-5 has-focus-visible:outline-3 has-focus-visible:outline-teks">
                  <label htmlFor="cerita" className="sr-only">Tulis ceritamu</label>
                  <textarea ref={kolom} id="cerita" rows={1} maxLength={500} value={teks} onChange={(e) => aturTeks(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void kirim(teks); } }} placeholder="Tulis di sini" className="field-sizing-content max-h-36 min-h-12 flex-1 resize-none bg-transparent py-3 outline-none placeholder:text-sekunder" />
                  <Button type="submit" size="icon" className="size-12" disabled={!teks.trim() || status === 'mikir'} aria-label="Kirim"><ArrowUpIcon className="size-6" /></Button>
                </form>
              )}
          <p className="px-3 pt-3 text-[0.9375rem] text-sekunder">Jangan tulis kata sandi, nomor rekening, atau data pelanggan di sini.{!DARI_SERVER && ' Selama percobaan, jawabannya masih tiruan.'}</p>
        </div>
      </section>
      <HasilCerita isian={isian} onManual={() => onManual(isian)} />
    </div>
  );
}

function HasilCerita({ isian, onManual }: { isian: IsianUsaha; onManual: () => void }) {
  const sub = cariSub(isian.subkategori);
  const tema = sub ? temaPola(sub.pola) : null;
  const baris: [string, string | null][] = [
    ['Nama usaha', isian.nama_usaha], ['Jenisnya', sub?.nama ?? null], ['Kotanya', isian.kota],
    ['Cabang', isian.jumlah_cabang ? String(isian.jumlah_cabang) : null], ['Karyawan', isian.jumlah_karyawan === null ? null : String(isian.jumlah_karyawan)],
  ];
  const fitur = sub ? modulAktif(sub, isian.modul_tambahan).filter((m) => !peta.modul_inti.includes(m)) : [];
  return (
    <aside className={cn('flex flex-col rounded-[2rem] p-6 transition-colors duration-700 sm:p-8', tema?.alas ?? 'bg-mint')} aria-label="Yang udah kecatat">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-2xl font-extrabold tracking-[-0.035em]">Yang udah kecatat</h2>
        <Gambar key={tema?.gambar ?? 'label'} nama={tema?.gambar ?? 'label'} kecil className="-mt-2 size-24 animate-lompat object-contain" />
      </div>
      <dl className="mt-3 grid gap-1">
        {baris.map(([label, nilai]) => (
          <div key={label} className="flex min-h-12 items-center justify-between gap-4">
            <dt>{label}</dt>
            <dd className="min-w-0 text-right font-bold">{nilai ? <span key={nilai} className="inline-flex animate-lompat items-center gap-2">{nilai}<CheckIcon className="size-5 shrink-0" strokeWidth={3} aria-hidden /></span> : <span className="block h-3 w-24 rounded-full bg-teks/12"><span className="sr-only">Belum ada</span></span>}</dd>
          </div>
        ))}
      </dl>
      {fitur.length > 0 && (
        <div className="mt-5">
          <h3 className="font-bold">Menu yang bakal kamu dapat</h3>
          <ul className="mt-3 flex flex-wrap gap-2">{fitur.map((m, n) => <li key={m} style={urut(n)} className="animate-lompat rounded-xl bg-white px-3 py-1.5 text-base font-bold">{cariModul(m)!.nama}</li>)}</ul>
        </div>
      )}
      <button type="button" onClick={onManual} className="mt-auto min-h-11 self-start pt-6 font-bold underline underline-offset-4">Aku mau pilih sendiri aja</button>
    </aside>
  );
}
