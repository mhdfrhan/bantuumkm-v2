'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { CalendarClockIcon, LockIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Memuat } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { cn } from '@bantu/ui/lib/utils';
import { absenKini, jamDi, menitKerja, tanggalDi, tulisLama } from '@bantu/data/absensi';
import type { FiturPaket } from '@bantu/data/langganan';
import type { Absen } from '@bantu/data/tipe';
import { Formulir } from './alat';
import { PanelNaikPaket } from './beli-paket';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

/** Diambil waktu mau absen aja, jadi halaman lain tetap ringan. */
const LayarAbsen = dynamic(() => import('./layar-absen'), { loading: () => <Memuat /> });

/** Satu tombol besar: absen masuk, lalu absen pulang. Nggak muncul buat pemilik. */
export function KartuAbsen({ onUbah, className }: { onUbah?: () => void; className?: string }) {
  const { bisnis } = useRuang();
  const bulan = tanggalDi(bisnis.cabang[0]!.zona_waktu).slice(0, 7);
  const dari = useAmbil(`absensi|${bulan}`, () => layanan.absensi(bisnis.id, bulan));
  const [buka, aturBuka] = useState<'masuk' | 'pulang' | null>(null);
  /* Judul panelnya jangan berubah waktu lagi nutup. */
  const [aksi, aturAksi] = useState<'masuk' | 'pulang'>('masuk');
  const d = dari.data;
  const aku = d?.orang.find((o) => o.id === d.aku);
  if (!d || !aku) return null;
  const zona = (bisnis.cabang.find((c) => c.nama === aku.cabang) ?? bisnis.cabang[0]!).zona_waktu;
  const a = absenKini(d);
  const jam = (w: string) => jamDi(zona, w).replace(':', '.');
  const cek = a?.jenis === 'hadir' && a.status === 'menunggu' ? '. Tanpa foto, jadi nunggu dicek dulu' : '';
  function beres(h: Absen) {
    aturBuka(null); dari.ulang(); onUbah?.();
    kabari(aksi === 'masuk' ? `Masuk jam ${jam(h.masuk!)}` : 'Makasih buat hari ini');
  }
  const [judul, ket, tombol] = !a ? ['Udah siap kerja?', aku.jam ? `Jadwalmu ${aku.jam.mulai.replace(':', '.')} sampai ${aku.jam.selesai.replace(':', '.')}` : 'Absen dulu, ya.', 'masuk' as const]
    : a.jenis !== 'hadir' ? [a.jenis === 'izin' ? 'Hari ini kamu izin' : 'Cepat sembuh, ya', a.status === 'menunggu' ? 'Masih nunggu disetujui.' : 'Udah disetujui.', null]
      : a.pulang ? ['Kerjamu hari ini beres', `${jam(a.masuk!)} sampai ${jam(a.pulang)}, ${tulisLama(menitKerja(a))}${cek}`, null] : ['Lagi kerja', `Masuk jam ${jam(a.masuk!)}${a.telat ? `, telat ${tulisLama(a.telat)}` : ''}${cek}`, 'pulang' as const];
  return (
    <section className={cn('flex animate-naik flex-wrap items-center justify-between gap-5 rounded-[2rem] bg-krem p-7 sm:p-9', className)}>
      <div><h2 className="text-3xl font-extrabold tracking-[-0.045em]">{judul}</h2><p className="pt-1">{ket}</p></div>
      {tombol && <Button size="lg" className="min-w-44 max-sm:w-full" onClick={() => { aturAksi(tombol); aturBuka(tombol); }}>{tombol === 'masuk' ? 'Absen masuk' : 'Absen pulang'}</Button>}
      <Panel buka={!!buka} onBuka={() => aturBuka(null)} tengah judul={aksi === 'masuk' ? 'Absen masuk' : 'Absen pulang'}>{buka && <LayarAbsen aksi={buka} d={d} onBeres={beres} />}</Panel>
    </section>
  );
}
export function FormIzin({ onBeres }: { onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [jenis, aturJenis] = useState<'izin' | 'sakit'>('izin');
  return (
    <Formulir<Absen> tombol="Kirim" onBeres={onBeres} kirim={(d) => layanan.ajukanIzin(bisnis.id, { tanggal: d('tanggal'), jenis, alasan: d('alasan') })}>{(salah) => <>
      <Pilihan nama="jenis_izin" label="Kenapa?" opsi={[{ nilai: 'izin', teks: 'Izin' }, { nilai: 'sakit', teks: 'Sakit' }] as const} nilai={jenis} onUbah={aturJenis} className="grid-cols-2 [&>legend]:col-span-2" />
      <Isian label="Tanggalnya" name="tanggal" type="date" defaultValue={tanggalDi(bisnis.cabang[0]!.zona_waktu)} salah={salah.tanggal} />
      <Isian label="Alasannya" name="alasan" maxLength={200} autoComplete="off" salah={salah.alasan} />
    </>}</Formulir>
  );
}
/** Ajakan di halaman Karyawan. Absensi mati dari awal, jadi yang nggak butuh nggak perlu lihat menunya. */
export function AjakanAbsensi() {
  const { bisnis, aktif, kunciPaket, muatUlang } = useRuang();
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const kunci = kunciPaket('absensi');
  const nyala = aktif('absensi');
  async function nyalain() {
    aturSibuk(true);
    const h = await layanan.aturFitur(bisnis.id, 'absensi', true);
    if (h.ok) await muatUlang();
    aturSibuk(false);
    (h.ok ? kabari : ingatkan)(h.ok ? 'Absensi udah nyala' : h.galat.pesan);
  }
  return <>
    <section className="mb-5 flex animate-naik flex-wrap items-center gap-x-5 gap-y-4 rounded-[2rem] bg-white p-6">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-krem"><CalendarClockIcon className="size-7" aria-hidden /></span>
      <div className="min-w-52 flex-1"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Absensi karyawan</h2><p className="text-sekunder">{nyala ? 'Lihat siapa yang masuk, telat, atau izin.' : 'Catat jam masuk, pulang, dan izin. Nyalain kalau kamu butuh.'}</p></div>
      {nyala ? <Button asChild variant="secondary"><Link href="/absensi">Buka absensi</Link></Button> : kunci ? <Button variant="secondary" onClick={() => aturNaik(kunci)}><LockIcon />Paket {kunci.paket}</Button> : <Button disabled={sibuk} onClick={() => void nyalain()}>Nyalain</Button>}
    </section>
    <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={nyalain} />
  </>;
}
