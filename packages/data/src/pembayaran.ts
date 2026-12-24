/**
 * Jembatan ke penyedia bayar. Pilihan pemilik: Midtrans Snap (24 Des 2026), belum dipasang.
 * Alurnya: server bikin tagihan dan token Snap, layar membuka jendela Snap, lalu server menunggu notifikasi.
 * onSuccess dari jendela Snap cuma buat tampilan. Yang mengaktifkan paket hanya notifikasi yang tanda tangannya cocok.
 * Istilah statusnya dari https://docs.midtrans.com/docs/https-notification-webhooks
 */
import type { Pembayaran, StatusBayar } from './tipe';

export type KabarBayar = { transaction_status: string; fraud_status?: string; gross_amount: string; payment_type: string };
export function bacaKabar(k: Pick<KabarBayar, 'transaction_status' | 'fraud_status'>): StatusBayar | null {
  switch (k.transaction_status) {
    case 'settlement': return 'lunas';
    case 'capture': return k.fraud_status === 'accept' ? 'lunas' : 'dicek';
    case 'pending': return 'menunggu';
    case 'deny': return 'gagal';
    case 'expire': return 'lewat';
    case 'cancel': return 'batal';
    case 'refund': return 'dikembalikan';
    default: return null;
  }
}
/** Kabar yang datang telat nggak boleh menurunkan yang udah lunas. */
export const bolehPindah = (dari: StatusBayar, ke: StatusBayar) => dari !== ke && dari !== 'dikembalikan' && (dari === 'lunas' ? ke === 'dikembalikan' : ke === 'lunas' || ke === 'dicek' || dari === 'menunggu' || dari === 'dicek');
/** Batas waktu tagihan. Harganya dikunci selama ini. */
export const JAM_BERLAKU = 24;
export const CARA_BAYAR_LANGGANAN = [
  { kunci: 'qris', nama: 'QRIS', ket: 'Scan dari aplikasi bank atau dompet digital' },
  { kunci: 'bank_transfer', nama: 'Transfer bank', ket: 'Pakai nomor virtual account' },
  { kunci: 'gopay', nama: 'GoPay', ket: 'Lanjut di aplikasinya' },
  { kunci: 'credit_card', nama: 'Kartu', ket: 'Debit atau kredit' },
] as const;
export const namaCara = (k: string | null) => CARA_BAYAR_LANGGANAN.find((c) => c.kunci === k)?.nama ?? null;
export const NAMA_STATUS: Record<StatusBayar, string> = { menunggu: 'Nunggu dibayar', dicek: 'Lagi dicek', lunas: 'Lunas', gagal: 'Gagal', lewat: 'Lewat waktu', batal: 'Dibatalin', dikembalikan: 'Uangnya dibalikin' };
export const masihBisaBayar = (p: Pembayaran, kini = Date.now()) => p.status === 'menunggu' && kini < +new Date(p.berlaku);
