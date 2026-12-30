import type { Metadata } from 'next';
import { aturan } from '@bantu/data/aturan';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Kebijakan privasi', description: 'Rancangan kebijakan privasi BantuUMKM dalam bahasa sederhana.' };

export default function Privasi() {
  const isi = aturan('privasi');
  return <Naskah {...isi} bab={[...isi.bab, ['Halaman ini', 'Halaman yang lagi kamu buka ini nggak nyimpan data pribadi kamu.']]} />;
}
