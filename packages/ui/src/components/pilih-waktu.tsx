'use client';
import { IsianPilih } from './isian';

type Hari = { nilai: string; teks: string; jam: { nilai: string; teks: string }[] };
/** Beberapa waktu sekaligus: harinya dulu, baru jamnya. `jadwal` dari jadwalBaca. */
export function PilihWaktu({ jadwal, nilai, onUbah, salah }: { jadwal: Hari[]; nilai: string[]; onUbah: (w: string[]) => void; salah?: string }) {
  const ganti = (n: number, w: string) => onUbah(nilai.map((x, i) => (i === n ? w : x)));
  return (
    <div className="grid gap-4">
      {nilai.map((w, n) => {
        const hari = jadwal.find((x) => x.jam.some((j) => j.nilai === w));
        return (
          <div key={n} role="group" aria-label={`Waktu ${n + 1}`} className="grid grid-cols-[1.3fr_1fr] gap-3 max-sm:gap-2 max-sm:[&_select]:px-3">
            <IsianPilih label={`Pilihan ${n + 1}`} value={hari?.nilai ?? ''} onChange={(e) => ganti(n, jadwal.find((x) => x.nilai === e.target.value)?.jam[0]?.nilai ?? '')}><option value="">Pilih hari</option>{jadwal.map((x) => <option key={x.nilai} value={x.nilai}>{x.teks}</option>)}</IsianPilih>
            <IsianPilih label="Jam" value={w} disabled={!hari} onChange={(e) => ganti(n, e.target.value)}>{hari ? hari.jam.map((j) => <option key={j.nilai} value={j.nilai}>{j.teks}</option>) : <option value="">Jam</option>}</IsianPilih>
          </div>
        );
      })}
      {salah && <p role="alert" className="font-bold text-bahaya">{salah}</p>}
    </div>
  );
}
