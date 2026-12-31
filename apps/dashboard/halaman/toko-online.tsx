'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRightIcon, CopyIcon, QrCodeIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ContohFitur } from '@bantu/ui/components/contoh-fitur';
import { Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { DI_INFO_TOKO as DI_INFO, gantiTemplate, habisToko, ketBuka, namaTujuan, STATUS_TOKO as STATUS } from '@bantu/data/toko';
import type { TokoKu } from '@bantu/data/tipe';
import { KartuQr } from '@/komponen/kartu-qr';
import { layanan } from '@/komponen/layanan';
import { Ambil, Terputus, useAmbil, useKabar, useRuang } from '@/komponen/ruang';
import { Barang } from '@/komponen/toko/barang';
import { DaftarChat } from '@/komponen/toko/chat';
import { FormAlamat, Info } from '@/komponen/toko/info';
import { DaftarPesanan } from '@/komponen/toko/pesanan';
import { useRancangan } from '@/komponen/toko/rancangan';
import { Kartu, PilihTemplate, Tampilan } from '@/komponen/toko/tampilan';

/** Toko online: pesanan dan chat pembeli, barang yang tampil, dan rupa halamannya. */
export default function TokoOnline() {
  const { cabang, bisnis, satuCabang, aturCabang } = useRuang();
  const dari = useAmbil(`toko|${cabang}`, () => layanan.toko(cabang));
  const putus = useKabar('toko', dari.ulang);
  useKabar('chat', dari.ulang);
  return <>{putus && <Terputus />}<Ambil dari={dari}>{(t) => {
    if (!t.here) { const lain = bisnis.cabang.find((c) => c.nama === t.outlet); return <Keadaan gambar="toko" judul={`Tokonya diurus dari ${t.outlet}`} tindakan={!satuCabang && lain && <Button onClick={() => aturCabang(lain.id)}>Pindah ke {t.outlet}</Button>}>Barang, pesanan, dan chatnya ikut cabang itu.</Keadaan>; }
    return t.status === 'unmade' ? <Mulai t={t} onBeres={(x) => dari.ubah(() => x)} /> : <Isi key={cabang} t={t} onToko={(x) => dari.ubah(() => x)} onUlang={dari.ulang} />;
  }}</Ambil></>;
}

function Mulai({ t, onBeres }: { t: TokoKu; onBeres: (t: TokoKu) => void }) {
  const { cabang, hak } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  if (hak('toko_online') !== 'kelola') return <Keadaan gambar="toko" judul="Tokonya belum dibuat">Yang bisa bikin cuma yang ngelola toko online.</Keadaan>;
  return (
    <div className="grid gap-5 @container">
      <Kartu judul="Pilih rupa tokomu" ket="Nggak usah lama-lama. Warna, foto, dan susunannya bisa diubah kapan aja, dan belum ada yang bisa lihat sebelum kamu terbitkan.">
        <PilihTemplate sibuk={sibuk} onPilih={async (k) => { aturSibuk(true); const h = await layanan.simpanToko(cabang, t.version, gantiTemplate(t.draft, k)); aturSibuk(false); if (h.ok) { onBeres(h.data); scrollTo(0, 0); kabari('Tokonya udah jadi. Lanjut pilih barangnya'); } else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); }} />
      </Kartu>
    </div>
  );
}

const TAB = [['pesanan', 'Pesanan'], ['chat', 'Chat'], ['barang', 'Barang'], ['tampilan', 'Tampilan'], ['info', 'Info toko']] as const;
type Tab = (typeof TAB)[number][0];
function Isi({ t, onToko, onUlang }: { t: TokoKu; onToko: (t: TokoKu) => void; onUlang: () => void }) {
  const { cabang, hak } = useRuang();
  const atur = hak('toko_online') === 'kelola';
  /* Dari Beranda bisa langsung ke Chat atau Pesanan. */
  const minta = useSearchParams().get('bagian');
  const [tab, aturTab] = useState<Tab>(minta === 'chat' || minta === 'pesanan' ? minta : t.live && t.addon ? 'pesanan' : atur ? (t.shown ? 'tampilan' : 'barang') : 'pesanan');
  const r = useRancangan(t);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [sibuk, aturSibuk] = useState<'simpan' | 'terbit' | null>(null);
  const [alamat, aturAlamat] = useState(false);
  async function simpan(): Promise<TokoKu | null> {
    if (!r.kotor) return t;
    aturSalah({});
    const h = await layanan.simpanToko(cabang, t.version, r.isi);
    if (h.ok) { r.tersimpan(h.data); onToko(h.data); return h.data; }
    aturSalah(h.galat.isian);
    const [k, pesan] = Object.entries(h.galat.isian)[0] ?? [];
    if (k) aturTab(DI_INFO.test(k) ? 'info' : 'tampilan');
    ingatkan(pesan ?? h.galat.pesan);
    return null;
  }
  async function terbit(kini?: TokoKu) {
    aturSibuk('terbit');
    const x = kini ?? await simpan();
    if (x && !x.slug) aturAlamat(true);
    else if (x) {
      const h = await layanan.terbitkanToko(cabang, x.version);
      if (h.ok) { onToko(h.data); kabari(h.data.status === 'waiting' ? 'Udah dikirim. Tim kami cek dulu sebentar' : 'Tokomu udah diperbarui'); }
      else { if (h.galat.kode === 'no_products') aturTab('barang'); ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); }
    }
    aturSibuk(null);
  }
  const angka: Partial<Record<Tab, number>> = { pesanan: t.waiting_orders + t.checking_orders, chat: t.unread_chats };
  const perlu = (tab === 'pesanan' || tab === 'chat') && !t.addon && !t.addon_ended;
  return (
    <div className="grid gap-5">
      <Kepala {...{ t, atur, onToko }} />
      <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 max-lg:static">
        <div role="tablist" aria-label="Bagian toko" className="flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 [scrollbar-width:none]">{TAB.filter(([k]) => atur || k === 'pesanan' || k === 'chat').map(([k, nama]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => aturTab(k)} className="flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-5 font-bold transition-[background-color,scale] ease-pegas active:scale-95 aria-selected:bg-teks aria-selected:text-white">{nama}{!!angka[k] && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#d92d20] px-1.5 text-[0.9375rem] leading-none text-white">{angka[k]}</span>}</button>)}</div>
        {atur && (r.kotor || t.changed) && <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">{r.kotor && <Button variant="putih" disabled={!!sibuk} onClick={async () => { aturSibuk('simpan'); if (await simpan()) kabari('Disimpan. Pembeli belum lihat sebelum diterbitkan'); aturSibuk(null); }}>{sibuk === 'simpan' ? 'Lagi disimpan' : 'Simpan'}</Button>}<Button disabled={!!sibuk || t.status === 'blocked' || (t.status === 'waiting' && !r.kotor)} onClick={() => void terbit()}>{sibuk === 'terbit' ? 'Sebentar' : 'Terbitkan'}</Button></div>}
      </div>
      {perlu ? <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"><Kartu judul={tab === 'chat' ? 'Chat langsung dari tokomu' : 'Pesanan masuk ke sini'}><p>Sekarang pembeli bisa lihat tokomu dan pindah ke WA atau tempat jualanmu yang lain. Biar pesanan dan chatnya masuk langsung ke sini, tambah fitur Katalog dan pesanan online.</p><Button asChild className="justify-self-start"><Link href="/tambahan">Lihat harganya</Link></Button></Kartu><ContohFitur kunci="storefront" /></div>
        : tab === 'pesanan' ? <DaftarPesanan toko={t} onUbah={onUlang} /> : tab === 'chat' ? <DaftarChat toko={t} onUbah={onUlang} /> : tab === 'barang' ? <Barang toko={t} onUbah={onUlang} />
          : tab === 'info' ? <Info {...{ r, salah, onToko }} toko={t} /> : <Tampilan {...{ r, salah }} toko={t} onBarang={() => aturTab('barang')} />}
      <Panel tengah buka={alamat} onBuka={aturAlamat} judul="Alamat tokomu apa?">{alamat && <FormAlamat toko={t} tombol="Pakai dan terbitkan" onBeres={(x) => { aturAlamat(false); onToko(x); void terbit(x); }} />}</Panel>
    </div>
  );
}

function Kepala({ t, atur, onToko }: { t: TokoKu; atur: boolean; onToko: (t: TokoKu) => void }) {
  const { cabang } = useRuang();
  const ketuk = t.clicks.filter((c) => c.clicks > 0);
  const [qr, aturQr] = useState(false);
  const alamat = t.url.replace(/^https?:\/\//, '');
  return (
    <section className="grid gap-5 rounded-[2rem] bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-2xl font-extrabold tracking-[-0.04em]">{t.draft.title}</h2><Lencana nada={STATUS[t.status][0]}>{STATUS[t.status][1]}</Lencana></div>{t.live && t.url && <p className="pt-1 text-sekunder [overflow-wrap:anywhere]">{t.url.replace(/^https?:\/\//, '')}</p>}</div>
        {t.live && t.url && t.status !== 'blocked' && <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1 max-sm:*:px-3 max-[359px]:gap-1.5 max-[359px]:*:gap-1 max-[359px]:*:px-1 max-[359px]:*:text-[0.9375rem]"><Button variant="secondary" onClick={() => navigator.clipboard.writeText(t.url).then(() => kabari('Alamatnya disalin'), () => ingatkan('Belum bisa disalin dari browser ini'))}><CopyIcon />Salin</Button><Button variant="secondary" onClick={() => aturQr(true)}><QrCodeIcon />QR</Button><Button asChild variant="secondary"><a href={t.url} target="_blank" rel="noopener"><ArrowUpRightIcon aria-hidden />Buka<span className="max-sm:sr-only"> toko</span></a></Button></div>}
      </div>
      <Panel buka={qr} onBuka={aturQr} judul="QR tokomu" ket="Tempel di meja, bungkus, atau brosur. Yang mindai langsung masuk ke tokomu."><KartuQr isi={t.url} judul={t.draft.title} ajakan="Pindai buat belanja" bawah={alamat} nama={`qr-${t.slug || 'toko'}`} /></Panel>
      {t.note && <p className="rounded-3xl bg-peach px-5 py-4"><b className="block">Pesan dari tim kami</b>{t.note}</p>}
      {habisToko(t) && <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-3xl bg-krem px-5 py-4"><p className="min-w-0 flex-1 basis-72">{habisToko(t)}</p>{atur && <Button asChild><Link href="/tambahan">Perpanjang</Link></Button>}</div>}
      {t.status === 'waiting' && <p className="rounded-3xl bg-krem px-5 py-4">{t.live ? 'Nama tokomu yang baru lagi dicek. Yang lama tetap tampil dulu.' : 'Toko pertama dicek dulu biar pembeli aman. Biasanya nggak sampai sehari, nanti kami kabari.'}</p>}
      {t.live && atur && t.status !== 'blocked' && <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Terima pesanan</b><span className="text-base">{ketBuka(t)}</span></span><Switch checked={t.open} onCheckedChange={async (ya) => { const h = await layanan.bukaToko(cabang, ya); if (h.ok) onToko(h.data); else ingatkan(h.galat.pesan); }} /></label>}
      {ketuk.length > 0 && <dl className="flex flex-wrap gap-x-8 gap-y-3"><dt className="w-full text-base text-sekunder">Ditekan pembeli 30 hari terakhir</dt>{ketuk.map((c) => <dd key={c.way}><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{c.clicks}</b> {namaTujuan(c.way)}</dd>)}</dl>}
    </section>
  );
}
