'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { BanknoteIcon, CheckIcon, ChevronRightIcon } from 'lucide-react';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Switch } from '@bantu/ui/components/switch';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurPapan, alurSub, diPapan, type Alur } from '@bantu/data/alur';
import { katalogTambahan, rp, satuanHarga } from '@bantu/data/tambahan';
import { useRuang } from './ruang';

/** Urutan satu cara. Yang hijau dan bertanda uang waktunya terima bayaran, jadi beda tiap cara langsung kelihatan. */
export function Urutan({ alur, className }: { alur: Alur; className?: string }) {
  return (
    <ol className={cn('flex flex-wrap items-center gap-x-1 gap-y-1.5', className)}>
      {alur.urutan.map((x, n) => {
        const bayar = x.startsWith('*');
        return (
          <li key={n} className="flex items-center gap-1 text-base leading-tight">
            {n > 0 && <ChevronRightIcon className="size-4 shrink-0 text-sekunder" aria-hidden />}
            <span className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1', bayar ? 'bg-terang font-bold' : 'bg-white')}>{bayar && <BanknoteIcon className="size-4 shrink-0" aria-hidden />}{bayar ? x.slice(1) : x}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Cara buat satu catatan baru di papan ini. Mulanya cara utama cabangnya. */
export function useCara(modul: string, awal?: string) {
  const { bisnis, cabang } = useRuang();
  const [pilih, aturCara] = useState(awal);
  const opsi = alurPapan(bisnis, cabang, modul).filter((a) => diPapan(a) && !a.kelas && !a.langsung);
  return { opsi, cara: opsi.find((a) => a.kunci === pilih) ?? opsi[0], aturCara };
}
/** Tombol pilihan caranya. Nggak muncul kalau caranya cuma satu. */
export function CaraIni({ opsi, cara, aturCara, alas, tanpaLabel }: { opsi: readonly Alur[]; cara: Alur | undefined; aturCara: (k: string) => void; alas?: 'abu' | 'putih'; tanpaLabel?: boolean }) {
  const nama = useId();
  if (opsi.length < 2 || !cara) return null;
  return <Pilihan nama={nama} label="Caranya gimana?" labelTersembunyi={tanpaLabel} alas={alas} opsi={opsi.map((a) => ({ nilai: a.kunci, teks: a.singkat }))} nilai={cara.kunci} onUbah={aturCara} className={cn('grid-cols-2 [&>label:last-of-type:nth-of-type(odd)]:col-span-2', opsi.length > 2 && 'sm:grid-cols-3 sm:[&>label:last-of-type:nth-of-type(odd)]:col-span-1')} kelasOpsi="whitespace-normal leading-tight" />;
}

/** Satu cara utama, lalu cara lain yang kadang dipakai. Urutan pertama di `nilai` selalu yang utama. */
export function PilihAlur({ sub, nilai, punya, onUbah }: { sub: string; nilai: string[]; /** Fitur tambahan yang masih jalan. Kosong waktu daftar, jadi cara yang butuh fitur nggak ditawarin. */ punya?: readonly string[]; onUbah: (n: string[]) => void }) {
  const nama = useId();
  const cocok = alurSub(sub);
  const semua = cocok.filter((a) => !a.tambahan || punya?.includes(a.tambahan) || nilai.includes(a.kunci));
  const kunci = punya ? cocok.filter((a) => !semua.includes(a)) : [];
  const utama = nilai[0] ?? semua[0]?.kunci;
  const lain = semua.filter((a) => a.kunci !== utama);
  return (
    <div className="grid gap-9">
      <fieldset className="min-w-0">
        <legend className="pb-3.5 text-xl font-extrabold tracking-[-0.03em]">Yang paling sering</legend>
        <div className="grid gap-3">
          {semua.map((a, n) => (
            <label key={a.kunci} style={urut(n)} className="relative block animate-naik">
              <input type="radio" name={nama} value={a.kunci} checked={a.kunci === utama} onChange={() => onUbah([a.kunci, ...nilai.filter((x) => x !== a.kunci && x !== utama)])} className="peer absolute inset-0 z-1 size-full cursor-pointer opacity-0" />
              <span className="grid gap-3.5 rounded-[1.75rem] bg-abu p-5 transition-[background-color,box-shadow,scale] duration-200 ease-pegas peer-checked:bg-mint peer-checked:shadow-[inset_0_0_0_3px_var(--hijau)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-teks peer-active:scale-[0.99] sm:p-6">
                <span className="flex items-start justify-between gap-4">
                  <span className="grid gap-0.5"><b className="text-xl leading-tight font-extrabold tracking-[-0.03em]">{a.nama}</b><span className="text-base">{a.bayar}{n === 0 && ', paling umum'}</span></span>
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full transition-colors', a.kunci === utama ? 'bg-hijau text-white' : 'bg-white')}>{a.kunci === utama && <CheckIcon className="size-5 animate-lompat" strokeWidth={3} aria-hidden />}</span>
                </span>
                <Urutan alur={a} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {lain.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="text-xl font-extrabold tracking-[-0.03em]">Kadang juga begini?</legend>
          <p className="pt-1 pb-3.5 text-sekunder">Nyalain kalau kamu pakai lebih dari satu cara. Nanti tinggal dipilih waktu nyatet.</p>
          <ul className="grid gap-2">
            {lain.map((a) => (
              <li key={a.kunci}><label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 transition-colors has-data-checked:bg-mint">
                <span className="grid"><b>{a.nama}</b><span className="text-base text-sekunder">{a.bayar}</span></span>
                <Switch checked={nilai.includes(a.kunci)} onCheckedChange={(v) => onUbah([utama!, ...lain.filter((x) => (x.kunci === a.kunci ? v : nilai.includes(x.kunci))).map((x) => x.kunci)])} />
              </label></li>
            ))}
          </ul>
        </fieldset>
      )}
      {kunci.length > 0 && (
        <section>
          <h3 className="pb-3.5 text-xl font-extrabold tracking-[-0.03em]">Butuh fitur tambahan</h3>
          <ul className="grid gap-3">{kunci.map((a) => {
            const t = katalogTambahan().find((x) => x.kunci === a.tambahan);
            return (
              <li key={a.kunci} className="grid gap-3.5 rounded-[1.75rem] bg-krem p-5 sm:p-6">
                <p><b className="text-lg">{a.nama}</b><span className="block text-base">{a.bayar}{t && `. ${rp(t.harga)} ${satuanHarga(t)}`}</span></p>
                <Urutan alur={a} />
                <Link href="/tambahan" className="inline-flex min-h-12 items-center justify-self-start rounded-full bg-white px-6 font-bold transition-[scale] active:scale-95">Lihat fiturnya</Link>
              </li>
            );
          })}</ul>
        </section>
      )}
    </div>
  );
}
