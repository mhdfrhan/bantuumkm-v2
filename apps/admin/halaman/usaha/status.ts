import type { StatusUsaha } from '@bantu/data/tipe-admin';
export const STATUS: Record<StatusUsaha, { nama: string; nada: 'aman' | 'tunggu' | 'penting' | 'biasa' }> = {
  aktif: { nama: 'Aktif', nada: 'aman' }, coba: { nama: 'Masa coba', nada: 'biasa' }, tenggang: { nama: 'Telat bayar', nada: 'tunggu' }, baca_saja: { nama: 'Cuma bisa lihat', nada: 'penting' }, berhenti: { nama: 'Dihentikan', nada: 'penting' }, terhapus: { nama: 'Dihapus', nada: 'biasa' },
};
export const SIKLUS = [{ nilai: '1', teks: '1 bulan' }, { nilai: '6', teks: '6 bulan' }, { nilai: '12', teks: '12 bulan' }] as const;
