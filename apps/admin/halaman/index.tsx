'use client';
import { useEffect, type ComponentType } from 'react';
import dynamic from 'next/dynamic';
import { Memuat } from '@bantu/ui/components/keadaan';
import { siapkan } from '@bantu/ui/lib/ingatan';
import type { MenuAdmin } from '@bantu/data/tipe-admin';
import { TanpaIzin, useAdmin } from '@/komponen/ruang';

const loading = () => <Memuat />;
const SEMUA: (() => Promise<unknown>)[] = [];
function muat<P = object>(ambil: () => Promise<ComponentType<P> | { default: ComponentType<P> }>) { SEMUA.push(ambil); return dynamic<P>(ambil as never, { loading }); }
/** Semua layar diambil duluan waktu browser senggang, jadi pindah menu tinggal tampil. */
const siapkanLayar = () => siapkan(SEMUA);
const HALAMAN = {
  beranda: muat(() => import('./beranda').then((m) => m.Beranda)), usaha: muat(() => import('./usaha/daftar').then((m) => m.HalamanUsaha)), tiket: muat(() => import('./tiket').then((m) => m.HalamanTiket)),
  tagihan: muat(() => import('./tagihan').then((m) => m.HalamanTagihan)), jenis: muat(() => import('./jenis').then((m) => m.HalamanJenis)), paket: muat(() => import('./paket').then((m) => m.HalamanPaket)),
  tulisan: muat(() => import('./tulisan').then((m) => m.HalamanTulisan)), sistem: muat(() => import('./sistem').then((m) => m.HalamanSistem)), tim: muat(() => import('./tim').then((m) => m.HalamanTim)),
  perangkat: muat(() => import('./perangkat').then((m) => m.HalamanPerangkat)),
  artikel: muat(() => import('./artikel').then((m) => m.HalamanArtikel)), sampah: muat(() => import('./sampah').then((m) => m.HalamanSampah)),
  catatan: muat(() => import('./catatan').then((m) => m.HalamanCatatan)), kesehatan: muat(() => import('./kesehatan').then((m) => m.HalamanKesehatan)),
};
export function HalamanAdmin({ menu }: { menu: string }) {
  useEffect(siapkanLayar, []);
  const { boleh } = useAdmin();
  const Isi = HALAMAN[menu as keyof typeof HALAMAN];
  return menu === 'beranda' || menu === 'sampah' || boleh(menu as MenuAdmin) ? <Isi /> : <TanpaIzin />;
}
