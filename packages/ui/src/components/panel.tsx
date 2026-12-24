'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@bantu/ui/components/sheet';

const LEBAR = '(min-width: 768px)';
const ikuti = (f: () => void) => { const m = matchMedia(LEBAR); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

/** Panel isian: naik dari bawah di ponsel, masuk dari kanan di layar lebar. */
export function Panel({ buka, onBuka, judul, ket, children }: { buka: boolean; onBuka: (buka: boolean) => void; judul: string; ket?: string; children: ReactNode }) {
  const lebar = useSyncExternalStore(ikuti, () => matchMedia(LEBAR).matches, () => false);
  return (
    <Sheet open={buka} onOpenChange={onBuka}>
      <SheetContent
        side={lebar ? 'right' : 'bottom'}
        {...(ket ? {} : { 'aria-describedby': undefined })}
        className="gap-0 overflow-y-auto overscroll-contain border-0! p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[1.0625rem] ease-lepas data-[side=bottom]:max-h-[92dvh] data-[side=bottom]:rounded-t-[2rem] data-[side=right]:inset-y-3 data-[side=right]:right-3 data-[side=right]:h-auto data-[side=right]:w-[460px] data-[side=right]:max-w-none data-[side=right]:rounded-[2rem] data-[side=right]:p-8"
      >
        <SheetTitle className="pr-12 text-2xl font-extrabold tracking-[-0.035em]">{judul}</SheetTitle>
        {ket && <SheetDescription className="pt-1.5 text-base text-sekunder">{ket}</SheetDescription>}
        <div className="grid gap-5 pt-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
