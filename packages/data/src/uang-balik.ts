/** Kata-kata dan pilihan uang balik, sama di dashboard, aplikasi, dan admin. Jumlah dan keputusannya selalu dari server. */
import daftar from '../../../contracts/bank.json' with { type: 'json' };
import { PENGATURAN } from './pengaturan';
import { aturanBalik, cariTambahan, rp } from './tambahan';
import type { AlasanBalik, CairSaldo, Pembayaran, PermintaanBalik, RekeningKu, UntukBayar } from './tipe';

type Nada = 'aman' | 'tunggu' | 'penting' | 'biasa';
export const ALASAN_BALIK: Record<AlasanBalik, string> = {
  dobel: 'Kebayar dua kali', ditahan: 'Udah bayar tapi belum aktif', berubah: 'Berubah pikiran', batal_alat: 'Batalin pesanan alat', alat_rusak: 'Alatnya rusak, salah, atau kurang', nggak_bisa: 'Nggak bisa dipakai', nggak_jadi: 'Belum dikerjain juga', lain: 'Yang lain',
};
/** Yang tanpa cerita pun udah jelas dari catatannya. */
export const TANPA_CERITA: AlasanBalik[] = ['dobel', 'ditahan', 'berubah'];
/** Isi pilihan bank. Yang paling sering dipakai di atas, dan bisa dicari dari nama resmi, nama lama, atau kodenya. */
export const BANK = (daftar as { nama: string; kode: string; resmi: string; lain?: string }[]).map((b) => ({ nilai: b.nama, teks: b.nama, cari: `${b.resmi} ${b.lain ?? ''} ${b.kode}` }));

/** Alasan yang masuk akal buat tagihan ini. Server memeriksa lagi. */
export function alasanBisa(p: Pick<Pembayaran, 'untuk' | 'status'>): AlasanBalik[] {
  if (p.status === 'dicek') return ['ditahan', 'dobel', 'lain'];
  const u = p.untuk;
  if (u.jenis === 'alat') return ['batal_alat', 'alat_rusak', 'dobel', 'lain'];
  const dikerjain = u.jenis === 'khusus' || (u.jenis === 'tambahan' && cariTambahan(u.kunci).tagihan === 'jasa');
  return ['berubah', ...(dikerjain ? ['nggak_jadi' as const] : []), 'nggak_bisa', 'dobel', 'lain'];
}
export const JALAN_BALIK = ['diajukan', 'dicek', 'disetujui'] as const;
export const lagiJalan = (b: Pick<PermintaanBalik, 'status'>) => (JALAN_BALIK as readonly string[]).includes(b.status);
/** Satu tagihan cuma boleh punya satu permintaan yang jalan. */
export const bisaMintaBalik = (p: Pembayaran, daftar: PermintaanBalik[]) => !!p.dibayar && (p.status === 'lunas' || p.status === 'dicek') && Number(p.total) > (p.balik ?? []).reduce((n, b) => n + Number(b.jumlah), 0) && !daftar.some((b) => b.pembayaran === p.id && lagiJalan(b));

export const STATUS_BALIK: Record<PermintaanBalik['status'], [string, Nada]> = { diajukan: ['Udah masuk', 'tunggu'], dicek: ['Lagi dicek', 'tunggu'], disetujui: ['Disetujui', 'aman'], dikirim: ['Udah dikirim', 'aman'], ditolak: ['Nggak disetujui', 'penting'], dibatalin: ['Dibatalin', 'biasa'] };
export const STATUS_CAIR: Record<CairSaldo['status'], [string, Nada]> = { diminta: ['Lagi dicek', 'tunggu'], disetujui: ['Mau dikirim', 'tunggu'], dikirim: ['Udah dikirim', 'aman'], ditolak: ['Balik ke saldo', 'biasa'], gagal: ['Balik ke saldo', 'penting'], dibatalin: ['Dibatalin', 'biasa'] };
export const GERAK_SALDO = { masuk: 'Uang balik', bayar: 'Dipakai bayar', cair: 'Dicairkan', balik: 'Balik ke saldo' } as const;

/** Rekening yang baru diganti belum boleh dikirimi. */
export const rekeningSiap = (r: RekeningKu | null, kini = Date.now()) => !!r && +new Date(r.siap) <= kini;
/** Satu kalimat tentang keadaannya sekarang, termasuk apa yang harus dilakukan. */
export function kabarBalik(b: PermintaanBalik, rekening: RekeningKu | null): string {
  if (b.status === 'diajukan' || b.status === 'dicek') return `Kami cek paling lama ${PENGATURAN.balik.cekHari} hari. Kabarnya muncul di sini.`;
  if (b.status === 'disetujui') {
    if (b.gagal) return 'Kirimannya gagal. Cek lagi rekeningmu, nanti kami kirim ulang.';
    if (b.tujuan === 'rekening' && !rekening) return 'Isi rekeningnya dulu, biar uangnya bisa kami kirim.';
    if (b.tujuan === 'rekening' && !rekeningSiap(rekening)) return `Rekeningnya baru diganti. Demi keamanan, kami kirim sesudah ${PENGATURAN.saldo.rekeningJam} jam.`;
    return b.tujuan === 'saldo' ? 'Uangnya lagi kami masukin ke saldomu.' : 'Uangnya lagi kami siapin buat dikirim.';
  }
  if (b.status === 'dikirim') return b.tujuan === 'saldo' ? 'Udah masuk ke saldomu.' : 'Udah kami kirim. Kalau sehari belum masuk, kabarin lewat Bantuan.';
  if (b.status === 'ditolak') return b.bisa_ulang ? 'Kalau ada yang kelewat, minta cek ulang. Bisa sekali.' : 'Masih ada yang mau ditanyain? Lewat Bantuan aja.';
  return 'Permintaannya udah kamu batalin.';
}
/** Satu baris yang dibaca sebelum bayar. */
export function aturanSebelumBayar(u: UntukBayar): string {
  const n = PENGATURAN.balik.hari, hari = n ? `sampai ${n} hari sesudah bayar` : '';
  if (u.jenis === 'tambahan') return aturanBalik(cariTambahan(u.kunci));
  if (u.jenis === 'alat') return `Sebelum kami beli ke pemasok, batal uangnya balik penuh. Datang rusak? Lapor paling lama ${PENGATURAN.alat.laporHari} hari.`;
  if (u.jenis === 'khusus') return `${n ? `Berubah pikiran? Uangnya balik penuh ${hari}. ` : ''}Kalau kami nggak jadi ngerjain, balik penuh juga.`;
  return n ? `Pertama kali bayar paket? Uangnya bisa balik penuh ${hari}.` : 'Nggak bisa balik uang karena berubah pikiran. Kalau rusaknya dari kami, tetap bisa.';
}
/** Pesan salah cairkan saldo sebelum dikirim. Server memeriksa lagi. */
export function salahCair(jumlah: string, saldo: string): string | null {
  if (!/^\d{1,12}$/.test(jumlah) || Number(jumlah) < 1) return 'Isi jumlahnya.';
  if (Number(jumlah) > Number(saldo)) return `Paling banyak ${rp(Number(saldo))}.`;
  return Number(jumlah) < PENGATURAN.saldo.cairMin && jumlah !== saldo ? `Paling sedikit ${rp(PENGATURAN.saldo.cairMin)}, atau cairin semuanya.` : null;
}
