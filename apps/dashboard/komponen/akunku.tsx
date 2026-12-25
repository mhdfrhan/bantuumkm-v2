'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Formulir } from './alat';
import { KODE_CONTOH, layanan } from './layanan';
import { IsiMfa } from './pasang-mfa';
import { keluarAkun, useRuang } from './ruang';

function CekEmail({ awal, onBeres }: { awal: string; onBeres: () => void }) {
  const [dikirim, aturDikirim] = useState<string | null>(null);
  if (dikirim === null) return (
    <Formulir tombol="Kirim kodenya" kirim={async (d) => { const h = await layanan.mintaKodeEmail(d('email'), d('kata_sandi')); return h.ok ? { ok: true, data: d('email') } : h; }} onBeres={aturDikirim}>
      {(salah) => <>
        <Isian label="Email" name="email" type="email" autoComplete="email" defaultValue={awal} placeholder="nama@email.com" salah={salah.email} />
        <IsianSandi label="Kata sandimu" name="kata_sandi" autoComplete="current-password" bantu="Biar pasti yang ganti ini memang kamu." salah={salah.kata_sandi} />
      </>}
    </Formulir>
  );
  return (
    <Formulir tombol="Cek" kirim={(d) => layanan.cekEmail(d('kode'))} onBeres={onBeres}>
      {(salah) => <>
        <p>Kodenya kami kirim ke <b className="break-words">{dikirim}</b>.</p>
        {KODE_CONTOH && <p className="rounded-2xl bg-abu px-5 py-3.5 text-base">Masih percobaan, jadi emailnya belum beneran dikirim. Pakai kode {KODE_CONTOH}.</p>}
        <Isian label="Kode dari email" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={8} salah={salah.kode} />
        <Button type="button" variant="ghost" className="w-fit" onClick={() => aturDikirim(null)}>Ganti email</Button>
      </>}
    </Formulir>
  );
}
/** Urusan akun milik orangnya sendiri, bukan usahanya. Karyawan juga butuh, jadi dipakai di Pengaturan dan di menu akun. */
export function Akunku() {
  const { sesi: { pengguna }, muatUlang } = useRuang();
  const router = useRouter();
  const [mfa, aturMfa] = useState(false);
  const [email, aturEmail] = useState(false);
  const belumDicek = pengguna.email_dicek === false;
  return (
    <>
      <p className="text-sekunder">Kode dari aplikasi autentikator dipakai buat buka bagian penting, kayak karyawan dan unduh laporan.</p>
      <div className="pt-5">{pengguna.mfa_aktif ? <Lencana nada="aman"><CheckIcon aria-hidden />Udah aktif</Lencana> : <Button onClick={() => aturMfa(true)}>Pasang sekarang</Button>}</div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-2 border-abu pt-5">
        <p className="min-w-0 flex-1 basis-56"><b className="block break-words">{pengguna.email ?? 'Email belum diisi'}</b><span className="text-base text-sekunder">{!pengguna.email ? 'Isi biar gampang kalau suatu hari lupa kata sandi.' : belumDicek ? 'Belum dicek, jadi belum bisa dipakai buat lupa kata sandi.' : 'Dipakai buat lupa kata sandi.'}</span></p>
        <Button variant="secondary" onClick={() => aturEmail(true)}>{!pengguna.email ? 'Isi email' : belumDicek ? 'Cek sekarang' : 'Ganti'}</Button>
      </div>
      <div className="mt-5 border-t-2 border-abu pt-5"><Button variant="secondary" onClick={() => void keluarAkun(router)}>Keluar dari akun</Button></div>
      <Panel buka={mfa} onBuka={aturMfa} tengah judul="Aplikasi autentikator">{mfa && <IsiMfa aktif={false} onAman={() => void muatUlang()} onBeres={() => aturMfa(false)} />}</Panel>
      <Panel buka={email} onBuka={aturEmail} tengah judul="Email buat lupa kata sandi">{email && <CekEmail awal={pengguna.email ?? ''} onBeres={async () => { aturEmail(false); await muatUlang(); kabari('Emailnya udah dicek'); }} />}</Panel>
    </>
  );
}
