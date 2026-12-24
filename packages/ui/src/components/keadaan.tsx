import type { ReactNode } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';

export function Memuat({ teks = 'Lagi diambil', baris = 4, className }: { teks?: string; baris?: number; className?: string }) {
  return (
    <div role="status" className={cn('grid animate-tunda gap-3', className)}>
      <span className="sr-only">{teks}</span>
      {Array.from({ length: baris }, (_, i) => <div key={i} style={{ opacity: 1 - i * 0.18 }}><div className="h-[76px] animate-denyut rounded-3xl bg-white" /></div>)}
    </div>
  );
}

/** Keadaan kosong, gagal, atau tanpa izin: sebabnya apa dan langkah berikutnya apa. */
export function Keadaan({ gambar, judul, children, tindakan }: { gambar: NamaGambar; judul: string; children?: ReactNode; tindakan?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-[2rem] bg-white px-6 py-12 text-center">
      <Gambar nama={gambar} kecil className="h-32 w-auto animate-lompat" />
      <h2 className="animate-naik pt-3 text-2xl font-extrabold tracking-[-0.035em]" style={urut(1)}>{judul}</h2>
      {children && <p className="max-w-[42ch] animate-naik text-sekunder" style={urut(2)}>{children}</p>}
      {tindakan && <div className="animate-naik pt-4" style={urut(3)}>{tindakan}</div>}
    </div>
  );
}
export const Gagal = ({ pesan, onUlang }: { pesan: string; onUlang: () => void }) => (
  <Keadaan gambar="servis" judul="Yah, belum kebuka" tindakan={<Button onClick={onUlang}>Coba lagi</Button>}>{pesan}</Keadaan>
);
