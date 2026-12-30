import type { Metadata } from 'next';
import { aturan } from '@bantu/data/aturan';
import { siapkan } from '@/isi/setelan';
import { Naskah } from '@/komponen/naskah';

export const metadata: Metadata = { title: 'Syarat pemakaian', description: 'Rancangan syarat pemakaian BantuUMKM dalam bahasa sederhana.' };

export default async function Syarat() {
  await siapkan();
  return <Naskah {...aturan('syarat')} />;
}
