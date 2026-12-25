'use client';
import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LockIcon, LogOutIcon, MenuIcon, SearchIcon } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@bantu/ui/components/dropdown-menu';
import { Cari } from '@bantu/ui/components/alat';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { MENU_ADMIN } from '@bantu/data/admin-izin';
import type { MenuAdmin } from '@bantu/data/tipe-admin';
import { Ikon } from './ikon';
import { layanan } from './layanan';
import { useAdmin, useAmbil } from './ruang';

type Menu = { kunci: string; nama: string };
const KELOMPOK: { nama: string; isi: MenuAdmin[] }[] = [
  { nama: 'Sehari-hari', isi: ['usaha', 'tiket', 'tagihan', 'perangkat'] },
  { nama: 'Atur sistem', isi: ['jenis', 'paket', 'tulisan', 'artikel', 'sistem'] },
  { nama: 'Tim dan keamanan', isi: ['tim', 'catatan', 'kesehatan'] },
];
const NAMA = Object.fromEntries(MENU_ADMIN.map((m) => [m.kunci, m.nama]));

export function KerangkaAdmin({ children }: { children: ReactNode }) {
  const { sesi, boleh } = useAdmin();
  const router = useRouter();
  const kini = usePathname().split('/')[1] ?? 'beranda';
  const [lainnya, bukaLainnya] = useState(false);
  const [cari, bukaCari] = useState(false);
  const beranda: Menu = { kunci: 'beranda', nama: 'Beranda' };
  const kelompok = KELOMPOK.map((k) => ({ nama: k.nama, isi: k.isi.filter((m) => boleh(m)).map((m) => ({ kunci: m as string, nama: NAMA[m]! })) })).filter((k) => k.isi.length);
  /* Sampah artikel ada di halaman Artikel, jadi yang cuma nulis nggak perlu menu ini. */
  if (MENU_ADMIN.some((m) => m.kunci !== 'artikel' && boleh(m.kunci))) kelompok.at(-1)!.isi.push({ kunci: 'sampah', nama: 'Sampah' });
  const semua: Menu[] = [beranda, ...kelompok.flatMap((k) => k.isi)];
  const keluar = async () => { await layanan.keluar(); router.replace('/masuk'); };
  const tautan = (m: Menu) => (
    <Link key={m.kunci} href={`/${m.kunci}`} aria-current={m.kunci === kini ? 'page' : undefined} className="flex min-h-11 items-center gap-3 rounded-2xl px-4 font-bold text-white transition-colors duration-200 hover:bg-white/10 focus-visible:outline-white aria-[current]:bg-terang aria-[current]:text-teks">
      <Ikon menu={m.kunci} className="size-[22px] shrink-0" /><span className="leading-tight">{m.nama}</span>
    </Link>
  );
  return (
    <div className="mx-auto max-w-[1560px] lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <a href="#isi" className="fixed top-3 left-3 z-70 -translate-y-24 rounded-full bg-teks px-5 py-3 font-bold text-white focus:translate-y-0">Langsung ke isi</a>
      <aside className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block">
        <div className="flex h-full flex-col rounded-[2rem] bg-hijau-gelap text-white">
          <Link href="/beranda" className="mx-7 mt-5 mb-3 grid self-start text-xl leading-tight font-extrabold tracking-[-0.03em] focus-visible:outline-white">BantuUMKM<span className="text-base font-bold tracking-normal text-terang">Admin</span></Link>
          <nav aria-label="Menu utama" ref={(n) => n?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })} className="mr-1.5 flex-1 overflow-y-auto overscroll-contain pr-1.5 pb-4 pl-3">
            {tautan(beranda)}
            {kelompok.map((k) => <div key={k.nama}><p className="px-4 pt-3.5 pb-1 text-[0.9375rem] text-white/75">{k.nama}</p><div className="grid">{k.isi.map(tautan)}</div></div>)}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 px-4 pb-36 sm:px-6 lg:pb-14 2xl:px-9">
        <header className="flex items-center gap-3 py-4 lg:py-6">
          <span className="grid flex-1 leading-tight font-extrabold tracking-[-0.03em] lg:hidden">BantuUMKM<span className="text-[0.9375rem] font-bold tracking-normal text-hijau">Admin</span></span>
          <button type="button" onClick={() => bukaCari(true)} className="flex min-h-12 items-center gap-3 rounded-full bg-white px-4 text-sekunder transition-[scale] ease-pegas active:scale-98 lg:flex-1 lg:justify-start"><SearchIcon className="size-5" aria-hidden /><span className="max-lg:sr-only">Cari usaha, menu, atau pengaturan</span></button>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex min-h-12 items-center gap-3 rounded-full bg-white py-1 pr-1 pl-1 font-bold transition-[scale] ease-pegas active:scale-95 sm:pl-5"><span className="hidden text-right leading-tight sm:grid">{sesi.anggota.nama}<span className="text-[0.9375rem] font-medium text-sekunder">{sesi.peran.nama}</span></span><span className="sr-only sm:hidden">Akun {sesi.anggota.nama}</span><span aria-hidden className="grid size-10 place-items-center rounded-full bg-hijau text-white">{sesi.anggota.nama.slice(0, 1)}</span></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="px-3 py-2"><b className="block text-lg">{sesi.anggota.nama}</b><span className="text-base font-medium text-sekunder">{sesi.anggota.email}</span></DropdownMenuLabel>
              <DropdownMenuLabel className="flex gap-2 px-3 pb-2 text-base font-medium text-sekunder"><LockIcon className="mt-1 size-4 shrink-0" aria-hidden />Terkunci sendiri setelah {sesi.kunci_menit} menit nggak dipakai</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={keluar}><LogOutIcon aria-hidden />Keluar</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main id="isi" tabIndex={-1} className="outline-none">{children}</main>
      </div>
      <nav aria-label="Menu ponsel" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex rounded-[1.75rem] bg-hijau-gelap p-1.5 text-white shadow-[0_6px_28px_rgb(16_38_29/0.24)] lg:hidden">
        {semua.slice(0, 4).map((m) => <Link key={m.kunci} href={`/${m.kunci}`} aria-current={m.kunci === kini ? 'page' : undefined} className="grid min-h-[60px] min-w-0 flex-1 place-content-center justify-items-center gap-0.5 rounded-2xl text-center text-[0.8125rem] leading-[1.05] font-bold transition-colors duration-200 aria-[current]:bg-terang aria-[current]:text-teks"><Ikon menu={m.kunci} className="size-6" />{m.nama}</Link>)}
        {semua.length > 4 && <button type="button" onClick={() => bukaLainnya(true)} className="grid min-h-[60px] min-w-0 flex-1 place-content-center justify-items-center gap-0.5 rounded-2xl text-[0.8125rem] font-bold"><MenuIcon className="size-6" aria-hidden />Lainnya</button>}
      </nav>
      <Panel buka={lainnya} onBuka={bukaLainnya} judul="Semua menu">
        <div className="grid grid-cols-2 gap-2.5">{semua.slice(4).map((m, n) => <Link key={m.kunci} href={`/${m.kunci}`} onClick={() => bukaLainnya(false)} aria-current={m.kunci === kini ? 'page' : undefined} style={urut(n)} className="grid min-h-24 animate-naik content-between gap-3 rounded-3xl bg-abu p-4 leading-tight font-bold transition-[scale] ease-pegas active:scale-96 aria-[current]:bg-mint"><Ikon menu={m.kunci} className="size-6" />{m.nama}</Link>)}</div>
      </Panel>
      <Panel buka={cari} onBuka={bukaCari} judul="Mau cari apa?">{cari && <CariSemua menu={semua} onPilih={() => bukaCari(false)} />}</Panel>
    </div>
  );
}

function CariSemua({ menu, onPilih }: { menu: Menu[]; onPilih: () => void }) {
  const { boleh } = useAdmin();
  const router = useRouter();
  const [teks, aturTeks] = useState('');
  const usaha = useAmbil('cari|usaha', () => layanan.daftarUsaha()).data;
  const setelan = useAmbil('cari|sistem', () => layanan.semua('sistem')).data;
  const semua = useMemo(() => [
    ...menu.map((m) => ({ id: `m${m.kunci}`, judul: m.nama, ket: 'Menu', ke: `/${m.kunci}`, kata: '' })),
    ...(boleh('usaha') ? usaha ?? [] : []).map((u) => ({ id: u.id, judul: u.profil.nama, ket: `${u.profil.pemilik}, ${u.nama_jenis}`, ke: `/usaha/${u.id}`, kata: u.profil.nomor_wa })),
    ...(setelan ?? []).map((s) => ({ id: s.id, judul: s.nama, ket: `Pengaturan, ${s.kelompok}`, ke: `/sistem?cari=${encodeURIComponent(s.nama)}`, kata: s.keterangan })),
  ], [menu, usaha, setelan, boleh]);
  const t = teks.trim().toLowerCase();
  const hasil = (t ? semua.filter((x) => `${x.judul} ${x.ket} ${x.kata}`.toLowerCase().includes(t)) : semua).slice(0, 12);
  return (
    <>
      <Cari nilai={teks} onUbah={aturTeks} teks="Nama usaha, nomor WA, atau menu" className="[&_input]:bg-abu" />
      {hasil.length ? <Daftar className={cn('p-0 sm:p-0')}>{hasil.map((x, n) => <Baris key={x.id} n={n} judul={x.judul} ket={x.ket} onTekan={() => { onPilih(); router.push(x.ke); }} />)}</Daftar> : <p className="rounded-3xl bg-abu p-5 text-sekunder">Nggak ada yang cocok sama “{teks}”.</p>}
    </>
  );
}
