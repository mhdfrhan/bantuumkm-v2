'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ALAMAT } from '@bantu/data/pengaturan';
import { isiTahap, jalanPulih, kodeDimatikan, LANGKAH_PULIH, TAHAP_PULIH as TAHAP, TULISAN_PULIH, WA_BERHENTI, type KeLain, type TahapPulih } from '@bantu/data/pulih';
import type { CaraPulih, PesanWa } from '@bantu/data/tipe';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Tombol } from '@bantu/ui/components/tombol';
import { pindahLangkah } from '@bantu/ui/lib/halus';
import { urut } from '@bantu/ui/lib/urut';
import { RuangAkun } from '@/komponen/akun';
import { GalatUmum } from '@/komponen/galat-umum';
import { JalanLain } from '@/komponen/jalan-lain';
import { KirimWa } from '@/komponen/kirim-wa';
import { KODE_CONTOH, layanan } from '@/komponen/layanan';

const TOMBOL = { nomor: 'Lanjut', email: 'Kirim kodenya', wa: 'Cek kodenya', kode: 'Cek kodenya', tim: 'Cek kodenya', sandi: 'Simpan dan masuk' } as const;
const KONTAK = `${ALAMAT.web}/kontak`;

export default function LupaSandi() {
  const router = useRouter();
  const [cara, aturCara] = useState<CaraPulih | null>(null);
  /** null berarti masih dicek jalan mana yang bisa ngirim kode. */
  const [tahap, aturTahap] = useState<TahapPulih | null>(null);
  const [email, aturEmail] = useState('');
  const [nomor, aturNomor] = useState('');
  const [pesan, aturPesan] = useState<PesanWa | null>(null);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function cek() { const h = await layanan.caraPulih(); aturCara(h.ok ? h.data : null); pindah(jalanPulih(h)); }
  useEffect(() => { void layanan.caraPulih().then((h) => { aturCara(h.ok ? h.data : null); aturTahap(jalanPulih(h)); }); }, []);
  /** Kode yang udah dicek server, dan layar asalnya. Kata sandi baru cuma ditanya sesudah ini ada. */
  const [bukti, aturBukti] = useState<{ dari: 'wa' | 'kode' | 'tim'; kode: string } | null>(null);
  const pindah = (ke: TahapPulih, galat: Record<string, string> = {}) => pindahLangkah(() => { aturTahap(ke); aturSalah(galat); aturUmum(null); }, (LANGKAH_PULIH[ke] ?? 0) < (LANGKAH_PULIH[tahap ?? 'nomor'] ?? 0));
  const pilih = (ke: KeLain) => { if (ke === 'kontak') location.assign(KONTAK); else if (ke === 'masuk') router.push('/masuk'); else pindah(ke); };
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const kode = String(d.get('kode') ?? '').trim(), sandi = String(d.get('sandi') ?? '');
    aturSibuk(true); aturSalah({}); aturUmum(null);
    if (tahap === 'sandi') {
      if (!bukti) return;
      const h = bukti.dari === 'wa' ? await layanan.gantiSandiWa(nomor.trim(), bukti.kode, sandi) : bukti.dari === 'tim' ? await layanan.gantiSandiTim(nomor.trim(), bukti.kode, sandi) : await layanan.gantiSandi(email.trim(), bukti.kode, sandi);
      /* Server langsung ngasih sesi baru, jadi nggak perlu masuk lagi. Tombolnya tetap mati selama pindah halaman. */
      if (h.ok) { kabari(TULISAN_PULIH.beres); router.replace('/ringkasan'); return; }
      aturSibuk(false);
      /* Kodenya keburu lewat waktu selagi mikirin kata sandi. */
      if (h.galat.isian.kode) { pindah(bukti.dari, h.galat.isian); return; }
      aturSalah(h.galat.isian); if (!Object.keys(h.galat.isian).length) aturUmum(h.galat.pesan);
      return;
    }
    const mengecek = tahap === 'wa' || tahap === 'kode' || tahap === 'tim';
    const h = mengecek ? await layanan.cekKode(tahap === 'kode' ? 'email' : tahap, tahap === 'kode' ? email.trim() : nomor.trim(), kode) : tahap === 'nomor' ? await layanan.mintaKodeWa(nomor.trim()) : await layanan.mintaKodeSandi(email.trim());
    aturSibuk(false);
    if (h.ok) { if (mengecek) aturBukti({ dari: tahap, kode }); if (h.data) aturPesan(h.data); pindah(mengecek ? 'sandi' : tahap === 'nomor' ? 'wa' : 'kode'); return; }
    /* Salah satunya bisa aja baru mati. Yang masih bisa ngirim langsung dibukain. */
    if (h.galat.kode === 'wa_mati' || h.galat.kode === 'email_mati') { await cek(); return; }
    aturSalah(h.galat.isian); if (!Object.keys(h.galat.isian).length) aturUmum(h.galat.pesan);
  }
  if (!tahap) return <RuangAkun judul={TAHAP.nomor.judul} ket="Tunggu sebentar, ya." gambar={['laptop', 'label', 'koin']} alas="bg-biru"><div className="h-40" /></RuangAkun>;
  const berhenti = tahap === 'wa' && !!cara && !cara.wa;
  return (
    <RuangAkun kunci={tahap} langkah={LANGKAH_PULIH[tahap]} {...(berhenti ? WA_BERHENTI : isiTahap(tahap))} gambar={['laptop', 'label', 'koin']} alas="bg-biru">
      {tahap === 'mati' || tahap === 'putus' ? (
        <div className="grid gap-5">
          {tahap === 'mati' && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>{TULISAN_PULIH.masih_masuk}</p><p>{TULISAN_PULIH.tim}</p></div>}
          {!(tahap === 'mati' && kodeDimatikan()) && <Tombol size="lg" disabled={sibuk} onClick={async () => { aturSibuk(true); await cek(); aturSibuk(false); }} teks={sibuk ? 'Lagi dicek' : 'Coba lagi'} />}
          {tahap === 'mati' && <Button asChild variant={kodeDimatikan() ? 'default' : 'secondary'} size="lg"><a href={KONTAK}>Hubungi tim</a></Button>}
          <JalanLain tahap={tahap} cara={cara} onPilih={pilih} />
        </div>
      ) : (
        <form method="post" onSubmit={kirim} noValidate className="grid gap-5">
          {tahap === 'sandi' && <>
            <p role="status" className="inline-flex min-h-12 animate-lompat items-center gap-2.5 justify-self-start rounded-full bg-mint py-1.5 pr-5 pl-2 font-bold" style={urut(6)}><span className="grid size-9 place-items-center rounded-full bg-hijau text-white"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-5"><path d="M5 13l4.5 4.5L19 7" pathLength={1} strokeDasharray={1} className="animate-gores" /></svg></span>{TULISAN_PULIH.cocok}</p>
            {/* Supaya pengelola kata sandi di browser nyimpennya di akun yang benar. */}
            <input type="text" name="akun" autoComplete="username" value={bukti?.dari === 'kode' ? email : nomor} readOnly hidden />
            <IsianSandi label="Kata sandi baru" name="sandi" autoComplete="new-password" autoFocus bantu="Minimal 8 karakter." salah={salah.kata_sandi} />
          </>}
          {(tahap === 'nomor' || tahap === 'tim') && <Isian label="Nomor WA" type="tel" autoComplete="tel" value={nomor} onChange={(e) => aturNomor(e.target.value)} salah={salah.nomor_wa} placeholder="0812 3456 7890" />}
          {tahap === 'email' && cara?.wa_berhenti && <p role="status" className="rounded-2xl bg-krem px-5 py-3.5">{TULISAN_PULIH.pindah_email}</p>}
          {tahap === 'email' && <Isian label="Email" type="email" autoComplete="email" value={email} onChange={(e) => aturEmail(e.target.value)} salah={salah.email} placeholder="nama@email.com" />}
          {tahap === 'wa' && pesan && <KirimWa pesan={pesan} dari={nomor.trim()} onCara={aturCara} lain={(c) => (c.email ? <Button type="button" variant="secondary" size="lg" onClick={() => pindah('email')}>Pakai email</Button> : <Button asChild variant="secondary" size="lg"><a href={KONTAK}>Hubungi tim</a></Button>)} />}
          {tahap === 'kode' && KODE_CONTOH && <p className="rounded-2xl bg-krem px-5 py-3.5">Masih percobaan, jadi emailnya belum beneran dikirim. Kode contohnya <b>{KODE_CONTOH}</b>.</p>}
          {(tahap === 'wa' || tahap === 'kode' || tahap === 'tim') && (tahap === 'tim' ? <Isian label="Kode dari tim" name="kode" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={16} salah={salah.kode} placeholder="ABCDE-FGH23" />
              : <Isian label={tahap === 'wa' ? 'Kode dari WA' : 'Kode dari email'} name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={8} salah={salah.kode} />)}
          <GalatUmum pesan={umum} />
          <Tombol type="submit" size="lg" disabled={sibuk} teks={sibuk ? (tahap === 'wa' || tahap === 'kode' || tahap === 'tim' ? 'Lagi dicek' : 'Tunggu sebentar') : TOMBOL[tahap]} />
          {!berhenti && <JalanLain tahap={tahap} cara={cara} onPilih={pilih} />}
        </form>
      )}
    </RuangAkun>
  );
}
