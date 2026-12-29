'use client';
import { useState } from 'react';
import { ChevronRightIcon, HeadsetIcon, KeyRoundIcon, LogInIcon, MailIcon, MessageCircleIcon } from 'lucide-react';
import { jalanLain, type KeLain, type TahapPulih } from '@bantu/data/pulih';
import type { CaraPulih } from '@bantu/data/tipe';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { Panel } from '@bantu/ui/components/panel';

const IKON = { nomor: MessageCircleIcon, email: MailIcon, tim: KeyRoundIcon, kontak: HeadsetIcon, masuk: LogInIcon } as const;
/** Satu tautan di bawah tombol. Pilihannya baru muncul kalau ditekan, supaya layarnya tetap lega. */
export function JalanLain({ tahap, cara, onPilih }: { tahap: TahapPulih; cara: CaraPulih | null; onPilih: (ke: KeLain) => void }) {
  const [buka, aturBuka] = useState(false);
  const j = jalanLain(tahap, cara);
  if (!j) return null;
  const satu = j.isi.length === 1 ? j.isi[0]! : null;
  return (
    <div className="grid justify-items-center pt-3">
      <button type="button" onClick={() => (satu ? onPilih(satu.ke) : aturBuka(true))} className="inline-flex min-h-12 items-center rounded-2xl px-4 font-bold underline-offset-4 hover:underline">{j.teks}</button>
      {!satu && <Panel buka={buka} onBuka={aturBuka} tengah judul={j.teks} ket={j.ket}>
        <Daftar className="-mx-3 p-0 sm:p-0">{j.isi.map((x, n) => { const Ikon = IKON[x.ke]; return <Baris key={x.ke} n={n} depan={<span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mint"><Ikon className="size-5" aria-hidden /></span>} judul={x.judul} ket={x.ket} kanan={<ChevronRightIcon className="size-5 text-sekunder" aria-hidden />} onTekan={() => { aturBuka(false); onPilih(x.ke); }} />; })}</Daftar>
      </Panel>}
    </div>
  );
}
