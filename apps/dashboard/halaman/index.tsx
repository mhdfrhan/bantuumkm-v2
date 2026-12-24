'use client';
import { useEffect, type ComponentType } from 'react';
import dynamic from 'next/dynamic';
import { Memuat } from '@bantu/ui/components/keadaan';
import { siapkan } from '@bantu/ui/lib/ingatan';
import { alurModul } from '@bantu/data/peta';
import { TanpaIzin, useMenuKini, useRuang } from '@/komponen/ruang';
import { Papan } from './papan';

const loading = () => <Memuat />;
const SEMUA: (() => Promise<unknown>)[] = [];
function muat<P = object>(ambil: () => Promise<ComponentType<P> | { default: ComponentType<P> }>) { SEMUA.push(ambil); return dynamic<P>(ambil as never, { loading }); }
/** Semua layar diambil duluan waktu browser senggang, jadi pindah menu tinggal tampil. */
const siapkanLayar = () => siapkan(SEMUA);
const HALAMAN: Record<string, ComponentType> = {
  ringkasan: muat(() => import('./beranda')), kasir: muat(() => import('./kasir')),
  katalog: muat(() => import('./katalog')), stok: muat(() => import('./stok')), pembelian: muat(() => import('./pembelian')),
  transaksi: muat(() => import('./transaksi')), kas: muat(() => import('./kas')), pengeluaran: muat(() => import('./pengeluaran')),
  pelanggan: muat(() => import('./pelanggan')), laporan: muat(() => import('./laporan')), karyawan: muat(() => import('./karyawan')),
  cabang: muat(() => import('./cabang')), fitur: muat(() => import('./fitur')), pengaturan: muat(() => import('./pengaturan')), absensi: muat(() => import('./absensi')),
};
const URUSAN: Record<string, ComponentType> = { paket: muat(() => import('./paket')), tambahan: muat(() => import('./tambahan')), alat: muat(() => import('./alat')), bantuan: muat(() => import('./bantuan')) };
/** Satu layar untuk tiap cara kerja, mengikuti docs/blueprint-v2/usaha/. */
const KERJA: Record<string, ComponentType<{ bagian: string | null }>> = {
  dapur: muat(() => import('./kerja/dapur').then((m) => m.Dapur)), pekerjaan: muat(() => import('./kerja/pengerjaan').then((m) => m.Pengerjaan)),
  jadwal: muat(() => import('./kerja/jadwal').then((m) => m.Jadwal)), servis: muat(() => import('./kerja/servis').then((m) => m.Servis)),
  sewa: muat(() => import('./kerja/sewa').then((m) => m.Sewa)), produksi: muat(() => import('./kerja/produksi').then((m) => m.Produksi)),
  proyek: muat(() => import('./kerja/proyek').then((m) => m.Proyek)), 'wholesale|pesanan': muat(() => import('./kerja/grosir').then((m) => m.Grosir)), 'digital|pesanan': muat(() => import('./kerja/digital').then((m) => m.Digital)),
};
export function HalamanModul({ modul }: { modul: string }) {
  useEffect(siapkanLayar, []);
  const { hak, bisnis, cabang, urusan } = useRuang();
  const kini = useMenuKini();
  const U = URUSAN[modul];
  if (U) return urusan.length ? <U /> : <TanpaIzin />;
  if (!hak(modul)) return <TanpaIzin />;
  if (alurModul(bisnis.pola, modul)) {
    /* Pesanan artinya beda buat grosir dan konter. Yang belum punya layar sendiri memakai papan tahap. */
    const K = KERJA[`${bisnis.pola}|${modul}`] ?? KERJA[modul];
    const kunci = `${cabang}|${kini?.kunci}`;
    return K ? <K key={kunci} bagian={kini?.bagian ?? null} /> : <Papan key={kunci} modul={modul} tahapSaja={kini?.tahap} />;
  }
  const H = HALAMAN[modul];
  return H ? <H /> : <TanpaIzin />;
}
