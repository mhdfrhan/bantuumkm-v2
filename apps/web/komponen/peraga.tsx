'use client';
import { useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { ArrowLeftRightIcon, CalendarClockIcon, BanknoteIcon, BoxesIcon, ChartNoAxesColumnIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, ContactIcon, HouseIcon, MenuIcon, ReceiptTextIcon, ScanLineIcon, SearchIcon, ShoppingBasketIcon, TagIcon, UsersIcon, WalletIcon, type LucideIcon } from 'lucide-react';
import { Gambar, Logo, type NamaGambar } from '@bantu/ui/components/gambar';
import { cn } from '@bantu/ui/lib/utils';
import { Angka, rupiah, useDiam } from '@bantu/ui/gerak';

/*
  Peraga di halaman depan. Susunan, warna, dan tulisannya mengikuti beranda dan layar jual yang asli
  (apps/mobile/src/halaman/beranda.tsx, kasir.tsx, stok.tsx, absensi.tsx, laporan.tsx, dan apps/dashboard/halaman/beranda.tsx). Kalau layar aslinya berubah, ini ikut diubah.
*/
const AWAL = { uang: 1_074_000, nota: 11 };
const BELANJA = 18_000;
type Layar = 'beranda' | 'jual' | 'stok' | 'absensi' | 'laporan';
type Babak = { kunci: string; layar: Layar; lama: number; /** Yang disentuh sebelum pindah ke babak berikutnya. */ jari: [x: number, y: number]; menu?: 'stok' | 'absensi' | 'laporan' };
const LAINNYA: [number, number] = [86, 191];
/** Satu hari di toko: jualan, uangnya masuk, stoknya berkurang, karyawan absen, terus lihat untungnya. */
const LAKON: Babak[] = [
  { kunci: 'beranda', layar: 'beranda', lama: 2800, jari: [32, 191] },
  { kunci: 'jual', layar: 'jual', lama: 1700, jari: [27, 92] }, { kunci: 'beras', layar: 'jual', lama: 1300, jari: [73, 146] }, { kunci: 'kopi', layar: 'jual', lama: 1500, jari: [62, 172] }, { kunci: 'bayar', layar: 'jual', lama: 700, jari: [62, 172] },
  { kunci: 'masuk', layar: 'beranda', lama: 3200, jari: LAINNYA },
  { kunci: 'menu-stok', layar: 'beranda', lama: 1500, jari: [73, 90], menu: 'stok' }, { kunci: 'stok', layar: 'stok', lama: 1100, jari: LAINNYA }, { kunci: 'potong', layar: 'stok', lama: 3000, jari: LAINNYA },
  { kunci: 'menu-absensi', layar: 'stok', lama: 1500, jari: [73, 160], menu: 'absensi' }, { kunci: 'absensi', layar: 'absensi', lama: 1300, jari: LAINNYA }, { kunci: 'hadir', layar: 'absensi', lama: 2800, jari: LAINNYA },
  { kunci: 'menu-laporan', layar: 'absensi', lama: 1500, jari: [73, 125], menu: 'laporan' }, { kunci: 'laporan', layar: 'laporan', lama: 4600, jari: [14, 191] },
];
const ke = (kunci: string) => LAKON.findIndex((b) => b.kunci === kunci);
export type Adegan = { babak: Babak; uang: number; nota: number; /** Banyaknya nota yang stoknya udah kepotong di layar. */ keluar: number };

/** Ceritanya cuma jalan waktu gambarnya kelihatan. */
export function useLakon(ref: RefObject<Element | null>): Adegan {
  const diam = useDiam();
  const [langkah, maju] = useState(0);
  const [tampak, aturTampak] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([x]) => aturTampak(!!x?.isIntersecting), { threshold: 0.15 });
    o.observe(ref.current!);
    return () => o.disconnect();
  }, [ref]);
  const nomor = langkah % LAKON.length;
  const babak = LAKON[nomor]!;
  useEffect(() => {
    if (diam || !tampak) return;
    const t = setTimeout(() => maju((n) => n + 1), babak.lama);
    return () => clearTimeout(t);
  }, [diam, tampak, babak]);
  const putaran = Math.floor(langkah / LAKON.length);
  const lunas = putaran + Number(nomor >= ke('masuk'));
  return { babak, keluar: putaran + Number(nomor >= ke('potong')), uang: AWAL.uang + lunas * BELANJA, nota: AWAL.nota + lunas };
}

const TAB: [LucideIcon, string][] = [[HouseIcon, 'Beranda'], [BanknoteIcon, 'Jual'], [ReceiptTextIcon, 'Riwayat'], [WalletIcon, 'Kas'], [MenuIcon, 'Lainnya']];
const CEPAT: [NamaGambar, string][] = [['koin', 'Mulai jualan'], ['toko', 'Hitung uang laci'], ['dus', 'Cek stok'], ['koin', 'Catat uang keluar']];
const BARANG: { nama: string; harga: string; per: string; sisa: string; gambar?: NamaGambar; lakon?: 'beras' | 'kopi' }[] = [
  { nama: 'Beras', harga: 'Rp16.000', per: 'kg', sisa: '86,5 kg', gambar: 'beras', lakon: 'beras' }, { nama: 'Telur ayam', harga: 'Rp29.000', per: 'kg', sisa: '12,25 kg' },
  { nama: 'Mi goreng', harga: 'Rp3.500', per: 'bungkus', sisa: '153 bungkus', gambar: 'mi' }, { nama: 'Kopi sachet', harga: 'Rp2.000', per: 'sachet', sisa: '96 sachet', gambar: 'kopi', lakon: 'kopi' },
];
const JAM = [['00', 8], ['03', 44], ['06', 100], ['09', 62], ['12', 38], ['15', 26]] as const;
const batang = (nota: number) => JAM.map(([j, n], i) => [j, i === JAM.length - 1 ? Math.min(96, n + (nota - AWAL.nota) * 9) : n] as const);

function Grafik({ nota }: { nota: number }) {
  return <div className="pg__grafik">{batang(nota).map(([j, n], i) => <span key={j}><i style={{ height: `${n}%`, '--i': i } as CSSProperties} data-tinggi={n === 100 || undefined} />{j}</span>)}</div>;
}

const koma = (n: number) => (Math.round(n * 100) / 100).toLocaleString('id-ID');
const MENU: [LucideIcon, string, Babak['menu']?][] = [[TagIcon, 'Barang dan layanan'], [BoxesIcon, 'Stok barang', 'stok'], [ShoppingBasketIcon, 'Belanja dan supplier'], [ChartNoAxesColumnIcon, 'Laporan', 'laporan'], [UsersIcon, 'Karyawan dan akses'], [CalendarClockIcon, 'Absensi', 'absensi']];
/** Aplikasi di HP. */
export function PeragaHp({ adegan }: { adegan: Adegan }) {
  const { babak: { kunci, layar, lama, jari, menu }, uang, nota, keluar } = adegan;
  const diam = useDiam();
  const isi = kunci === 'beras' ? 1 : kunci === 'kopi' || kunci === 'bayar' ? 2 : 0;
  const aktif = (l: Layar) => layar === l || undefined;
  /* Dibatasi, supaya stoknya nggak pernah minus walau halamannya dibuka lama. */
  const habis = Math.min(keluar, 40);
  const sisa = { beras: `${koma(86.5 - habis)} kg`, kopi: `${96 - habis} sachet` };
  const hadir = kunci === 'hadir' || kunci === 'menu-laporan';
  const stok = [
    { nama: 'Telur ayam', batas: '15 kg', sisa: '12,25 kg', bagian: 20, tipis: true }, { nama: 'Sabun cuci', batas: '12 bungkus', sisa: '8 bungkus', bagian: 17, gambar: 'cuci' as const, tipis: true }, { nama: 'Gas 3 kg', batas: '6 tabung', sisa: '5 tabung', bagian: 21, tipis: true },
    { nama: 'Beras', batas: '20 kg', sisa: sisa.beras, bagian: 72 - habis, gambar: 'beras' as const, turun: true },
    { nama: 'Kopi sachet', batas: '24 sachet', sisa: sisa.kopi, bagian: 64 - habis, gambar: 'kopi' as const, turun: true },
  ];
  const laporan = [['Hasil jualan', 20_801_500, 100], ['Modal barang yang terjual', 16_849_215, 81], ['Pengeluaran', 1_062_000, 5]] as const;
  return (
    <div className="pg pg--hp">
      <div className="pg__layar" data-aktif={aktif('beranda')}>
        <Atas judul="Toko Bu Sari" ket="Semua cabang" />
        <div className="pg__muka">
          <Gambar nama="toko" kecil segera />
          <b>Pagi, Sari</b><span>Uang masuk</span>
          <strong><Angka nilai={uang} lama={900} /></strong>
          <span>Kemarin seharian <b>Rp3.030.000</b></span>
          <Masa />
        </div>
        <div className="pg__cepat">{CEPAT.map(([g, t]) => <div key={t}><Gambar nama={g} kecil segera /><b>{t}</b></div>)}</div>
        <div className="pg__kartu"><b>Paling rame jam berapa?</b><Grafik nota={nota} /></div>
      </div>
      <div className="pg__layar" data-aktif={aktif('jual')}>
        <Atas judul="Jual" ket="Pasar" />
        <div className="pg__cari"><SearchIcon />Cari barang<i><ScanLineIcon /></i></div>
        <div className="pg__keping"><b>Semua</b><b>Sembako</b><b>Makanan</b><b>Minuman</b></div>
        <div className="pg__barang">
          {BARANG.map((b) => {
            const ada = isi === 2 ? !!b.lakon : isi === 1 && b.lakon === 'beras';
            return <div key={b.nama} data-ada={ada || undefined}>{b.gambar ? <Gambar nama={b.gambar} kecil segera /> : <em>{b.nama.slice(0, 2)}</em>}<b>{b.nama}</b><span>{b.harga} <small>/ {b.per}</small></span><small>Sisa {b.lakon ? sisa[b.lakon] : b.sisa}</small><u>1</u></div>;
          })}
        </div>
      </div>
      <div className="pg__layar" data-aktif={aktif('stok')}>
        <Atas judul="Stok barang" ket="Pasar" />
        <div className="pg__cari"><SearchIcon />Cari barang</div>
        <div className="pg__keping"><b>Semua</b><b>Mau habis (3)</b></div>
        <div className="pg__kartu pg__baris">{stok.map((b) => <div key={b.nama} data-tipis={b.tipis} data-turun={(b.turun && kunci === 'potong') || undefined}><em>{b.gambar ? <Gambar nama={b.gambar} kecil segera /> : b.nama.slice(0, 2)}</em><p><b>{b.nama}</b><small>Ingatkan di {b.batas}</small></p><p><b>{b.sisa}</b>{b.tipis && <i>Mau habis</i>}</p><s><i style={{ transform: `scaleX(${b.bagian / 100})` }} /></s></div>)}</div>
      </div>
      <div className="pg__layar" data-aktif={aktif('absensi')}>
        <Atas judul="Absensi" ket="Semua cabang" />
        <div className="pg__masa"><b>Harian</b><b>Izin</b><b>Rekap</b></div>
        <div className="pg__hitung">{([['Masuk', hadir ? 3 : 2], ['Telat', 0], ['Izin atau sakit', 0], ['Belum absen', hadir ? 1 : 2]] as const).map(([t, n]) => <p key={t}><strong key={n}>{n}</strong>{t}</p>)}</div>
        <div className="pg__kartu pg__baris">{([['Rina', '07.52', true], ['Dodi', '07.58', true], ['Ayu', '08.01', hadir], ['Bayu', '', false]] as const).map(([n, jam, ada]) => <div key={n}><em>{n.slice(0, 1)}</em><p><b>{n}</b><small>{ada ? jam : 'Jadwalnya 08.00'}</small></p><p><i key={String(ada)} data-ada={ada || undefined}>{ada ? 'Lagi kerja' : 'Belum absen'}</i></p></div>)}</div>
      </div>
      <div className="pg__layar" data-aktif={aktif('laporan')}>
        <Atas judul="Laporan" ket="Semua cabang" />
        <div className="pg__masa pg__masa--tengah"><b>Hari ini</b><b>7 hari</b><b>30 hari</b></div>
        <div className="pg__kartu pg__laporan"><span>Sisa buat kamu</span><strong><Angka nilai={layar === 'laporan' || diam ? 2_890_285 : 0} lama={1400} /></strong>{laporan.map(([t, n, p]) => <p key={t}>{t}<b>{rupiah(n)}</b><s><i style={{ transform: `scaleX(${layar === 'laporan' ? p / 100 : 0})` }} /></s></p>)}</div>
      </div>
      <div className="pg__bayar" data-ada={isi > 0 || undefined} data-tekan={kunci === 'bayar' || undefined}><span><b>Lihat keranjang</b><small>{Math.max(1, isi)} jenis barang</small></span><strong>{rupiah(isi === 2 ? BELANJA : 16_000)}</strong><ChevronRightIcon /></div>
      <div className="pg__kabar" data-ada={kunci === 'masuk' || undefined}><i><CheckIcon strokeWidth={3} /></i>{rupiah(BELANJA)} masuk</div>
      <div className="pg__tab">{TAB.map(([I, t]) => <span key={t}><I />{t}</span>)}</div>
      <div className="pg__laci" data-ada={menu ? true : undefined}><i /><b>Semua menu</b><div>{MENU.map(([I, t, m]) => <span key={t} data-pilih={(m && m === menu) || undefined}><I /><b>{t}</b></span>)}</div></div>
      {!diam && <div className="pg__jari" style={{ '--x': jari[0], '--y': jari[1] } as CSSProperties}><i key={kunci} style={{ animationDelay: `${lama - 420}ms` }} /></div>}
    </div>
  );
}
const Atas = ({ judul, ket }: { judul: string; ket: string }) => <div className="pg__atas"><div><b>{judul}</b><span>Sari di <b>{ket}</b><ChevronDownIcon /></span></div><i>S</i></div>;
const Masa = () => <div className="pg__masa"><b>Hari ini</b><b>7 hari</b><b>30 hari</b></div>;

const SAMPING: [LucideIcon, string][] = [[HouseIcon, 'Beranda'], [BanknoteIcon, 'Jual'], [ReceiptTextIcon, 'Riwayat'], [WalletIcon, 'Kas'], [ArrowLeftRightIcon, 'Pengeluaran'], [ContactIcon, 'Pelanggan'], [ChartNoAxesColumnIcon, 'Laporan'], [UsersIcon, 'Karyawan dan akses']];
/** Dashboard di laptop. Angkanya sama dengan yang di HP, dan ikut naik bareng. */
export function PeragaDashboard({ adegan: { uang, nota } }: { adegan: Adegan }) {
  const angka: [string, ReactNode][] = [['Transaksi hari ini', <Angka key="n" nilai={nota} format={String} lama={500} />], ['Barang mau habis', 6], ['Pelanggan belum bayar', 'Rp297.500']];
  return (
    <div className="pg pg--dash">
      <aside><Logo />{SAMPING.map(([I, t], n) => <span key={t} data-aktif={n === 0 || undefined}><I />{t}</span>)}</aside>
      <div>
        <div className="pg__atas"><div><b>Toko Bu Sari</b></div><i>S</i></div>
        <div className="pg__keping"><b>Semua cabang</b><b>Pasar</b><b>Kampus</b></div>
        <div className="pg__dua">
          <div className="pg__muka"><b>Pagi, Sari</b><span>Uang masuk</span><strong><Angka nilai={uang} lama={900} /></strong><span>Kemarin seharian <b>Rp3.030.000</b></span><Masa /><Gambar nama="toko" kecil segera /></div>
          <div className="pg__cepat">{CEPAT.map(([g, t]) => <div key={t}><Gambar nama={g} kecil segera /><b>{t}</b></div>)}</div>
          <div className="pg__kartu"><b>Paling rame jam berapa?</b><Grafik nota={nota} /></div>
          <div className={cn('pg__kartu', 'pg__angka')}>{angka.map(([t, n]) => <p key={t}>{t}<b>{n}</b></p>)}</div>
        </div>
      </div>
    </div>
  );
}
