'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CalendarClockIcon, LockIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { cn } from '@bantu/ui/lib/utils';
import { jamDi, menitKerja, tanggalDi, tulisLama } from '@bantu/data/absensi';
import type { FiturPaket } from '@bantu/data/langganan';
import type { Absen } from '@bantu/data/tipe';
import { Formulir } from './alat';
import { PanelNaikPaket } from './beli-paket';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

/** Satu tombol besar: absen masuk, lalu absen pulang. Nggak muncul buat pemilik. */
export function KartuAbsen({ onUbah, className }: { onUbah?: () => void; className?: string }) {
  const { bisnis } = useRuang();
  const bulan = tanggalDi(bisnis.cabang[0]!.zona_waktu).slice(0, 7);
  const dari = useAmbil(`absensi|${bulan}`, () => layanan.absensi(bisnis.id, bulan));
  const [sibuk, aturSibuk] = useState(false);
  const d = dari.data;
  const aku = d?.orang.find((o) => o.id === d.aku);
  if (!d || !aku) return null;
  const zona = (bisnis.cabang.find((c) => c.nama === aku.cabang) ?? bisnis.cabang[0]!).zona_waktu;
  const a = d.isi.find((x) => x.karyawan_id === aku.id && x.tanggal === d.hari_ini && x.status !== 'ditolak');
  const jam = (w: string) => jamDi(zona, w).replace(':', '.');
  async function absen(aksi: 'masuk' | 'pulang') {
    aturSibuk(true);
    const h = await layanan.absenKerja(bisnis.id, aksi);
    aturSibuk(false);
    dari.ulang(); onUbah?.();
    kabari(!h.ok ? h.galat.pesan : aksi === 'masuk' ? `Masuk jam ${jam(h.data.masuk!)}` : 'Makasih buat hari ini');
  }
  const [judul, ket, tombol] = !a ? ['Udah siap kerja?', aku.jam ? `Jadwalmu ${aku.jam.mulai.replace(':', '.')} sampai ${aku.jam.selesai.replace(':', '.')}` : 'Absen dulu, ya.', 'masuk' as const]
    : a.jenis !== 'hadir' ? [a.jenis === 'izin' ? 'Hari ini kamu izin' : 'Cepat sembuh, ya', a.status === 'menunggu' ? 'Masih nunggu disetujui.' : 'Udah disetujui.', null]
      : a.pulang ? ['Kerjamu hari ini beres', `${jam(a.masuk!)} sampai ${jam(a.pulang)}, ${tulisLama(menitKerja(a))}`, null] : ['Lagi kerja', `Masuk jam ${jam(a.masuk!)}${a.telat ? `, telat ${tulisLama(a.telat)}` : ''}`, 'pulang' as const];
  return (
    <section className={cn('flex animate-naik flex-wrap items-center justify-between gap-5 rounded-[2rem] bg-krem p-7 sm:p-9', className)}>
      <div><h2 className="text-3xl font-extrabold tracking-[-0.045em]">{judul}</h2><p className="pt-1">{ket}</p></div>
      {tombol && <Button size="lg" className="min-w-44 max-sm:w-full" disabled={sibuk} onClick={() => void absen(tombol)}>{tombol === 'masuk' ? 'Absen masuk' : 'Absen pulang'}</Button>}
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
    kabari(h.ok ? 'Absensi udah nyala' : h.galat.pesan);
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
