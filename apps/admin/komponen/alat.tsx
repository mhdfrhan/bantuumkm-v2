'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowDownIcon, ArrowUpIcon, LockIcon, PlusIcon, XIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Switch } from '@bantu/ui/components/switch';
import { cn } from '@bantu/ui/lib/utils';
import type { Hasil } from '@bantu/data/tipe';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { useAdmin } from './ruang';

export function Judul({ children, ket, kanan }: { children: string; ket?: string; kanan?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-5"><div><h1 className="animate-samping text-[clamp(1.75rem,3.4vw,2.5rem)] leading-tight font-extrabold tracking-[-0.045em]">{children}</h1>{ket && <p className="max-w-[60ch] pt-1 text-sekunder">{ket}</p>}</div>{kanan}</div>;
}
/** Bagian halaman disimpan di alamat, jadi bisa ditautkan dan tombol kembali tetap jalan. */
export function useBagian(semua: { kunci: string }[]): string { const b = useSearchParams().get('bagian'); return semua.some((x) => x.kunci === b) ? b! : semua[0]!.kunci; }
export function Bagian({ semua, kini }: { semua: { kunci: string; nama: string; jumlah?: number }[]; kini: string }) {
  const jalur = usePathname();
  return <nav aria-label="Bagian halaman" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">{semua.map((s) => <Link key={s.kunci} href={`${jalur}?bagian=${s.kunci}`} scroll={false} aria-current={s.kunci === kini ? 'page' : undefined} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-5 font-bold transition-[background-color,color,scale] duration-200 ease-pegas active:scale-94 aria-[current]:bg-teks aria-[current]:text-white">{s.nama}{!!s.jumlah && <span className="grid min-w-6 place-items-center rounded-full bg-krem px-1.5 text-[0.875rem] text-teks">{s.jumlah}</span>}</Link>)}</nav>;
}
export const Saring = <T extends string>({ label, opsi, nilai, onUbah }: { label: string; opsi: { nilai: T; teks: string }[]; nilai: T; onUbah: (n: T) => void }) => (
  <div role="group" aria-label={label} className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">{opsi.map((o) => <button key={o.nilai} type="button" aria-pressed={o.nilai === nilai} onClick={() => onUbah(o.nilai)} className="min-h-11 shrink-0 rounded-full bg-white px-4 text-base font-bold transition-[background-color,scale] duration-200 ease-pegas active:scale-94 aria-pressed:bg-mint">{o.teks}</button>)}</div>
);

export function Saklar({ nama, ket, nyala, onUbah, disabled }: { nama: ReactNode; ket?: ReactNode; nyala: boolean; onUbah: (ya: boolean) => void; disabled?: boolean }) {
  return <label className={cn('flex min-h-[68px] items-center justify-between gap-4 rounded-3xl bg-abu px-5 py-3', !disabled && 'cursor-pointer')}><span className="min-w-0 leading-snug"><b className="block">{nama}</b>{ket && <span className="text-base text-sekunder">{ket}</span>}</span><Switch checked={nyala} disabled={disabled} onCheckedChange={onUbah} /></label>;
}

/** Formulir pendek untuk satu tindakan. Kode keamanan, galat tiap kolom, dan kunci tombol diurus di sini. */
export function Formulir<T>({ kirim, onBeres, tombol, children, ragam }: { kirim: (d: (nama: string) => string) => Promise<Hasil<T>>; onBeres: (data: T) => void; tombol: string; ragam?: 'default' | 'secondary' | 'destructive'; children: (salah: Record<string, string>) => ReactNode }) {
  const { jalankan } = useAdmin();
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function ajukan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); e.stopPropagation();
    const form = e.currentTarget;
    const d = new FormData(form);
    aturSibuk(true); aturUmum(null); aturSalah({});
    const h = await jalankan(() => kirim((n) => String(d.get(n) ?? '').trim()));
    aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    aturSalah(h.galat.isian);
    const awal = Object.keys(h.galat.isian).find((n) => form.querySelector(`[name="${n}"]`));
    if (awal) form.querySelector<HTMLElement>(`[name="${awal}"]`)!.focus(); else aturUmum(h.galat.pesan);
  }
  return <form method="post" onSubmit={ajukan} noValidate className="grid gap-6">{children(salah)}<GalatUmum pesan={umum} /><Button type="submit" size="lg" variant={ragam} disabled={sibuk}>{sibuk ? 'Lagi diproses' : tombol}</Button></form>;
}

/** Tindakan yang nggak bisa dibalikin. Tekan pertama cuma nanya. */
export function TombolYakin({ teks, yakin, onYakin, disabled, className }: { teks: string; yakin: string; onYakin: () => Promise<unknown> | void; disabled?: boolean; className?: string }) {
  const [tanya, aturTanya] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  return <Button type="button" variant="ghost" className={cn('shrink py-2.5 leading-snug whitespace-normal text-bahaya', className)} disabled={disabled || sibuk} onBlur={() => aturTanya(false)} onClick={async () => { if (!tanya) { aturTanya(true); return; } aturSibuk(true); await onYakin(); aturSibuk(false); aturTanya(false); }}>{tanya ? yakin : teks}</Button>;
}

/** Daftar yang bisa ditambah, diurutkan, dan dikurangi. Yang terkunci tetap di tempatnya. */
export function DaftarUrut<T>({ judul, bantu, isi, atur, baru, tambah, terkunci, salah, maks = 14, lebar, children }: { judul: string; bantu?: string; isi: T[]; atur: (x: T[]) => void; baru: () => T; tambah: string; terkunci?: (x: T) => boolean; salah?: string; maks?: number; /** Isiannya lebih dari satu, jadi tombolnya ditaruh di bawah. */ lebar?: boolean; children: (x: T, ubah: (x: T) => void, n: number) => ReactNode }) {
  const tukar = (a: number, b: number) => { const x = [...isi]; [x[a], x[b]] = [x[b]!, x[a]!]; atur(x); };
  const kunci = (n: number) => !!isi[n] && !!terkunci?.(isi[n]);
  const bisa = (a: number, b: number) => b >= 0 && b < isi.length && !(kunci(a) && kunci(b));
  return (
    <fieldset>
      <legend className="font-bold">{judul}</legend>
      {bantu && <p className="pt-1 text-base text-sekunder">{bantu}</p>}
      <ol className="grid gap-2 pt-3">{isi.map((x, n) => (
        <li key={n} className={cn('flex items-center gap-1 rounded-2xl bg-abu p-2', lebar && 'flex-wrap justify-end')}>
          <span className={cn('grid min-w-0 flex-1 gap-2', lebar && 'basis-full')}>{children(x, (y) => atur(isi.map((z, i) => (i === n ? y : z))), n)}</span>
          <button type="button" disabled={!bisa(n, n - 1)} onClick={() => tukar(n, n - 1)} aria-label={`Naikin nomor ${n + 1}`} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-white disabled:opacity-30"><ArrowUpIcon className="size-5" aria-hidden /></button>
          <button type="button" disabled={!bisa(n, n + 1)} onClick={() => tukar(n, n + 1)} aria-label={`Turunin nomor ${n + 1}`} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-white disabled:opacity-30"><ArrowDownIcon className="size-5" aria-hidden /></button>
          {kunci(n) ? <span className="grid size-11 shrink-0 place-items-center text-sekunder" title="Dipakai sistem"><LockIcon className="size-4" aria-hidden /><span className="sr-only">Dipakai sistem, nggak bisa dihapus</span></span> : <button type="button" onClick={() => atur(isi.filter((_, i) => i !== n))} aria-label={`Hapus nomor ${n + 1}`} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-white"><XIcon className="size-5" aria-hidden /></button>}
        </li>
      ))}</ol>
      <p role="alert" className="font-bold text-bahaya not-empty:animate-goyang not-empty:pt-2">{salah}</p>
      {isi.length < maks && <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => atur([...isi, baru()])}><PlusIcon />{tambah}</Button>}
    </fieldset>
  );
}
export const KolomKecil = 'min-h-11 w-full min-w-0 rounded-xl bg-white px-3 font-bold placeholder:font-medium placeholder:text-sekunder [&:is(input):read-only]:bg-transparent';

/** Awalan tanda kutip mencegah isi sel dijalankan sebagai rumus saat dibuka di Excel. */
const sel = (x: unknown) => { const t = String(x ?? ''); return `"${(/^[=+\-@\t\r]/.test(t) && !/^-?\d+$/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`; };
export function TombolUnduh({ apa, baris }: { apa: string; baris: () => unknown[][] }) {
  const { khusus, jalankan } = useAdmin();
  if (!khusus('unduh')) return null;
  return <Button variant="secondary" onClick={async () => {
    const h = await jalankan(() => layanan.catatUnduh(apa));
    if (!h.ok) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`\uFEFF${baris().map((b) => b.map(sel).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
    a.download = `${apa}-${new Date().toLocaleDateString('sv')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }}>Unduh</Button>;
}
