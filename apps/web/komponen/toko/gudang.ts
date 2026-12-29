'use client';
import type { BarisKeranjang } from '@bantu/data/toko';

/**
 * Yang disimpan di HP pembelinya sendiri: keranjang, kunci buat melihat pesanannya lagi, dan chatnya.
 * Kuncinya nggak pernah ditampilkan atau masuk ke alamat halaman, jadi tautan yang dibagikan nggak membuka pesanan orang.
 */
export type Buku = {
  keranjang: BarisKeranjang[]; pesanan: { id: string; key: string; nomor: string; pada: string }[]; /** Lagi dikirim, belum ada jawabannya. */ kirim?: { id: string; key: string };
  chat?: { id: string; key: string; nama: string; dibaca: string }; orang?: { name: string; phone: string; address: string };
};
const KOSONG: Buku = { keranjang: [], pesanan: [] };
export const kunciBaru = () => [...crypto.getRandomValues(new Uint8Array(24))].map((n) => n.toString(16).padStart(2, '0')).join('');

export function buatGudang(slug: string) {
  const nama = `bantu-toko-${slug}`;
  /* Kalau penyimpanannya dimatikan, tetap jalan selama halamannya terbuka. */
  let ingatan: Buku | null = null;
  return {
    baca(): Buku {
      if (ingatan) return ingatan;
      try {
        const x = JSON.parse(localStorage.getItem(nama) ?? 'null') as Partial<Buku> | null;
        ingatan = { ...KOSONG, ...x, keranjang: Array.isArray(x?.keranjang) ? x.keranjang : [], pesanan: Array.isArray(x?.pesanan) ? x.pesanan : [] };
      } catch { ingatan = { ...KOSONG }; }
      return ingatan;
    },
    ubah(isi: Partial<Buku>): Buku {
      ingatan = { ...this.baca(), ...isi };
      ingatan.pesanan = ingatan.pesanan.slice(0, 20);
      try { localStorage.setItem(nama, JSON.stringify(ingatan)); } catch { /* Tetap diingat selama halamannya terbuka. */ }
      return ingatan;
    },
  };
}
export type Gudang = ReturnType<typeof buatGudang>;
