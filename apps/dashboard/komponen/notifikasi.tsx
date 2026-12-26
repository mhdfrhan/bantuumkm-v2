'use client';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { BellIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { cariPola } from '@bantu/data/peta';
import { contoh } from './layanan';
import { useRuang } from './ruang';

/* Servernya belum ada, jadi di mode server lonceng, halaman, dan ajakannya nggak tampil. Lihat docs/rancangan/notifikasi.md. */
export const alat = contoh?.notifikasi ?? null;
const diam = () => () => undefined;
export function useNotifikasi() {
  const { bisnis, cabang, peran, hak } = useRuang();
  const simpan = useSyncExternalStore(alat?.pantau ?? diam, () => alat?.keadaan() ?? null, () => null);
  const papan = cariPola(bisnis.pola).papan ?? null;
  const nama = bisnis.cabang.find((c) => c.id === cabang)?.nama ?? bisnis.nama;
  const isi = useMemo(() => alat?.daftar(`${bisnis.id}|${peran}`, nama, { peran, papan, hak }) ?? [], [bisnis.id, nama, peran, papan, hak]);
  const dibaca = new Set(simpan?.dibaca);
  return { isi: isi.map((x) => ({ ...x, dibaca: dibaca.has(x.id) })), belum: isi.filter((x) => !dibaca.has(x.id)).length };
}
export function Lonceng() {
  const { belum } = useNotifikasi();
  if (!alat) return null;
  return (
    <Link href="/notifikasi" aria-label={belum ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi'} className="relative grid size-12 place-items-center rounded-full bg-white transition-[scale] ease-pegas active:scale-92">
      <BellIcon className="size-6" aria-hidden />
      {belum > 0 && <span key={belum} className="absolute -top-1 -right-1 grid h-6 min-w-6 animate-lompat place-items-center rounded-full bg-hijau px-1.5 text-sm font-extrabold text-white tabular-nums" aria-hidden>{belum > 9 ? '9+' : belum}</span>}
    </Link>
  );
}
export type Izin = NotificationPermission | 'tidak_bisa';
export const izinKini = (): Izin => (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'tidak_bisa');
export async function nyalain(): Promise<Izin> {
  if (izinKini() === 'tidak_bisa') { alat?.jawab('tolak'); ingatkan('Browser ini belum bisa nampilin notifikasi. Riwayatnya tetap ada di lonceng.'); return 'tidak_bisa'; }
  const izin = await Notification.requestPermission();
  if (izin === 'granted') {
    alat?.jawab('nyala'); kabari('Izinnya udah nyala. Kiriman dari server nyusul.');
    /* Chrome di Android cuma bisa lewat service worker, yang baru ada bareng FCM. */
    try { new Notification('Notifikasi udah nyala', { body: 'Ini contoh. Nanti kabar usahamu muncul kayak gini.' }); } catch { /* Izinnya tetap tersimpan. */ }
  } else if (izin === 'denied') { alat?.jawab('tolak'); ingatkan('Notifikasinya diblokir. Nyalain lagi dari pengaturan situs di browsermu.'); } else alat?.jawab('nanti');
  return izin;
}
/** Muncul di atas setelah masuk. Izin browser baru diminta setelah tombolnya ditekan. */
export function AjakNotifikasi() {
  const [buka, aturBuka] = useState(false);
  useEffect(() => { const t = setTimeout(() => aturBuka(!!alat?.perluAjak() && izinKini() === 'default'), 1400); return () => clearTimeout(t); }, []);
  if (!buka) return null;
  return (
    <div className="pointer-events-none fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-50 grid justify-items-center">
      <section role="dialog" aria-label="Nyalain notifikasi" className="pointer-events-auto grid w-full max-w-md animate-lompat gap-4 rounded-[2rem] bg-white p-5 shadow-[0_6px_28px_rgb(16_38_29/0.16)]">
        <div className="flex items-start gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-terang"><BellIcon className="size-6" aria-hidden /></span><div><b className="text-lg leading-snug">Nyalain notifikasi?</b><p className="text-sekunder">Biar kamu langsung tahu kalau ada yang perlu dicek.</p></div></div>
        <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => { alat?.jawab('nanti'); aturBuka(false); }}>Nanti aja</Button><Button onClick={() => { aturBuka(false); void nyalain(); }}>Nyalain</Button></div>
      </section>
    </div>
  );
}
