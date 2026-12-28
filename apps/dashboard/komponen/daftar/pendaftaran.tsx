'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { Gambar, Logo } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurSub } from '@bantu/data/alur';
import { ALAMAT } from '@bantu/data/pengaturan';
import { cariSub } from '@bantu/data/peta';
import { isiSetelan } from '@bantu/data/setelan';
import type { IsianUsaha, KirimDaftar, Sesi } from '@bantu/data/tipe';
import { Button } from '@bantu/ui/components/button';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { CobaCepat } from '@/komponen/coba-cepat';
import { contoh, AI_ASLI, layanan } from '@/komponen/layanan';
import { Cerita } from './cerita';
import { PilihCara } from './pilih-cara';
import { PilihUsaha } from './pilih-usaha';
import { CekUsaha } from './cek-usaha';
import { BuatAkun } from './buat-akun';
import { Siap } from './siap';

export type Pengajuan = NonNullable<KirimDaftar['pengajuan']>;
type Layar = 'mulai' | 'cerita' | 'pilih' | 'alur' | 'cek' | 'akun' | 'siap';
const KOSONG: IsianUsaha = { nama_usaha: null, subkategori: null, modul_tambahan: [], kota: null, jumlah_cabang: null, jumlah_karyawan: null };
const MUNDUR: Partial<Record<Layar, Layar>> = { cerita: 'mulai', pilih: 'mulai', alur: 'pilih', cek: 'mulai', akun: 'cek' };
const TAHAP: Record<Layar, number> = { mulai: 0, cerita: 1, pilih: 1, alur: 2, cek: 2, akun: 3, siap: 3 };

/** Cara yang butuh fitur tambahan baru bisa dipilih sesudah fiturnya aktif, di Pengaturan. */
const caraSub = (sub: string | null) => alurSub(sub).filter((a) => !a.tambahan).map((a) => a.kunci);

export function Pendaftaran() {
  const [layar, aturLayar] = useState<Layar>('mulai');
  const [usaha, aturUsaha] = useState(KOSONG);
  const [pengajuan, aturPengajuan] = useState<Pengajuan | null>(null);
  const [sesi, aturSesi] = useState<Sesi | null>(null);
  /** Jenis usaha yang udah dibuka server. null selama belum tahu, jadi semuanya tampil dulu dan server yang mutusin. */
  const [dibuka, aturDibuka] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => { void layanan.petaUsaha().then((h) => { if (h.ok) aturDibuka(new Set(h.data.kategori.flatMap((k) => k.subkategori.map((s) => s.kunci)))); }); }, []);
  const isi = useRef<HTMLDivElement>(null);
  const awal = useRef(true);
  useEffect(() => {
    if (awal.current) { awal.current = false; return; }
    scrollTo({ top: 0, behavior: 'instant' });
    isi.current?.focus({ preventScroll: true });
  }, [layar]);

  /** Yang cuma punya satu cara nggak perlu ditanya. */
  const keCara = (u: IsianUsaha) => {
    const cara = caraSub(u.subkategori);
    const lama = u.subkategori === usaha.subkategori ? usaha.alur : undefined;
    aturUsaha({ ...u, alur: lama ?? cara.slice(0, 1) });
    aturPengajuan(null); aturLayar(cara.length > 1 ? 'alur' : 'cek');
  };
  /** Ganti jenis usaha berarti fitur tambahan lama bisa jadi tidak cocok lagi. */
  const pilih = (subkategori: string) => {
    const boleh = cariSub(subkategori)!.modul_opsional;
    keCara({ ...usaha, subkategori, modul_tambahan: usaha.modul_tambahan.filter((m) => boleh.includes(m)) });
  };
  const bertanya = caraSub(usaha.subkategori).length > 1;
  const mundur = layar === 'cek' && bertanya ? 'alur' : MUNDUR[layar];
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="mx-auto flex w-full max-w-[1200px] items-center gap-4 px-5 py-4 sm:px-8">
        {mundur
          ? <button type="button" onClick={() => aturLayar(mundur)} className="grid size-12 shrink-0 place-items-center rounded-full bg-abu transition-[scale] ease-pegas active:scale-90" aria-label="Kembali"><ArrowLeftIcon className="size-6" aria-hidden /></button>
          : <a href={ALAMAT.web} aria-label="Ke halaman depan BantuUMKM" className="inline-flex min-h-12 items-center"><Logo className="h-8 w-auto" /></a>}
        {layar !== 'mulai' && layar !== 'siap' && (
          <div role="progressbar" aria-label="Langkah pendaftaran" aria-valuemin={0} aria-valuemax={3} aria-valuenow={TAHAP[layar]} aria-valuetext={`Langkah ${TAHAP[layar]} dari 3`} className="mx-auto grid w-full max-w-sm grid-cols-3 gap-2">
            {[1, 2, 3].map((n) => <span key={n} className="h-2.5 overflow-hidden rounded-full bg-abu"><span className={cn('block h-full origin-left rounded-full bg-terang transition-transform duration-700 ease-lepas', TAHAP[layar] < n && 'scale-x-0')} /></span>)}
          </div>
        )}
        {layar !== 'siap' && <Link href="/masuk" className="ml-auto inline-flex min-h-11 shrink-0 items-center font-bold underline-offset-4 hover:underline">Masuk</Link>}
      </header>
      <main ref={isi} tabIndex={-1} key={layar} className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-5 pt-4 pb-16 outline-none sm:px-8">
        {layar === 'mulai' && (isiSetelan('daftar_buka') === 'tidak' ? <Tutup /> : <Mulai onPilih={aturLayar} />)}
        {layar === 'cerita' && <Cerita isian={usaha} onSelesai={(i) => keCara({ ...i, jumlah_cabang: i.jumlah_cabang ?? 1 })} onManual={(i) => { aturUsaha({ ...i, jumlah_cabang: i.jumlah_cabang ?? 1 }); aturLayar('pilih'); }} />}
        {layar === 'pilih' && <PilihUsaha dibuka={dibuka} onPilih={pilih} onAjukan={(p) => { aturPengajuan(p); aturUsaha((u) => ({ ...u, subkategori: null, alur: [], modul_tambahan: [] })); aturLayar('cek'); }} />}
        {layar === 'alur' && usaha.subkategori && <PilihCara sub={usaha.subkategori} nilai={usaha.alur ?? []} onUbah={(alur) => aturUsaha((u) => ({ ...u, alur }))} onGanti={() => aturLayar('pilih')} onLanjut={() => aturLayar('cek')} />}
        {layar === 'cek' && <CekUsaha usaha={usaha} pengajuan={pengajuan} onUbah={aturUsaha} onGanti={() => aturLayar('pilih')} onCara={bertanya ? () => aturLayar('alur') : undefined} onLanjut={() => aturLayar('akun')} />}
        {layar === 'akun' && <BuatAkun usaha={usaha} pengajuan={pengajuan} onSelesai={(s) => { aturSesi(s); aturLayar('siap'); }} />}
        {layar === 'siap' && sesi && <Siap sesi={sesi} pengajuan={pengajuan} />}
      </main>
    </div>
  );
}

function Tutup() {
  return (
    <div className="my-auto py-6">
      <Keadaan gambar="toko" judul="Pendaftarannya lagi ditutup" tindakan={<div className="flex flex-wrap justify-center gap-3"><Button asChild><Link href="/masuk">Masuk</Link></Button><Button asChild variant="secondary"><a href={ALAMAT.contoh ? '/masuk#contoh' : `${ALAMAT.web}/kontak`}>{ALAMAT.contoh ? 'Coba usaha contoh' : 'Hubungi kami'}</a></Button></div>}>Udah punya akun? Masuk aja seperti biasa. Mau tahu kapan dibuka? <a href={`${ALAMAT.web}/kontak`} className="underline underline-offset-4">Tanya ke kami</a>.</Keadaan>
    </div>
  );
}

function Mulai({ onPilih }: { onPilih: (l: 'cerita' | 'pilih') => void }) {
  return (
    <div className="my-auto grid gap-10 py-6">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="animate-naik text-[clamp(2.5rem,6.4vw,4.5rem)] leading-[1.04] font-extrabold tracking-[-0.05em]">Usahamu tentang apa?</h1>
        <p className="animate-naik pt-4 text-lg text-sekunder" style={urut(1)}>Kami siapin menunya sesuai usahamu. Pilih aja cara yang paling enak.</p>
        {contoh && <Button asChild variant="secondary" className="mt-5 animate-naik" style={urut(2)}><a href="#contoh">Mau lihat-lihat dulu aja</a></Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-[1.25fr_1fr]">
        <PintuMasuk n={2} alas="bg-terang" judul="Cerita aja" ket={AI_ASLI ? 'Tulis kayak lagi ngobrol. Formulirnya kami bantu isiin, terus kami tanya kalau ada yang kurang.' : 'Tulis kayak lagi ngobrol. AI kami bantu isiin formulirnya, terus nanya kalau ada yang kurang.'} tombol="Mulai cerita" onTekan={() => onPilih('cerita')}><Gambar nama="toko" segera className="w-[62%] max-w-72 transition-transform duration-500 ease-pegas group-hover:-rotate-3 group-hover:scale-105" /></PintuMasuk>
        <PintuMasuk n={4} alas="bg-krem" judul="Pilih sendiri" ket="Cari jenis usahamu dari daftar, terus isi datanya." tombol="Lihat daftarnya" onTekan={() => onPilih('pilih')}><Gambar nama="label" segera className="w-[52%] max-w-56 transition-transform duration-500 ease-pegas group-hover:rotate-6 group-hover:scale-105" /></PintuMasuk>
      </div>
      {contoh && <CobaCepat alat={contoh} lebar className="animate-naik" />}
    </div>
  );
}
function PintuMasuk({ n, alas, judul, ket, tombol, onTekan, children }: { n: number; alas: string; judul: string; ket: string; tombol: string; onTekan: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onTekan} style={urut(n)} className={cn('group flex animate-naik flex-col items-start gap-6 overflow-hidden rounded-[2rem] p-7 text-left transition-[scale] duration-200 ease-pegas active:scale-[0.98] sm:p-9', alas)}>
      <span className="grid w-full place-items-center py-2">{children}</span>
      <span className="mt-auto grid gap-2"><b className="text-3xl font-extrabold tracking-[-0.04em]">{judul}</b><span className="max-w-[40ch] text-[#1f4636]">{ket}</span></span>
      <span className="inline-flex min-h-12 items-center rounded-full bg-hijau px-6 font-bold text-white">{tombol}</span>
    </button>
  );
}
