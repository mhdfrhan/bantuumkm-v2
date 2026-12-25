'use client';
import { useEffect, useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Logo } from '@bantu/ui/components/gambar';
import { Lencana } from '@bantu/ui/components/daftar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { rupiah } from '@bantu/ui/gerak';
import { LembarNota } from '@bantu/ui/components/struk';
import { jumlahNota, sosmedNota } from '@bantu/data/nota';
import { cn } from '@bantu/ui/lib/utils';
import type { NotaPublik } from '@bantu/data/tipe';
import { pakaiZona } from '@bantu/data/waktu';
import { formatJam, formatPanjang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { NAMA_CARA } from '@/komponen/struk-nota';

/** Halaman buat pembeli. Kodenya setelah tanda pagar, jadi nggak ikut kekirim ke mana-mana. */
export default function Nota() {
  const [isi, aturIsi] = useState<NotaPublik | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  useEffect(() => { void layanan.notaPublik(decodeURIComponent(location.hash.slice(1))).then((h) => { if (!h.ok) { aturGalat(h.galat.pesan); return; } pakaiZona(h.data.zona_waktu); aturIsi(h.data); }); }, []);
  if (galat) return <main className="grid min-h-dvh place-items-center p-4"><Keadaan gambar="label" judul="Notanya nggak ketemu">{galat}</Keadaan></main>;
  if (!isi) return <main className="grid min-h-dvh place-items-center"><Memuat /></main>;
  const sisa = Number(isi.total) - Number(isi.dibayar);
  const kini = isi.tahap.findLastIndex((t) => t.lewat);
  return (
    <main className="mx-auto grid w-full max-w-[560px] gap-4 px-4 py-8 sm:py-12">
      <h1 className="sr-only">Nota dari {isi.usaha}</h1>
      {isi.batal && <p className="rounded-[2rem] bg-peach px-7 py-5 font-bold">Pesanan ini dibatalin atau udah dikembaliin.</p>}
      {isi.tahap.length > 0 && <section className="animate-naik rounded-[2rem] bg-mint p-7">
        <p>Sekarang</p><p className="text-3xl font-extrabold tracking-[-0.045em]">{isi.tahap[kini]?.nama}</p>{isi.tenggat && kini < isi.tahap.length - 1 && <p className="pt-1">Perkiraan selesai {formatPanjang(isi.tenggat)}, jam {formatJam(isi.tenggat)}</p>}
        <ol className="grid gap-3 pt-6">{isi.tahap.map((t) => <li key={t.nama} className={cn('flex items-center gap-3', t.lewat && 'font-bold')}><span className={cn('grid size-7 shrink-0 place-items-center rounded-full', t.lewat ? 'bg-hijau text-white' : 'bg-white')}>{t.lewat && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span>{t.nama}</li>)}</ol>
      </section>}
      <LembarNota gaya={isi.gaya} bentuk={isi.hias?.bentuk} logo={isi.logo} nama={isi.usaha} tagline={isi.hias?.tagline} sosmed={sosmedNota(isi.hias)} penutup={isi.penutup}
        ket={[isi.tempat, isi.telepon, `${formatPanjang(isi.waktu)}, jam ${formatJam(isi.waktu)}`, `Nota ${isi.nomor}`].filter(Boolean).join('\n')}
        status={!isi.batal && Number(isi.total) > 0 && <Lencana nada={sisa > 0 ? 'tunggu' : 'aman'}>{sisa > 0 ? 'Belum lunas' : 'Lunas'}</Lencana>}
        baris={isi.baris.length ? isi.baris.map((b) => ({ judul: b.nama, ket: b.ket + (b.harga ? ` x ${rupiah(Number(b.harga))}` : ''), nilai: rupiah(Number(b.nilai)) })) : [{ judul: isi.judul, nilai: '' }]}
        total={([...jumlahNota(isi), ...(isi.bayar ?? []).map((b) => [NAMA_CARA[b.cara], Math.abs(Number(b.jumlah))]), ...(sisa > 0 ? [...(isi.bayar?.length === 1 ? [] : [['Udah dibayar', Number(isi.dibayar)]]), ['Sisanya', sisa]] : [])] as [string, number][]).map(([l, n]) => [l, rupiah(n)])} />
      <p className="flex items-center justify-center gap-2 pt-4 text-base text-sekunder">Dicatat pakai <Logo className="h-5 w-auto" /></p>
    </main>
  );
}
