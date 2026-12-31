'use client';
import { useState } from 'react';
import Link from 'next/link';
import { LockIcon } from 'lucide-react';
import { Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Gambar } from '@bantu/ui/components/gambar';
import { Switch } from '@bantu/ui/components/switch';
import { urut } from '@bantu/ui/lib/urut';
import { cariModul, cariSub, modulAktif, peta } from '@bantu/data/peta';
import { PEMILIK } from '@bantu/data/peran';
import type { FiturPaket } from '@bantu/data/langganan';
import { PanelNaikPaket } from '@/komponen/beli-paket';
import { layanan } from '@/komponen/layanan';
import { TanpaIzin, useRuang } from '@/komponen/ruang';

export default function Fitur() {
  const { bisnis, modul, peran, aktif, kunciPaket, sesi, muatUlang } = useRuang();
  const [ubah, aturUbah] = useState<string | null>(null);
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  if (peran !== PEMILIK) return <TanpaIzin />;
  const sub = cariSub(bisnis.subkategori)!;
  const bawaan = new Set(modulAktif({ pola: sub.pola, modul_tambahan: [] }));
  const pilihan = [...new Set([...sub.modul_tambahan, ...sub.modul_opsional, ...peta.modul_pilihan])].filter((k) => !bawaan.has(k));
  async function atur(k: string, nyala: boolean) {
    aturUbah(k);
    const h = await layanan.aturFitur(bisnis.id, k, nyala);
    if (h.ok) { await muatUlang(); kabari(`${cariModul(k)!.nama} ${nyala ? 'nyala' : 'dimatiin'}`); } else ingatkan(h.galat.pesan);
    aturUbah(null);
  }
  return (
    <div className="grid gap-9">
      <section>
        <h2 className="px-2 text-2xl font-extrabold tracking-[-0.035em]">Udah termasuk, tinggal nyalain</h2>
        <p className="px-2 pt-1 pb-4 text-sekunder">Pilihan ini khusus buat {sub.nama}. Dimatiin pun, catatan lamanya nggak hilang.</p>
        <ul className="grid gap-2 md:grid-cols-2">
          {pilihan.map((k, n) => {
            const m = cariModul(k)!;
            /* Tetap nyala karena menu lain membutuhkannya. */
            const kunci = kunciPaket(k);
            if (kunci) return <li key={k} className="animate-naik" style={urut(n / 2)}><button type="button" onClick={() => aturNaik(kunci)} className="flex h-full min-h-20 w-full flex-col justify-center gap-1 rounded-[1.75rem] bg-white px-6 py-4 text-left transition-[scale] duration-200 ease-pegas active:scale-98"><span className="flex w-full items-start justify-between gap-3"><b className="min-w-0 text-lg leading-snug">{m.nama}</b><Lencana nada="tunggu"><LockIcon aria-hidden />{kunci.paket}</Lencana></span><span className="text-base text-[#4a5a50]">{m.guna}</span></button></li>;
            const terkunci = aktif(k) && modul.some((x) => x.kunci !== k && cariModul(x.kunci)!.butuh.includes(k));
            return <li key={k} className="animate-naik" style={urut(n / 2)}><label className="flex h-full min-h-20 cursor-pointer items-center justify-between gap-5 rounded-[1.75rem] bg-white px-6 py-4 transition-colors has-data-checked:bg-mint"><span><b className="block text-lg leading-snug">{m.nama}</b><span className="text-base text-[#4a5a50]">{terkunci ? 'Dibutuhin menu lain, jadi tetap nyala.' : m.guna}</span></span><Switch checked={aktif(k)} disabled={ubah !== null || terkunci} onCheckedChange={(v) => atur(k, v)} /></label></li>;
          })}
        </ul>
        {!pilihan.length && <p className="px-2">Semua yang kamu butuhin udah nyala.</p>}
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <Link href="/tambahan" className="flex animate-naik items-center justify-between gap-5 rounded-[2rem] bg-krem p-7 transition-[scale] duration-200 ease-pegas active:scale-98"><span><b className="block text-2xl font-extrabold tracking-[-0.035em]">Butuh lebih?</b><span className="block pt-1">Ada fitur tambahan yang bisa dibeli satuan.</span></span><Gambar nama="label" kecil className="size-20 shrink-0 object-contain" /></Link>
        <Link href="/paket" style={urut(1)} className="flex animate-naik items-center justify-between gap-5 rounded-[2rem] bg-biru p-7 transition-[scale] duration-200 ease-pegas active:scale-98"><span><b className="block text-2xl font-extrabold tracking-[-0.035em]">Paket {sesi.langganan.paket}</b><span className="block pt-1">Lihat isinya dan bandingin sama paket lain.</span></span><Gambar nama="koin" kecil className="size-20 shrink-0 object-contain" /></Link>
      </section>
      <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={(f) => atur(f.kunci, true)} />
    </div>
  );
}
