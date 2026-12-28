import { Logo } from '@bantu/ui/components/gambar';
import { ALAMAT } from '@bantu/data/pengaturan';
import { CobaCepat } from './coba-cepat';
import type { contoh as alatContoh } from './layanan';

/** Pintu masuk mode coba. Tidak ada isian akun, supaya orang nggak mengira sudah terdaftar atau mengetik kata sandi aslinya. */
export function PilihContoh({ alat }: { alat: NonNullable<typeof alatContoh> }) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex w-full max-w-[1200px] items-center px-5 py-4 sm:px-8"><a href={ALAMAT.web} aria-label="Ke halaman depan BantuUMKM" className="inline-flex min-h-12 items-center"><Logo className="h-8 w-auto" /></a></header>
      <main className="mx-auto grid w-full max-w-[1200px] gap-8 px-5 pt-6 pb-16 sm:px-8 lg:gap-12 lg:pt-12">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="animate-naik text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-extrabold tracking-[-0.05em]">Coba usaha contoh</h1>
          <p className="animate-naik pt-4 text-lg text-sekunder">Isinya karangan semua, dan nggak ada yang dikirim ke server kami.</p>
        </div>
        <CobaCepat alat={alat} lebar className="animate-naik" />
      </main>
    </div>
  );
}
