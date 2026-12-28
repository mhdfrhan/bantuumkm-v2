import { ALAMAT } from '@bantu/data/pengaturan';
import { isiSetelan, siapkanSetelan } from '@bantu/data/setelan';

/** Ditentukan waktu build di next.config.ts. */
export const DARI_SERVER = process.env.NEXT_PUBLIC_SUMBER === 'server';
/** Dipanggil duluan di tiap halaman yang memakai harga, tulisan, atau jenis usaha, supaya yang tampil sama dengan yang diatur tim. */
export const siapkan = async () => (DARI_SERVER ? siapkanSetelan() : null);
/** Selama setelannya belum kebaca, dianggap tutup. Yang memutuskan tetap server. */
export const daftarDibuka = () => !DARI_SERVER || isiSetelan('daftar_buka') === 'ya';
export const BERTANYA = { teks: 'Hubungi kami', href: '/kontak' };
/** Tombol ajakan. Waktu pendaftaran tutup, orang diarahkan mencoba usaha contoh, bukan ke formulir yang pasti ditolak. */
export const ajakan = (teks: string) => (daftarDibuka() ? { teks, href: `${ALAMAT.dashboard}/daftar` } : ALAMAT.contoh ? { teks: 'Coba usaha contoh', href: `${ALAMAT.dashboard}/masuk#contoh` } : BERTANYA);
