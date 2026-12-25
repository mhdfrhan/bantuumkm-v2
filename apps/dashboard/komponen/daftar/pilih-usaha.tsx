'use client';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { ChevronRightIcon, SearchIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { peta, semuaSub } from '@bantu/data/peta';
import { jenisTampil, kategoriTampil } from '@bantu/data/sembunyi';
import { isiSetelan } from '@bantu/data/setelan';
import { temaPola } from '@/komponen/tema';
import type { Pengajuan } from './pendaftaran';

const ALAS = ['bg-mint', 'bg-krem', 'bg-peach', 'bg-biru'];
export function PilihUsaha({ dibuka, onPilih, onAjukan }: { dibuka: ReadonlySet<string> | null; onPilih: (sub: string) => void; onAjukan: (p: Pengajuan) => void }) {
  const [cari, aturCari] = useState('');
  const [kategori, aturKategori] = useState<string | null>(null);
  const [ajukan, aturAjukan] = useState(false);
  const kata = useDeferredValue(cari).trim().toLowerCase();
  const boleh = (s: { kunci: string; kategori?: string }) => (!dibuka || dibuka.has(s.kunci)) && jenisTampil(s);
  const kelompok = peta.kategori.filter((x) => kategoriTampil(x.kunci)).map((x) => ({ ...x, subkategori: x.subkategori.filter(boleh) })).filter((x) => x.subkategori.length);
  const k = kelompok.find((x) => x.kunci === kategori);
  const hasil = kata ? semuaSub.filter((s) => boleh(s) && [s.nama, ...s.kata_kunci].some((x) => x.toLowerCase().includes(kata))) : null;
  const daftar = hasil ?? k?.subkategori ?? null;
  if (isiSetelan('daftar_buka') === 'tidak') return <Keadaan gambar="toko" judul="Pendaftarannya lagi ditutup">Kami lagi beresin sesuatu. Coba lagi nanti, ya.</Keadaan>;
  if (dibuka?.size === 0) return <Keadaan gambar="toko" judul="Pendaftarannya belum dibuka">Lagi kami siapin. Coba lagi nanti, ya.</Keadaan>;
  return (
    <>
      <div className="mx-auto w-full max-w-2xl text-center">
        <h1 className="animate-naik text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.06] font-extrabold tracking-[-0.045em]">Usahamu yang mana?</h1>
        <div className="relative mt-6 animate-naik" style={urut(1)}>
          <SearchIcon className="absolute top-1/2 left-5 size-6 -translate-y-1/2 text-sekunder" aria-hidden />
          <input type="search" aria-label="Cari jenis usaha" value={cari} onChange={(e) => aturCari(e.target.value)} placeholder="Cari, misalnya: ayam geprek" className="min-h-[64px] w-full rounded-full border-2 border-tepi-isian bg-white pr-5 pl-14 text-lg placeholder:text-sekunder focus:border-hijau" />
        </div>
      </div>
      <p role="status" className="sr-only">{hasil && `${hasil.length} jenis usaha ketemu`}</p>
      {!daftar ? (
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {kelompok.map((x, n) => (
            <li key={x.kunci} className="animate-naik" style={urut(n / 2)}>
              <button type="button" onClick={() => aturKategori(x.kunci)} className={cn('group flex h-full min-h-44 w-full flex-col justify-between gap-3 rounded-[2rem] p-5 text-left transition-[scale] duration-200 ease-pegas active:scale-96', ALAS[(n + Math.floor(n / 4)) % 4])}>
                <Gambar nama={temaPola(x.kunci).gambar} kecil className="size-20 object-contain transition-transform duration-300 ease-pegas group-hover:-rotate-6 group-hover:scale-112" />
                <span><b className="block text-lg leading-tight">{x.nama}</b><span className="text-base text-[#38524a]">{x.subkategori.length} jenis</span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-auto mt-8 w-full max-w-2xl" key={kategori ?? 'cari'}>
          {!hasil && k && <div className="flex items-center justify-between gap-4 pb-3"><h2 className="text-2xl font-extrabold tracking-[-0.03em]">{k.nama}</h2><Button variant="secondary" size="sm" onClick={() => aturKategori(null)}>Ganti kelompok</Button></div>}
          <ul className="grid gap-2">
            {daftar.slice(0, 30).map((s, n) => (
              <li key={s.kunci} className="animate-samping" style={urut(n)}>
                <button type="button" onClick={() => onPilih(s.kunci)} className="flex min-h-16 w-full items-center justify-between gap-4 rounded-3xl bg-abu px-5 py-3 text-left transition-[scale,background-color] duration-200 ease-pegas hover:bg-mint active:scale-98">
                  <span className="grid"><b>{s.nama}</b><span className="text-base text-sekunder">{s.kata_kunci.slice(0, 3).join(', ')}</span></span><ChevronRightIcon className="size-5 shrink-0" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {!daftar.length && <p className="py-6 text-center text-lg">Belum ketemu. Coba kata lain, ya.</p>}
        </div>
      )}
      {isiSetelan('ajukan_jenis') !== 'tidak' && <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-center">
        <p className="text-lg">Nggak ada yang cocok?</p><Button variant="secondary" onClick={() => aturAjukan(true)}>Ajukan usahamu</Button>
      </div>}
      <Panel buka={ajukan} onBuka={aturAjukan} tengah judul="Ajukan jenis usaha" ket="Tim kami bakal cek. Sambil nunggu, kamu udah bisa pakai menu yang paling mirip."><Ajukan awal={cari} onKirim={onAjukan} /></Panel>
    </>
  );
}

function Ajukan({ awal, onKirim }: { awal: string; onKirim: (p: Pengajuan) => void }) {
  const [salah, aturSalah] = useState<Record<string, string>>({});
  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const isi = { nama_usulan: String(d.get('nama')).trim(), cerita: String(d.get('cerita')).trim(), pola_sementara: String(d.get('pola')) };
    const s: Record<string, string> = {};
    if (!isi.nama_usulan) s.nama = 'Tulis dulu jenis usahanya.';
    if (isi.cerita.length < 10) s.cerita = 'Ceritain dikit lagi, biar kami paham.';
    if (!isi.pola_sementara) s.pola = 'Pilih yang paling mirip dulu.';
    aturSalah(s);
    if (!Object.keys(s).length) onKirim(isi);
  }
  return (
    <form onSubmit={kirim} noValidate className="grid gap-5">
      <Isian label="Jenis usahanya" name="nama" maxLength={80} defaultValue={awal} placeholder="Misalnya: penyewaan kostum" salah={salah.nama} />
      <IsianPanjang label="Kerjanya gimana?" name="cerita" maxLength={500} placeholder="Dari pelanggan datang sampai bayar" salah={salah.cerita} />
      <IsianPilih label="Paling mirip sama" name="pola" defaultValue="" salah={salah.pola}><option value="" disabled>Pilih satu</option>{peta.pola.map((p) => <option key={p.kunci} value={p.kunci}>{p.nama}</option>)}</IsianPilih>
      <Button type="submit" size="lg">Ajukan dan lanjut</Button>
    </form>
  );
}
