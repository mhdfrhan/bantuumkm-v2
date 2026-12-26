'use client';
import { useEffect, useState } from 'react';
import { PrinterIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Logo } from '@bantu/ui/components/gambar';
import { rupiah } from '@bantu/ui/gerak';
import { DOKUMEN } from '@bantu/data/nota';
import type { DokumenPublik, Hasil } from '@bantu/data/tipe';
import { formatJam, formatPanjang, pakaiZona } from '@bantu/data/waktu';
import { TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { balikTanggal, LembarDokumen } from '@/komponen/lembar-dokumen';

const kode = () => decodeURIComponent(location.hash.slice(1));

/** Halaman buat pembeli. Kodenya setelah tanda pagar, jadi nggak ikut kekirim ke mana-mana. */
export default function Dokumen() {
  const [isi, aturIsi] = useState<DokumenPublik | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const pasang = (h: Hasil<DokumenPublik>) => { if (!h.ok) { aturGalat(h.galat.pesan); return; } pakaiZona(h.data.zona_waktu); aturIsi(h.data); };
  useEffect(() => { void layanan.dokumenPublik(kode()).then(pasang); }, []);
  if (galat) return <main className="grid min-h-dvh place-items-center p-4"><Keadaan gambar="label" judul="Dokumennya nggak ketemu">{galat}</Keadaan></main>;
  if (!isi) return <main className="grid min-h-dvh place-items-center"><Memuat /></main>;
  const setuju = async () => { const h = await layanan.setujuiDokumen(kode()); if (h.ok) { aturIsi(h.data); kabari('Persetujuanmu udah tercatat'); } else { ingatkan(h.galat.pesan); pasang(await layanan.dokumenPublik(kode())); } };
  const kabar = isi.batal ? 'Pesanan ini udah dibatalin penjualnya.' : isi.disetujui ? null : !isi.terbaru ? 'Udah ada versi yang lebih baru. Minta tautannya ke penjual, ya.' : isi.lewat ? 'Masa berlakunya udah lewat. Minta yang baru ke penjual, ya.' : null;
  return (
    <main className="mx-auto grid w-full max-w-[720px] gap-4 px-4 py-8 sm:py-12 print:block print:max-w-none print:p-0">
      <h1 className="sr-only">{DOKUMEN[isi.jenis].nama} dari {isi.isi.usaha}</h1>
      {kabar && <p className="rounded-[2rem] bg-peach px-7 py-5 font-bold print:hidden">{kabar}</p>}
      {isi.disetujui && !isi.batal && <p className="rounded-[2rem] bg-mint px-7 py-5 font-bold print:hidden">Udah kamu setujui {formatPanjang(isi.disetujui)}, jam {formatJam(isi.disetujui)}.</p>}
      <div className="animate-naik overflow-hidden rounded-[2rem] print:rounded-none"><LembarDokumen d={isi} logo={isi.logo} /></div>
      <div className="grid gap-2 print:hidden">
        {isi.jenis === 'penawaran' && !isi.disetujui && !kabar && <section className="grid gap-4 rounded-[2rem] bg-krem p-7"><p>Setuju dengan harga <b>{rupiah(Number(isi.isi.total))}</b>? Berlaku sampai {balikTanggal(isi.berlaku!)}. Ini belum bayar apa-apa.</p><TombolYakin teks="Saya setuju" yakin="Yakin? Tekan lagi buat setuju" onYakin={setuju} /></section>}
        <Button variant="putih" onClick={() => print()}><PrinterIcon />Cetak atau simpan PDF</Button>
      </div>
      <p className="flex items-center justify-center gap-2 pt-4 text-base text-sekunder print:hidden">Dibuat pakai <Logo className="h-5 w-auto" /></p>
    </main>
  );
}
