import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { layanan } from '@/lib/layanan';

/** Kalau masih masuk, langsung ke usahanya. */
export default function Awal() {
  const [tujuan, atur] = useState<'/masuk' | '/ringkasan' | null>(null);
  useEffect(() => { void layanan.sesi().then((s) => atur(s.ok || s.galat.kode !== 'belum_masuk' ? '/ringkasan' : '/masuk')); }, []);
  return tujuan && <Redirect href={tujuan} />;
}
