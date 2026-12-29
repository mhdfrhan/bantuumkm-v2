import type { ComponentType, ReactNode } from 'react';
import { alurModul } from '@bantu/data/peta';
import { Halaman, KakiHalaman } from '@/komponen/kerangka';
import { useSampah } from '@/komponen/sampah';
import { TanpaIzin, useMenuKini, useRuang } from '@/komponen/ruang';
import { Keadaan } from '@/ui/daftar';

import Absensi from './absensi';
import Komisi from './komisi';
import Alat from './alat';
import Bantuan from './bantuan';
import Notifikasi from './notifikasi';
import Beranda from './beranda';
import Cabang from './cabang';
import Fitur from './fitur';
import Karyawan from './karyawan';
import Kas from './kas';
import Kasir from './kasir';
import Katalog from './katalog';
import Laporan from './laporan';
import Paket from './paket';
import Pelanggan from './pelanggan';
import Pembelian from './pembelian';
import Pengeluaran from './pengeluaran';
import Pengaturan from './pengaturan';
import Perangkat from './perangkat';
import Stok from './stok';
import Tambahan from './tambahan';
import TokoOnline from './toko-online';
import Transaksi from './transaksi';
import { Papan } from './papan';
import { Dapur } from './kerja/dapur';
import { Digital } from './kerja/digital';
import { Grosir } from './kerja/grosir';
import { Jadwal } from './kerja/jadwal';
import { Pengerjaan } from './kerja/pengerjaan';
import { Produksi } from './kerja/produksi';
import { Proyek } from './kerja/proyek';
import { Servis } from './kerja/servis';
import { Sewa } from './kerja/sewa';
import { alurBawa } from '@bantu/data/alur';
import { bisaBuka } from '@bantu/data/meja';
import { DenganBawaan } from '@/komponen/bawaan';

const HALAMAN: Record<string, ComponentType> = { ringkasan: Beranda, kasir: Kasir, transaksi: Transaksi, kas: Kas, stok: Stok, pembelian: Pembelian, katalog: Katalog, pelanggan: Pelanggan, pengeluaran: Pengeluaran, laporan: Laporan, karyawan: Karyawan, cabang: Cabang, fitur: Fitur, pengaturan: Pengaturan, perangkat: Perangkat, komisi: Komisi, absensi: Absensi, toko_online: TokoOnline };
/* Cuma buat pemilik, dan nggak ikut izin menu. */
const URUSAN: Record<string, ComponentType> = { paket: Paket, tambahan: Tambahan, alat: Alat, bantuan: Bantuan };
/* Tiap pola kerja punya layarnya sendiri. Modul `pesanan` dipakai dua pola dengan cara kerja yang beda. */
const KERJA: Record<string, ComponentType<{ bagian: string | null }>> = { dapur: Dapur, pekerjaan: Pengerjaan, jadwal: Jadwal, servis: Servis, sewa: Sewa, produksi: Produksi, proyek: Proyek, 'wholesale|pesanan': Grosir, 'digital|pesanan': Digital };
/** Pesanan yang dihapus nunggu di Sampah. Tombolnya di bawah papan supaya nggak ganggu yang lagi kerja. */
function DenganSampah({ modul, children }: { modul: string; children: ReactNode }) {
  const { boleh, hak } = useRuang();
  const sampah = useSampah('Balik ke papan', { jenis: modul === 'jadwal' ? ['kerjaan', 'kelas'] : ['kerjaan'], kosong: 'Pesanan yang dihapus nunggu di sini, jadi masih bisa dibalikin.' }, boleh(modul) && hak(modul) !== 'sendiri');
  return sampah.layar ?? <KakiHalaman value={sampah.tombol}>{children}</KakiHalaman>;
}
export function HalamanModul({ modul }: { modul: string }) {
  const { hak, bisnis, cabang, urusan } = useRuang();
  const kini = useMenuKini();
  if (modul === 'notifikasi') return <Notifikasi key={bisnis.id} />;
  const U = URUSAN[modul];
  if (U) return urusan.length ? <U key={bisnis.id} /> : <Halaman><TanpaIzin /></Halaman>;
  if (modul !== 'perangkat' && !bisaBuka(bisnis.pola, modul, hak)) return <Halaman><TanpaIzin /></Halaman>;
  const kunci = `${bisnis.id}|${cabang}`;
  const H = HALAMAN[modul];
  if (H) return <H key={kunci} />;
  if (alurModul(bisnis.pola, modul)) {
    const K = KERJA[`${bisnis.pola}|${modul}`] ?? KERJA[modul];
    const layar = `${kunci}|${kini?.kunci}`;
    const papan = K ? <K bagian={kini?.bagian ?? null} /> : <Papan modul={modul} tahapSaja={kini?.tahap} />;
    const bawa = modul === 'pesanan' && !kini?.bagian && !kini?.tahap && alurBawa(bisnis, cabang);
    return <DenganSampah key={layar} modul={modul}>{bawa ? <DenganBawaan>{papan}</DenganBawaan> : papan}</DenganSampah>;
  }
  return <Halaman><Keadaan gambar="dus" judul="Belum ada di aplikasi">Sementara buka lewat web dulu, ya.</Keadaan></Halaman>;
}
