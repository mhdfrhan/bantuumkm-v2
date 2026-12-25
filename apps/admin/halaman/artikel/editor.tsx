'use client';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from 'react';
import { BoldIcon, Heading2Icon, Heading3Icon, ImagePlusIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, QuoteIcon, Redo2Icon, StrikethroughIcon, UnderlineIcon, Undo2Icon } from 'lucide-react';
import { rapikanTautan } from '@bantu/data/artikel';
import type { BagianArtikel } from '@bantu/data/tipe-admin';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { alamatGambar } from '@/komponen/layanan';
import { dariLayar, dariTempelan, keLayar, kotakGambar } from './naskah';

type Unggah = (berkas: File) => Promise<string | null>;
const jalankan = (perintah: string, isi?: string) => document.execCommand(perintah, false, isi);
const BLOK = [['h2', 'Judul bagian', Heading2Icon], ['h3', 'Judul kecil', Heading3Icon], ['blockquote', 'Kutipan', QuoteIcon]] as const;
const GAYA = [['bold', 'Tebal', BoldIcon], ['italic', 'Miring', ItalicIcon], ['underline', 'Garis bawah', UnderlineIcon], ['strikeThrough', 'Coret', StrikethroughIcon]] as const;
const DAFTAR = [['insertUnorderedList', 'Daftar titik', ListIcon], ['insertOrderedList', 'Daftar angka', ListOrderedIcon]] as const;

/** Tempat nulis. Isinya disimpan sebagai susunan bagian, bukan HTML. */
export function Editor({ awal, onUbah, unggah, salah }: { awal: BagianArtikel; onUbah: (isi: BagianArtikel) => void; unggah: Unggah; salah?: string }) {
  const kertas = useRef<HTMLDivElement>(null);
  const berkas = useRef<HTMLInputElement>(null);
  const pilihan = useRef<Range | null>(null);
  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);
  const kabar = useRef(onUbah);
  const [nyala, aturNyala] = useState<Set<string>>(new Set());
  const [kosong, aturKosong] = useState(true);
  const [tautan, aturTautan] = useState<{ alamat: string; teks: string; ada: boolean } | null>(null);
  const [gambar, aturGambar] = useState<HTMLElement | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  useEffect(() => { kabar.current = onUbah; });

  /* Isinya dipasang sekali. Setelah itu yang pegang browser, supaya kursornya nggak loncat. */
  const isiAwal = useRef(awal);
  useEffect(() => {
    const k = kertas.current!;
    k.replaceChildren(...(isiAwal.current.content ?? []).map((b) => keLayar(b, alamatGambar)));
    aturKosong(!k.textContent && !k.querySelector('figure'));
    jalankan('defaultParagraphSeparator', 'p');
    const lihat = () => {
      const s = getSelection();
      if (!s?.rangeCount || !k.contains(s.anchorNode)) return;
      pilihan.current = s.getRangeAt(0).cloneRange();
      const di = (s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement) ?? k;
      const baru = [...GAYA, ...DAFTAR].filter(([p]) => document.queryCommandState(p) && (p !== 'bold' || !di.closest('h2,h3'))).map(([p]) => p as string);
      for (const [t] of BLOK) if (di.closest(t) && k.contains(di.closest(t))) baru.push(t);
      if (di.closest('a')) baru.push('a');
      aturNyala((l) => (l.size === baru.length && baru.every((x) => l.has(x)) ? l : new Set(baru)));
    };
    document.addEventListener('selectionchange', lihat);
    return () => { document.removeEventListener('selectionchange', lihat); if (jeda.current) { clearTimeout(jeda.current); jeda.current = undefined; kabar.current(dariLayar(k)); } };
  }, []);
  function berubah() {
    const k = kertas.current!;
    if (!k.firstChild) k.append(keLayar({ type: 'paragraph' }, alamatGambar));
    aturKosong(!k.textContent && !k.querySelector('figure,li'));
    clearTimeout(jeda.current);
    jeda.current = setTimeout(() => { jeda.current = undefined; kabar.current(dariLayar(k)); }, 400);
  }
  /** Kursor dibalikin ke tempat terakhir, karena panel dan pemilih berkas mengambil fokusnya. */
  function balik() {
    const k = kertas.current!;
    k.focus({ preventScroll: true });
    const s = getSelection()!;
    s.removeAllRanges();
    const r = pilihan.current && k.contains(pilihan.current.commonAncestorContainer) ? pilihan.current : document.createRange();
    if (r !== pilihan.current) { r.selectNodeContents(k); r.collapse(false); }
    s.addRange(r);
  }
  /** Browser kadang naruh daftar di dalam paragraf, jadi jaraknya hilang. Dikeluarin, kursornya tetap di tempat. */
  function luruskan() {
    const s = getSelection()!;
    const [n, o] = [s.anchorNode, s.anchorOffset];
    const salah = [...kertas.current!.querySelectorAll('p')].filter((p) => p.querySelector('ul,ol,blockquote,h2,h3'));
    for (const p of salah) p.replaceWith(...p.childNodes);
    if (salah.length && n?.isConnected) s.collapse(n, o);
  }
  const pakai = (perintah: string, isi?: string) => { balik(); jalankan(perintah, isi); if (!/^(undo|redo)$/.test(perintah)) luruskan(); berubah(); };
  const bentuk = (t: string) => pakai('formatBlock', `<${nyala.has(t) ? 'p' : t}>`);

  function bukaTautan() {
    balik();
    const s = getSelection()!;
    const a = (s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement)?.closest('a');
    if (a && kertas.current!.contains(a)) { const r = document.createRange(); r.selectNodeContents(a); pilihan.current = r; }
    aturTautan({ alamat: a?.getAttribute('href') ?? '', teks: a?.textContent ?? s.toString(), ada: !!a });
  }
  function pasangTautan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); e.stopPropagation();
    const d = new FormData(e.currentTarget);
    const href = rapikanTautan(String(d.get('alamat')));
    if (!href) { ingatkan('Alamat tautannya belum benar. Contohnya bantuumkm.com atau nama@email.com.'); return; }
    const teks = String(d.get('teks') ?? '').trim() || tautan!.teks || href;
    aturTautan(null);
    requestAnimationFrame(() => {
      balik();
      const s = getSelection()!;
      if (s.isCollapsed || teks !== tautan!.teks) { const a = document.createElement('a'); a.setAttribute('href', href); a.textContent = teks; jalankan('insertHTML', a.outerHTML); } else jalankan('createLink', href);
      berubah();
    });
  }
  async function pasangGambar(daftar: Iterable<File>) {
    const foto = [...daftar].filter((f) => f.type.startsWith('image/'));
    if (!foto.length) return;
    aturSibuk(true);
    for (const f of foto) {
      const id = await unggah(f);
      if (!id) continue;
      balik();
      jalankan('insertHTML', `${kotakGambar(id, '', alamatGambar).outerHTML}<p><br></p>`);
      berubah();
    }
    aturSibuk(false);
  }
  function tempel(e: ClipboardEvent) {
    const d = e.clipboardData;
    const html = d.getData('text/html');
    e.preventDefault();
    if (d.files.length && !html) { void pasangGambar(d.files); return; }
    if (!html) {
      const baris = d.getData('text/plain').split(/\r?\n\s*\n/);
      if (baris.length < 2) { jalankan('insertText', baris[0]); berubah(); return; }
    }
    const isi: BagianArtikel = html ? dariTempelan(html) : { type: 'doc', content: d.getData('text/plain').split(/\r?\n\s*\n/).filter((x) => x.trim()).map((x) => ({ type: 'paragraph', content: [{ type: 'text', text: x.trim().replace(/\s+/g, ' ') }] })) };
    const kotak = document.createElement('div');
    /* Gambar dari halaman lain nggak ikut, karena alamatnya bisa mati kapan aja. */
    const bagian = isi.content!.filter((b) => b.type !== 'image');
    kotak.append(...(bagian.length === 1 && bagian[0]!.type === 'paragraph' ? bagian[0]!.content ?? [] : bagian).map((b) => keLayar(b, alamatGambar)));
    jalankan('insertHTML', kotak.innerHTML);
    berubah();
    if (/<img\b/i.test(html)) ingatkan('Tulisannya udah masuk. Gambarnya nggak ikut, masukin lewat tombol Gambar ya.');
  }
  const tombol = (kunci: string, nama: string, Ikon: typeof BoldIcon, tekan: () => void, teks?: string): ReactNode => (
    <button key={kunci} type="button" title={nama} aria-label={nama} aria-pressed={nyala.has(kunci)} onPointerDown={(e) => e.preventDefault()} onClick={tekan} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl px-2.5 font-bold transition-[background-color,scale] duration-200 ease-pegas hover:bg-white active:scale-92 aria-pressed:bg-hijau aria-pressed:text-white"><Ikon className="size-5" aria-hidden />{teks}</button>
  );
  const sekat = (n: number) => <span key={`s${n}`} aria-hidden className="w-2 shrink-0" />;
  return (
    <div>
      <div role="toolbar" aria-label="Alat nulis" className="sticky top-2 z-20 -mx-2 mb-6 flex gap-0.5 overflow-x-auto rounded-2xl bg-abu p-1.5 [scrollbar-width:none] sm:flex-wrap">
        {BLOK.slice(0, 2).map(([t, nama, I]) => tombol(t, nama, I, () => bentuk(t)))}{sekat(1)}
        {GAYA.map(([p, nama, I]) => tombol(p, nama, I, () => pakai(p)))}{sekat(2)}
        {DAFTAR.map(([p, nama, I]) => tombol(p, nama, I, () => pakai(p)))}{tombol('blockquote', 'Kutipan', QuoteIcon, () => bentuk('blockquote'))}{sekat(3)}
        {tombol('a', 'Tautan', LinkIcon, bukaTautan, 'Tautan')}{tombol('gambar', 'Gambar', ImagePlusIcon, () => berkas.current?.click(), sibuk ? 'Lagi masuk' : 'Gambar')}{sekat(4)}
        {tombol('undo', 'Urungkan', Undo2Icon, () => pakai('undo'))}{tombol('redo', 'Ulangi', Redo2Icon, () => pakai('redo'))}
      </div>
      <input ref={berkas} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void pasangGambar(f); }} />
      <div className="relative">
        {kosong && <p aria-hidden className="pointer-events-none absolute top-0 left-0 text-[1.125rem] leading-[1.75] text-sekunder">Mulai nulis di sini. Bisa juga tempel dari Word atau Google Docs.</p>}
        <div ref={kertas} role="textbox" aria-multiline="true" aria-label="Isi artikel" aria-invalid={!!salah} contentEditable suppressContentEditableWarning spellCheck={false} className="artikel min-h-[45dvh] pb-16 outline-none [&_figure]:cursor-pointer [&_figure]:rounded-[1.75rem] [&_figure:hover]:opacity-90"
          onInput={berubah} onPaste={tempel} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void pasangGambar(e.dataTransfer.files); } }}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); bukaTautan(); } }}
          onClick={(e) => { const t = e.target as HTMLElement; const f = t.closest('figure'); if (f) aturGambar(f); else if (t.closest('a')) e.preventDefault(); }} />
      </div>
      <p role="alert" className="font-bold text-bahaya">{salah}</p>
      <Panel buka={!!tautan} onBuka={(b) => { if (!b) aturTautan(null); }} tengah judul={tautan?.ada ? 'Ganti tautan' : 'Pasang tautan'}>{tautan && <form onSubmit={pasangTautan} noValidate className="grid gap-5">
        <Isian label="Alamatnya" name="alamat" defaultValue={tautan.alamat} placeholder="contoh.com" autoCapitalize="none" autoComplete="off" autoFocus maxLength={500} />
        <Isian label="Tulisan yang diklik" name="teks" defaultValue={tautan.teks} maxLength={200} />
        <Button type="submit" size="lg">Simpan tautan</Button>
        {tautan.ada && <Button type="button" variant="ghost" onClick={() => { aturTautan(null); requestAnimationFrame(() => pakai('unlink')); }}>Lepas tautannya</Button>}
      </form>}</Panel>
      <Panel buka={!!gambar} onBuka={(b) => { if (!b) aturGambar(null); }} tengah judul="Gambar ini">{gambar && <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); const ket = String(new FormData(e.currentTarget).get('ket')).trim(); gambar.dataset.ket = ket; gambar.querySelector('img')!.alt = ket; aturGambar(null); berubah(); }} className="grid gap-5">
        <Isian label="Gambarnya tentang apa?" name="ket" defaultValue={gambar.dataset.ket} maxLength={160} autoFocus bantu="Dibacain buat yang nggak bisa lihat gambarnya, dan bantu artikelnya ketemu di Google." />
        <Button type="submit" size="lg">Simpan</Button>
        <Button type="button" variant="ghost" className="text-bahaya" onClick={() => { gambar.remove(); aturGambar(null); berubah(); }}>Hapus gambarnya</Button>
      </form>}</Panel>
    </div>
  );
}
