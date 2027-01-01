'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckIcon, ChevronDownIcon, StoreIcon, LogOutIcon, MenuIcon, UserRoundIcon } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@bantu/ui/components/dropdown-menu';
import { Logo } from '@bantu/ui/components/gambar';
import { ingatkan } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { useIsoEfek } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { peta } from '@bantu/data/peta';
import { Akunku } from './akunku';
import { Ikon } from './ikon';
import { contoh, layanan, MODE_CONTOH } from './layanan';
import { AjakNotifikasi, AngkaMenu, Lonceng, useAngkaMenu } from './notifikasi';
import { keluarAkun, useMenuKini, useRuang, type MenuItem } from './ruang';
import { KabarBantuan } from './kabar-bantuan';
import { KabarLangganan } from './kabar-langganan';

const SEMUA_CABANG = new Set(['ringkasan', 'laporan', 'pelanggan', 'karyawan', 'cabang', 'fitur', 'pengaturan']);
const TANPA_CABANG = new Set(['pelanggan', 'karyawan', 'cabang', 'fitur', 'pengaturan', 'absensi', 'paket', 'tambahan', 'alat', 'bantuan', 'notifikasi']);

/** Alas hijau yang meluncur ke menu yang sedang dibuka. */
function usePenanda(kini: string, jumlah: number) {
  const ref = useRef<HTMLElement>(null);
  useIsoEfek(() => {
    const wadah = ref.current!;
    const taruh = () => {
      const a = wadah.querySelector<HTMLElement>('[aria-current="page"]');
      wadah.style.setProperty('--tampak', a ? '1' : '0');
      if (!a) return;
      wadah.style.setProperty('--x', `${a.offsetLeft}px`); wadah.style.setProperty('--y', `${a.offsetTop}px`);
      wadah.style.setProperty('--w', `${a.offsetWidth}px`); wadah.style.setProperty('--h', `${a.offsetHeight}px`);
    };
    taruh();
    const o = new ResizeObserver(taruh);
    o.observe(wadah);
    return () => o.disconnect();
  }, [kini, jumlah]);
  return ref;
}
const Penanda = () => <span aria-hidden className="pointer-events-none absolute top-0 left-0 h-(--h) w-(--w) translate-x-(--x) translate-y-(--y) rounded-2xl bg-hijau opacity-(--tampak) transition-[translate,width,height,opacity] duration-260 ease-lepas" />;

export function KerangkaRuang({ children }: { children: ReactNode }) {
  const { bisnis, menu, sisanya, urusan, sesi, cabangId, cabang, satuCabang, aturCabang } = useRuang();
  const dibuka = useMenuKini();
  const kini = dibuka?.modul ?? '';
  const idKini = dibuka?.kunci ?? '';
  const [lainnya, bukaLainnya] = useState(false);
  const [akunku, bukaAkunku] = useState(false);
  const label = dibuka?.label ?? '';
  const samping = usePenanda(idKini, menu.length + sisanya.length + urusan.length);
  const bawah = usePenanda(idKini, menu.length);
  const isi = useRef<HTMLElement>(null);
  const angka = useAngkaMenu();
  /* Tanpa internet, pindah halaman berakhir di halaman kosong milik browser dan isian yang lagi diketik ikut hilang. Jadi ditahan di sini. */
  useEffect(() => {
    const tahan = (e: MouseEvent) => {
      const a = navigator.onLine ? null : (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
      if (!a || a.target || a.origin !== location.origin || a.pathname + a.search === location.pathname + location.search) return;
      e.preventDefault(); e.stopPropagation(); ingatkan('Internetnya lagi putus. Tunggu nyambung dulu, baru pindah menu.');
    };
    document.addEventListener('click', tahan, true);
    return () => document.removeEventListener('click', tahan, true);
  }, []);
  const dalam = [...menu.slice(4), ...sisanya, ...urusan];
  const inti = sisanya.filter((m) => peta.modul_inti.includes(m.modul));
  const fitur = sisanya.filter((m) => !peta.modul_inti.includes(m.modul));
  const tautan = (m: MenuItem) => (
    <Link key={m.kunci} href={`/${m.kunci}`} aria-current={m.kunci === idKini ? 'page' : undefined} className={cn('relative flex min-h-12 items-center gap-3 rounded-2xl px-4 text-base font-bold transition-colors duration-200', m.kunci === idKini ? 'text-white' : 'hover:bg-abu')}>
      <Ikon modul={m.modul} className="size-[22px] shrink-0" /><span className="min-w-0 flex-1 leading-tight">{m.label}</span><AngkaMenu n={angka[m.kunci]} terang={m.kunci === idKini} />
    </Link>
  );
  const depan = menu.slice(0, 4);
  const pilihanCabang = SEMUA_CABANG.has(kini) ? [{ id: null, nama: 'Semua cabang' }, ...bisnis.cabang] : bisnis.cabang;
  const cabangKini = SEMUA_CABANG.has(kini) ? cabangId : cabang;
  return (
    <div className="mx-auto max-w-[1560px] lg:grid lg:grid-cols-[288px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)]">
      <a href="#isi" className="fixed top-3 left-3 z-70 -translate-y-24 rounded-full bg-teks px-5 py-3 font-bold text-white focus:translate-y-0">Langsung ke isi</a>
      <aside className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block">
        <div className="flex h-full flex-col rounded-[2rem] bg-white">
          <Link href="/ringkasan" className="mx-7 mt-7 mb-5 inline-flex min-h-11 items-center self-start"><Logo className="h-7 w-auto" /></Link>
          <nav ref={samping} aria-label="Menu utama" className="relative mr-1.5 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pr-1.5 pb-4 pl-3">
            <Penanda />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-1">{menu.map(tautan)}</div>
            {inti.length > 0 && <><p className="px-4 pt-6 pb-2 text-[0.9375rem] text-sekunder">Catatan dan pengaturan</p><div className="grid grid-cols-[minmax(0,1fr)] gap-1">{inti.map(tautan)}</div></>}
            {fitur.length > 0 && <><p className="px-4 pt-6 pb-2 text-[0.9375rem] text-sekunder">Fitur lain</p><div className="grid grid-cols-[minmax(0,1fr)] gap-1">{fitur.map(tautan)}</div></>}
            {urusan.length > 0 && <><p className="px-4 pt-6 pb-2 text-[0.9375rem] text-sekunder">Urusan sama BantuUMKM</p><div className="grid grid-cols-[minmax(0,1fr)] gap-1">{urusan.map(tautan)}</div></>}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 px-4 pb-36 sm:px-6 2xl:px-9 lg:pb-14">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-3 py-4 lg:py-7">
          <h1 key={label} className={cn('min-w-0 flex-1 basis-0 animate-samping text-[clamp(1.4rem,7.4vw,1.75rem)] sm:text-[clamp(1.75rem,3.4vw,2.5rem)] leading-tight font-extrabold tracking-[-0.045em]', contoh && 'max-sm:text-[clamp(1.25rem,5.8vw,1.75rem)]')}>{kini === 'ringkasan' ? bisnis.nama : label}</h1>
          {contoh && <LihatSebagai alat={contoh} />}
          <Lonceng />
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Akun" className="grid size-12 place-items-center rounded-full bg-hijau text-lg font-extrabold text-white transition-[scale] ease-pegas active:scale-92">{sesi.pengguna.nama.slice(0, 1).toUpperCase()}</DropdownMenuTrigger>
            <MenuAkun onAkunku={() => bukaAkunku(true)} />
          </DropdownMenu>
          {!satuCabang && !TANPA_CABANG.has(kini) && (
            <div role="group" aria-label="Cabang" className="-mx-4 flex w-screen gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:w-full sm:px-0">
              {pilihanCabang.map((c) => <button key={c.id ?? 'semua'} type="button" aria-pressed={c.id === cabangKini} onClick={() => aturCabang(c.id)} className="min-h-11 shrink-0 rounded-full bg-white px-5 font-bold transition-[background-color,color,scale] duration-200 ease-pegas active:scale-94 aria-pressed:bg-teks aria-pressed:text-white">{c.nama}</button>)}
            </div>
          )}
        </header>
        {MODE_CONTOH && <p className="mb-4 rounded-3xl bg-krem px-5 py-3.5 text-base"><b>Ini usaha contoh.</b> Isinya karangan, dan yang kamu ubah cuma tersimpan di perangkat ini.</p>}
        <main id="isi" ref={isi} tabIndex={-1} className="outline-none"><KabarBantuan />{kini !== 'paket' && <KabarLangganan />}{children}</main>
      </div>
      <nav ref={bawah} aria-label="Menu ponsel" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex rounded-[1.75rem] bg-white p-1.5 shadow-[0_6px_28px_rgb(16_38_29/0.16)] lg:hidden">
        <Penanda />
        {depan.map((m) => <Link key={m.kunci} href={`/${m.kunci}`} aria-current={m.kunci === idKini ? 'page' : undefined} className={cn('relative max-[380px]:text-xs grid min-h-[60px] min-w-min flex-auto place-content-center px-1 justify-items-center gap-0.5 rounded-2xl text-[0.8125rem] font-bold transition-colors duration-200', m.kunci === idKini && 'text-white')}><Ikon modul={m.modul} className="size-6" /><AngkaMenu n={angka[m.kunci]} terang={m.kunci === idKini} className="absolute top-1 left-[calc(50%+0.4rem)]" /><span className="min-w-[2.6rem] text-center leading-[1.05] wrap-normal">{m.label}</span></Link>)}
        <button type="button" onClick={() => bukaLainnya(true)} className="max-[380px]:text-xs relative grid min-h-[60px] min-w-min flex-auto place-content-center px-1 justify-items-center gap-0.5 rounded-2xl text-[0.8125rem] font-bold"><MenuIcon className="size-6" aria-hidden /><AngkaMenu n={dalam.reduce((a, m) => a + (angka[m.kunci] ?? 0), 0)} className="absolute top-1 left-[calc(50%+0.4rem)]" /><span className="wrap-normal">Lainnya</span></button>
      </nav>
      <AjakNotifikasi />
      <Panel buka={akunku} onBuka={bukaAkunku} judul="Akunku"><div><Akunku /></div></Panel>
      <Panel buka={lainnya} onBuka={bukaLainnya} judul="Semua menu">
        <div className="grid grid-cols-2 gap-2.5">{dalam.map((m, n) => <Link key={m.kunci} href={`/${m.kunci}`} onClick={() => bukaLainnya(false)} aria-label={angka[m.kunci] ? `${m.label}, ${angka[m.kunci]} belum diurus` : undefined} aria-current={m.kunci === idKini ? 'page' : undefined} style={urut(n)} className="grid min-h-24 animate-naik content-between gap-3 rounded-3xl bg-abu p-4 leading-tight font-bold transition-[scale] ease-pegas active:scale-96 aria-[current]:bg-mint"><span className="flex items-start justify-between gap-2"><Ikon modul={m.modul} className="size-6" /><AngkaMenu n={angka[m.kunci]} /></span>{m.label}</Link>)}</div>
      </Panel>
    </div>
  );
}

/** Cuma ada di data contoh. */
function LihatSebagai({ alat: contoh }: { alat: NonNullable<typeof import('./layanan').contoh> }) {
  const { sesi, peran, muatUlang } = useRuang();
  const router = useRouter();
  const ganti = async (p: typeof peran) => { contoh.gantiPeran(p); await muatUlang(); router.push('/ringkasan'); };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex min-h-12 items-center gap-2 rounded-full bg-krem px-4 font-bold transition-[scale] ease-pegas active:scale-95">
        <UserRoundIcon className="size-5" aria-hidden /><span className="sr-only">Lihat sebagai</span><span className="max-sm:sr-only">{sesi.penugasan[0]!.jabatan}</span><ChevronDownIcon className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(340px,calc(100vw-2rem))]">
        <DropdownMenuLabel className="px-3 py-2 text-base font-medium text-sekunder">Coba lihat dari sisi peran lain. Khusus usaha contoh.</DropdownMenuLabel>
        {contoh.daftarPeran().map((p) => <DropdownMenuItem key={p.id} onSelect={() => ganti(p.id)}><span className="grid flex-1 leading-snug">{p.nama}<span className="text-[0.9375rem] font-medium text-sekunder">{p.keterangan}</span></span>{p.id === peran && <CheckIcon strokeWidth={3} aria-label="Dipakai sekarang" />}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
function MenuAkun({ onAkunku }: { onAkunku: () => void }) {
  const { sesi, hak, urusan } = useRuang();
  const router = useRouter();
  return (
    <DropdownMenuContent align="end" className="w-64">
      <DropdownMenuLabel className="px-3 py-2"><b className="block text-lg">{sesi.pengguna.nama}</b><span className="text-base font-medium text-sekunder">{sesi.pengguna.nomor_wa}</span></DropdownMenuLabel>
      <DropdownMenuSeparator />
      {hak('pengaturan') ? <DropdownMenuItem onSelect={() => router.push('/pengaturan')}><Ikon modul="pengaturan" />Pengaturan</DropdownMenuItem> : <DropdownMenuItem onSelect={onAkunku}><UserRoundIcon aria-hidden />Akunku</DropdownMenuItem>}
      {urusan.filter((m) => m.modul === 'paket' || m.modul === 'bantuan').map((m) => <DropdownMenuItem key={m.kunci} onSelect={() => router.push(`/${m.kunci}`)}><Ikon modul={m.modul} />{m.label}</DropdownMenuItem>)}
      {contoh && <DropdownMenuItem onSelect={() => router.push('/masuk#contoh')}><StoreIcon aria-hidden />Coba usaha contoh lain</DropdownMenuItem>}
      {/* Dimuat dari nol, jadi nggak ada data usaha sebelumnya yang ikut kebawa. */}
      {sesi.usaha_lain?.map((u) => <DropdownMenuItem key={u.id} onSelect={async () => { await layanan.pilihUsaha(u.id); location.assign('/ringkasan'); }}><StoreIcon aria-hidden />Buka {u.nama}</DropdownMenuItem>)}
      <DropdownMenuItem onSelect={() => void keluarAkun(router)}><LogOutIcon aria-hidden />Keluar</DropdownMenuItem>
    </DropdownMenuContent>
  );
}
