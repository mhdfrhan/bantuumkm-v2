import type { ComponentProps } from 'react';
import type { VariantProps } from 'class-variance-authority';
import Link from 'next/link';
import { Button, buttonVariants } from '@bantu/ui/components/button';

type Gaya = VariantProps<typeof buttonVariants> & { teks: string; className?: string };

const Teks = ({ teks }: { teks: string }) => (
  <span className="teks-gulir" data-teks={teks}><span>{teks}</span></span>
);

/** Tombol dengan teks bergulir. `TombolTautan` untuk pindah halaman, `Tombol` untuk tindakan. */
export function Tombol({ teks, type = 'button', ...sisa }: Gaya & Omit<ComponentProps<'button'>, 'children'>) {
  return <Button type={type} {...sisa}><Teks teks={teks} /></Button>;
}

export function TombolTautan({ teks, href, ...gaya }: Gaya & { href: string }) {
  const isi = <Teks teks={teks} />;
  return (
    <Button asChild {...gaya}>
      {/^https?:/.test(href) ? <a href={href}>{isi}</a> : <Link href={href}>{isi}</Link>}
    </Button>
  );
}
