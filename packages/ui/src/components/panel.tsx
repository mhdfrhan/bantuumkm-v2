'use client';
import { memo, useSyncExternalStore, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@bantu/ui/components/sheet';
import { cn } from '@bantu/ui/lib/utils';

const LEBAR = '(min-width: 768px)';
const ikuti = (f: () => void) => { const m = matchMedia(LEBAR); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

/** Di ponsel dua-duanya naik dari bawah. */
const RUPA = {
  bottom: 'max-h-[92dvh] rounded-t-[2rem]',
  right: 'inset-y-3! right-3! h-auto! w-[min(38rem,calc(100%-1.5rem))]! max-w-none! rounded-[2rem]',
  lebar: 'inset-0 m-auto h-fit max-h-[calc(100dvh-3rem)] w-[min(66rem,calc(100%-3rem))] rounded-[2rem] data-open:zoom-in-95 data-open:slide-in-from-bottom-10 data-closed:zoom-out-95 data-closed:slide-out-to-bottom-10',
  center: 'inset-0 m-auto h-fit max-h-[calc(100dvh-3rem)] w-[min(32rem,calc(100%-3rem))] rounded-[2rem] data-open:zoom-in-95 data-open:slide-in-from-bottom-10 data-closed:zoom-out-95 data-closed:slide-out-to-bottom-10',
};
type Isi = { judul: string; ket?: string; tengah?: boolean; /** Di tengah dan lebar, buat isian yang hasilnya dilihat di sebelahnya. */ luas?: boolean; /** Selalu kelihatan di bawah, nggak ikut kegulir. */ kaki?: ReactNode; children: ReactNode };

/** Isinya dibekukan selama menutup, supaya nggak kosong atau berubah bentuk di tengah gerakannya. */
const Badan = memo(function Badan({ judul, ket, tengah, luas, kaki, children }: Isi & { tutup: boolean }) {
  const lebar = useSyncExternalStore(ikuti, () => matchMedia(LEBAR).matches, () => false);
  const rupa = !lebar ? 'bottom' : tengah || luas ? 'center' : 'right';
  return (
    <SheetContent side={rupa} {...(ket ? {} : { 'aria-describedby': undefined })} className={cn('gap-0 overflow-hidden border-0! text-[1.0625rem] ease-lepas motion-reduce:animate-none!', RUPA[rupa === 'center' && luas ? 'lebar' : rupa])}>
      <div className="shrink-0 px-6 pt-6 pb-3 md:px-9 md:pt-9">
        <SheetTitle className="pr-10 text-2xl leading-tight font-extrabold tracking-[-0.035em]">{judul}</SheetTitle>
        {ket && <SheetDescription className="pt-2 text-base text-sekunder">{ket}</SheetDescription>}
      </div>
      <div className={cn('grid min-h-0 auto-rows-max content-start gap-6 overflow-y-auto overscroll-contain px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-9 md:pb-9', kaki && 'flex-auto pb-4 md:pb-5')}>{children}</div>
      {kaki && <div className="shrink-0 px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-7 md:pb-7">{kaki}</div>}
    </SheetContent>
  );
}, (_, kini) => kini.tutup);

/** Isian panjang dan rincian masuk dari samping. Isian pendek dan konfirmasi memakai `tengah`. */
export function Panel({ buka, onBuka, ...isi }: Isi & { buka: boolean; onBuka: (buka: boolean) => void }) {
  return <Sheet open={buka} onOpenChange={onBuka}><Badan {...isi} tutup={!buka} /></Sheet>;
}
