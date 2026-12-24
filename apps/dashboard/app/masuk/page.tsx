'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Tombol } from '@bantu/ui/components/tombol';
import { RuangAkun } from '@/komponen/akun';
import { CobaCepat } from '@/komponen/coba-cepat';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';

export default function Masuk() {
  const router = useRouter();
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    aturSibuk(true); aturGalat(null);
    const h = await layanan.masuk(String(d.get('wa')), String(d.get('sandi')));
    if (h.ok) router.push('/ringkasan'); else { aturGalat(h.galat.pesan); aturSibuk(false); }
  }
  return (
    <RuangAkun judul="Halo lagi!" ket="Masuk buat lanjut ngurus usahamu." gambar={['toko', 'koin', 'label']} alas="bg-terang">
      <form onSubmit={kirim} noValidate className="grid gap-5">
        <Isian label="Nomor WA" name="wa" type="tel" inputMode="tel" autoComplete="username" placeholder="0812 0000 0000" required />
        <IsianSandi label="Kata sandi" name="sandi" autoComplete="current-password" required />
        <GalatUmum pesan={galat} />
        <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? 'Lagi dicek' : 'Masuk'} />
        <div className="flex flex-wrap justify-between gap-x-6 font-bold">
          <Link href="/lupa-sandi" className="inline-flex min-h-11 items-center underline underline-offset-4">Lupa kata sandi?</Link>
          <Link href="/daftar" className="inline-flex min-h-11 items-center underline underline-offset-4">Belum punya akun? Daftar</Link>
        </div>
      </form>
      <CobaCepat className="mt-6 border-t-2 border-garis pt-6" />
    </RuangAkun>
  );
}
