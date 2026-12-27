'use client';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { DownloadIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { rupiah, sedangDiam } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { cn } from '@bantu/ui/lib/utils';
import { idBaru } from '@bantu/data/hitung';
import { kataStatus, kodeHidup, masihBisaBayar, namaCara, namaDiQris, totalBayar } from '@bantu/data/pembayaran';
import { muatQr } from '@bantu/data/qr';
import type { OngkosBayar, Pembayaran, StatusBayar, UntukBayar } from '@bantu/data/tipe';
import { formatJam, formatPanjang } from './alat';
import { GalatUmum } from './galat-umum';
import { KodeQr, simpanQr } from './kode-qr';
import { contoh, layanan } from './layanan';
import { useRuang } from './ruang';
import { AjukanBalik, AturanBalik, PakaiSaldo } from './uang-balik';

export const NADA_BAYAR: Record<StatusBayar, 'aman' | 'tunggu' | 'penting' | 'biasa'> = { menunggu: 'tunggu', dicek: 'tunggu', lunas: 'aman', gagal: 'penting', lewat: 'biasa', batal: 'biasa', dikembalikan: 'penting' };
/** Cuma alamat https yang boleh dibuka, walau datangnya dari server sendiri. */
const alamatAman = (a: string | null | undefined) => { try { return a && new URL(a).protocol === 'https:' ? a : null; } catch { return null; } };
export const BayarDitutup = () => <p role="status" className="rounded-[2rem] bg-krem px-7 py-5"><b className="block text-lg">Pembayarannya belum dibuka</b>Harganya udah bisa dilihat. Nanti kami kabarin kalau udah bisa bayar dari sini.</p>;
const uang = (n: string) => (Number(n) < 0 ? `-${rupiah(-Number(n))}` : rupiah(Number(n)));
type Rinci = Pick<Pembayaran, 'baris' | 'total'> & OngkosBayar;
/** Pelanggan nggak boleh ketagih lebih dari yang tadi dia lihat. Kalau biayanya naik, totalnya ditunjukin lagi sebelum kodenya keluar. */
const naik = (baru: OngkosBayar, tadi: OngkosBayar) => Number(baru.biaya ?? 0) > Number(tadi.biaya ?? 0);
const kabarNaik = (p: Pembayaran) => `Biaya bayarnya barusan berubah, jadi totalnya sekarang ${rupiah(totalBayar(p))}. Uangmu belum kepotong.`;
const LEBIH_BATAS = 'QRIS cuma bisa sampai Rp10 juta sekali bayar. Chat kami lewat menu Bantuan, nanti dibantu bayar pakai transfer.';

/** Harga, biaya bayar, lalu totalnya. Selalu tampil sebelum tombol bayar, dan tetap ada di layar QRIS. */
export const RincianBayar = ({ isi, label }: { isi: Rinci; label: string }) => (
  <div className="rounded-3xl bg-abu px-5 py-3">
    <dl>
      {isi.baris.map((b, n) => <div key={b.judul} style={urut(n)} className="flex animate-naik items-start justify-between gap-5 border-b-2 border-white py-3"><dt className="min-w-0"><b className="block">{b.judul}</b><span className="text-base text-sekunder">{b.ket}</span></dt><dd className="shrink-0 font-bold tabular-nums">{uang(b.jumlah)}</dd></div>)}
      {Number(isi.biaya) > 0 && <div style={urut(isi.baris.length)} className="flex animate-naik items-start justify-between gap-5 border-b-2 border-white py-3"><dt className="min-w-0"><b className="block">Biaya bayar QRIS</b><span className="text-base text-sekunder">Buat penyedia pembayarannya, bukan buat BantuUMKM</span></dt><dd className="shrink-0 font-bold tabular-nums">{uang(isi.biaya!)}</dd></div>}
    </dl>
    <p className="flex min-h-16 flex-wrap items-center justify-between gap-x-4"><b>{label}</b><b key={totalBayar(isi)} className="animate-naik text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(totalBayar(isi))}</b></p>
  </div>
);

/** Tombol dari rincian ke tagihannya. Nomornya dibuat sekali, jadi ketekan dua kali tetap satu tagihan. */
export function MulaiBayar({ untuk, tawaran, onTagihan, onBasi }: { untuk: UntukBayar; tawaran: (Rinci & { berlaku: string }) | undefined | null; onTagihan: (p: Pembayaran) => void; onBasi: () => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const [baru, aturBaru] = useState<Pembayaran | null>(null);
  async function mulai() {
    if (!tawaran || sibuk) return;
    if (Date.now() > +new Date(tawaran.berlaku)) { onBasi(); aturGalat('Kelamaan, jadi harganya dihitung ulang. Cek lagi totalnya, ya.'); return; }
    aturSibuk(true); aturGalat(null);
    const h = await layanan.mulaiBayar(bisnis.id, { untuk, id_kirim, tagih: tawaran.total });
    aturSibuk(false);
    if (h.ok) { if (naik(h.data, tawaran)) aturBaru(h.data); else onTagihan(h.data); return; }
    onBasi(); aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
  }
  if (baru) return <div className="grid animate-naik gap-5"><p role="status" className="rounded-3xl bg-krem p-5">{kabarNaik(baru)}</p><RincianBayar isi={baru} label="Total bayar" /><Button size="lg" onClick={() => onTagihan(baru)}>{`Lanjut bayar ${rupiah(totalBayar(baru))}`}</Button></div>;
  if (tawaran?.bisa_bayar === false) return <p className="rounded-3xl bg-krem p-5">{LEBIH_BATAS}</p>;
  return <><AturanBalik untuk={untuk} /><GalatUmum pesan={galat} /><Button size="lg" disabled={!tawaran || sibuk} onClick={() => void mulai()}>{sibuk ? 'QRIS-nya lagi disiapin' : tawaran ? `Lanjut bayar ${rupiah(totalBayar(tawaran))}` : 'Lanjut bayar'}</Button></>;
}

const sisaWaktu = (detik: number) => {
  const jam = Math.floor(detik / 3600), menit = Math.floor(detik / 60) % 60;
  return jam ? `${jam} jam ${menit} menit lagi` : `${menit}:${String(detik % 60).padStart(2, '0')} lagi`;
};

/** Siku di empat pojok yang merapat waktu kodenya muncul. */
const Siku = () => <>{['top-0 left-0 rounded-tl-[1.75rem] border-t-4 border-l-4', 'top-0 right-0 rounded-tr-[1.75rem] border-t-4 border-r-4', 'bottom-0 left-0 rounded-bl-[1.75rem] border-b-4 border-l-4', 'right-0 bottom-0 rounded-br-[1.75rem] border-r-4 border-b-4'].map((s, n) => <span key={s} aria-hidden style={urut(n)} className={cn('absolute size-9 animate-lompat border-hijau!', s)} />)}</>;

function KartuQris({ p, sibuk, onBaru }: { p: Pembayaran; sibuk: boolean; onBaru: () => void }) {
  const [kini, aturKini] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => aturKini(Date.now()), 1000); return () => clearInterval(t); }, []);
  const sisa = Math.max(0, Math.floor((+new Date(p.kode_sampai ?? p.berlaku) - kini) / 1000));
  const nama = namaDiQris(p.kode_bayar!);
  const simpan = async () => { if (await simpanQr({ isi: p.kode_bayar!, atas: 'BantuUMKM', tengah: rupiah(totalBayar(p)), bawah: `QRIS, tagihan ${p.nomor}`, nama: `qris-${p.nomor}` })) kabari('Gambarnya udah kesimpan'); else ingatkan('Gambarnya belum bisa disimpan'); };
  return (
    <section aria-label="Bayar pakai QRIS" className="grid justify-items-center gap-5 rounded-[2rem] bg-mint px-5 py-7 text-center">
      <div><p className="font-bold">Pindai pakai aplikasi bank atau dompet digital</p><p className="pt-1 text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(totalBayar(p))}</p></div>
      <div className="relative p-3">
        <Siku />
        <div className={cn('relative overflow-hidden rounded-3xl bg-white transition-[filter,opacity] duration-500 ease-lepas', !sisa && 'opacity-40 blur-md')}>
          <KodeQr isi={p.kode_bayar!} label={`Kode QRIS buat bayar ${rupiah(totalBayar(p))}`} className="w-60 max-w-[62vw] animate-naik sm:w-64 sm:max-w-none" />
          <span aria-hidden className="absolute inset-x-4 top-3 h-1 animate-sapu rounded-full bg-terang" />
        </div>
        {!sisa && <div className="absolute inset-0 grid animate-naik place-content-center justify-items-center gap-3"><b>Kodenya udah habis waktunya</b><Button disabled={sibuk} onClick={onBaru}>Bikin kode baru</Button></div>}
      </div>
      {sisa > 0 && <>
        <p role="status" className="flex items-center gap-2.5 font-bold"><span aria-hidden className="size-2.5 animate-denyut rounded-full bg-hijau" />Nunggu pembayaranmu, {sisaWaktu(sisa)}</p>
        {nama && <p className="text-base text-sekunder">Di aplikasimu muncul nama <b className="text-teks">{nama}</b>.</p>}
        <Button variant="putih" onClick={() => void simpan()}><DownloadIcon aria-hidden />Simpan gambar QRIS</Button>
        <p className="max-w-sm text-base text-sekunder">Bayarnya dari HP ini juga? Simpan gambarnya, terus pilih dari galeri di menu QRIS aplikasimu.</p>
      </>}
    </section>
  );
}

const Lunas = ({ p, onSelesai }: { p: Pembayaran; onSelesai: () => void }) => (
  <div className="grid animate-naik justify-items-center gap-3 rounded-[2rem] bg-mint px-6 py-10 text-center" role="status">
    <div className="relative"><Gambar nama="koin" segera className="h-32 w-auto animate-lompat" /><span className="absolute -right-3 -bottom-1 grid size-12 animate-lompat place-items-center rounded-full bg-hijau text-white" style={urut(5)}><svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} strokeDasharray={1} className="animate-gores" /></svg></span></div>
    <p className="pt-2 text-3xl font-extrabold tracking-[-0.04em]">Udah lunas</p>
    <p>{p.judul}{namaCara(p.cara) ? `, pakai ${namaCara(p.cara)}` : ''}.</p>
    <Button size="lg" className="mt-3" onClick={onSelesai}>Selesai</Button>
  </div>
);

/** Uang balik cuma disebut udah dikirim kalau tim ngisi nomor buktinya. */
const UangBalik = ({ p }: { p: Pembayaran }) => !!p.balik?.length && <section aria-label="Uang balik" className="grid gap-2"><h3 className="font-bold">Uang balik</h3><ul className="rounded-3xl bg-abu px-5 py-1">{p.balik.map((b) => <li key={b.dibuat} className="flex items-start justify-between gap-4 border-b-2 border-white py-3.5 last:border-0"><span className="min-w-0"><b className="block">{b.status === 'dikirim' ? 'Udah dikirim' : 'Lagi disiapin'}</b><span className="text-base text-sekunder">{b.status === 'dikirim' ? `${b.cara}, bukti ${b.bukti}, ${formatPanjang(b.dikirim!)}` : 'Kami kabarin begitu uangnya dikirim'}</span></span><b className="shrink-0 tabular-nums">{rupiah(Number(b.jumlah))}</b></li>)}</ul></section>;

/**
 * Layar bayar punya BantuUMKM sendiri. Kode QRIS-nya dari penyedia bayar, digambar di sini.
 * Status lunas cuma datang dari layanan, nggak pernah dari tombol di layar ini.
 */
export function BayarTagihan({ awal, onLunas, onUlang, onUbah }: { awal: Pembayaran; onLunas: (p: Pembayaran) => void; onUlang?: () => void; onUbah?: () => void }) {
  const { bisnis } = useRuang();
  const [p, atur] = useState(awal);
  /* Kode yang masih hidup dari tagihan yang baru dibikin langsung tampil. Selain itu rinciannya dulu. */
  const [tampil, aturTampil] = useState(() => kodeHidup(awal) && !!onUlang);
  const [pamit, aturPamit] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const terima = (x: Pembayaran) => {
    onUbah?.();
    if (x.status !== 'lunas' || p.status === 'lunas' || sedangDiam()) { atur(x); return; }
    aturPamit(true);
    setTimeout(() => { atur(x); aturPamit(false); }, 260);
  };
  async function jalan(kerja: () => ReturnType<typeof layanan.cekBayar>, sesudah?: (x: Pembayaran) => void) {
    aturSibuk(true); aturGalat(null);
    const h = await kerja();
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    terima(h.data); sesudah?.(h.data);
  }
  const cek = () => jalan(() => layanan.cekBayar(bisnis.id, p.id), (x) => { if (x.status === 'menunggu') ingatkan('Belum ada pembayaran yang masuk'); });
  const buka = () => jalan(() => layanan.bukaBayar(bisnis.id, p.id), (x) => { const lebih = naik(x, p); aturTampil(!lebih); if (lebih) aturGalat(kabarNaik(x)); });
  /* Selama layarnya kelihatan, statusnya ditanya sendiri. Gagal sekali nggak perlu diributin, nanti ditanya lagi. */
  const tanya = useEffectEvent(async () => {
    if (contoh || sibuk || pamit || document.visibilityState !== 'visible' || !['menunggu', 'dicek'].includes(p.status)) return;
    const h = await layanan.cekBayar(bisnis.id, p.id);
    if (h.ok && (h.data.status !== p.status || h.data.kode_bayar !== p.kode_bayar)) terima(h.data);
  });
  useEffect(() => {
    const f = () => void tanya();
    const t = setInterval(f, 4000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, []);
  /* Khusus versi percobaan: pura-pura jadi penyedia bayar yang ngirim kabar. */
  const simulasi = (status: 'settlement' | 'deny') => { contoh?.kabarBayar(bisnis.id, p.id, status); return jalan(() => layanan.cekBayar(bisnis.id, p.id)); };
  const halaman = alamatAman(p.alamat_bayar);

  const kepala = <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sekunder">{p.nomor}</p><Lencana nada={NADA_BAYAR[p.status]}>{kataStatus(p)}</Lencana></div>;
  /* Yang pernah dibayar lewat QRIS tetap kelihatan biayanya. Yang belum lunas dari riwayat dibuka bersama rinciannya. */
  const rinci = <RincianBayar isi={p} label={p.dibayar ? 'Udah dibayar' : 'Total bayar'} />;
  let isi: ReactNode;
  if (p.status === 'lunas' && awal.status !== 'lunas') isi = <Lunas p={p} onSelesai={() => onLunas(p)} />;
  else if (!masihBisaBayar(p)) isi = <>
    {kepala}{rinci}<UangBalik p={p} />
    {p.dibayar && <AjukanBalik key={p.status} p={p} onUbah={onUbah} />}
    {p.status !== 'lunas' && <p className="rounded-2xl bg-krem px-5 py-4">{p.status === 'dicek' ? 'Pembayaranmu lagi dicek. Kabarnya muncul di sini, jadi nggak usah bayar lagi.' : p.status === 'gagal' ? 'Pembayarannya ditolak. Uangmu nggak kepotong. Coba lagi, ya.' : p.status === 'dikembalikan' ? 'Tagihan ini udah ditutup karena uangnya dibalikin.' : 'Tagihan ini udah ditutup. Bikin yang baru kalau masih mau lanjut.'}</p>}
    {p.status === 'dicek' ? <Button variant="secondary" disabled={sibuk} onClick={() => void cek()}>Cek status</Button> : onUlang && ['gagal', 'lewat', 'batal'].includes(p.status) && <Button size="lg" onClick={onUlang}>Coba lagi</Button>}
  </>;
  else if (p.bisa_bayar === false) isi = <>{kepala}{rinci}<p className="rounded-3xl bg-krem p-5">{LEBIH_BATAS}</p></>;
  else if (!tampil) isi = <>
    {kepala}{rinci}
    <p className="text-sekunder">Bayar sebelum {formatPanjang(p.berlaku)}, jam {formatJam(p.berlaku)}.</p>
    <GalatUmum pesan={galat} />
    <Button size="lg" disabled={sibuk} onClick={() => void buka()}>{sibuk ? 'QRIS-nya lagi disiapin' : `Lanjut bayar ${rupiah(totalBayar(p))}`}</Button>
    <PakaiSaldo p={p} sibuk={sibuk} onPakai={() => void jalan(() => layanan.bayarSaldo(bisnis.id, p.id, p.total))} />
    <Button variant="ghost" disabled={sibuk} onClick={() => void jalan(() => layanan.batalBayar(bisnis.id, p.id))}>Batalin tagihan</Button>
  </>;
  else isi = <>
    {p.kode_bayar && muatQr(p.kode_bayar) ? <KartuQris key={p.kode_bayar} p={p} sibuk={sibuk} onBaru={() => void buka()} />
      : halaman ? <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>Kode QRIS-nya dibuka di halaman penyedia bayar kami. Habis bayar, balik ke sini.</p><Button asChild size="lg"><a href={halaman} target="_blank" rel="noopener noreferrer">Buka halaman bayar</a></Button></div>
        : <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>Kode bayarnya udah nggak berlaku. Tagihanmu tetap aman.</p><Button disabled={sibuk} onClick={() => void buka()}>Bikin kode baru</Button></div>}
    {kepala}{rinci}
    <PakaiSaldo p={p} sibuk={sibuk} onPakai={() => void jalan(() => layanan.bayarSaldo(bisnis.id, p.id, p.total))} />
    {contoh && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Masih simulasi</b>Kode ini cuma contoh, jadi nggak ada uang yang kepotong.</p><div className="flex flex-wrap gap-2"><Button variant="terang" disabled={sibuk} onClick={() => void simulasi('settlement')}>Anggap udah dibayar</Button><Button variant="putih" disabled={sibuk} onClick={() => void simulasi('deny')}>Anggap gagal</Button></div></div>}
    <GalatUmum pesan={galat} />
    <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={sibuk} onClick={() => void cek()}>Cek status</Button>{p.kode_bayar && halaman && <Button asChild variant="ghost"><a href={halaman} target="_blank" rel="noopener noreferrer">Nggak bisa dipindai?</a></Button>}<Button variant="ghost" disabled={sibuk} onClick={() => void jalan(() => layanan.batalBayar(bisnis.id, p.id))}>Batalin tagihan</Button></div>
  </>;
  return <div key={p.status === 'lunas' ? 'lunas' : tampil ? 'kode' : 'rinci'} className={cn('grid animate-naik content-start gap-6 transition-[opacity,scale] duration-250 ease-lepas', pamit && 'scale-97 opacity-0')}>{isi}</div>;
}
