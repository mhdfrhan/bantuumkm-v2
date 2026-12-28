import { barisTambahan } from './biaya-nota';
import type { JenisDokumen, HiasNota, NotaPublik, Pelanggan, Rupiah, Transaksi } from './tipe';

const rupiah = (n: number) => `Rp${String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '.')}`;

/** Membuka WA dengan pesan yang tinggal dikirim. Tanpa nomor, orangnya memilih kontaknya sendiri di WA. Nomornya dari `rapikanWa`. */
export const tautanWa = (nomor: string | null, pesan: string): string => `https://wa.me/${nomor?.replace(/\D/g, '') ?? ''}?text=${encodeURIComponent(pesan)}`;

type Isi = { jenis: 'transaksi'; nota: Pick<Transaksi, 'jenis' | 'nomor' | 'total'> } | { jenis: 'kerjaan'; nomor: string } | { jenis: 'dokumen'; nama: string; nomor: string };
/** Pesan yang sama di web dan aplikasi. Nama pembelinya nggak ikut, karena nomornya bisa aja salah ketik. */
export function pesanNota(usaha: string, isi: Isi, tautan: string): string {
  if (isi.jenis === 'dokumen') return `Halo, ini ${isi.nama.toLowerCase()} dari ${usaha}, nomor ${isi.nomor}.\n\nBuka di sini:\n${tautan}`;
  if (isi.jenis === 'kerjaan') return `Halo, ini status pesananmu di ${usaha}, nomor ${isi.nomor}.\n\nLihat sudah sampai mana di sini:\n${tautan}`;
  const { jenis, nomor, total } = isi.nota;
  const [apa, jumlah] = jenis === 'retur' ? ['nota pengembalian', 'uang kembali'] : jenis === 'pelunasan' ? ['bukti pelunasan', 'dibayar'] : ['nota', 'total'];
  return `Halo, ini ${apa} dari ${usaha}.\nNomor ${nomor}, ${jumlah} ${rupiah(Number(total))}.\n\nLihat rinciannya di sini:\n${tautan}`;
}

/** Nomor WA pelanggan yang udah dicatat. Kalau namanya kembar, jangan ditebak. */
export function nomorOrang(semua: Pick<Pelanggan, 'id' | 'nama' | 'nomor_wa'>[], cari: { id?: string | null; nama?: string | null }): string {
  const cocok = semua.filter((p) => (cari.id ? p.id === cari.id : !!cari.nama && p.nama === cari.nama));
  return cocok.length === 1 ? cocok[0]!.nomor_wa ?? '' : '';
}

/** Baris bawah nota, dari sebelum diskon sampai totalnya. Kalau dijumlah harus pas. */
export function jumlahNota(n: Pick<NotaPublik, 'baris' | 'potongan' | 'lain' | 'tambahan' | 'poin' | 'total'>): [label: string, nilai: number][] {
  const [potongan, lain, poin, total] = [n.potongan, n.lain, n.poin, n.total].map((x: Rupiah | undefined) => Number(x ?? 0)) as [number, number, number, number];
  const kembali = total < 0, tambahan = barisTambahan(n.tambahan);
  return [...(potongan || lain || tambahan.length || (poin && !kembali) ? [['Harga barang', n.baris.reduce((a, b) => a + Number(b.nilai), 0)]] as [string, number][] : []), ...(potongan ? [['Diskon', -potongan]] as [string, number][] : []), ...(lain ? [['Biaya lain', lain]] as [string, number][] : []), ...(poin ? [[kembali ? 'Poin yang balik' : 'Bayar pakai poin', kembali ? poin : -poin]] as [string, number][] : []), ...tambahan.map(([nama, x]): [string, number] => [nama, kembali ? -x : x]), [total < 0 ? 'Uang kembali' : 'Total', Math.abs(total)]];
}

export const HIAS_POLOS: HiasNota = { tagline: '', instagram: '', tiktok: '', facebook: '', web: '', bentuk: 'halus' };
export type Sosmed = { nama: string; isi: string; url?: string };
/** Tautannya disusun dari nama akun yang udah diperiksa. Web dan Facebook cuma ditulis, supaya halaman nota nggak bisa dipakai menyebar alamat sembarangan. */
export function sosmedNota(h: HiasNota | undefined): Sosmed[] {
  if (!h) return [];
  const akun = (nama: string, isi: string, alamat: string) => (/^[a-z0-9._]{2,30}$/.test(isi) ? [{ nama, isi: `@${isi}`, url: alamat + isi }] : []);
  return [...akun('Instagram', h.instagram, 'https://www.instagram.com/'), ...akun('TikTok', h.tiktok, 'https://www.tiktok.com/@'), ...(h.facebook ? [{ nama: 'Facebook', isi: h.facebook }] : []), ...(h.web ? [{ nama: 'Web', isi: h.web }] : [])];
}
const akunSaja = (t: string, situs: string) => t.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(`${situs}/`, '').split('?')[0]!.replace(/\/$/, '').replace(/^@/, '');
/** Aturannya sama dengan server. */
export function rapikanHias(h: HiasNota): { hias: HiasNota; salah: Record<string, string> } {
  const potong = (t: string) => t.replace(/\s+/g, ' ').trim();
  const hias: HiasNota = { tagline: potong(h.tagline), instagram: akunSaja(h.instagram, 'instagram.com'), tiktok: akunSaja(h.tiktok, 'tiktok.com'), facebook: potong(h.facebook), web: potong(h.web).replace(/^https?:\/\//, '').replace(/\/$/, ''), bentuk: h.bentuk };
  const akun = (t: string) => !t || /^[a-z0-9._]{2,30}$/.test(t);
  const contoh = 'Tulis nama akunnya aja, contohnya tokobusari.';
  return { hias, salah: {
    ...(hias.tagline.length > 80 && { tagline: 'Paling panjang 80 huruf.' }), ...(hias.facebook.length > 50 && { facebook: 'Paling panjang 50 huruf.' }),
    ...(!akun(hias.instagram) && { instagram: contoh }), ...(!akun(hias.tiktok) && { tiktok: contoh }),
    ...(hias.web && (hias.web.length > 60 || !/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[A-Za-z0-9._/-]*)?$/.test(hias.web)) && { web: 'Alamat webnya belum pas. Contohnya tokobusari.com.' }),
    ...(!['halus', 'gerigi'].includes(hias.bentuk) && { bentuk: 'Bentuknya nggak ada.' }),
  } };
}

/** Nama jenis dokumen usaha, urut sesuai yang biasanya dibikin duluan. */
export const DOKUMEN: Record<JenisDokumen, { nama: string; guna: string }> = {
  penawaran: { nama: 'Penawaran', guna: 'Barang, harga, dan berlaku sampai kapan. Pembeli bisa pencet setuju.' },
  surat_kerja: { nama: 'Surat kerja', guna: 'Bukti kalian sepakat ngerjain apa dan berapa biayanya.' },
  serah_terima: { nama: 'Serah terima', guna: 'Bukti barangnya udah diterima. Tanpa harga.' },
};
