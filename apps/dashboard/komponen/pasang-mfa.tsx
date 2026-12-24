'use client';
import { useState, type FormEvent } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { KODE_CONTOH } from '@bantu/data/layanan-contoh';
import { kabari } from '@bantu/ui/components/kabar';
import { layanan } from './layanan';

/** Muncul saat pemilik pertama kali membuka bagian yang sensitif. */
export function PasangMfa({ onBeres }: { onBeres: () => void }) {
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    aturSibuk(true);
    const h = await layanan.aktifkanMfa(String(new FormData(e.currentTarget).get('kode')).trim());
    aturSibuk(false);
    if (h.ok) { kabari('Akunmu udah lebih aman'); onBeres(); } else aturSalah(h.galat.pesan);
  }
  return (
    <section className="grid animate-naik items-center gap-8 rounded-[2rem] bg-white p-7 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
      <div className="grid place-items-center rounded-[2rem] bg-krem p-8" aria-hidden><Gambar nama="laptop" className="h-44 w-auto animate-lompat lg:h-60" /></div>
      <div>
        <h2 className="text-3xl leading-tight font-extrabold tracking-[-0.04em]">Amanin akunmu dulu, ya</h2>
        <p className="pt-3 text-sekunder">Bagian ini isinya penting. Jadi selain kata sandi, kamu perlu kode dari aplikasi autentikator, misalnya Google Authenticator. Pasangnya sekali aja.</p>
        <p className="mt-5 rounded-2xl bg-abu px-5 py-3.5 text-base">Masih percobaan, jadi belum perlu pasang aplikasinya. Pakai kode <b>{KODE_CONTOH}</b>.</p>
        <form onSubmit={kirim} noValidate className="mt-5 grid gap-4"><Isian label="Kode 6 angka" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} salah={salah} onChange={() => aturSalah(undefined)} /><Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi dicek' : 'Aktifkan'}</Button></form>
      </div>
    </section>
  );
}
