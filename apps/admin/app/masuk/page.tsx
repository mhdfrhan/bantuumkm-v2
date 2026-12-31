'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Tombol } from '@bantu/ui/components/tombol';
import { GalatUmum } from '@/komponen/galat-umum';
import { cobaAdmin, layanan } from '@/komponen/layanan';
import { IsiKode } from '@/komponen/ruang';

type Orang = ReturnType<NonNullable<typeof cobaAdmin>['anggota']>;
export default function Masuk() {
  const router = useRouter();
  const [langkah, aturLangkah] = useState<'sandi' | 'kode'>('sandi');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [orang, aturOrang] = useState<Orang>([]);
  useEffect(() => { aturOrang(cobaAdmin?.anggota() ?? []); }, []);
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    aturSibuk(true); aturGalat(null);
    const h = await layanan.masuk(String(d.get('email')), String(d.get('sandi')));
    aturSibuk(false);
    if (h.ok) aturLangkah('kode'); else aturGalat(h.galat.pesan);
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-hijau-gelap p-3 py-8">
      <div className="w-full max-w-[520px]">
        <p className="px-4 pb-5 text-2xl font-extrabold tracking-[-0.03em] text-white">BantuUMKM <span className="text-terang">Admin</span></p>
        <div key={langkah} className="animate-naik rounded-[2rem] bg-white p-6 sm:p-9">
          {langkah === 'sandi' ? <>
            <h1 className="text-[clamp(2rem,6vw,2.75rem)] leading-[1.08] font-extrabold tracking-[-0.045em]">Khusus tim kami</h1>
            <p className="pt-3 pb-7 text-sekunder">Pakai email tim. Akun dashboard usaha nggak bisa dipakai di sini.</p>
            <form method="post" onSubmit={kirim} noValidate className="grid gap-5">
              <Isian label="Email" name="email" type="email" autoComplete="username" required />
              <IsianSandi label="Kata sandi" name="sandi" autoComplete="current-password" required />
              <GalatUmum pesan={galat} />
              <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? 'Lagi dicek' : 'Lanjut'} />
            </form>
          </> : <>
            <span className="grid size-14 place-items-center rounded-2xl bg-mint"><ShieldCheckIcon className="size-7" aria-hidden /></span>
            <h1 className="pt-5 text-3xl font-extrabold tracking-[-0.04em]">Satu langkah lagi</h1>
            <p className="pt-2 pb-6 text-sekunder">Isi kode dari aplikasi autentikatormu. HP-nya hilang? Pakai satu kode cadangan.</p>
            <IsiKode cadangan tombol="Masuk" kirim={(k) => layanan.kodeMasuk(k)} onBeres={() => router.push('/beranda')} />
            <Button variant="ghost" className="mt-2 w-full" onClick={() => aturLangkah('sandi')}>Balik</Button>
          </>}
        </div>
        {langkah === 'sandi' && orang.length > 0 && (
          <section aria-labelledby="coba" className="mt-3 rounded-[2rem] bg-white/10 p-6 text-white">
            <h2 id="coba" className="font-extrabold">Mau coba dulu?</h2>
            <p className="pt-1 text-base text-white/85">Khusus versi percobaan. Pilih perannya, terus isi kode 123456. Isinya cuma tersimpan di browser ini.</p>
            <ul className="mt-4 flex flex-wrap gap-2">{orang.map((o) => <li key={o.id}><button type="button" onClick={() => { cobaAdmin!.pilih(o.id); aturLangkah('kode'); }} className="min-h-12 rounded-full bg-white px-5 font-bold text-teks transition-[scale] ease-pegas focus-visible:outline-white active:scale-94">{o.peran}</button></li>)}</ul>
          </section>
        )}
      </div>
    </main>
  );
}
