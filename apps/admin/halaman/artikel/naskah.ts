/** Penerjemah antara isi artikel dan yang diketik di layar. Yang nggak dikenal dibuang di sini, jadi tempelan dari Word atau situs lain tetap rapi. */
import { rapikanTautan } from '@bantu/data/artikel';
import type { BagianArtikel, TandaTulisan } from '@bantu/data/tipe-admin';

const BLOK = 'P,DIV,H1,H2,H3,H4,H5,H6,UL,OL,LI,BLOCKQUOTE,HR,FIGURE,SECTION,ARTICLE,HEADER,FOOTER,MAIN,TABLE,TBODY,THEAD,TR,TD,TH,PRE,DL,DT,DD';
const TANDA: Record<string, TandaTulisan['type']> = { B: 'bold', STRONG: 'bold', I: 'italic', EM: 'italic', U: 'underline', INS: 'underline', S: 'strike', STRIKE: 'strike', DEL: 'strike' };
const elemen = (n: Node): n is HTMLElement => n.nodeType === 1;
const blok = (n: Node) => elemen(n) && n.matches(BLOK);
const berisi = (n: Node) => elemen(n) && !!n.querySelector(BLOK);

function tandaDari(e: HTMLElement, punya: TandaTulisan[]): TandaTulisan[] {
  const jadi = [...punya];
  const pasang = (t: TandaTulisan) => { if (!jadi.some((x) => x.type === t.type)) jadi.push(t); };
  const g = e.style;
  /* Google Docs membungkus semuanya dengan <b style="font-weight:normal">. */
  if (TANDA[e.tagName] && !(e.tagName === 'B' && g.fontWeight === 'normal')) pasang({ type: TANDA[e.tagName]! });
  if (g.fontWeight === 'bold' || Number(g.fontWeight) >= 600) pasang({ type: 'bold' });
  if (g.fontStyle === 'italic') pasang({ type: 'italic' });
  if (g.textDecorationLine.includes('line-through') || g.textDecoration.includes('line-through')) pasang({ type: 'strike' });
  const href = e.tagName === 'A' ? rapikanTautan(e.getAttribute('href') ?? '') : null;
  if (href) pasang({ type: 'link', attrs: { href } });
  return jadi;
}
function sebaris(n: Node, tanda: TandaTulisan[], isi: BagianArtikel[]): void {
  if (n.nodeType === 3) {
    const text = (n.textContent ?? '').replace(/[\u200b\u0000]/g, '').replace(/[\n\r\t ]+/g, ' ').replace(/\u00a0/g, ' ');
    if (!text) return;
    const akhir = isi.at(-1);
    if (akhir?.type === 'text' && JSON.stringify(akhir.marks ?? []) === JSON.stringify(tanda)) akhir.text += text;
    else isi.push({ type: 'text', text, ...(tanda.length && { marks: tanda }) });
  } else if (elemen(n)) {
    if (n.tagName === 'BR') isi.push({ type: 'hardBreak' });
    else if (!/^(SCRIPT|STYLE|TEMPLATE|TITLE|META|LINK|IMG|SVG|IFRAME|OBJECT|BUTTON|INPUT|SELECT|TEXTAREA|VIDEO|AUDIO)$/i.test(n.tagName)) { const t = tandaDari(n, tanda); n.childNodes.forEach((x) => sebaris(x, t, isi)); }
  }
}
function rapikanBaris(isi: BagianArtikel[]): BagianArtikel[] {
  const x = [...isi];
  const pinggir = (b?: BagianArtikel) => b?.type === 'hardBreak' || (b?.type === 'text' && !b.text!.trim());
  while (pinggir(x.at(-1))) x.pop();
  while (pinggir(x[0])) x.shift();
  if (x[0]?.type === 'text') x[0] = { ...x[0], text: x[0].text!.trimStart() };
  const akhir = x.at(-1);
  if (akhir?.type === 'text') x[x.length - 1] = { ...akhir, text: akhir.text!.trimEnd() };
  return x;
}
/** `ringkas` buat isi daftar dan kutipan, yang cuma boleh berisi paragraf dan daftar. */
function semuaBlok(akar: Node, ringkas = false): BagianArtikel[] {
  const jadi: BagianArtikel[] = [];
  let baris: BagianArtikel[] = [];
  const tutup = () => { const x = rapikanBaris(baris); baris = []; if (x.length) jadi.push({ type: 'paragraph', content: x }); };
  akar.childNodes.forEach((n) => {
    if (!elemen(n) || (!blok(n) && !berisi(n))) { sebaris(n, [], baris); return; }
    tutup();
    const judul = /^H([1-6])$/.exec(n.tagName);
    const id = n.dataset.gambar;
    if (n.tagName === 'FIGURE' && id) { if (!ringkas) { const g = n.querySelector('img'); jadi.push({ type: 'image', attrs: { src: id, alt: n.dataset.ket ?? '', ...(g?.naturalWidth && { width: g.naturalWidth, height: g.naturalHeight }) } }); } }
    else if (n.tagName === 'HR') { if (!ringkas) jadi.push({ type: 'horizontalRule' }); }
    else if (judul && !ringkas && !berisi(n)) { const x: BagianArtikel[] = []; n.childNodes.forEach((y) => sebaris(y, [], x)); const c = rapikanBaris(x); if (c.length) jadi.push({ type: 'heading', attrs: { level: Number(judul[1]) <= 2 ? 2 : 3 }, content: c }); }
    else if (n.tagName === 'UL' || n.tagName === 'OL') {
      const content: BagianArtikel[] = [];
      n.childNodes.forEach((li) => {
        const isi = elemen(li) && li.matches('UL,OL') ? semuaBlok({ childNodes: [li] as unknown as NodeListOf<ChildNode> } as Node, true) : semuaBlok(li, true);
        if (!isi.length) return;
        /* Browser kadang menaruh daftar di dalam daftar tanpa butirnya. */
        if (elemen(li) && li.matches('UL,OL') && content.length) content.at(-1)!.content!.push(...isi); else if (elemen(li)) content.push({ type: 'listItem', content: isi });
      });
      if (content.length) jadi.push({ type: n.tagName === 'UL' ? 'bulletList' : 'orderedList', content });
    } else if (n.tagName === 'BLOCKQUOTE' && !ringkas) { const content = semuaBlok(n, true); if (content.length) jadi.push({ type: 'blockquote', content }); }
    else jadi.push(...semuaBlok(n, ringkas));
  });
  tutup();
  return jadi;
}
export const dariLayar = (akar: Node): BagianArtikel => { const content = semuaBlok(akar); return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }; };
/** Dibaca di dokumen terpisah yang nggak menjalankan apa pun. */
export const dariTempelan = (html: string): BagianArtikel => dariLayar(new DOMParser().parseFromString(html, 'text/html').body);

const TAG: Record<string, string> = { bold: 'b', italic: 'i', underline: 'u', strike: 's' };
const BUNGKUS: Record<string, string> = { paragraph: 'p', bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote' };
export function keLayar(b: BagianArtikel, alamat: (id: string) => string): Node {
  if (b.type === 'text') {
    return (b.marks ?? []).reduce<Node>((isi, m) => { const e = document.createElement(m.type === 'link' ? 'a' : TAG[m.type]!); if (m.attrs) e.setAttribute('href', m.attrs.href); e.append(isi); return e; }, document.createTextNode(b.text ?? ''));
  }
  if (b.type === 'hardBreak') return document.createElement('br');
  if (b.type === 'horizontalRule') return document.createElement('hr');
  if (b.type === 'image') return kotakGambar(b.attrs?.src ?? '', b.attrs?.alt ?? '', alamat);
  const e = document.createElement(b.type === 'heading' ? `h${b.attrs?.level === 3 ? 3 : 2}` : BUNGKUS[b.type] ?? 'p');
  /* Butir daftar yang isinya satu paragraf ditulis langsung, supaya Enter dan Hapus jalan wajar. */
  const isi = b.type === 'listItem' && b.content?.[0]?.type === 'paragraph' ? [...(b.content[0].content ?? []), ...b.content.slice(1)] : b.content ?? [];
  e.append(...isi.map((x) => keLayar(x, alamat)));
  if (!e.hasChildNodes()) e.append(document.createElement('br'));
  return e;
}
export function kotakGambar(id: string, ket: string, alamat: (id: string) => string): HTMLElement {
  const f = document.createElement('figure');
  f.contentEditable = 'false';
  f.dataset.gambar = id; f.dataset.ket = ket;
  const g = document.createElement('img');
  g.src = alamat(id); g.alt = ket;
  f.append(g);
  return f;
}
