'use client';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { cn } from '@bantu/ui/lib/utils';

const KOLOM = 'block min-h-[60px] w-full rounded-[20px] border-2 border-tepi-isian bg-white px-5 py-3.5 transition-colors placeholder:text-sekunder focus:border-hijau aria-invalid:border-bahaya';

type Umum = { label: string; salah?: string; bantu?: ReactNode; opsional?: boolean; className?: string };

function Bingkai({ id, label, salah, bantu, opsional, className, children }: Umum & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-bold">
        {label}{opsional && <span className="font-medium text-sekunder"> (boleh kosong)</span>}
      </label>
      {children}
      {bantu && <p id={`${id}-bantu`} className="pt-2 text-base text-sekunder">{bantu}</p>}
      <p id={`${id}-salah`} role="alert" className="text-base font-bold text-bahaya not-empty:pt-2 not-empty:animate-goyang">{salah}</p>
    </div>
  );
}
const acuan = (id: string, bantu: ReactNode, salah?: string) => ({
  id, 'aria-invalid': salah ? true : undefined, 'aria-describedby': `${bantu ? `${id}-bantu ` : ''}${id}-salah`,
});

export function Isian({ label, salah, bantu, opsional, className, ...sisa }: Umum & ComponentProps<'input'>) {
  const id = useId();
  return <Bingkai {...{ id, label, salah, bantu, opsional, className }}><input className={KOLOM} {...acuan(id, bantu, salah)} {...sisa} /></Bingkai>;
}

export function IsianPanjang({ label, salah, bantu, opsional, className, ...sisa }: Umum & ComponentProps<'textarea'>) {
  const id = useId();
  return <Bingkai {...{ id, label, salah, bantu, opsional, className }}><textarea className={cn(KOLOM, 'min-h-[170px] resize-y')} {...acuan(id, bantu, salah)} {...sisa} /></Bingkai>;
}

export function IsianPilih({ label, salah, bantu, opsional, className, children, ...sisa }: Umum & ComponentProps<'select'>) {
  const id = useId();
  return <Bingkai {...{ id, label, salah, bantu, opsional, className }}><select className={KOLOM} {...acuan(id, bantu, salah)} {...sisa}>{children}</select></Bingkai>;
}

export function IsianSandi({ label, salah, bantu, opsional, className, ...sisa }: Umum & Omit<ComponentProps<'input'>, 'type'>) {
  const id = useId();
  const [terlihat, aturTerlihat] = useState(false);
  const Ikon = terlihat ? EyeOffIcon : EyeIcon;
  return (
    <Bingkai {...{ id, label, salah, bantu, opsional, className }}>
      <div className="relative">
        <input className={cn(KOLOM, 'pr-16')} type={terlihat ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} {...acuan(id, bantu, salah)} {...sisa} />
        <button type="button" onClick={() => aturTerlihat(!terlihat)} aria-label={terlihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute inset-y-2 right-2 grid w-11 place-items-center rounded-2xl text-sekunder transition-[scale] active:scale-90">
          <Ikon className="size-6" aria-hidden />
        </button>
      </div>
    </Bingkai>
  );
}
