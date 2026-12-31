'use client';
import { useSyncExternalStore, type ComponentProps } from 'react';

const diam = () => () => {};
/** Tombol kirim baru bisa ditekan sesudah halamannya siap. Yang ditekan lebih cepat bakal dikirim browser sendiri, dan isian formulirnya ikut tertulis di alamat halaman. */
export function KirimForm({ disabled, ...sisa }: ComponentProps<'button'>) {
  const siap = useSyncExternalStore(diam, () => true, () => false);
  return <button {...sisa} disabled={disabled || !siap} />;
}
