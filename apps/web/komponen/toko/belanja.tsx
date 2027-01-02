'use client';
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from 'react';
import { ClipboardListIcon, MessageCircleIcon, ShoppingBagIcon, SwatchBookIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Logo } from '@bantu/ui/components/gambar';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari, TempatKabar } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { LEMBUT, TOMBOL, UTAMA, type FotoToko } from '@bantu/ui/toko/alat';
import { Etalase } from '@bantu/ui/toko/etalase';
import { alamatPeraga, FotoPeraga } from '@bantu/ui/toko/foto-peraga';
import { Kaki } from '@bantu/ui/toko/kaki';
import { POTRET } from '@bantu/ui/toko/potret';
import { buatPembeli } from '@bantu/data/belanja';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { BarangTampil, Galat, HalamanToko } from '@bantu/data/tipe';
import { ATURAN_TOKO, campur, gayaToko, tuaKan, type BarisKeranjang } from '@bantu/data/toko';
import { buatPembeliContoh, tokoContoh } from '@bantu/data/toko-contoh';
import { DARI_SERVER } from '@/isi/setelan';
import { RincianBarang } from './barang';
import { Chat, useChat } from './chat';
import { buatGudang } from './gudang';
import { Keranjang } from './keranjang';
import { Pesanan } from './pesanan';

/** Halaman yang lagi dibuka disimpan di belakang tanda pagar, jadi tombol kembali di HP jalan seperti biasa. */
const bacaBagian = () => (typeof location === 'undefined' ? '' : location.hash.slice(1));
/** Alamat toko lain di tempat yang sama: subdomain kalau dibuka dari subdomain, atau /toko/nama. */
const alamatToko = (slug: string) => (location.pathname.startsWith('/toko/') ? `/toko/${slug}` : `${location.protocol}//${location.host.replace(/^[^.]+/, slug)}/`);

/** Satu toko UMKM di mata pembelinya. Nggak perlu akun, dan harga selalu dihitung lagi oleh server sebelum dipesan. */
export function Belanja({ nama, awal }: { nama: string; awal: HalamanToko | null }) {
  const contoh = tokoContoh(nama);
  const [h, aturH] = useState(awal);
  const [galat, aturGalat] = useState<Galat | null>(null);
  const [bagian, aturBagian] = useState('');
  const [barang, aturBarang] = useState<BarangTampil | null>(null);
  const [lapor, bukaLapor] = useState(false);
  const [keranjang, aturKeranjang] = useState<BarisKeranjang[]>([]);
  const [banyakPesanan, aturBanyak] = useState(0);
  const toko = useMemo(() => (DARI_SERVER && !contoh ? buatPembeli(ALAMAT.api, nama) : buatPembeliContoh(nama, alamatPeraga)), [nama, contoh]);
  const gudang = useMemo(() => buatGudang(nama), [nama]);
  const Foto = useMemo<FotoToko>(() => contoh ? FotoPeraga : function Foto({ id, besar, alt, segera, className }) { return <img src={toko.gambar(id, besar)} alt={alt} loading={segera ? undefined : 'lazy'} decoding="async" draggable={false} className={className} />; }, [toko, contoh]);

  const muat = useCallback(async () => {
    const x = await toko.halaman();
    if (x.ok) { aturH(x.data); aturGalat(null); return x.data; }
    if (x.galat.kode === 'shop_moved' && /^[a-z0-9-]{3,30}$/.test(x.galat.isian.slug ?? '')) { location.replace(alamatToko(x.galat.isian.slug!)); return null; }
    aturGalat(x.galat);
    if (x.galat.kode === 'shop_not_found') aturH(null);
    return null;
  }, [toko]);
  useEffect(() => { void muat(); }, [muat]);
  useEffect(() => {
    const b = gudang.baca();
    aturKeranjang(b.keranjang); aturBanyak(b.pesanan.length);
    const f = () => { aturBagian(bacaBagian()); aturBanyak(gudang.baca().pesanan.length); };
    f(); addEventListener('hashchange', f); addEventListener('popstate', f);
    return () => { removeEventListener('hashchange', f); removeEventListener('popstate', f); };
  }, [gudang]);
  /* Panel digambar di luar pembungkus toko, jadi warnanya dipasang di halamannya. Isinya tetap putih supaya formulirnya selalu terbaca. */
  const warna = h?.content.theme.primary;
  useEffect(() => {
    if (!warna) return;
    const tua = tuaKan(warna), akar = document.documentElement.style;
    akar.setProperty('--hijau', tua); akar.setProperty('--hijau-gelap', campur(tua, '#000000', 0.25)); akar.setProperty('--mint', campur(tua, '#ffffff', 0.88)); akar.setProperty('--abu', '#f3f4f3');
    return () => ['--hijau', '--hijau-gelap', '--mint', '--abu'].forEach((x) => akar.removeProperty(x));
  }, [warna]);
  /** Yang dibuka dari sini bisa ditutup dengan tombol kembali. Yang dibuka langsung dari tautan cukup diganti alamatnya, supaya orangnya nggak terlempar ke situs sebelumnya. */
  const buka = (b: string, ganti = false) => {
    if (!b && !ganti && (history.state as { dalam?: true } | null)?.dalam) { history.back(); return; }
    const alamat = b ? `#${b}` : location.pathname + location.search;
    if (b && !ganti) history.pushState({ dalam: true }, '', alamat); else history.replaceState({ ...(b && { dalam: true }) }, '', alamat);
    aturBagian(b);
    if (b !== 'chat') scrollTo(0, 0);
  };
  const isiKeranjang = useCallback((k: BarisKeranjang[]) => { aturKeranjang(k); gudang.ubah({ keranjang: k }); }, [gudang]);

  const chat = useChat({ toko, gudang, nyala: !!h?.chat, terbuka: bagian === 'chat' });

  if (!h) return (
    <main className="grid min-h-dvh place-items-center bg-abu p-4">
      {galat ? <Keadaan gambar="toko" judul={galat.kode === 'shop_not_found' ? 'Tokonya nggak ketemu' : 'Belum kebuka'} tindakan={<Button onClick={() => void muat()}>Coba lagi</Button>}>{galat.pesan}</Keadaan> : <p role="status" className="animate-denyut font-bold">Lagi buka tokonya</p>}
    </main>
  );

  const wa = h.content.links.find((l) => l.kind === 'whatsapp') ?? null;
  /* Dicatat di sistem tokonya, dikirim lewat WA, atau cuma lihat-lihat lalu beli di tempat lain. */
  const cara = !h.open ? null : h.orders ? 'catat' as const : wa ? 'wa' as const : null;
  const baris = keranjang.flatMap((k) => { const b = h.items.find((x) => x.id === k.product_id), u = b?.units.find((x) => x.id === k.unit_id); return b && u ? [{ ...k, b, u }] : []; });
  const jumlah = baris.reduce((n, x) => n + x.quantity, 0), total = baris.reduce((n, x) => n + x.quantity * Number(x.u.price), 0);
  const gaya = gayaToko(h.content.theme) as CSSProperties;
  const bukaChat = h.chat ? () => { toko.tekan('chat'); buka('chat'); } : undefined;
  const halaman = bagian === 'keranjang' && cara ? 'keranjang' : bagian.startsWith('pesanan') && banyakPesanan ? 'pesanan' : 'toko';

  /* Tautan toko karangan nggak dibuka beneran, supaya nggak ada nomor atau toko orang lain yang ikut kebawa. */
  const tahan = contoh ? (e: MouseEvent<HTMLElement>) => { if ((e.target as HTMLElement).closest('a[target=_blank]')) { e.preventDefault(); kabari('Di toko aslinya, ini membuka tempat jualannya.'); } } : undefined;
  return (
    <div onClickCapture={tahan}>
      <div hidden={halaman !== 'toko'}>
        <main>
          {contoh && <PitaContoh template={h.content.theme.template} />}
          <Etalase h={h} Foto={Foto} className="min-h-dvh" aksi={{ barang: aturBarang, tekan: (t) => toko.tekan(t), ...(bukaChat && { chat: bukaChat }) }}
            atas={banyakPesanan || bukaChat ? <>
              {banyakPesanan > 0 && <button type="button" onClick={() => buka('pesanan')} aria-label="Pesananku" className={cn(TOMBOL, LEMBUT, 'px-3.5 @xl/toko:px-5')}><ClipboardListIcon aria-hidden /><span aria-hidden className="hidden @xl/toko:inline">Pesananku</span></button>}
              {bukaChat && <button type="button" onClick={bukaChat} className={cn(TOMBOL, UTAMA, 'relative px-5')}><MessageCircleIcon aria-hidden />Chat{chat.baru && <span className="absolute top-1.5 right-1.5 size-3.5 animate-lompat rounded-full bg-[#d92d20] ring-2 ring-white"><span className="sr-only">, ada balasan baru</span></span>}</button>}
            </> : undefined}
            bawah={
              <Kaki h={h} aksi={{ barang: aturBarang, tekan: (t) => toko.tekan(t) }} className={cn(jumlah > 0 && 'mb-28')}>
                <p className="max-w-[52ch]">Dijalankan {h.business}. Barang, harga, dan pengirimannya tanggung jawab tokonya.</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><button type="button" onClick={() => bukaLapor(true)} className="min-h-11 font-bold underline underline-offset-4">Laporkan toko ini</button><a href={ALAMAT.web} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-[#476057]">Dibuat pakai <Logo className="h-4.5 w-auto" /></a></div>
              </Kaki>
            } />
        </main>
        {jumlah > 0 && cara && (
          <div style={gaya} className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={() => buka('keranjang')} className={cn(TOMBOL, UTAMA, 'mx-auto flex min-h-16 w-full max-w-[34rem] animate-lompat justify-between px-6 shadow-[0_12px_32px_rgb(0_0_0/0.28)]')}><span className="flex items-center gap-3"><ShoppingBagIcon key={jumlah} aria-hidden className="animate-lompat" /><span key={`n${jumlah}`} className="animate-lompat">{jumlah}</span> barang</span><span className="text-lg tabular-nums">{rupiah(total)}</span></button>
          </div>
        )}
      </div>
      {halaman === 'keranjang' && <Keranjang {...{ h, toko, gudang, baris, cara: cara!, wa, Foto }} onUbah={isiKeranjang} onKembali={() => buka('')} onMuat={muat} onJadi={(id) => { isiKeranjang([]); aturBanyak(gudang.baca().pesanan.length); buka(`pesanan-${id}`, true); }} />}
      {halaman === 'pesanan' && <Pesanan {...{ h, toko, gudang, wa }} pilih={bagian.startsWith('pesanan-') ? bagian.slice(8) : null} onPilih={(id) => buka(`pesanan-${id}`)} onKembali={() => buka('')} onChat={bukaChat} />}

      <Panel buka={!!barang} onBuka={(y) => { if (!y) aturBarang(null); }} judul={barang?.name ?? ''} luas>{barang && <RincianBarang key={barang.id} {...{ h, Foto, cara }} b={barang} tekan={(t) => toko.tekan(t)} onTambah={(k) => {
        const ada = keranjang.find((x) => x.product_id === k.product_id && x.unit_id === k.unit_id && x.note === k.note);
        if (!ada && keranjang.length >= 30) { ingatkan('Keranjangnya udah penuh, paling banyak 30 macam.'); return; }
        isiKeranjang(ada ? keranjang.map((x) => (x === ada ? { ...x, quantity: Math.min(x.quantity + k.quantity, 99) } : x)) : [...keranjang, k]);
        aturBarang(null); kabari('Masuk keranjang');
      }} />}</Panel>
      <Chat {...chat} buka={bagian === 'chat' && !!h.chat} onBuka={(y) => { if (!y) buka(''); }} toko={h.content.title} nama={gudang.baca().chat?.nama ?? gudang.baca().orang?.name ?? ''} />
      <Panel tengah buka={lapor} onBuka={bukaLapor} judul="Laporkan toko ini" ket="Yang ngecek tim BantuUMKM, dan tokonya nggak tahu siapa yang lapor.">{lapor && <Lapor kirim={toko.lapor} onBeres={() => { bukaLapor(false); kabari('Laporanmu udah masuk'); }} />}</Panel>
      <TempatKabar bawah={!barang && !lapor && bagian !== 'chat'} />
    </div>
  );
}

/** Tanda kalau tokonya karangan, sekaligus tempat pindah ke template lain. */
function PitaContoh({ template }: { template: string }) {
  const [buka, aturBuka] = useState(false), kini = ATURAN_TOKO.template.find((t) => t.kunci === template);
  return (
    <aside aria-label="Toko contoh" className="flex items-center justify-between gap-3 bg-[#0b2a20] px-4 py-2 text-white sm:px-6">
      <p className="font-bold">Toko contoh<span className="hidden font-medium md:inline">, pesan dan chatnya cuma buat dicoba</span></p>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={() => aturBuka(true)} className={cn(TOMBOL, 'min-h-11 rounded-full bg-white/14 px-4 text-white')}><SwatchBookIcon aria-hidden />{kini?.nama ?? 'Template'}</button>
        <a href={`${ALAMAT.web}/tambahan#toko-online`} className={cn(TOMBOL, 'min-h-11 rounded-full bg-white px-4 text-[#00452e] max-sm:hidden')}>Lihat fiturnya</a>
      </div>
      <Panel luas buka={buka} onBuka={aturBuka} judul="Ganti template">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{ATURAN_TOKO.template.map((t, n) => (
          <li key={t.kunci} style={{ '--u': n } as CSSProperties} className="animate-naik"><a href={`/toko/contoh-${t.kunci}`} aria-current={t.kunci === template ? 'page' : undefined} className="group block rounded-3xl bg-abu p-2 transition-[scale,background-color] duration-300 ease-pegas active:scale-95 aria-[current]:bg-hijau aria-[current]:text-white">
            <span className="block aspect-[4/5] overflow-hidden rounded-[1.125rem]"><img src={POTRET[t.kunci]} alt="" loading="lazy" className="w-full transition-[translate] duration-[1400ms] ease-lepas group-hover:-translate-y-[37%]" /></span><b className="block px-2 pt-2.5 pb-1.5">{t.nama}</b></a></li>
        ))}</ul>
      </Panel>
    </aside>
  );
}

const ALASAN = [{ nilai: 'fraud', teks: 'Nipu atau barangnya nggak dikirim' }, { nilai: 'fake', teks: 'Barang palsu atau ngaku-ngaku' }, { nilai: 'forbidden', teks: 'Jual barang yang dilarang' }, { nilai: 'other', teks: 'Alasan lain' }] as const;
function Lapor({ kirim, onBeres }: { kirim: ReturnType<typeof buatPembeli>['lapor']; onBeres: () => void }) {
  const [alasan, atur] = useState<(typeof ALASAN)[number]['nilai']>('fraud');
  const [catatan, aturCatatan] = useState('');
  const [kontak, aturKontak] = useState('');
  const [salah, aturSalah] = useState('');
  const [sibuk, aturSibuk] = useState(false);
  return (
    <form className="grid gap-6" onSubmit={async (e) => { e.preventDefault(); aturSibuk(true); aturSalah(''); const x = await kirim({ reason: alasan, note: catatan, contact: kontak }); aturSibuk(false); if (x.ok) onBeres(); else if (x.galat.isian.contact) aturSalah(x.galat.isian.contact); else ingatkan(Object.values(x.galat.isian)[0] ?? x.galat.pesan); }}>
      <Pilihan nama="alasan" label="Kenapa?" opsi={ALASAN} nilai={alasan} onUbah={atur} kelasOpsi="justify-items-start px-5 text-left whitespace-normal" />
      <IsianPanjang label="Ceritanya" opsional maxLength={300} value={catatan} onChange={(e) => aturCatatan(e.target.value)} className="[&_textarea]:min-h-28" />
      <Isian label="Nomor WA atau email" opsional bantu="Isi kalau mau dikabari hasilnya. Cuma tim kami yang lihat." salah={salah} maxLength={254} autoComplete="off" value={kontak} onChange={(e) => aturKontak(e.target.value)} />
      <Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi dikirim' : 'Kirim laporan'}</Button>
    </form>
  );
}
