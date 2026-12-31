'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BellIcon, CheckCheckIcon, SlidersHorizontalIcon, TriangleAlertIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { hariNotif, rincianNotif, notifMasalah } from '@bantu/data/notifikasi';
import { formatJam } from '@bantu/data/waktu';
import type { Notifikasi } from '@bantu/data/tipe';
import { contoh, layanan } from '@/komponen/layanan';
import { AturNotif, aturBelum, aturJumlah, bisaDikirim, izinKini, nyalain, type Izin } from '@/komponen/notifikasi';
import { TombolYakin } from '@/komponen/alat';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

/** Riwayat notifikasi yang lagi masuk. Isinya beda tiap peran, dan rinciannya dibuka di panel. */
export default function HalamanNotifikasi() {
  const { bisnis } = useRuang();
  const router = useRouter();
  const [saring, aturSaring] = useState<'semua' | 'belum'>('semua');
  const [lihat, aturLihat] = useState<Notifikasi | null>(null);
  const [izin, aturIzin] = useState<Izin>('tidak_bisa');
  const [sisa, aturSisa] = useState<{ isi: Notifikasi[]; lanjut: string | null } | null>(null);
  const [nunggu, aturNunggu] = useState(false);
  const [pilih, aturPilih] = useState(false);
  const dari = useAmbil(`notifikasi|${saring}`, () => layanan.notifikasi(bisnis.id, { belum: saring === 'belum' }));
  const data = dari.data;
  useEffect(() => { let hidup = true; void bisaDikirim(bisnis.id).then((bisa) => { if (hidup && bisa) aturIzin(izinKini()); }); return () => { hidup = false; }; }, [bisnis.id]);
  /* Halaman pertama diambil ulang, jadi sambungannya mulai dari awal lagi. */
  useEffect(() => { aturSisa(null); if (data) aturJumlah(data.belum); }, [data]);
  const ganti = (sampai: (x: Notifikasi) => boolean) => (x: Notifikasi) => (sampai(x) ? { ...x, dibaca: true } : x);
  const tandai = async (isi: { id?: string[]; sampai?: string }, kena: (x: Notifikasi) => boolean) => {
    const h = await layanan.bacaNotif(bisnis.id, isi);
    if (!h.ok) return ingatkan(h.galat.pesan);
    aturBelum(h.data);
    dari.ubah((d) => ({ ...d, belum: h.data.jumlah, isi: d.isi.map(ganti(kena)) }));
    aturSisa((s) => s && { ...s, isi: s.isi.map(ganti(kena)) });
  };
  /* Yang dihapus langsung hilang dari server, jadi nggak bisa dibalikin. */
  const hapus = async (isi: { id?: string[]; dibaca?: boolean }, kena: (x: Notifikasi) => boolean) => {
    const h = await layanan.hapusNotif(bisnis.id, isi);
    if (!h.ok) return ingatkan(h.galat.pesan);
    aturLihat(null); aturBelum(h.data);
    dari.ubah((d) => ({ ...d, belum: h.data.jumlah, isi: d.isi.filter((x) => !kena(x)) }));
    aturSisa((s) => s && { ...s, isi: s.isi.filter((x) => !kena(x)) });
    kabari('Udah dihapus');
  };
  /* Dibuka dari notifikasi yang ditekan, jadi isinya langsung kelihatan. */
  const minta = useSearchParams().get('buka'), udah = useRef('');
  useEffect(() => { const n = data?.isi.find((y) => y.id === minta); if (!n || udah.current === n.id) return; udah.current = n.id; aturLihat(n); if (!n.dibaca) void tandai({ id: [n.id] }, (y) => y.id === n.id); });
  const lanjut = sisa ? sisa.lanjut : data?.lanjut ?? null;
  const lagi = async () => {
    if (!lanjut || nunggu) return;
    aturNunggu(true);
    const h = await layanan.notifikasi(bisnis.id, { belum: saring === 'belum', lanjut });
    aturNunggu(false);
    if (h.ok) aturSisa((s) => ({ isi: [...(s?.isi ?? []), ...h.data.isi], lanjut: h.data.lanjut })); else ingatkan(h.galat.pesan);
  };
  const belum = data?.belum ?? 0;
  const x = lihat;
  return (
    <div className="grid gap-4">
      {izin !== 'granted' && izin !== 'tidak_bisa' && <section className="flex animate-naik flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-krem p-7"><div className="min-w-0 flex-1 basis-64"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Notifikasi di perangkat ini mati</h2><p>{izin === 'denied' ? 'Browsermu memblokirnya. Nyalain dari pengaturan situs di browsermu.' : 'Nyalain biar langsung tahu tanpa harus buka halaman ini.'}</p></div>{izin === 'default' && <Button onClick={() => void nyalain().then(aturIzin)}>Nyalain</Button>}</section>}
      {contoh && <p className="px-2 text-sekunder">Selama percobaan, isi notifikasinya karangan.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Saring" className="flex gap-2">{([['semua', 'Semua'], ['belum', belum ? `Belum dibaca (${belum})` : 'Belum dibaca']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={saring === k} onClick={() => aturSaring(k)} className="min-h-11 rounded-full bg-white px-5 font-bold transition-colors aria-pressed:bg-hijau aria-pressed:text-white">{t}</button>)}</div>
        <div className="flex flex-wrap gap-1">{belum > 0 && <Button variant="ghost" onClick={() => { const atas = data?.isi[0]?.waktu; if (atas) void tandai({ sampai: atas }, (n) => n.waktu <= atas); }}><CheckCheckIcon aria-hidden />Udah dibaca</Button>}<Button variant="ghost" onClick={() => aturPilih(true)}><SlidersHorizontalIcon aria-hidden />Atur</Button></div>
      </div>
      <Ambil dari={dari}>{(d) => {
        const isi = [...d.isi, ...(sisa?.isi ?? [])];
        const hari = [...new Set(isi.map((n) => hariNotif(n.waktu)))];
        return <>
          {!isi.length && <Keadaan gambar="kopi" judul={saring === 'belum' ? 'Udah kebaca semua' : 'Belum ada notifikasi'}>Kabar baru bakal muncul di sini.</Keadaan>}
          {hari.map((h) => <section key={h}><h2 className="px-4 pt-2 pb-2.5 text-lg font-extrabold">{h}</h2><Daftar>{isi.filter((n) => hariNotif(n.waktu) === h).map((n, i) => (
            <Baris key={n.id} n={i} depan={<span className={cn('grid size-12 shrink-0 place-items-center rounded-full', notifMasalah(n) ? 'bg-peach' : 'bg-terang')}>{notifMasalah(n) ? <TriangleAlertIcon className="size-5" aria-hidden /> : <BellIcon className="size-5" aria-hidden />}</span>}
              judul={n.judul} ket={n.ringkas} kanan={<><span className="text-base text-sekunder">{formatJam(n.waktu)}</span>{!n.dibaca && <Lencana nada="aman">Baru</Lencana>}</>} onTekan={() => { aturLihat(n); if (!n.dibaca) void tandai({ id: [n.id] }, (y) => y.id === n.id); }} />
          ))}</Daftar></section>)}
          {isi.some((n) => n.dibaca) && <div className="justify-self-center"><TombolYakin teks="Hapus semua yang udah dibaca" yakin="Yakin? Nggak bisa dibalikin" onYakin={() => hapus({ dibaca: true }, (n) => n.dibaca)} /></div>}
          {lanjut && <Button variant="secondary" className="justify-self-center" disabled={nunggu} onClick={() => void lagi()}>{nunggu ? 'Tunggu sebentar' : 'Lihat yang lebih lama'}</Button>}
        </>;
      }}</Ambil>
      <Panel buka={pilih} onBuka={aturPilih} judul="Kabar yang mau kamu dapat">{pilih && <AturNotif onBeres={() => { aturPilih(false); dari.ulang(); }} />}</Panel>
      <Panel buka={!!x} onBuka={() => aturLihat(null)} judul={x?.judul ?? ''} ket={x?.ringkas} kaki={x ? <div className="grid gap-2">{x.buka && <Button size="lg" onClick={() => router.push(`/${x.buka!.modul}`)}>{x.buka.teks}</Button>}<TombolYakin key={x.id} teks="Hapus notifikasi ini" yakin="Yakin? Nggak bisa dibalikin" onYakin={() => hapus({ id: [x.id] }, (y) => y.id === x.id)} /></div> : undefined}>
        {x && <>
          {notifMasalah(x) && <Lencana nada="tunggu">Perlu dicek</Lencana>}
          <dl className="grid gap-5">{rincianNotif(x).map((r) => <div key={r.nama}><dt className="text-base text-sekunder">{r.nama}</dt><dd className="font-bold">{r.isi}</dd></div>)}</dl>
        </>}
      </Panel>
    </div>
  );
}
