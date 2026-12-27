'use client';
import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Centang } from '@bantu/ui/components/checkbox';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { KELOMPOK_BANTUAN } from '@bantu/data/pengaturan';
import { ALAMAT, PENGATURAN } from '@bantu/data/pengaturan';
import { sesiKini } from '@bantu/data/atur-usaha';
import { rp } from '@bantu/data/tambahan';
import type { Bantuan } from '@bantu/data/tipe';
import { Formulir, kapan } from '@/komponen/alat';
import { TawaranModul } from '@/komponen/khusus';
import { SesiAturUsaha } from '@/komponen/sesi-atur';
import { contoh, layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const STATUS: Record<Bantuan['status'], [string, 'aman' | 'tunggu' | 'biasa']> = { baru: ['Udah dikirim', 'tunggu'], proses: ['Lagi dibantu', 'tunggu'], tunggu: ['Nunggu kamu', 'tunggu'], selesai: ['Selesai', 'biasa'] };
/** Ngobrol sama tim BantuUMKM, termasuk ngajuin modul khusus. */
export default function HalamanBantuan() {
  const { bisnis } = useRuang();
  const dari = useAmbil('bantuan', () => layanan.bantuan(bisnis.id));
  const [tulis, aturTulis] = useState<string | null>(null);
  const [mendesak, aturMendesak] = useState(false);
  const [lihat, aturLihat] = useState<string | null>(null);
  const dibuka = dari.data?.find((x) => x.id === lihat);
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex animate-naik flex-col items-start rounded-[2rem] bg-terang p-7 sm:p-9"><h2 className="text-3xl font-extrabold tracking-[-0.04em]">Ada yang bingung?</h2><p className="pt-2 pb-6">Tulis aja pakai bahasa sehari-hari. Jawabannya muncul di halaman ini.</p><Button className="mt-auto" onClick={() => { aturMendesak(false); aturTulis(KELOMPOK_BANTUAN[0]!); }}><PlusIcon />Tanya tim kami</Button></section>
        <section className="flex animate-naik flex-col items-start rounded-[2rem] bg-biru p-7 sm:p-9"><h2 className="text-3xl font-extrabold tracking-[-0.04em]">Alur usahamu beda sendiri?</h2><p className="pt-2 pb-6">Kami buatin modulnya. Mulai dari {rp(PENGATURAN.khusus.dari)} {PENGATURAN.khusus.ket}.</p><Button variant="putih" className="mt-auto" onClick={() => { aturMendesak(false); aturTulis('Modul khusus'); }}>Ceritain alurnya</Button></section>
      </div>
      <h2 className="px-2 pt-5 text-2xl font-extrabold tracking-[-0.035em]">Obrolanmu</h2>
      <Ambil dari={dari}>{(isi) => (isi.length
        ? <Daftar>{isi.map((t, n) => <Baris key={t.id} n={n} judul={t.judul} ket={`${t.kelompok}, ${kapan(t.pesan.at(-1)!.waktu)}`} kanan={<><Lencana nada={STATUS[t.status][1]}>{STATUS[t.status][0]}</Lencana>{t.mendesak && t.status !== 'selesai' && <Lencana nada="penting">Mendesak</Lencana>}</>} onTekan={() => aturLihat(t.id)} />)}</Daftar>
        : <Keadaan gambar="kopi" judul="Belum ada obrolan">Jawaban yang sering ditanyain juga ada di <a className="font-bold underline underline-offset-4" href={`${ALAMAT.web}/bantuan`} target="_blank" rel="noopener">Tanya jawab</a>.</Keadaan>)}</Ambil>
      <Panel buka={!!tulis} onBuka={() => aturTulis(null)} tengah judul={tulis === 'Modul khusus' ? 'Ceritain alurnya' : 'Mau tanya apa?'} ket={tulis === 'Modul khusus' ? 'Dari pelanggan datang sampai uangnya masuk.' : 'Jangan tulis kata sandi atau kode rahasia, ya.'}>
        {tulis && <Formulir<Bantuan> key={tulis} tombol="Kirim" kirim={(d) => layanan.kirimBantuan(bisnis.id, { kelompok: tulis === 'Modul khusus' ? tulis : d('kelompok'), judul: d('judul'), isi: d('isi'), mendesak })} onBeres={(t) => { aturTulis(null); dari.ulang(); aturLihat(t.id); kabari('Udah dikirim'); }}>{(salah) => <>
          {tulis !== 'Modul khusus' && <IsianPilih label="Soal apa?" name="kelompok" salah={salah.kelompok}>{KELOMPOK_BANTUAN.filter((k) => k !== 'Modul khusus').map((k) => <option key={k}>{k}</option>)}</IsianPilih>}
          <Isian label={tulis === 'Modul khusus' ? 'Nama alurnya' : 'Singkatnya'} name="judul" maxLength={80} autoComplete="off" placeholder={tulis === 'Modul khusus' ? 'Misalnya: sewa meja per jam' : 'Misalnya: struknya kepotong'} salah={salah.judul} />
          <IsianPanjang label="Ceritanya" name="isi" rows={6} maxLength={2000} salah={salah.isi} />
          {tulis !== 'Modul khusus' && <Centang nyala={mendesak} onUbah={aturMendesak} className="rounded-3xl bg-peach p-5" ket="Misalnya kasirnya nggak bisa dibuka. Kami dahuluin yang begini.">Mendesak, jualanku lagi keganggu</Centang>}
        </>}</Formulir>}
      </Panel>
      <Panel buka={!!dibuka} onBuka={() => aturLihat(null)} judul={dibuka?.judul ?? ''} ket={dibuka ? `${dibuka.nomor}, ${STATUS[dibuka.status][0].toLowerCase()}` : undefined}>{dibuka && <Obrolan t={dibuka} onUbah={dari.ulang} />}</Panel>
    </div>
  );
}
function Obrolan({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const { bisnis } = useRuang();
  return <>
    <ol className="grid gap-3">{t.pesan.map((p) => <li key={p.id} className={cn('max-w-[88%] rounded-3xl px-5 py-4', p.dari === 'tim' ? 'justify-self-start bg-abu' : 'justify-self-end bg-mint')}><p className="break-words whitespace-pre-wrap">{p.isi}</p><p className="pt-1 text-[0.9375rem] text-sekunder">{p.dari === 'tim' ? (p.oleh === 'BantuUMKM' ? 'Tim BantuUMKM' : `${p.oleh}, tim BantuUMKM`) : 'Kamu'}, {kapan(p.waktu)}</p></li>)}</ol>
    {t.kelompok === 'Modul khusus' && <TawaranModul t={t} onUbah={onUbah} />}
    <SesiAturUsaha t={t} onUbah={onUbah} />
    {contoh && !t.sesi && t.kelompok !== 'Modul khusus' && t.pesan.every((p) => p.dari === 'pelanggan') && <p className="rounded-2xl bg-krem px-5 py-4">Masih versi percobaan, jadi belum ada yang balas.</p>}
    <Formulir<Bantuan> key={t.pesan.length} tombol="Kirim balasan" kirim={(d) => layanan.balasBantuan(bisnis.id, t.id, d('isi'))} onBeres={onUbah}>{(salah) => <IsianPanjang label={t.status === 'selesai' ? 'Masih ada masalah?' : 'Balas'} name="isi" rows={3} maxLength={2000} salah={salah.isi} />}</Formulir>
    {t.status !== 'selesai' && !sesiKini(t.sesi) && <Button variant="secondary" onClick={async () => { const h = await layanan.tutupBantuan(bisnis.id, t.id); if (h.ok) { onUbah(); kabari('Ditandai selesai'); } }}>Udah beres</Button>}
  </>;
}
