'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { idBaru } from '@bantu/data/hitung';
import { contoh } from '@bantu/data/layanan-contoh';
import { CARA_BAYAR_LANGGANAN, masihBisaBayar, NAMA_STATUS, namaCara } from '@bantu/data/pembayaran';
import type { Pembayaran, StatusBayar, UntukBayar } from '@bantu/data/tipe';
import { formatJam, formatPanjang } from './alat';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { useRuang } from './ruang';

export const NADA_BAYAR: Record<StatusBayar, 'aman' | 'tunggu' | 'penting' | 'biasa'> = { menunggu: 'tunggu', dicek: 'tunggu', lunas: 'aman', gagal: 'penting', lewat: 'biasa', batal: 'biasa', dikembalikan: 'penting' };
const uang = (n: string) => (Number(n) < 0 ? `-${rupiah(-Number(n))}` : rupiah(Number(n)));
export const RincianBayar = ({ baris, total, label }: { baris: Pembayaran['baris']; total: string; label: string }) => (
  <div className="rounded-3xl bg-abu px-5 py-3">
    <dl>{baris.map((b) => <div key={b.judul} className="flex items-start justify-between gap-5 border-b-2 border-white py-3"><dt className="min-w-0"><b className="block">{b.judul}</b><span className="text-base text-sekunder">{b.ket}</span></dt><dd className="shrink-0 font-bold tabular-nums">{uang(b.jumlah)}</dd></div>)}</dl>
    <p className="flex min-h-16 flex-wrap items-center justify-between gap-x-4"><b>{label}</b><b className="text-3xl font-extrabold tracking-[-0.045em]">{rupiah(Number(total))}</b></p>
  </div>
);

/** Tombol dari rincian ke tagihannya. Nomornya dibuat sekali, jadi ketekan dua kali tetap satu tagihan. */
export function MulaiBayar({ untuk, total, berlaku, mati, onTagihan, onBasi }: { untuk: UntukBayar; total: string | undefined; berlaku: string | undefined; mati?: boolean; onTagihan: (p: Pembayaran) => void; onBasi: () => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  async function mulai() {
    if (!total || !berlaku || sibuk) return;
    if (Date.now() > +new Date(berlaku)) { onBasi(); aturGalat('Kelamaan, jadi harganya dihitung ulang. Cek lagi totalnya, ya.'); return; }
    aturSibuk(true); aturGalat(null);
    const h = await layanan.mulaiBayar(bisnis.id, { untuk, id_kirim, tagih: total });
    aturSibuk(false);
    if (h.ok) { onTagihan(h.data); return; }
    onBasi(); aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
  }
  return <><GalatUmum pesan={galat} /><Button size="lg" disabled={mati || !total || sibuk} onClick={() => void mulai()}>{sibuk ? 'Lagi disiapin' : 'Lanjut bayar'}</Button></>;
}

/**
 * Jendela bayar. Pilihan caranya nanti diganti jendela Midtrans Snap, sedangkan nunggu, cek status, dan hasilnya tetap di sini.
 * Status lunas cuma datang dari layanan, nggak pernah dari tombol di layar ini.
 */
export function BayarTagihan({ awal, onLunas, onUlang, onUbah }: { awal: Pembayaran; onLunas: (p: Pembayaran) => void; onUlang?: () => void; onUbah?: () => void }) {
  const { bisnis } = useRuang();
  const [p, atur] = useState(awal);
  const [cara, aturCara] = useState<string | null>(awal.cara);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const terima = (x: Pembayaran) => { atur(x); onUbah?.(); };
  async function cek(diam = false) {
    aturSibuk(true); aturGalat(null);
    const h = await layanan.cekBayar(bisnis.id, p.id);
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    terima(h.data);
    if (!diam && h.data.status === 'menunggu') kabari('Belum ada pembayaran yang masuk');
  }
  /* Khusus versi percobaan: pura-pura jadi penyedia bayar yang ngirim kabar. */
  const simulasi = async (status: 'settlement' | 'deny') => { contoh.kabarBayar(bisnis.id, p.id, status, cara ?? 'qris'); await cek(true); };
  async function batal() {
    aturSibuk(true);
    const h = await layanan.batalBayar(bisnis.id, p.id);
    aturSibuk(false);
    if (h.ok) terima(h.data); else aturGalat(h.galat.pesan);
  }
  const kepala = <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sekunder">{p.nomor}</p><p className="text-4xl font-extrabold tracking-[-0.05em]">{rupiah(Number(p.total))}</p></div><Lencana nada={NADA_BAYAR[p.status]}>{NAMA_STATUS[p.status]}</Lencana></div>;
  if (p.status === 'lunas') return (
    <div className="grid justify-items-center gap-3 rounded-[2rem] bg-mint px-6 py-10 text-center" role="status">
      <Gambar nama="koin" segera className="h-32 w-auto animate-lompat" />
      <p className="text-3xl font-extrabold tracking-[-0.04em]">Udah lunas</p><p>{p.judul}{namaCara(p.cara) ? `, pakai ${namaCara(p.cara)}` : ''}.</p>
      <Button size="lg" className="mt-3" onClick={() => onLunas(p)}>Selesai</Button>
    </div>
  );
  if (!masihBisaBayar(p)) return <>
    {kepala}
    <p className="rounded-2xl bg-krem px-5 py-4">{p.status === 'dicek' ? 'Pembayaranmu lagi dicek. Kabarnya muncul di sini, jadi nggak usah bayar lagi.' : p.status === 'gagal' ? 'Pembayarannya ditolak. Uangmu nggak kepotong. Coba lagi pakai cara lain, ya.' : p.status === 'dikembalikan' ? 'Uangnya udah dikembalikan.' : 'Tagihan ini udah ditutup. Bikin yang baru kalau masih mau lanjut.'}</p>
    {p.status === 'dicek' ? <Button variant="secondary" disabled={sibuk} onClick={() => void cek()}>Cek status</Button> : onUlang && p.status !== 'dikembalikan' && <Button size="lg" onClick={onUlang}>Coba lagi</Button>}
  </>;
  return <>
    {kepala}
    <p className="text-sekunder">Bayar sebelum {formatPanjang(p.berlaku)}, jam {formatJam(p.berlaku)}.</p>
    <fieldset className="grid gap-2"><legend className="pb-2.5 font-bold">Mau bayar pakai apa?</legend>
      {CARA_BAYAR_LANGGANAN.map((c) => <label key={c.kunci} className="flex min-h-16 cursor-pointer items-center gap-4 rounded-3xl bg-abu px-5 py-3 transition-colors has-checked:bg-mint has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-teks"><input type="radio" name="cara_langganan" checked={cara === c.kunci} onChange={() => aturCara(c.kunci)} className="size-5 shrink-0 accent-hijau" /><span><b className="block">{c.nama}</b><span className="text-base text-sekunder">{c.ket}</span></span></label>)}
    </fieldset>
    {cara && <div className="grid animate-naik gap-3 rounded-3xl bg-krem p-5">
      <p><b className="block">Masih simulasi</b>Nanti di sini kebuka jendela Midtrans buat {namaCara(cara)}. Sekarang nggak ada uang yang kepotong.</p>
      <div className="flex flex-wrap gap-2"><Button variant="terang" disabled={sibuk} onClick={() => void simulasi('settlement')}>Anggap udah dibayar</Button><Button variant="putih" disabled={sibuk} onClick={() => void simulasi('deny')}>Anggap gagal</Button></div>
    </div>}
    <GalatUmum pesan={galat} />
    <div className={cn('flex flex-wrap gap-2')}><Button variant="secondary" disabled={sibuk} onClick={() => void cek()}>Cek status</Button><Button variant="ghost" disabled={sibuk} onClick={() => void batal()}>Batalin tagihan</Button></div>
  </>;
}
