import type { ReactNode } from 'react';
import { cn } from '@bantu/ui/lib/utils';

/** Bentuk isi artikel, sama dengan BagianArtikel di @bantu/data. */
type Bagian = { type: string; attrs?: { level?: number; src?: string; alt?: string; width?: number; height?: number }; content?: Bagian[]; text?: string; marks?: { type: string; attrs?: { href: string } }[] };

const TANDA: Record<string, 'strong' | 'em' | 'u' | 's'> = { bold: 'strong', italic: 'em', underline: 'u', strike: 's' };
function tulisan(b: Bagian): ReactNode {
  return (b.marks ?? []).reduce<ReactNode>((isi, m) => {
    if (m.type === 'link' && m.attrs) { const luar = /^https?:/.test(m.attrs.href); return <a href={m.attrs.href} {...(luar && { target: '_blank', rel: 'noopener noreferrer' })}>{isi}</a>; }
    const T = TANDA[m.type];
    return T ? <T>{isi}</T> : isi;
  }, b.text);
}
/** Yang bentuknya nggak dikenal nggak digambar. Isinya selalu teks, nggak pernah HTML. */
function gambarkan(b: Bagian, n: number, alamat: (id: string) => string): ReactNode {
  const isi = () => (b.content ?? []).map((x, i) => gambarkan(x, i, alamat));
  switch (b.type) {
    case 'text': return <span key={n} className="contents">{tulisan(b)}</span>;
    case 'hardBreak': return <br key={n} />;
    case 'paragraph': return <p key={n}>{isi()}</p>;
    case 'heading': return b.attrs?.level === 3 ? <h3 key={n}>{isi()}</h3> : <h2 key={n}>{isi()}</h2>;
    case 'bulletList': return <ul key={n}>{isi()}</ul>;
    case 'orderedList': return <ol key={n}>{isi()}</ol>;
    case 'listItem': return <li key={n}>{isi()}</li>;
    case 'blockquote': return <blockquote key={n}>{isi()}</blockquote>;
    case 'horizontalRule': return <hr key={n} />;
    case 'image': return b.attrs?.src ? <figure key={n}><img src={alamat(b.attrs.src)} alt={b.attrs.alt ?? ''} loading="lazy" decoding="async" width={b.attrs.width} height={b.attrs.height} /></figure> : null;
    default: return null;
  }
}
export const Naskah = ({ isi, alamat, className }: { isi: Bagian; alamat: (idGambar: string) => string; className?: string }) => <div className={cn('artikel', className)}>{(isi.content ?? []).map((b, n) => gambarkan(b, n, alamat))}</div>;
