'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { BellIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Isian } from '@bantu/ui/components/isian';
import { Switch } from '@bantu/ui/components/switch';
import type { AturanNotif } from '@bantu/data/tipe';
import { jawabAjakan, perluAjak } from '@bantu/data/ajakan-notif';
import { angkaSaja, Formulir } from './alat';
import { contoh, layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

/* Angka di lonceng dipakai bareng halamannya, jadi begitu dibaca langsung turun. */
let jumlah = 0;
const pendengar = new Set<() => void>();
const jumlahBelum = { pantau: (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; }, ambil: () => jumlah, awal: () => 0 };
export const aturBelum = (n: number) => { if (n !== jumlah) { jumlah = n; pendengar.forEach((f) => f()); } };
const JEDA = 60000;
export function Lonceng() {
  const { bisnis, peran, generasi } = useRuang();
  const belum = useSyncExternalStore(jumlahBelum.pantau, jumlahBelum.ambil, jumlahBelum.awal);
  useEffect(() => {
    let hidup = true;
    /* Tab yang nggak dilihat nggak ikut nanya server. */
    const cek = () => { if (!document.hidden) void layanan.notifBelum(bisnis.id).then((h) => { if (hidup && h.ok) aturBelum(h.data); }); };
    cek();
    const jam = setInterval(cek, JEDA);
    document.addEventListener('visibilitychange', cek);
    return () => { hidup = false; clearInterval(jam); document.removeEventListener('visibilitychange', cek); };
  }, [bisnis.id, peran, generasi]);
  return (
    <Link href="/notifikasi" aria-label={belum ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi'} className="relative grid size-12 place-items-center rounded-full bg-white transition-[scale] ease-pegas active:scale-92">
      <BellIcon className="size-6" aria-hidden />
      {belum > 0 && <span key={belum} className="absolute -top-1 -right-1 grid h-6 min-w-6 animate-lompat place-items-center rounded-full bg-hijau px-1.5 text-sm font-extrabold text-white tabular-nums" aria-hidden>{belum > 9 ? '9+' : belum}</span>}
    </Link>
  );
}
export type Izin = NotificationPermission | 'tidak_bisa';
export const izinKini = (): Izin => (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'tidak_bisa');
export const bisaDikirim = async (bisnis: string) => { if (contoh) return true; const h = await layanan.aturanNotif(bisnis); return h.ok && h.data.kiriman; };
export async function nyalain(): Promise<Izin> {
  if (izinKini() === 'tidak_bisa') { jawabAjakan('tolak'); ingatkan('Browser ini belum bisa nampilin notifikasi. Riwayatnya tetap ada di lonceng.'); return 'tidak_bisa'; }
  const izin = await Notification.requestPermission();
  if (izin === 'granted') {
    jawabAjakan('nyala'); kabari('Izinnya udah nyala. Kiriman dari server nyusul.');
    /* Chrome di Android cuma bisa lewat service worker, yang baru ada bareng FCM. */
    try { new Notification('Notifikasi udah nyala', { body: 'Ini contoh. Nanti kabar usahamu muncul kayak gini.' }); } catch { /* Izinnya tetap tersimpan. */ }
  } else if (izin === 'denied') { jawabAjakan('tolak'); ingatkan('Notifikasinya diblokir. Nyalain lagi dari pengaturan situs di browsermu.'); } else jawabAjakan('nanti');
  return izin;
}
/** Pilihan orangnya sendiri, jadi rekan kerjanya nggak ikut berubah. */
export function AturNotif({ onBeres }: { onBeres: () => void }) {
  const { bisnis } = useRuang();
  const dari = useAmbil('aturan-notif', () => layanan.aturanNotif(bisnis.id));
  return <Ambil dari={dari}>{(d) => <IsiAturNotif awal={d} onBeres={(baru) => { dari.ubah(() => baru); onBeres(); }} />}</Ambil>;
}
function IsiAturNotif({ awal, onBeres }: { awal: AturanNotif; onBeres: (d: AturanNotif) => void }) {
  const { bisnis } = useRuang();
  const [mati, aturMati] = useState(() => awal.isi.filter((x) => !x.nyala).map((x) => x.kunci));
  return (
    <Formulir tombol="Simpan" kirim={(d) => layanan.aturNotif(bisnis.id, { mati, ...(awal.biaya_besar !== null && { biaya_besar: angkaSaja(d('biaya_besar')) }) })} onBeres={(d) => { kabari('Pilihanmu kesimpan'); onBeres(d); }}>
      {(salah) => <>
        <ul>{awal.isi.map((x) => <li key={x.kunci}><label className="flex min-h-14 cursor-pointer items-center justify-between gap-5 border-b-2 border-abu py-2"><b className="min-w-0">{x.nama}</b><Switch checked={!mati.includes(x.kunci)} onCheckedChange={(v) => aturMati((m) => (v ? m.filter((k) => k !== x.kunci) : [...m, x.kunci]))} /></label></li>)}</ul>
        {awal.biaya_besar !== null && <Isian label="Pengeluaran besar mulai dari" name="biaya_besar" inputMode="numeric" defaultValue={awal.biaya_besar} placeholder="Rp500.000" bantu="Berlaku buat semua yang ngurus pengeluaran." salah={salah.biaya_besar} />}
        <p className="text-base text-sekunder">Kabar masuk dari perangkat baru selalu nyala, biar akunmu aman.</p>
      </>}
    </Formulir>
  );
}
/** Muncul di atas setelah masuk. Izin browser baru diminta setelah tombolnya ditekan. */
export function AjakNotifikasi() {
  const { bisnis } = useRuang();
  const [buka, aturBuka] = useState(false);
  /* Selama kirimannya belum dipasang di server, jangan minta izin yang belum ada gunanya. */
  useEffect(() => {
    if (!perluAjak() || izinKini() !== 'default') return;
    let hidup = true;
    const t = setTimeout(() => void bisaDikirim(bisnis.id).then((bisa) => { if (hidup) aturBuka(bisa); }), 1400);
    return () => { hidup = false; clearTimeout(t); };
  }, [bisnis.id]);
  if (!buka) return null;
  return (
    <div className="pointer-events-none fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-50 grid justify-items-center">
      <section role="dialog" aria-label="Nyalain notifikasi" className="pointer-events-auto grid w-full max-w-md animate-lompat gap-4 rounded-[2rem] bg-white p-5 shadow-[0_6px_28px_rgb(16_38_29/0.16)]">
        <div className="flex items-start gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-terang"><BellIcon className="size-6" aria-hidden /></span><div><b className="text-lg leading-snug">Nyalain notifikasi?</b><p className="text-sekunder">Biar kamu langsung tahu kalau ada yang perlu dicek.</p></div></div>
        <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => { jawabAjakan('nanti'); aturBuka(false); }}>Nanti aja</Button><Button onClick={() => { aturBuka(false); void nyalain(); }}>Nyalain</Button></div>
      </section>
    </div>
  );
}
