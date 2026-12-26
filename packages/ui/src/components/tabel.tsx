import type { ReactNode } from 'react';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';

export type KolomTabel<T> = { judul: string; isi: (x: T) => ReactNode; /** Lebar kolomnya, misalnya "w-1/4". Kolom pertama dan yang tanpa lebar berbagi sisanya. */ lebar?: string };
type Kelompok<T> = [nama: string, isi: T[]];
/** Tabel buat daftar yang tulisannya panjang. Di layar kecil kolomnya turun ke bawah satu-satu. Seluruh barisnya bisa ditekan. */
export function Tabel<T extends { id: string }>({ label, kolom, isi, onTekan }: { label: string; kolom: KolomTabel<T>[]; isi: T[] | Kelompok<T>[]; onTekan: (x: T) => void }) {
  const kelompok = (Array.isArray(isi[0]) ? isi : [['', isi]]) as Kelompok<T>[];
  return (
    <div className="rounded-[2rem] bg-white p-2.5 sm:p-4">
      <table aria-label={label} className="w-full border-separate border-spacing-0 text-left max-lg:block lg:table-fixed">
        <thead className="max-lg:sr-only"><tr>{kolom.map((k) => <th key={k.judul} scope="col" className={cn('px-4 pt-1 pb-3 text-base font-medium text-sekunder', k.lebar)}>{k.judul}</th>)}</tr></thead>
        {kelompok.map(([nama, baris]) => (
          <tbody key={nama} className="max-lg:block">
            {nama && <tr className="max-lg:block"><th scope="rowgroup" colSpan={kolom.length} className="rounded-2xl bg-abu px-4 py-2.5 font-extrabold max-lg:block">{nama}</th></tr>}
            {baris.map((x, n) => (
              <tr key={x.id} style={urut(Math.min(n, 12))} className="group relative animate-samping transition-colors max-lg:block max-lg:rounded-3xl max-lg:px-3.5 max-lg:py-3.5 hover:bg-abu">
                {kolom.map((k, i) => (
                  <td key={k.judul} className={cn('align-top [overflow-wrap:anywhere] max-lg:block lg:border-t lg:border-garis lg:px-4 lg:py-4 lg:group-first:border-t-0', i > 0 && 'max-lg:pt-1 max-lg:empty:hidden')}>
                    {i ? k.isi(x) : <button type="button" onClick={() => onTekan(x)} className="text-left leading-snug font-bold after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-hijau">{k.isi(x)}</button>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
