'use client';
import { angkaBiasa, dariRibu } from '@bantu/data/hitung';

/** Isian jumlah untuk tiap barang, dipakai waktu yang balik atau diambil cuma sebagian. */
export function JumlahBaris({ judul, sisa, kata, barang, nilai, onUbah, salah }: { judul: string; kata: string; barang: { nama: string; satuan: string }[]; /** Dalam seperseribu. */ sisa: number[]; nilai: string[]; onUbah: (n: string[]) => void; salah?: string }) {
  return (
    <fieldset className="min-w-0"><legend className="pb-2.5 font-bold">{judul}</legend>
      <ul className="grid gap-2">{barang.map((b, i) => <li key={i} className="flex items-center gap-4 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-0 flex-1"><b className="block leading-snug">{b.nama}</b><span className="text-base text-sekunder">{sisa[i] ? `${kata} ${angkaBiasa(dariRibu(sisa[i]!))} ${b.satuan}` : 'Udah semua'}</span></span><input aria-label={`Jumlah ${b.nama}`} inputMode="decimal" disabled={!sisa[i]} value={nilai[i]} onFocus={(e) => e.target.select()} onChange={(e) => onUbah(nilai.map((x, n) => (n === i ? e.target.value.slice(0, 10) : x)))} className="h-14 w-24 rounded-xl border-2 border-transparent bg-white text-center text-xl font-extrabold focus:border-hijau disabled:opacity-60" /></li>)}</ul>
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p>
    </fieldset>
  );
}
export const teksJumlah = (n: number[]) => n.map((x) => dariRibu(x).replace('.', ','));
