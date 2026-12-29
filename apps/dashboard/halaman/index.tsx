'use client';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { Memuat } from '@bantu/ui/components/keadaan';
import { siapkan } from '@bantu/ui/lib/ingatan';
import { alurBawa } from '@bantu/data/alur';
import { alurModul } from '@bantu/data/peta';
import { contoh } from '@/komponen/layanan';
import { TanpaIzin, useMenuKini, useRuang } from '@/komponen/ruang';
import { LayarSampah, TombolSampah } from '@/komponen/sampah';
import { Papan } from './papan';
import { bisaBuka } from '@bantu/data/meja';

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
  cabang: muat(() => import('./cabang')), fitur: muat(() => import('./fitur')), pengaturan: muat(() => import('./pengaturan')), absensi: muat(() => import('./absensi')), komisi: muat(() => import('./komisi')), toko_online: muat(() => import('./toko-online')),
};
const DenganBawaan = muat<{ children: ReactNode }>(() => import('@/komponen/bawaan').then((m) => m.DenganBawaan));
const Notifikasi = muat(() => import('./notifikasi'));
const URUSAN: Record<string, ComponentType> = { paket: muat(() => import('./paket')), tambahan: muat(() => import('./tambahan')), alat: muat(() => import('./alat')), bantuan: muat(() => import('./bantuan')) };
/** Satu layar untuk tiap cara kerja, mengikuti docs/blueprint-v2/usaha/. */
const KERJA: Record<string, ComponentType<{ bagian: string | null }>> = {
  dapur: muat(() => import('./kerja/dapur').then((m) => m.Dapur)), pekerjaan: muat(() => import('./kerja/pengerjaan').then((m) => m.Pengerjaan)),
  jadwal: muat(() => import('./kerja/jadwal').then((m) => m.Jadwal)), servis: muat(() => import('./kerja/servis').then((m) => m.Servis)),
  sewa: muat(() => import('./kerja/sewa').then((m) => m.Sewa)), produksi: muat(() => import('./kerja/produksi').then((m) => m.Produksi)),
  proyek: muat(() => import('./kerja/proyek').then((m) => m.Proyek)), 'wholesale|pesanan': muat(() => import('./kerja/grosir').then((m) => m.Grosir)), 'digital|pesanan': muat(() => import('./kerja/digital').then((m) => m.Digital)),
};
/** Pesanan yang dihapus nunggu di Sampah. Tombolnya di bawah papan supaya nggak ganggu yang lagi kerja. */
function DenganSampah({ modul, children }: { modul: string; children: ReactNode }) {
  const { boleh, hak } = useRuang();
  const [sampah, bukaSampah] = useState(false);
  if (!boleh(modul) || hak(modul) === 'sendiri') return children;
  if (sampah) return <LayarSampah balik="Balik ke papan" onTutup={() => bukaSampah(false)} jenis={modul === 'jadwal' ? ['kerjaan', 'kelas'] : ['kerjaan']} kosong="Pesanan yang dihapus nunggu di sini, jadi masih bisa dibalikin." />;
  return <>{children}<div className="flex justify-end pt-8"><TombolSampah onBuka={() => bukaSampah(true)} /></div></>;
}
export function HalamanModul({ modul }: { modul: string }) {
  useEffect(siapkanLayar, []);
  const { hak, bisnis, cabang, urusan } = useRuang();
  const kini = useMenuKini();
  if (modul === 'notifikasi') return contoh ? <Notifikasi /> : <TanpaIzin />;
  const U = URUSAN[modul];
  if (U) return urusan.length ? <U /> : <TanpaIzin />;
  if (!bisaBuka(bisnis.pola, modul, hak)) return <TanpaIzin />;
  if (alurModul(bisnis.pola, modul)) {
    /* Pesanan artinya beda buat grosir dan konter. Yang belum punya layar sendiri memakai papan tahap. */
    const K = KERJA[`${bisnis.pola}|${modul}`] ?? KERJA[modul];
    const kunci = `${cabang}|${kini?.kunci}`;
    const papan = K ? <K bagian={kini?.bagian ?? null} /> : <Papan modul={modul} tahapSaja={kini?.tahap} />;
    const bawa = modul === 'pesanan' && !kini?.bagian && !kini?.tahap && alurBawa(bisnis, cabang);
    return <DenganSampah key={kunci} modul={modul}>{bawa ? <DenganBawaan>{papan}</DenganBawaan> : papan}</DenganSampah>;
  }
  const H = HALAMAN[modul];
  return H ? <H /> : <TanpaIzin />;
}
