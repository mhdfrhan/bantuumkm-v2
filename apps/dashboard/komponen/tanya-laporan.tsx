'use client';
import { useRef, useState } from 'react';
import { LightbulbIcon, SparklesIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Gelembung, KetikPesan, Mikir, UjungObrolan } from '@bantu/ui/components/obrolan';
import { Panel } from '@bantu/ui/components/panel';
import { urut } from '@bantu/ui/lib/urut';
import { MAKS_TANYA, TAHAP_TANYA, TANYA_CEPAT } from '@bantu/data/laporan-detail';
import type { JawabanAI, PeriodePanjang } from '@bantu/data/tipe';
import { layanan } from '@/komponen/layanan';
import { useRuang } from '@/komponen/ruang';

type Obrolan = { id: number; tanya: string; jawab?: JawabanAI; galat?: string };
/** Tombol yang membuka obrolan soal laporan. Obrolannya tetap ada selama halamannya kebuka, tapi nggak disimpan. */
export function TanyaLaporan({ periode }: { periode: PeriodePanjang }) {
  const { bisnis, cabangId } = useRuang();
  const [buka, aturBuka] = useState(false);
  const [isi, aturIsi] = useState<Obrolan[]>([]);
  const [teks, aturTeks] = useState('');
  const nomor = useRef(0);
  const sibuk = isi.some((x) => !x.jawab && !x.galat);
  const sisa = isi.findLast((x) => x.jawab)?.jawab?.sisa;
  async function kirim(tanya: string) {
    tanya = tanya.trim();
    if (tanya.length < 3 || sibuk) return;
    const id = ++nomor.current;
    const lama = isi.filter((x) => x.jawab && !x.jawab.luar).map((x) => x.tanya).slice(-2);
    aturTeks(''); aturIsi((x) => [...x.slice(-9), { id, tanya }]);
    const h = await layanan.tanyaLaporan(bisnis.id, cabangId, periode, tanya, lama);
    if (!h.ok) aturTeks((t) => t || tanya);
    aturIsi((x) => x.map((o) => (o.id !== id ? o : h.ok ? { ...o, jawab: h.data } : { ...o, galat: Object.values(h.galat.isian)[0] ?? h.galat.pesan })));
  }
  return <>
    <Button onClick={() => aturBuka(true)}><SparklesIcon aria-hidden />Tanya AI</Button>
    <Panel buka={buka} onBuka={aturBuka} judul="Tanya soal usahamu" ket="Dijawab AI dari angka laporan ini. Bisa keliru, jadi cocokin dulu sebelum ambil keputusan besar."
      kaki={<div className="grid gap-2">
        <KetikPesan label="Pertanyaanmu" contoh="Tulis pertanyaanmu" alas="bg-abu" nilai={teks} onUbah={aturTeks} onKirim={() => void kirim(teks)} sibuk={sibuk} maks={MAKS_TANYA} paling={3} />
        {sisa !== undefined && <p className="px-3 text-base text-sekunder">Hari ini bisa nanya {sisa} kali lagi.</p>}
      </div>}>
      {!isi.length && <div className="grid justify-items-start gap-2 max-md:min-h-[36dvh] max-md:content-start"><p className="text-sekunder">Bingung mulai dari mana? Coba salah satu:</p>{TANYA_CEPAT.map((t, n) => <Button key={t} variant="secondary" style={urut(n + 2)} className="h-auto min-h-12 animate-naik py-2 text-left whitespace-normal" onClick={() => void kirim(t)}>{t}</Button>)}</div>}
      {isi.length > 0 && <ol className="grid gap-6 max-md:min-h-[36dvh] max-md:content-start" aria-live="polite">{isi.map((o) => <li key={o.id} className="grid gap-3">
        <Gelembung dari="kamu">{o.tanya}</Gelembung>
        {!o.jawab && !o.galat && <Mikir tahap={TAHAP_TANYA} />}
        {o.galat && <Gelembung dari="kami" role="alert" alas="bg-peach">{o.galat}</Gelembung>}
        {o.jawab && <Jawaban j={o.jawab} />}
      </li>)}</ol>}
      <UjungObrolan kunci={`${isi.length}|${sibuk}`} />
    </Panel>
  </>;
}
const Jawaban = ({ j }: { j: JawabanAI }) => <>
  <Gelembung dari="kami">{j.jawab}</Gelembung>
  {j.saran.length > 0 && <ul className="grid gap-2">{j.saran.map((s, n) => <li key={s} style={urut(n + 4)} className="flex w-fit max-w-[88%] animate-naik gap-3 rounded-3xl bg-krem px-5 py-3.5 [overflow-wrap:anywhere]"><LightbulbIcon className="mt-0.5 size-5 shrink-0" aria-hidden /><span>{s}</span></li>)}</ul>}
  {j.fakta.length > 0 && <details className="max-w-[88%] px-2 text-base text-sekunder"><summary className="min-h-8 cursor-pointer font-bold">Dari angka mana?</summary><ul className="grid gap-1.5 pt-2">{j.fakta.map((f) => <li key={f}>{f}</li>)}</ul></details>}
  {j.contoh && <p className="px-2 text-base text-sekunder">Ini jawaban contoh, bukan dari AI.</p>}
</>;
