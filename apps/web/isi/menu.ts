import type { NamaGambar } from '@bantu/ui/components/gambar';

type Anak = { href: string; teks: string; ket: string; gambar: NamaGambar };
export type Menu = { teks: string; href: string } | { teks: string; anak: Anak[] };
export const MENU: Menu[] = [
  { teks: 'Produk', anak: [
    { href: '/jenis-usaha', teks: 'Jenis usaha', ket: 'Cari yang mirip usahamu', gambar: 'toko' },
    { href: '/kegunaan', teks: 'Kegunaan', ket: 'Bisa bantu apa aja', gambar: 'laptop' },
    { href: '/tambahan', teks: 'Fitur tambahan', ket: 'Beli yang perlu aja', gambar: 'dus' },
    { href: '/modul-khusus', teks: 'Modul khusus', ket: 'Buat alur yang beda sendiri', gambar: 'servis' },
    { href: '/alat-kasir', teks: 'Alat kasir', ket: 'Printer, laci, sampai set lengkap', gambar: 'label' },
  ] },
  { teks: 'Harga', href: '/harga' },
  { teks: 'Panduan', href: '/panduan' },
  { teks: 'Bantuan', anak: [
    { href: '/cara-daftar', teks: 'Cara daftar', ket: 'Empat langkah dari HP', gambar: 'kopi' },
    { href: '/cara-pakai', teks: 'Cara pakai', ket: 'Yang dikerjain tiap hari', gambar: 'label' },
    { href: '/bantuan', teks: 'Tanya jawab', ket: 'Yang sering ditanyakan', gambar: 'koin' },
    { href: '/artikel', teks: 'Artikel', ket: 'Tips dan cerita usaha', gambar: 'laptop' },
    { href: '/kontak', teks: 'Kontak', ket: 'Tanya langsung ke kami', gambar: 'kamera' },
  ] },
];
export const KAKI = [
  { judul: 'Produk', isi: [{ href: '/jenis-usaha', teks: 'Jenis usaha' }, { href: '/kegunaan', teks: 'Kegunaan' }, { href: '/harga', teks: 'Harga' }, { href: '/tambahan', teks: 'Fitur tambahan' }, { href: '/modul-khusus', teks: 'Modul khusus' }, { href: '/alat-kasir', teks: 'Alat kasir' }, { href: '/#kasir', teks: 'Coba kasir' }] },
  { judul: 'Bantuan', isi: [{ href: '/panduan', teks: 'Panduan' }, { href: '/cara-daftar', teks: 'Cara daftar' }, { href: '/cara-pakai', teks: 'Cara pakai' }, { href: '/bantuan', teks: 'Tanya jawab' }, { href: '/artikel', teks: 'Artikel' }, { href: '/kontak', teks: 'Kontak' }] },
  { judul: 'Aturan', isi: [{ href: '/privasi', teks: 'Kebijakan privasi' }, { href: '/syarat', teks: 'Syarat pemakaian' }, { href: '/tutup-akun', teks: 'Tutup akun' }, { href: '/lisensi', teks: 'Lisensi' }] },
];
