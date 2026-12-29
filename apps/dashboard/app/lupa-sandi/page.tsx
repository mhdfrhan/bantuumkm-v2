'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ALAMAT } from '@bantu/data/pengaturan';
import { jalanPulih, TAHAP_PULIH as TAHAP, TULISAN_PULIH, WA_BERHENTI, type TahapPulih } from '@bantu/data/pulih';
import type { CaraPulih, PesanWa } from '@bantu/data/tipe';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Tombol, TombolTautan } from '@bantu/ui/components/tombol';
import { RuangAkun } from '@/komponen/akun';
import { GalatUmum } from '@/komponen/galat-umum';
import { KirimWa } from '@/komponen/kirim-wa';
import { KODE_CONTOH, layanan } from '@/komponen/layanan';

const TOMBOL = { nomor: 'Lanjut', email: 'Kirim kodenya', wa: 'Ganti kata sandi', kode: 'Ganti kata sandi' } as const;
const KONTAK = `${ALAMAT.web}/kontak`;
const TAUT = 'inline-flex min-h-11 items-center justify-self-start font-bold underline underline-offset-4';

export default function LupaSandi() {
  const [cara, aturCara] = useState<CaraPulih | null>(null);
  /** null berarti masih dicek jalan mana yang bisa ngirim kode. */
  const [tahap, aturTahap] = useState<TahapPulih | null>(null);
  const [email, aturEmail] = useState('');
  const [nomor, aturNomor] = useState('');
  const [pesan, aturPesan] = useState<PesanWa | null>(null);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function cek() { const h = await layanan.caraPulih(); aturCara(h.ok ? h.data : null); aturTahap(jalanPulih(h)); }
  useEffect(() => { void layanan.caraPulih().then((h) => { aturCara(h.ok ? h.data : null); aturTahap(jalanPulih(h)); }); }, []);
  const pindah = (ke: TahapPulih) => { aturTahap(ke); aturSalah({}); aturUmum(null); };
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const kode = String(d.get('kode') ?? '').trim(), sandi = String(d.get('sandi') ?? '');
    aturSibuk(true); aturSalah({}); aturUmum(null);
    const h = tahap === 'nomor' ? await layanan.mintaKodeWa(nomor.trim()) : tahap === 'wa' ? await layanan.gantiSandiWa(nomor.trim(), kode, sandi)
      : tahap === 'email' ? await layanan.mintaKodeSandi(email.trim()) : await layanan.gantiSandi(email.trim(), kode, sandi);
    aturSibuk(false);
    if (h.ok) { if (tahap === 'nomor') aturPesan(h.data); pindah(tahap === 'nomor' ? 'wa' : tahap === 'email' ? 'kode' : 'beres'); return; }
    /* Salah satunya bisa aja baru mati. Yang masih bisa ngirim langsung dibukain. */
    if (h.galat.kode === 'wa_mati' || h.galat.kode === 'email_mati') { await cek(); return; }
    aturSalah(h.galat.isian); if (!Object.keys(h.galat.isian).length) aturUmum(h.galat.pesan);
  }
  if (!tahap) return <RuangAkun judul={TAHAP.nomor.judul} ket="Tunggu sebentar, ya." gambar={['laptop', 'label', 'koin']} alas="bg-biru"><div className="h-40" /></RuangAkun>;
  const berhenti = tahap === 'wa' && !!cara && !cara.wa;
  return (
    <RuangAkun key={tahap} {...(berhenti ? WA_BERHENTI : TAHAP[tahap])} gambar={['laptop', 'label', 'koin']} alas="bg-biru">
      {tahap === 'beres' ? <TombolTautan href="/masuk" size="lg" teks="Masuk" /> : tahap === 'mati' || tahap === 'putus' ? (
        <div className="grid gap-5">
          {tahap === 'mati' && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>{TULISAN_PULIH.masih_masuk}</p><p>{TULISAN_PULIH.tim}</p></div>}
          <Tombol size="lg" disabled={sibuk} onClick={async () => { aturSibuk(true); await cek(); aturSibuk(false); }} teks={sibuk ? 'Lagi dicek' : 'Coba lagi'} />
          <div className="flex flex-wrap gap-x-6">{tahap === 'mati' && <a href={KONTAK} className={TAUT}>Hubungi tim</a>}<Link href="/masuk" className={TAUT}>Balik ke halaman masuk</Link></div>
        </div>
      ) : (
        <form onSubmit={kirim} noValidate className="grid gap-5">
          {tahap === 'nomor' && <Isian label="Nomor WA" type="tel" autoComplete="tel" value={nomor} onChange={(e) => aturNomor(e.target.value)} salah={salah.nomor_wa} placeholder="0812 3456 7890" />}
          {tahap === 'email' && cara?.wa_berhenti && <p role="status" className="rounded-2xl bg-krem px-5 py-3.5">{TULISAN_PULIH.pindah_email}</p>}
          {tahap === 'email' && <Isian label="Email" type="email" autoComplete="email" value={email} onChange={(e) => aturEmail(e.target.value)} salah={salah.email} placeholder="nama@email.com" />}
          {tahap === 'wa' && pesan && <KirimWa pesan={pesan} dari={nomor.trim()} onCara={aturCara} lain={(c) => (c.email ? <Button type="button" variant="secondary" size="lg" onClick={() => pindah('email')}>Pakai email</Button> : <Button asChild variant="secondary" size="lg"><a href={KONTAK}>Hubungi tim</a></Button>)} />}
          {tahap === 'kode' && KODE_CONTOH && <p className="rounded-2xl bg-krem px-5 py-3.5">Masih percobaan, jadi emailnya belum beneran dikirim. Kode contohnya <b>{KODE_CONTOH}</b>.</p>}
          {(tahap === 'wa' || tahap === 'kode') && <>
            <Isian label={tahap === 'wa' ? 'Kode dari WA' : 'Kode dari email'} name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={8} salah={salah.kode} />
            <IsianSandi label="Kata sandi baru" name="sandi" autoComplete="new-password" bantu="Minimal 8 karakter." salah={salah.kata_sandi} />
          </>}
          <GalatUmum pesan={umum} />
          <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? 'Tunggu sebentar' : TOMBOL[tahap]} />
          {tahap === 'wa' && !berhenti && <p className="text-base text-sekunder">Nggak dibalas? Berarti nomornya beda, atau belum pernah dicek di Akunku. {cara?.email ? 'Pakai email, atau hubungi' : 'Hubungi'} kami lewat <a href={KONTAK} className="font-bold text-teks underline underline-offset-4">halaman Kontak</a>.</p>}
          {tahap === 'nomor' && cara?.email && <button type="button" onClick={() => pindah('email')} className={TAUT}>Pakai email aja</button>}
          {tahap === 'wa' && <div className="flex flex-wrap gap-x-6"><button type="button" hidden={berhenti} onClick={() => pindah('nomor')} className={TAUT}>Ganti nomor</button>{!berhenti && cara?.email && <button type="button" onClick={() => pindah('email')} className={TAUT}>Pakai email</button>}</div>}
          {tahap === 'kode' && <button type="button" onClick={() => pindah('email')} className={TAUT}>Ganti email</button>}
          {tahap === 'email' && <>
            {cara?.wa && <button type="button" onClick={() => pindah('nomor')} className={TAUT}>Pakai WA aja</button>}
            <p className="text-base text-sekunder">Nggak pernah isi email? Hubungi kami lewat <a href={KONTAK} className="font-bold text-teks underline underline-offset-4">halaman Kontak</a>.</p>
          </>}
        </form>
      )}
    </RuangAkun>
  );
}
