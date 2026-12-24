'use client';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { kabari } from '@bantu/ui/components/kabar';
import { Memuat } from '@bantu/ui/components/keadaan';
import { rupiah } from '@bantu/ui/gerak';
import { KHUSUS } from '@bantu/data/langganan';
import { contoh } from '@bantu/data/layanan-contoh';
import type { Bantuan, Pembayaran, StatusKhusus } from '@bantu/data/tipe';
import { formatPanjang } from './alat';
import { BayarTagihan, MulaiBayar, RincianBayar } from './bayar-tagihan';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

const STATUS: Record<StatusKhusus, [string, 'aman' | 'tunggu' | 'biasa']> = { ditawarkan: ['Nunggu kamu', 'tunggu'], dibuat: ['Lagi dibikinin', 'tunggu'], siap: ['Udah siap', 'aman'], jalan: ['Lagi kepakai', 'aman'], ditolak: ['Belum cocok', 'biasa'] };

/** Tawaran modul khusus di dalam obrolannya. Uangnya baru diminta setelah modulnya siap. */
export function TawaranModul({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const { bisnis, muatUlang, sesi: { langganan } } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const [bayar, aturBayar] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const k = t.tawaran;
  /* Udah dibayar tapi paket lamanya belum habis. */
  const nunggu = k?.status === 'jalan' && langganan.paket !== KHUSUS;
  const jawab = async (setuju: boolean) => { aturSibuk(true); aturGalat(null); const h = await layanan.jawabKhusus(bisnis.id, t.id, setuju); aturSibuk(false); if (!h.ok) { aturGalat(h.galat.pesan); return; } onUbah(); kabari(setuju ? 'Sip, langsung kami kerjain' : 'Udah kami catat'); };
  /* Khusus versi percobaan: pura-pura jadi tim BantuUMKM. */
  const simulasi = !k || k.status === 'dibuat' || k.status === 'ditolak' ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-krem p-5"><p>Masih simulasi. Nanti tim kami yang ngerjain bagian ini.</p><Button variant="putih" onClick={() => { contoh.majukanKhusus(bisnis.id, t.id); onUbah(); }}>{k?.status === 'dibuat' ? 'Anggap udah siap' : 'Lihat contoh tawaran'}</Button></div> : null;
  if (!k) return simulasi;
  if (bayar) return <BeliKhusus tiket={t.id} onBeres={async () => { aturBayar(false); await muatUlang(); onUbah(); kabari('Paket Khusus udah dibayar'); }} />;
  return <>
    <section className="rounded-[2rem] bg-biru p-6" aria-label="Tawaran modul khusus">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-extrabold tracking-[-0.03em]">{k.nama}</h3><Lencana nada={STATUS[k.status][1]}>{nunggu ? 'Udah dibayar' : STATUS[k.status][0]}</Lencana></div>
      <p className="pt-4"><b className="block text-4xl font-extrabold tracking-[-0.05em]">{rupiah(Number(k.sewa))}</b>per bulan, disewa</p>
      <ul className="grid gap-3 pt-6">{[...k.isi, `${k.cabang} cabang, sampai ${k.karyawan} karyawan`].map((x) => <li key={x} className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-terang"><CheckIcon className="size-4" strokeWidth={3.5} aria-hidden /></span><span className="leading-snug">{x}</span></li>)}</ul>
      {k.status === 'ditawarkan' && <><p className="pt-6">Setuju dulu, bayarnya nanti waktu modulnya udah siap.</p><div className="flex flex-wrap gap-2 pt-4"><Button disabled={sibuk} onClick={() => void jawab(true)}>Setuju, bikinin</Button><Button variant="putih" disabled={sibuk} onClick={() => void jawab(false)}>Belum cocok</Button></div></>}
      {k.status === 'siap' && <Button className="mt-6" onClick={() => aturBayar(true)}>Bayar bulan pertama</Button>}
    </section>
    <GalatUmum pesan={galat} />
    {simulasi}
  </>;
}

/** Bayar sewa sebulan, buat mulai atau perpanjang. */
export function BeliKhusus({ tiket, onBeres }: { tiket: string; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const dari = useAmbil(`tawar-khusus|${tiket}`, () => layanan.tawarKhusus(bisnis.id, tiket));
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); dari.ulang(); }} />;
  const h = dari.data;
  return <>
    {h ? <><RincianBayar baris={h.baris} total={h.total} label="Bayar hari ini" /><p className="text-sekunder">{h.langsung ? 'Aktif' : `Jalan mulai ${formatPanjang(h.mulai)},`} sampai {formatPanjang(h.sampai)}. Nggak diperpanjang otomatis.{!h.langsung && ' Paketmu yang sekarang masih panjang, jadi dihabisin dulu. Mau lebih cepat? Kabarin kami di obrolannya.'}</p></> : dari.galat ? null : <Memuat />}
    <GalatUmum pesan={dari.galat ? Object.values(dari.galat.isian)[0] ?? dari.galat.pesan : null} />
    <MulaiBayar untuk={{ jenis: 'khusus', tiket }} total={h?.total} berlaku={h?.berlaku} onTagihan={aturTagihan} onBasi={dari.ulang} />
  </>;
}
