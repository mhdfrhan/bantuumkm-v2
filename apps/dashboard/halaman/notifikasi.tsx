'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BellIcon, CheckCheckIcon, TriangleAlertIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { hariNotif, rincianNotif } from '@bantu/data/notifikasi';
import { formatJam } from '@bantu/data/waktu';
import { alat, izinKini, nyalain, useNotifikasi } from '@/komponen/notifikasi';

/** Riwayat notifikasi yang lagi masuk. Isinya beda tiap peran, dan rinciannya dibuka di panel. */
export default function HalamanNotifikasi() {
  const { isi, belum } = useNotifikasi();
  const router = useRouter();
  const [saring, aturSaring] = useState<'semua' | 'belum'>('semua');
  const [lihat, aturLihat] = useState<string | null>(null);
  const [izin, aturIzin] = useState(izinKini);
  const x = isi.find((n) => n.id === lihat);
  const tampil = isi.filter((n) => saring === 'semua' || !n.dibaca);
  const hari = [...new Set(tampil.map((n) => hariNotif(n.waktu)))];
  return (
    <div className="grid gap-4">
      {izin !== 'granted' && izin !== 'tidak_bisa' && <section className="flex animate-naik flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-krem p-7"><div className="min-w-0 flex-1 basis-64"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Notifikasi di perangkat ini mati</h2><p>{izin === 'denied' ? 'Browsermu memblokirnya. Nyalain dari pengaturan situs di browsermu.' : 'Nyalain biar langsung tahu tanpa harus buka halaman ini.'}</p></div>{izin === 'default' && <Button onClick={() => void nyalain().then(aturIzin)}>Nyalain</Button>}</section>}
      <p className="px-2 text-sekunder">Selama percobaan, isi notifikasinya karangan.</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Saring" className="flex gap-2">{([['semua', 'Semua'], ['belum', belum ? `Belum dibaca (${belum})` : 'Belum dibaca']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={saring === k} onClick={() => aturSaring(k)} className="min-h-11 rounded-full bg-white px-5 font-bold transition-colors aria-pressed:bg-hijau aria-pressed:text-white">{t}</button>)}</div>
        {belum > 0 && <Button variant="ghost" onClick={() => alat?.baca(isi.map((n) => n.id))}><CheckCheckIcon aria-hidden />Tandai udah dibaca</Button>}
      </div>
      {!tampil.length && <Keadaan gambar="kopi" judul={isi.length ? 'Udah kebaca semua' : 'Belum ada notifikasi'}>Kabar baru bakal muncul di sini.</Keadaan>}
      {hari.map((h) => <section key={h}><h2 className="px-4 pt-2 pb-2.5 text-lg font-extrabold">{h}</h2><Daftar>{tampil.filter((n) => hariNotif(n.waktu) === h).map((n, i) => (
        <Baris key={n.id} n={i} depan={<span className={cn('grid size-12 shrink-0 place-items-center rounded-full', n.penting ? 'bg-peach' : 'bg-terang')}>{n.penting ? <TriangleAlertIcon className="size-5" aria-hidden /> : <BellIcon className="size-5" aria-hidden />}</span>}
          judul={n.judul} ket={n.ringkas} kanan={<><span className="text-base text-sekunder">{formatJam(n.waktu)}</span>{!n.dibaca && <Lencana nada="aman">Baru</Lencana>}</>} onTekan={() => { aturLihat(n.id); alat?.baca([n.id]); }} />
      ))}</Daftar></section>)}
      <Panel buka={!!x} onBuka={() => aturLihat(null)} judul={x?.judul ?? ''} ket={x?.ringkas} kaki={x?.buka ? <Button size="lg" className="w-full" onClick={() => router.push(`/${x.buka!.modul}`)}>{x.buka.teks}</Button> : undefined}>
        {x && <>
          {x.penting && <Lencana nada="tunggu">Perlu dicek</Lencana>}
          <dl className="grid gap-5">{rincianNotif(x).map((r) => <div key={r.nama}><dt className="text-base text-sekunder">{r.nama}</dt><dd className="font-bold">{r.isi}</dd></div>)}</dl>
        </>}
      </Panel>
    </div>
  );
}
