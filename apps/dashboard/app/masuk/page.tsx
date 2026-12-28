'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Switch } from '@bantu/ui/components/switch';
import { Tombol } from '@bantu/ui/components/tombol';
import { RuangAkun } from '@/komponen/akun';
import { ALAMAT } from '@bantu/data/pengaturan';
import { CobaCepat } from '@/komponen/coba-cepat';
import { GalatUmum } from '@/komponen/galat-umum';
import { contoh, layanan, MODE_COBA } from '@/komponen/layanan';
import { PilihContoh } from '@/komponen/pilih-contoh';

export default function Masuk() {
  const router = useRouter();
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [ingat, aturIngat] = useState(true);
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    aturSibuk(true); aturGalat(null);
    const h = await layanan.masuk(String(d.get('wa')), String(d.get('sandi')), ingat);
    if (h.ok) router.push('/ringkasan'); else { aturGalat(h.galat.pesan); aturSibuk(false); }
  }
  if (MODE_COBA && contoh) return <PilihContoh alat={contoh} />;
  return (
    <RuangAkun judul="Halo lagi!" ket="Masuk buat lanjut ngurus usahamu." gambar={['toko', 'koin', 'label']} alas="bg-terang">
      <form onSubmit={kirim} noValidate className="grid gap-5">
        <Isian label="Nomor WA" name="wa" type="tel" inputMode="tel" autoComplete="username" placeholder="0812 0000 0000" required />
        <IsianSandi label="Kata sandi" name="sandi" autoComplete="current-password" required />
        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3 transition-colors has-data-checked:bg-mint"><span><b className="block">Ingat saya</b><span className="text-base text-sekunder">{ingat ? 'Besok-besok langsung kebuka.' : 'Perlu masuk lagi kalau browsernya ditutup.'}</span></span><Switch checked={ingat} onCheckedChange={aturIngat} /></label>
        <GalatUmum pesan={galat} />
        <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? 'Lagi dicek' : 'Masuk'} />
        <div className="flex flex-wrap justify-between gap-x-6 font-bold">
          <Link href="/lupa-sandi" className="inline-flex min-h-11 items-center underline underline-offset-4">Lupa kata sandi?</Link>
          <Link href="/daftar" className="inline-flex min-h-11 items-center underline underline-offset-4">Belum punya akun? Daftar</Link>
        </div>
      </form>
      {!contoh && ALAMAT.coba && <p className="mt-4 border-t-2 border-garis pt-5 text-sekunder">Mau lihat-lihat dulu? <a href={ALAMAT.coba} className="inline-flex min-h-11 items-center font-bold text-teks underline underline-offset-4">Coba usaha contoh</a></p>}
      {contoh && <CobaCepat alat={contoh} className="mt-6 border-t-2 border-garis pt-6" />}
    </RuangAkun>
  );
}
