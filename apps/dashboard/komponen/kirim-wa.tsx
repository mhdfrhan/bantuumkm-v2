'use client';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { CopyIcon, MessageCircleIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { tautanWa } from '@bantu/data/nota';
import { JEDA_CEK_WA, TULISAN_PULIH } from '@bantu/data/pulih';
import type { CaraPulih, PesanWa } from '@bantu/data/tipe';
import { KODE_CONTOH, layanan } from './layanan';

/** Orangnya yang ngirim duluan, baru kami balas. Kebukanya di tab baru, jadi isian kodenya nggak hilang. */
export function KirimWa({ pesan, dari, onCara, lain }: { pesan: PesanWa; dari: string; onCara?: (cara: CaraPulih) => void; lain?: (cara: CaraPulih) => ReactNode }) {
  /** WA kami bisa berhenti waktu orangnya lagi nunggu. Dicek tiap 15 detik selama halamannya kelihatan, dan waktu balik dari WhatsApp. */
  const [cara, aturCara] = useState<CaraPulih | null>(null);
  const kabar = useEffectEvent((c: CaraPulih) => onCara?.(c));
  useEffect(() => {
    let buang = false;
    const cek = () => { if (document.visibilityState === 'visible') void layanan.caraPulih().then((h) => { if (!buang && h.ok) { aturCara(h.data); kabar(h.data); } }); };
    const t = setInterval(cek, JEDA_CEK_WA);
    document.addEventListener('visibilitychange', cek);
    return () => { buang = true; clearInterval(t); document.removeEventListener('visibilitychange', cek); };
  }, []);
  const salin = () => void navigator.clipboard.writeText(pesan.pesan).then(() => kabari('Pesannya udah disalin'), () => ingatkan('Belum bisa disalin. Ketik aja pesannya.'));
  if (cara && !cara.wa) return <div role="status" className="grid gap-4 rounded-3xl bg-peach p-5"><p><b className="block text-lg">{TULISAN_PULIH.berhenti}</b>{TULISAN_PULIH.berhenti_ket}</p>{lain?.(cara)}</div>;
  return (
    <div className="grid gap-4 rounded-3xl bg-abu p-5">
      <p>Kirim pesan ini dari <b>{dari}</b>. Kodenya kami balas di situ.</p>
      <div className="flex items-center gap-2 rounded-2xl bg-white py-2 pr-2 pl-4">
        <p className="min-w-0 flex-1 font-bold break-words">{pesan.pesan}</p>
        <button type="button" onClick={salin} aria-label="Salin pesannya" className="grid size-11 shrink-0 place-items-center rounded-xl transition-colors hover:bg-mint"><CopyIcon className="size-5" /></button>
      </div>
      {KODE_CONTOH
        ? <p className="rounded-2xl bg-krem px-5 py-3.5">Masih percobaan, jadi nggak perlu ngirim pesan. Pakai kode <b>{KODE_CONTOH}</b>.</p>
        : <Button asChild size="lg"><a href={tautanWa(pesan.nomor, pesan.pesan)} target="_blank" rel="noopener noreferrer"><MessageCircleIcon />Buka WhatsApp</a></Button>}
      <p className="text-base text-sekunder">{pesan.nomor && <>Nggak kebuka? Kirim manual ke {pesan.nomor}. </>}Pesannya ditunggu {pesan.menit} menit.</p>
    </div>
  );
}
