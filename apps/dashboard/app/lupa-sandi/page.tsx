'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Tombol, TombolTautan } from '@bantu/ui/components/tombol';
import { RuangAkun } from '@/komponen/akun';
import { GalatUmum } from '@/komponen/galat-umum';
import { KODE_CONTOH, layanan } from '@/komponen/layanan';

const TAHAP = {
  email: { judul: 'Lupa kata sandi?', ket: 'Santai. Tulis email yang kamu isi waktu daftar, nanti kami kirim kodenya.' },
  kode: { judul: 'Cek email kamu', ket: 'Kalau emailnya terdaftar, kodenya udah kami kirim. Berlakunya sebentar, jadi langsung dipakai, ya.' },
  beres: { judul: 'Udah diganti!', ket: 'Sekarang masuk pakai kata sandi yang baru, ya.' },
} as const;

export default function LupaSandi() {
  const [tahap, aturTahap] = useState<keyof typeof TAHAP>('email');
  const [email, aturEmail] = useState('');
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    aturSibuk(true); aturSalah({}); aturUmum(null);
    const h = tahap === 'email' ? await layanan.mintaKodeSandi(email.trim()) : await layanan.gantiSandi(email.trim(), String(d.get('kode')).trim(), String(d.get('sandi')));
    aturSibuk(false);
    if (h.ok) aturTahap(tahap === 'email' ? 'kode' : 'beres');
    else { aturSalah(h.galat.isian); if (!Object.keys(h.galat.isian).length) aturUmum(h.galat.pesan); }
  }
  return (
    <RuangAkun key={tahap} {...TAHAP[tahap]} gambar={['laptop', 'label', 'koin']} alas="bg-biru">
      {tahap === 'beres' ? <TombolTautan href="/masuk" size="lg" teks="Masuk" /> : (
        <form onSubmit={kirim} noValidate className="grid gap-5">
          {tahap === 'email'
            ? <Isian label="Email" type="email" autoComplete="email" value={email} onChange={(e) => aturEmail(e.target.value)} salah={salah.email} placeholder="nama@email.com" />
            : <>
                {KODE_CONTOH && <p className="rounded-2xl bg-krem px-5 py-3.5">Masih percobaan, jadi emailnya belum beneran dikirim. Kode contohnya <b>{KODE_CONTOH}</b>.</p>}
                <Isian label="Kode dari email" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={8} salah={salah.kode} />
                <IsianSandi label="Kata sandi baru" name="sandi" autoComplete="new-password" bantu="Minimal 8 karakter." salah={salah.kata_sandi} />
              </>}
          <GalatUmum pesan={umum} />
          <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? 'Tunggu sebentar' : tahap === 'email' ? 'Kirim kodenya' : 'Ganti kata sandi'} />
          {tahap === 'kode'
            ? <button type="button" onClick={() => { aturTahap('email'); aturSalah({}); }} className="min-h-11 justify-self-start font-bold underline underline-offset-4">Ganti email</button>
            : <p className="text-base text-sekunder">Nggak pernah isi email? <Link href="/masuk" className="font-bold text-teks underline underline-offset-4">Balik ke halaman masuk</Link>, terus hubungi kami lewat halaman kontak.</p>}
        </form>
      )}
    </RuangAkun>
  );
}
