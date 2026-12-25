import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { cariSub } from '@bantu/data/peta';
import { PilihAlur } from '@/komponen/pilih-alur';
import { temaPola } from '@/komponen/tema';

/** Cara usahanya jalan. Layar kerjanya disusun mengikuti pilihan ini. */
export function PilihCara({ sub, nilai, onUbah, onGanti, onLanjut }: { sub: string; nilai: string[]; onUbah: (n: string[]) => void; onGanti: () => void; onLanjut: () => void }) {
  const s = cariSub(sub)!;
  const tema = temaPola(s.pola);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onLanjut(); }} className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
      <section className={cn('flex animate-naik flex-col rounded-[2rem] p-7 sm:p-9 lg:sticky lg:top-6 lg:self-start', tema.alas)}>
        <h1 className="text-[clamp(2rem,4vw,3rem)] leading-[1.08] font-extrabold tracking-[-0.045em]">Biasanya jalannya gimana?</h1>
        <p className="pt-3 text-lg">Pilih yang paling mirip. Yang ada tanda uangnya itu waktunya terima bayaran.</p>
        <div className="my-6 grid h-44 place-items-center max-lg:hidden" aria-hidden><Gambar nama={tema.gambar} segera className="h-44 w-auto animate-lompat" /></div>
        <p className="text-2xl font-extrabold tracking-[-0.03em] max-lg:pt-6">{s.nama}</p>
        <Button variant="putih" className="mt-5 self-start" onClick={onGanti} type="button">Ganti jenis usaha</Button>
      </section>
      <div className="grid gap-8 py-3 lg:px-6">
        <PilihAlur sub={sub} nilai={nilai} onUbah={onUbah} />
        <div className="grid gap-3"><Button type="submit" size="lg" className="w-full sm:w-auto sm:justify-self-start">Lanjut</Button><p className="text-base text-sekunder">Masih bisa diganti kapan aja di Pengaturan.</p></div>
      </div>
    </form>
  );
}
