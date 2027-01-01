'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { perluAjakEmail, tutupAjakanEmail } from '@bantu/data/ajakan-email';
import { PEMILIK } from '@bantu/data/peran';
import { kodeDimatikan } from '@bantu/data/pulih';
import type { PesanWa } from '@bantu/data/tipe';
import { formatPanjang } from '@bantu/data/waktu';
import { Formulir, TombolYakin } from './alat';
import { Slipku } from './gaji';
import { KirimWa } from './kirim-wa';
import { KODE_CONTOH, layanan } from './layanan';
import { keluarAkun, useAmbil, useRuang } from './ruang';
import { TutupAkun } from './tutup-akun';

/** Yang baru daftar nggak ditanya kata sandi lagi. Kolomnya muncul kalau servernya minta. */
function CekEmail({ awal, dicek, onBeres }: { awal: string; dicek: boolean; onBeres: () => void }) {
  const [dikirim, aturDikirim] = useState<string | null>(null);
  const [sandi, aturSandi] = useState(dicek);
  if (dikirim === null) return (
    <Formulir tombol="Kirim kodenya" kirim={async (d) => { const h = await layanan.mintaKodeEmail(d('email'), d('kata_sandi')); if (h.ok) return { ok: true, data: d('email') }; if (h.galat.isian.kata_sandi && !sandi) { aturSandi(true); /* Kolomnya baru muncul, tunggu dulu biar bisa langsung diketik. */ await new Promise((r) => setTimeout(r, 60)); } return h; }} onBeres={aturDikirim}>
      {(salah) => <>
        <Isian label="Email" name="email" type="email" autoComplete="email" defaultValue={awal} placeholder="nama@email.com" salah={salah.email} />
        {sandi && <IsianSandi label="Kata sandimu" name="kata_sandi" autoComplete="current-password" bantu="Biar pasti ini memang kamu." salah={salah.kata_sandi} />}
      </>}
    </Formulir>
  );
  return (
    <Formulir tombol="Cek" kirim={(d) => layanan.cekEmail(d('kode'))} onBeres={onBeres}>
      {(salah) => <>
        <p>Kodenya kami kirim ke <b className="break-words">{dikirim}</b>. Kalau belum ada, coba lihat folder Spam.</p>
        {KODE_CONTOH && <p className="rounded-2xl bg-abu px-5 py-3.5 text-base">Masih percobaan, jadi emailnya belum beneran dikirim. Pakai kode {KODE_CONTOH}.</p>}
        <Isian label="Kode dari email" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={8} salah={salah.kode} />
        <Button type="button" variant="ghost" className="w-fit" onClick={() => aturDikirim(null)}>Ganti email</Button>
      </>}
    </Formulir>
  );
}
/** Sekali aja. Tanpa ini nomornya bisa aja salah ketik waktu daftar, dan orang lain yang dapat kodenya. */
function CekNomor({ nomor, onBeres }: { nomor: string; onBeres: () => void }) {
  const [pesan, aturPesan] = useState<PesanWa | null>(null);
  if (!pesan) return <Formulir tombol="Lanjut" kirim={() => layanan.buktikanNomor()} onBeres={aturPesan}>{() => <p>Kirim satu pesan ke WA kami dari <b>{nomor}</b>, nanti kami balas kodenya. Cukup sekali ini aja.</p>}</Formulir>;
  return (
    <Formulir tombol="Cek" kirim={(d) => layanan.cekNomor(d('kode'))} onBeres={onBeres}>
      {(salah) => <><KirimWa pesan={pesan} dari={nomor} /><Isian label="Kode dari WA" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={8} salah={salah.kode} /></>}
    </Formulir>
  );
}
/** HP hilang? Keluarkan dari sini. Yang belum pernah masuk lewat aplikasi nggak perlu lihat bagian ini. */
function HpMasuk() {
  const dari = useAmbil('hp-masuk', layanan.hpMasuk);
  const [buka, aturBuka] = useState(false);
  const semua = dari.data ?? [];
  if (!semua.length) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-2 border-abu pt-5">
      <p className="min-w-0 flex-1 basis-56"><b className="block">{semua.length} HP masuk ke akunmu</b><span className="text-base text-sekunder">Kalau ada HP yang hilang atau bukan punyamu, keluarkan dari sini.</span></p>
      <Button variant="secondary" onClick={() => aturBuka(true)}>Lihat HP-nya</Button>
      <Panel buka={buka} onBuka={aturBuka} judul="HP yang masuk ke akunmu">
        <ul className="grid gap-3">{semua.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-abu p-5"><p className="min-w-0 flex-1 basis-40"><b className="block break-words">{x.nama}</b><span className="text-base text-sekunder">{x.jenis === 'ios' ? 'iPhone atau iPad' : 'Android'}, terakhir dipakai {formatPanjang(x.terakhir)}</span></p>
          <TombolYakin teks="Keluarkan" yakin="Yakin? Tekan lagi" onYakin={async () => { const h = await layanan.keluarkanHp(x.id); if (h.ok) { dari.ubah((d) => d.filter((y) => y.id !== x.id)); kabari('HP-nya udah dikeluarkan'); } else ingatkan(h.galat.pesan); }} /></li>)}</ul>
        <p className="text-base text-sekunder">HP yang dikeluarkan harus masuk lagi pakai kata sandi.</p>
      </Panel>
    </div>
  );
}
function PanelEmail({ buka, onBuka }: { buka: boolean; onBuka: (v: boolean) => void }) {
  const { sesi: { pengguna }, muatUlang } = useRuang();
  return <Panel buka={buka} onBuka={onBuka} tengah judul="Email buat lupa kata sandi">{buka && <CekEmail awal={pengguna.email ?? ''} dicek={!!pengguna.email && pengguna.email_dicek !== false} onBeres={async () => { onBuka(false); await muatUlang(); kabari('Emailnya udah dicek'); }} />}</Panel>;
}
/** Ajakan di Beranda, cuma buat pemilik. Ditutup sekali, nggak muncul lagi di perangkat ini. */
export function AjakEmail({ className }: { className?: string }) {
  const { sesi: { pengguna }, peran } = useRuang();
  const [tutup, aturTutup] = useState(false);
  if (KODE_CONTOH || peran !== PEMILIK || tutup || !perluAjakEmail(pengguna)) return null;
  return <KartuEmail className={className} onTutup={() => { tutupAjakanEmail(pengguna.id); aturTutup(true); }} />;
}
function KartuEmail({ className, onTutup }: { className?: string; onTutup: () => void }) {
  const { sesi: { pengguna } } = useRuang();
  const [buka, aturBuka] = useState(false);
  const cara = useAmbil('cara-pulih', layanan.caraPulih).data;
  /* Selama pengirimnya belum bisa, jangan ngajak. */
  if (!cara?.email) return null;
  return (
    <section aria-label="Email buat lupa kata sandi" className={cn('flex animate-naik flex-wrap items-center gap-x-6 gap-y-5 rounded-[2rem] bg-krem p-6 sm:px-8', className)}>
      <div className="min-w-0 flex-1 basis-64"><b className="block text-xl leading-snug font-extrabold tracking-[-0.03em]">{pengguna.email ? 'Emailmu belum dicek' : 'Jaga-jaga kalau lupa kata sandi'}</b><p className="pt-1 break-words">{pengguna.email ? <>Cukup sekali. Kodenya kami kirim ke <b>{pengguna.email}</b>.</> : 'Isi emailmu sekali aja. Nggak wajib, tapi bikin gampang masuk lagi.'}</p></div>
      <div className="grid w-full grid-cols-2 gap-2 sm:w-auto"><Button variant="putih" onClick={() => { onTutup(); kabari('Oke. Bisa diisi kapan aja di Pengaturan'); }}>Nanti aja</Button><Button onClick={() => aturBuka(true)}>{pengguna.email ? 'Cek email' : 'Isi email'}</Button></div>
      <PanelEmail buka={buka} onBuka={aturBuka} />
    </section>
  );
}
/** Urusan akun milik orangnya sendiri, bukan usahanya. Karyawan juga butuh, jadi dipakai di Pengaturan dan di menu akun. */
export function Akunku() {
  const { sesi: { pengguna }, muatUlang } = useRuang();
  const router = useRouter();
  const [email, aturEmail] = useState(false);
  const [nomor, aturNomor] = useState(false);
  const cara = useAmbil('cara-pulih', layanan.caraPulih).data;
  const belumDicek = pengguna.email_dicek === false;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-3">
        <p className="min-w-0 flex-1 basis-56"><b className="block break-words">{pengguna.email ?? 'Email belum diisi'}</b><span className="text-base text-sekunder">{cara && !cara.email && (!pengguna.email || belumDicek) ? (kodeDimatikan() ? 'Belum bisa diisi dulu, kode lewat email dimatikan selama testing.' : 'Belum bisa diisi dulu, karena kami belum bisa ngirim kodenya.') : !pengguna.email ? 'Isi biar gampang kalau suatu hari lupa kata sandi.' : belumDicek ? 'Belum dicek, jadi belum bisa dipakai buat lupa kata sandi.' : 'Dipakai buat lupa kata sandi.'}</span></p>
        {cara?.email && <Button variant="secondary" onClick={() => aturEmail(true)}>{!pengguna.email ? 'Isi email' : belumDicek ? 'Cek sekarang' : 'Ganti'}</Button>}
      </div>
      {(pengguna.nomor_dicek || cara?.wa || cara?.wa_berhenti) && <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-2 border-abu pt-5">
        <p className="min-w-0 flex-1 basis-56"><b className="block">WA {pengguna.nomor_wa}</b><span className="text-base text-sekunder">{pengguna.nomor_dicek ? 'Udah dicek, bisa dipakai buat lupa kata sandi.' : cara?.wa ? 'Belum dicek, jadi belum bisa dipakai buat lupa kata sandi.' : 'Belum bisa dicek dulu, WA kami lagi berhenti. Masuk ke akunmu tetap seperti biasa.'}</span></p>
        {!pengguna.nomor_dicek && cara?.wa && <Button variant="secondary" onClick={() => aturNomor(true)}>Cek sekarang</Button>}
      </div>}
      <HpMasuk />
      <Slipku />
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t-2 border-abu pt-5"><Button variant="secondary" onClick={() => void keluarAkun(router)}>Keluar dari akun</Button><TutupAkun /></div>
      <Panel buka={nomor} onBuka={aturNomor} tengah judul="Cek nomor WA-mu">{nomor && <CekNomor nomor={pengguna.nomor_wa} onBeres={async () => { aturNomor(false); await muatUlang(); kabari('Nomor WA-mu udah dicek'); }} />}</Panel>
      <PanelEmail buka={email} onBuka={aturEmail} />
    </>
  );
}
