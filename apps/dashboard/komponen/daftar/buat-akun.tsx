'use client';
import { useRef, useState, type FormEvent } from 'react';
import { Checkbox } from '@bantu/ui/components/checkbox';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Tombol } from '@bantu/ui/components/tombol';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { emailBenar, periksaSandi, rapikanWa } from '@bantu/data/hitung';
import { ALAMAT, PENGATURAN } from '@bantu/data/pengaturan';
import type { IsianUsaha, Sesi } from '@bantu/data/tipe';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { temaPola } from '@/komponen/tema';
import { subDipakai } from './cek-usaha';
import type { Pengajuan } from './pendaftaran';

export function BuatAkun({ usaha, pengajuan, onSelesai }: { usaha: IsianUsaha; pengajuan: Pengajuan | null; onSelesai: (s: Sesi) => void }) {
  const [isi, aturIsi] = useState({ nama: '', nomor_wa: '', email: '', kata_sandi: '' });
  const [setuju, aturSetuju] = useState(false);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const tema = temaPola(subDipakai(usaha, pengajuan)!.pola);
  const kolom = (n: keyof typeof isi) => ({ name: n, value: isi[n], salah: salah[n], onChange: (e: { target: { value: string } }) => { aturIsi({ ...isi, [n]: e.target.value }); aturSalah((s) => ({ ...s, [n]: '' })); } });
  const tunjuk = (s: Record<string, string>) => { aturSalah(s); const awal = ['nama', 'nomor_wa', 'email', 'kata_sandi'].find((k) => s[k]); if (awal) form.current?.querySelector<HTMLInputElement>(`[name=${awal}]`)?.focus(); };
  async function kirim(e: FormEvent) {
    e.preventDefault();
    const s: Record<string, string> = {};
    if (!isi.nama.trim()) s.nama = 'Namamu belum diisi.';
    if (!rapikanWa(isi.nomor_wa)) s.nomor_wa = 'Nomornya belum benar. Contohnya 0812 0000 0000.';
    if (isi.email && !emailBenar(isi.email.trim())) s.email = 'Emailnya belum benar.';
    const sandi = periksaSandi(isi.kata_sandi, isi.nomor_wa);
    if (sandi) s.kata_sandi = sandi;
    if (!setuju) s.setuju = 'Centang dulu kalau kamu setuju.';
    tunjuk(s); aturUmum(null);
    if (Object.keys(s).length) return;
    aturSibuk(true);
    const h = await layanan.daftar({ usaha, pengajuan, nama: isi.nama, nomor_wa: isi.nomor_wa, email: isi.email.trim() || null, kata_sandi: isi.kata_sandi, setuju_syarat: true, zona_waktu: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (h.ok) { onSelesai(h.data); return; }
    aturSibuk(false); tunjuk(h.galat.isian); aturUmum(h.galat.pesan);
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
      <form ref={form} onSubmit={kirim} noValidate className="grid max-w-[560px] gap-5 py-3 lg:pr-6">
        <div className="animate-naik pb-2"><h1 className="text-[clamp(2.25rem,5vw,3.25rem)] leading-[1.06] font-extrabold tracking-[-0.045em]">Terakhir, akunmu</h1><p className="pt-2 text-lg text-sekunder">Nggak ada kode yang harus ditunggu.</p></div>
        <Isian label="Nama kamu" autoComplete="name" maxLength={80} {...kolom('nama')} />
        <Isian label="Nomor WA" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 0000 0000" bantu="Dipakai buat masuk, jadi pastikan benar." {...kolom('nomor_wa')} />
        <Isian label="Email" opsional type="email" autoComplete="email" bantu="Berguna kalau suatu hari kamu lupa kata sandi." {...kolom('email')} />
        <IsianSandi label="Kata sandi" autoComplete="new-password" maxLength={128} bantu="Minimal 8 karakter. Gabungan beberapa kata lebih gampang diingat." {...kolom('kata_sandi')} />
        <div>
          <div className="flex items-start gap-4">
            <Checkbox id="setuju" checked={setuju} onCheckedChange={(v) => { aturSetuju(v === true); aturSalah((s) => ({ ...s, setuju: '' })); }} aria-describedby="setuju-salah" aria-invalid={salah.setuju ? true : undefined} />
            <label htmlFor="setuju" className="cursor-pointer">Aku setuju sama <a className="font-bold underline underline-offset-4" href={`${ALAMAT.web}/syarat`} target="_blank" rel="noopener">syarat pemakaian</a> dan <a className="font-bold underline underline-offset-4" href={`${ALAMAT.web}/privasi`} target="_blank" rel="noopener">aturan privasi</a>.</label>
          </div>
          <p id="setuju-salah" role="alert" className="text-base font-bold text-bahaya not-empty:animate-goyang not-empty:pt-2">{salah.setuju}</p>
        </div>
        <GalatUmum pesan={umum} />
        <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? 'Lagi disiapin' : 'Bikin akunku'} />
      </form>
      <aside className={cn('order-first flex animate-naik items-center gap-5 rounded-[2rem] p-6 lg:order-last lg:flex-col lg:items-start lg:self-start lg:p-9', tema.alas)} style={urut(2)}>
        <Gambar nama={tema.gambar} segera className="h-24 w-auto animate-lompat lg:mx-auto lg:my-6 lg:h-64" />
        <div className="min-w-0"><p className="text-2xl leading-tight font-extrabold tracking-[-0.035em] lg:text-4xl">{usaha.nama_usaha}</p><p className="pt-1.5 lg:text-lg">{subDipakai(usaha, pengajuan)!.nama}{usaha.kota && `, ${usaha.kota}`}</p><p className="hidden pt-6 lg:block">Coba gratis {PENGATURAN.trialHari} hari. Nggak perlu kartu atau bayar apa-apa dulu.</p></div>
      </aside>
    </div>
  );
}
