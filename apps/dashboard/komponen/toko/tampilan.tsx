'use client';
import { useState, type ReactNode } from 'react';
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, BadgeCheckIcon, BookOpenIcon, CircleHelpIcon, EyeIcon, ExternalLinkIcon, ImagesIcon, LayoutGridIcon, ListOrderedIcon, MapPinIcon, MegaphoneIcon, MousePointerClickIcon, PanelsTopLeftIcon, PlusIcon, ShoppingBagIcon, StarIcon, Trash2Icon, UndoIcon, XIcon, type LucideIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Centang } from '@bantu/ui/components/checkbox';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { cn } from '@bantu/ui/lib/utils';
import { BingkaiToko } from '@bantu/ui/toko/bingkai';
import { Etalase } from '@bantu/ui/toko/etalase';
import { POTRET } from '@bantu/ui/toko/potret';
import { ATURAN_TOKO, BENTUK_TOKO as BENTUK, blokBaru, blokBerisi, gantiTemplate, gayaNada, KURANG_BLOK as KURANG, modulToko, namaTujuan, tujuanTombol, WARNA_TOKO as WARNA } from '@bantu/data/toko';
import type { BlokToko, HalamanToko, IsiToko, TemaToko, TokoKu } from '@bantu/data/tipe';
import { layanan } from '@/komponen/layanan';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { IsianFoto, useFoto } from './foto';
import type { Rancangan } from './rancangan';

const IKON: Record<string, LucideIcon> = { 'panels-top-left': PanelsTopLeftIcon, 'layout-grid': LayoutGridIcon, 'shopping-bag': ShoppingBagIcon, star: StarIcon, images: ImagesIcon, 'book-open': BookOpenIcon, megaphone: MegaphoneIcon, 'badge-check': BadgeCheckIcon, 'list-ordered': ListOrderedIcon, 'circle-help': CircleHelpIcon, 'map-pin': MapPinIcon, 'external-link': ExternalLinkIcon, 'mouse-pointer-click': MousePointerClickIcon };
export const Kartu = ({ judul, ket, children }: { judul?: string; ket?: ReactNode; children: ReactNode }) => <section className="grid min-w-0 gap-5 rounded-[2rem] bg-white p-5 sm:p-7">{judul && <div><h2 className="text-xl font-extrabold tracking-[-0.03em]">{judul}</h2>{ket && <p className="pt-0.5 text-base text-sekunder">{ket}</p>}</div>}{children}</section>;

/** Pilihan template pakai potretnya. */
export const PilihTemplate = ({ nilai, onPilih, sibuk }: { nilai?: string; onPilih: (kunci: string) => void; sibuk?: boolean }) => (
  <ul className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-5">{ATURAN_TOKO.template.map((t) => (
    <li key={t.kunci}><button type="button" disabled={sibuk} aria-pressed={nilai === t.kunci} onClick={() => onPilih(t.kunci)} className="group grid w-full gap-2.5 rounded-3xl text-left transition-[scale] duration-200 ease-pegas active:scale-[0.97] disabled:opacity-60">
      <span className="block aspect-[4/5] overflow-hidden rounded-3xl bg-abu shadow-[0_0_0_2px_rgb(0_0_0/0.05)] group-aria-pressed:shadow-[0_0_0_4px_var(--hijau)]">{POTRET[t.kunci] && <img src={POTRET[t.kunci]} alt="" loading="lazy" className="w-full transition-[translate] duration-700 ease-lepas pointer-fine:group-hover:-translate-y-[12%]" />}</span>
      <span className="px-1"><b className="block">{t.nama}</b><span className="block text-base leading-snug text-sekunder">{t.ket}</span></span></button></li>
  ))}</ul>
);

/** Mengatur susunan, isi, dan gaya toko, dengan pratinjau yang langsung ikut berubah. */
export function Tampilan({ toko, r, salah, onBarang }: { toko: TokoKu; r: Rancangan; salah: Record<string, string>; onBarang: () => void }) {
  const { cabang } = useRuang();
  const Foto = useFoto();
  const [bagian, aturBagian] = useState<'susunan' | 'gaya'>('susunan');
  const [pilih, aturPilih] = useState<string | null>(null);
  const [lihat, aturLihat] = useState(false);
  const dari = useAmbil(`contoh-toko|${cabang}|${toko.version}|${toko.shown}`, () => layanan.contohToko(cabang));
  const h: HalamanToko | null = dari.data && { ...dari.data, content: r.isi };
  const blok = r.isi.blocks.find((b) => b.id === pilih);
  const pratinjau = (nama: string) => h && (
    <BingkaiToko nama={nama} label="Pratinjau tokomu" sorot={pilih} tinggi="h-[clamp(26rem,calc(100dvh-14rem),52rem)]" kanan={<p className="text-base text-sekunder">Tekan bagiannya buat mengatur.</p>}>
      {/* Tekanan di pratinjau memilih bagiannya, bukan membuka tautan atau barangnya. */}
      <div onClickCapture={(e) => { e.preventDefault(); e.stopPropagation(); const id = (e.target as HTMLElement).closest<HTMLElement>('[data-blok]')?.dataset.blok; if (id) { aturBagian('susunan'); aturPilih(id); aturLihat(false); } }}><Etalase h={h} Foto={Foto} tanda={pilih} aksi={{ barang: () => undefined, tekan: () => undefined, ...(h.chat && { chat: () => undefined }) }} /></div>
    </BingkaiToko>
  );
  const ubahBlok = (f: (b: BlokToko) => BlokToko) => r.ubah((t) => ({ ...t, blocks: t.blocks.map((b) => (b.id === pilih ? f(b) : b)) }));
  return (
    <div className="@container"><div className="grid items-start gap-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] @6xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-center gap-2"><Pilihan nama="bagian_tampilan" label="Yang diatur" labelTersembunyi alas="putih" opsi={[{ nilai: 'susunan', teks: 'Susunan' }, { nilai: 'gaya', teks: 'Gaya' }]} nilai={bagian} onUbah={(x) => { aturBagian(x); aturPilih(null); }} className="flex-1 basis-48 grid-cols-2" /><Button variant="putih" size="icon" className="size-[50px]" aria-label="Urungkan" disabled={!r.bisaUrung} onClick={r.urung}><UndoIcon /></Button><Button variant="putih" className="h-[50px] max-sm:flex-1 @4xl:hidden" onClick={() => aturLihat(true)}><EyeIcon />Lihat hasilnya</Button></div>
        {!toko.shown && <p className="rounded-3xl bg-krem px-6 py-5">Belum ada barang yang ditampilkan, jadi tokomu masih kelihatan kosong. <button type="button" onClick={onBarang} className="min-h-11 font-bold underline underline-offset-4">Pilih barangnya</button></p>}
        {bagian === 'gaya' ? <Gaya r={r} /> : blok ? <IsiBlok key={blok.id} b={blok} {...{ h, toko, salah }} isi={r.isi} ubah={ubahBlok} onBalik={() => aturPilih(null)} onHapus={() => { r.ubah((t) => ({ ...t, blocks: t.blocks.filter((b) => b.id !== blok.id) })); aturPilih(null); kabari('Dihapus. Bisa diurungkan'); }} /> : <Susunan {...{ r, h, salah }} onPilih={aturPilih} />}
      </div>
      <div className="sticky top-6 hidden @4xl:block">{!lihat && pratinjau('layar_samping')}</div>
      <Panel buka={lihat} onBuka={aturLihat} judul="Pratinjau" luas>{lihat && pratinjau('layar_panel')}</Panel>
    </div></div>
  );
}

function Susunan({ r, h, salah, onPilih }: { r: Rancangan; h: HalamanToko | null; salah: Record<string, string>; onPilih: (id: string) => void }) {
  const [tambah, aturTambah] = useState(false);
  const [seret, aturSeret] = useState<number | null>(null);
  const b = r.isi.blocks, penuh = b.length >= ATURAN_TOKO.batas.modul;
  const pindah = (dari: number, ke: number) => { if (ke < 0 || ke >= b.length || dari === ke) return; r.ubah((t) => { const x = [...t.blocks]; const [satu] = x.splice(dari, 1); x.splice(ke, 0, satu!); return { ...t, blocks: x }; }); };
  return (
    <Kartu judul="Susunan halaman" ket="Dari atas ke bawah. Tekan buat mengubah isinya.">
      <ol className="grid gap-2">{b.map((x, n) => {
        const m = modulToko(x.kind), Ikon = IKON[m?.ikon ?? ''] ?? LayoutGridIcon, tampil = !h || blokBerisi(h, x);
        return (
          <li key={x.id} draggable onDragStart={() => aturSeret(n)} onDragEnd={() => aturSeret(null)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (seret !== null) pindah(seret, n); aturSeret(null); }} className={cn('flex items-center rounded-3xl bg-abu transition-opacity', seret === n && 'opacity-40')}>
            <button type="button" onClick={() => onPilih(x.id)} className="flex min-h-18 min-w-0 flex-1 items-center gap-3.5 rounded-3xl py-3 pl-4 text-left"><Ikon className="hidden size-6 shrink-0 text-hijau min-[22rem]:block" aria-hidden /><span className="min-w-0"><b className="block leading-snug">{m?.nama}</b><span className={cn('line-clamp-1 text-base', salah[`blocks.${x.id}`] ? 'font-bold text-bahaya' : 'text-sekunder')}>{salah[`blocks.${x.id}`] ?? (tampil ? x.title || x.text || m?.gaya.find((g) => g.kunci === x.style)?.nama : 'Belum tampil, isinya kosong')}</span></span></button>
            <span className="flex shrink-0 pr-1.5"><Button variant="ghost" size="icon" aria-label={`Naikkan ${m?.nama}`} disabled={!n} onClick={() => pindah(n, n - 1)}><ArrowUpIcon /></Button><Button variant="ghost" size="icon" aria-label={`Turunkan ${m?.nama}`} disabled={n === b.length - 1} onClick={() => pindah(n, n + 1)}><ArrowDownIcon /></Button></span>
          </li>
        );
      })}</ol>
      <Button variant="secondary" disabled={penuh} onClick={() => aturTambah(true)}><PlusIcon />{penuh ? 'Bagiannya udah penuh' : 'Tambah bagian'}</Button>
      <Panel buka={tambah} onBuka={aturTambah} judul="Tambah bagian"><ul className="grid gap-2 sm:grid-cols-2">{ATURAN_TOKO.modul.map((m) => {
        const Ikon = IKON[m.ikon] ?? LayoutGridIcon, habis = b.filter((x) => x.kind === m.kunci).length >= m.maks;
        return <li key={m.kunci}><button type="button" disabled={habis} onClick={() => { const x = blokBaru(m.kunci); r.ubah((t) => ({ ...t, blocks: [...t.blocks, x] })); aturTambah(false); onPilih(x.id); }} className="grid size-full content-start gap-1.5 rounded-3xl bg-abu p-5 text-left transition-[scale] ease-pegas active:scale-[0.97] disabled:opacity-50"><Ikon className="size-7 text-hijau" aria-hidden /><b className="pt-1">{m.nama}</b><span className="text-base leading-snug text-sekunder">{habis ? 'Udah dipakai' : m.ket}</span></button></li>;
      })}</ul></Panel>
    </Kartu>
  );
}

/** Alas warna satu bagian, digambar pakai warnanya sendiri. */
const PilihNada = ({ tema, nilai, onUbah }: { tema: TemaToko; nilai: string; onUbah: (n: string) => void }) => (
  <fieldset className="grid grid-cols-5 gap-2"><legend className="pb-2.5 font-bold">Warna alasnya</legend>{ATURAN_TOKO.tema.tone.map((x) => {
    const g = gayaNada(tema, x.kunci);
    return <label key={x.kunci} className="relative block"><input type="radio" name="nada" checked={nilai === x.kunci} onChange={() => onUbah(x.kunci)} className="peer absolute inset-0 z-1 size-full cursor-pointer opacity-0" aria-label={x.nama} /><span aria-hidden style={{ background: g['--tk-latar'], color: g['--tk-di-latar'] }} className="grid h-14 place-items-center rounded-2xl text-lg font-extrabold shadow-[inset_0_0_0_2px_rgb(0_0_0/0.08)] peer-checked:shadow-[0_0_0_3px_white,0_0_0_6px_var(--hijau)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-8 peer-focus-visible:outline-teks">Aa</span></label>;
  })}<p className="col-span-5 text-base text-sekunder">{ATURAN_TOKO.tema.tone.find((x) => x.kunci === nilai)?.nama}</p></fieldset>
);

function IsiBlok({ b, h, toko, isi, salah, ubah, onBalik, onHapus }: { b: BlokToko; h: HalamanToko | null; toko: TokoKu; isi: IsiToko; salah: Record<string, string>; ubah: (f: (b: BlokToko) => BlokToko) => void; onBalik: () => void; onHapus: () => void }) {
  const m = modulToko(b.kind);
  if (!m) return null;
  const tuju = tujuanTombol(isi, toko.addon);
  const kosong = h && !blokBerisi(h, b);
  return (
    <Kartu>
      <div className="flex items-center gap-3"><Button variant="secondary" size="icon" className="size-12" aria-label="Kembali ke susunan" onClick={onBalik}><ArrowLeftIcon /></Button><h2 className="min-w-0 flex-1 text-xl font-extrabold tracking-[-0.03em]">{m.nama}</h2><Button variant="ghost" size="icon" className="size-12" aria-label={`Hapus ${m.nama}`} onClick={onHapus}><Trash2Icon /></Button></div>
      {salah[`blocks.${b.id}`] && <p role="alert" className="font-bold text-bahaya">{salah[`blocks.${b.id}`]}</p>}
      {kosong && <p className="rounded-3xl bg-krem px-5 py-4">{KURANG[b.kind] ?? 'Bagian ini baru tampil sesudah diisi.'}</p>}
      {m.gaya.length > 1 && <Pilihan nama={`gaya_${b.id}`} label="Bentuknya" opsi={m.gaya.map((g) => ({ nilai: g.kunci, teks: g.nama }))} nilai={b.style} onUbah={(style) => ubah((x) => ({ ...x, style }))} className="grid-cols-2" />}
      {!(b.kind === 'banner' && b.style === 'full') && <PilihNada tema={isi.theme} nilai={b.tone} onUbah={(tone) => ubah((x) => ({ ...x, tone }))} />}
      {m.judul && <Isian label="Judul" opsional value={b.title} maxLength={80} autoComplete="off" onChange={(e) => ubah((x) => ({ ...x, title: e.target.value }))} />}
      {m.teks > 0 && <IsianPanjang label="Tulisan" opsional value={b.text} maxLength={m.teks} onChange={(e) => ubah((x) => ({ ...x, text: e.target.value }))} className={m.teks <= 200 ? '[&_textarea]:min-h-28' : undefined} />}
      {m.foto > 0 && <IsianFoto label="Foto" nilai={b.images} maks={m.foto} bantu={b.kind === 'banner' ? 'Kalau kosong, pakai foto barangmu.' : undefined} onUbah={(images) => ubah((x) => ({ ...x, images }))} />}
      {m.isi > 0 && <div className="grid gap-3"><b>{b.kind === 'faq' ? 'Pertanyaannya' : 'Isinya'}</b>{b.items.map((y, n) => (
        <div key={n} className="grid gap-3 rounded-3xl bg-abu p-4"><div className="flex items-start gap-2"><Isian className="min-w-0 flex-1" label={b.kind === 'faq' ? 'Pertanyaan' : 'Judul'} value={y.title} maxLength={100} autoComplete="off" onChange={(e) => ubah((x) => ({ ...x, items: x.items.map((z, i) => (i === n ? { ...z, title: e.target.value } : z)) }))} /><Button variant="ghost" size="icon" className="-mt-2 -mr-1" aria-label={`Hapus isi ${n + 1}`} onClick={() => ubah((x) => ({ ...x, items: x.items.filter((_, i) => i !== n) }))}><XIcon /></Button></div>
          <IsianPanjang label={b.kind === 'faq' ? 'Jawaban' : 'Keterangan'} opsional={b.kind !== 'faq'} value={y.text} maxLength={600} onChange={(e) => ubah((x) => ({ ...x, items: x.items.map((z, i) => (i === n ? { ...z, text: e.target.value } : z)) }))} className="[&_textarea]:min-h-24" /></div>
      ))}{b.items.length < m.isi && <Button variant="secondary" className="justify-self-start" onClick={() => ubah((x) => ({ ...x, items: [...x.items, { title: '', text: '' }] }))}><PlusIcon />Tambah</Button>}</div>}
      {m.barang > 0 && <fieldset className="grid gap-2"><legend className="pb-1 font-bold">Barang yang tampil</legend><p className="pb-1 text-base text-sekunder">Kalau nggak ada yang dipilih, yang tampil semua barang yang kamu tandai sebagai pilihan.</p><div className="grid max-h-80 auto-rows-max gap-2 overflow-y-auto">{h?.items.map((x) => <Centang key={x.id} nyala={b.products.includes(x.id)} onUbah={(ya) => ubah((y) => ({ ...y, products: ya ? [...y.products, x.id].slice(0, m.barang) : y.products.filter((i) => i !== x.id) }))}>{x.name}</Centang>)}</div></fieldset>}
      {m.tombol && <div className="grid gap-4 rounded-3xl bg-abu p-4"><Isian label="Tulisan tombol" opsional value={b.button} maxLength={30} autoComplete="off" onChange={(e) => ubah((x) => ({ ...x, button: e.target.value, button_to: x.button_to || 'products' }))} />{b.button && <IsianPilih label="Kalau ditekan, buka apa?" value={tuju.includes(b.button_to) ? b.button_to : ''} onChange={(e) => ubah((x) => ({ ...x, button_to: e.target.value }))}><option value="" disabled>Pilih dulu</option>{tuju.map((t) => <option key={t} value={t}>{namaTujuan(t)}</option>)}</IsianPilih>}</div>}
    </Kartu>
  );
}

function Gaya({ r }: { r: Rancangan }) {
  const [ganti, aturGanti] = useState(false);
  const t = r.isi.theme, ubah = (x: Partial<TemaToko>) => r.ubah((y) => ({ ...y, theme: { ...y.theme, ...x } }));
  return <>
    <Kartu judul="Template" ket={`Sekarang pakai ${ATURAN_TOKO.template.find((x) => x.kunci === t.template)?.nama ?? 'punyamu sendiri'}. Tulisan dan fotomu tetap dibawa kalau diganti.`}><Button variant="secondary" className="justify-self-start" onClick={() => aturGanti(true)}>Ganti template</Button></Kartu>
    <Kartu judul="Warna" ket="Tulisannya menyesuaikan sendiri, jadi selalu kebaca.">
      <div role="group" aria-label="Paduan siap pakai" className="grid grid-cols-5 gap-2">{ATURAN_TOKO.template.map(({ kunci, nama, tema: x }) => { const sama = WARNA.every(([k]) => x[k] === t[k]); return <button key={kunci} type="button" aria-pressed={sama} aria-label={`Paduan ${nama}`} onClick={() => ubah({ primary: x.primary, accent: x.accent, background: x.background, card: x.card })} className="grid h-13 grid-cols-3 overflow-hidden rounded-2xl shadow-[inset_0_0_0_2px_rgb(0_0_0/0.08)] transition-[scale] ease-pegas active:scale-93 aria-pressed:shadow-[0_0_0_3px_white,0_0_0_6px_var(--hijau)]"><span style={{ background: x.primary }} /><span style={{ background: x.accent }} /><span style={{ background: x.background }} /></button>; })}</div>
      <div className="grid gap-2 @lg:grid-cols-2 sm:grid-cols-2">{WARNA.map(([k, nama, ket]) => <label key={k} className="flex min-h-18 cursor-pointer items-center gap-4 rounded-3xl bg-abu p-3 pr-5 has-focus-visible:outline-3 has-focus-visible:outline-teks"><span className="relative size-12 shrink-0 overflow-hidden rounded-2xl shadow-[inset_0_0_0_2px_rgb(0_0_0/0.12)]" style={{ background: t[k] }}><input type="color" value={t[k]} onChange={(e) => ubah({ [k]: e.target.value })} className="absolute inset-0 size-full cursor-pointer opacity-0" /></span><span><b className="block leading-snug">{nama}</b><span className="text-base leading-snug text-sekunder">{ket}</span></span></label>)}</div>
    </Kartu>
    <Kartu judul="Bentuk">{BENTUK.map(([k, nama]) => <Pilihan key={k} nama={`tema_${k}`} label={nama} opsi={ATURAN_TOKO.tema[k].map((x) => ({ nilai: x.kunci, teks: x.nama }))} nilai={t[k]} onUbah={(x) => ubah({ [k]: x })} className={ATURAN_TOKO.tema[k].length === 3 ? 'grid-cols-3' : ATURAN_TOKO.tema[k].length === 5 ? 'grid-cols-6 [&>label]:col-span-2 [&>label:nth-last-of-type(-n+2)]:col-span-3' : 'grid-cols-2'} kelasOpsi="whitespace-normal leading-tight" />)}</Kartu>
    <Panel buka={ganti} onBuka={aturGanti} judul="Ganti template" ket="Warna, bentuk, dan susunannya ikut berubah. Bisa diurungkan." luas><div className="@container"><PilihTemplate nilai={t.template} onPilih={(k) => { r.ubah((x) => gantiTemplate(x, k)); aturGanti(false); kabari('Template diganti. Bisa diurungkan'); }} /></div></Panel>
  </>;
}
