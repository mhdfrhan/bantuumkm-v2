'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import type { PesanWa } from '@bantu/data/tipe';
import { formatPanjang } from '@bantu/data/waktu';
import { Formulir, TombolYakin } from './alat';
import { Slipku } from './gaji';
import { KirimWa } from './kirim-wa';
import { KODE_CONTOH, layanan } from './layanan';
import { keluarAkun, useAmbil, useRuang } from './ruang';
import { TutupAkun } from './tutup-akun';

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
        <p className="min-w-0 flex-1 basis-56"><b className="block break-words">{pengguna.email ?? 'Email belum diisi'}</b><span className="text-base text-sekunder">{cara && !cara.email && (!pengguna.email || belumDicek) ? 'Belum bisa diisi dulu, karena kami belum bisa ngirim kodenya.' : !pengguna.email ? 'Isi biar gampang kalau suatu hari lupa kata sandi.' : belumDicek ? 'Belum dicek, jadi belum bisa dipakai buat lupa kata sandi.' : 'Dipakai buat lupa kata sandi.'}</span></p>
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
      <Panel buka={email} onBuka={aturEmail} tengah judul="Email buat lupa kata sandi">{email && <CekEmail awal={pengguna.email ?? ''} onBeres={async () => { aturEmail(false); await muatUlang(); kabari('Emailnya udah dicek'); }} />}</Panel>
    </>
  );
}
