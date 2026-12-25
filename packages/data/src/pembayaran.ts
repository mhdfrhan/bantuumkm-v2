/**
 * Jembatan ke penyedia bayar. Pilihan pemilik: SumoPod, QRIS (25 Des 2026).
 * Alurnya: server bikin tagihan dan minta kode QRIS ke SumoPod, layar kita yang menggambar kodenya, lalu server menunggu kabar.
 * Yang mengaktifkan paket hanya kabar yang tanda tangannya cocok. Layar cuma bertanya ke server.
 * Istilah status di bacaKabar dipakai penyedia tiruan, bentuknya mengikuti kabar penyedia bayar.
 */
import type { OngkosBayar, Pembayaran, StatusBayar } from './tipe';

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
const NAMA_CARA: Record<string, string> = { qris: 'QRIS', manual: 'transfer' };
export const namaCara = (k: string | null) => (k && NAMA_CARA[k.toLowerCase()]) || null;
/** Biaya QRIS SumoPod: 0,7% dibulatkan ke atas ditambah Rp300. Dipakai data contoh. Yang asli selalu dari server. */
export const ongkosBayar = (total: string): OngkosBayar => { const biaya = Math.ceil(Number(total) * 7 / 1000) + 300; const bisa = Number(total) >= 1000 && Number(total) + biaya <= 10_000_000; return { biaya: bisa ? String(biaya) : '0', bisa_bayar: bisa }; };
/** Yang benar-benar dibayar: total tagihan ditambah biayanya. */
export const totalBayar = (p: { total: string; biaya?: string }) => Number(p.total) + Number(p.biaya ?? 0);
/** Nama yang bakal muncul di aplikasi bank pembayarnya, dari isi QRIS nomor 59. */
export function namaDiQris(kode: string): string | null {
  if (!kode.startsWith('000201')) return null;
  for (let i = 0; i + 4 <= kode.length;) {
    const n = Number(kode.slice(i + 2, i + 4));
    if (!Number.isInteger(n)) return null;
    if (kode.slice(i, i + 2) === '59') return kode.slice(i + 4, i + 4 + n).trim() || null;
    i += 4 + n;
  }
  return null;
}
export const NAMA_STATUS: Record<StatusBayar, string> = { menunggu: 'Nunggu dibayar', dicek: 'Lagi dicek', lunas: 'Lunas', gagal: 'Gagal', lewat: 'Lewat waktu', batal: 'Dibatalin', dikembalikan: 'Uangnya dibalikin' };
/** Uang balik yang belum ditransfer nggak boleh disebut udah dibalikin. */
export const kataStatus = (p: Pembayaran) => { const proses = p.balik?.some((b) => b.status === 'proses'); return proses ? 'Uang balik diproses' : p.status === 'lunas' && p.balik?.length ? 'Dibalikin sebagian' : NAMA_STATUS[p.status]; };
export const kodeHidup = (p: Pembayaran, kini = Date.now()) => !!(p.kode_bayar || p.alamat_bayar) && (!p.kode_sampai || kini < +new Date(p.kode_sampai));
export const masihBisaBayar = (p: Pembayaran, kini = Date.now()) => p.status === 'menunggu' && kini < +new Date(p.berlaku);
