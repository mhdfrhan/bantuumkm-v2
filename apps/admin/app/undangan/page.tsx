'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Memuat } from '@bantu/ui/components/keadaan';
import { buatQr, jalurQr } from '@bantu/data/qr';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';

type Undangan = { nama: string; email: string; kunci: string; alamat: string };
/** Kodenya ditaruh setelah tanda pagar, jadi nggak pernah ikut terkirim ke server web atau tercatat di lognya. */
export default function SiapkanAkun() {
  const [kode, aturKode] = useState<string | null>(null);
  const [isi, aturIsi] = useState<Undangan | null>(null);
  const [cadangan, aturCadangan] = useState<string[] | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [sibuk, aturSibuk] = useState(false);
  useEffect(() => {
    const k = location.hash.slice(1);
    history.replaceState(null, '', location.pathname);
    void (k ? layanan.bukaUndangan(k) : Promise.resolve(null)).then((h) => {
      if (h?.ok) { aturKode(k); aturIsi(h.data); } else aturGalat(h?.galat.pesan ?? 'Tautannya nggak lengkap. Buka lagi dari pesan undanganmu, ya.');
    });
  }, []);
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    if (d.get('sandi') !== d.get('ulang')) { aturSalah({ ulang: 'Belum sama dengan yang di atas.' }); return; }
    aturSibuk(true); aturSalah({});
    const h = await layanan.siapkanAkun(kode!, String(d.get('sandi')), String(d.get('kode')));
    aturSibuk(false);
    if (h.ok) { aturCadangan(h.data.cadangan); return; }
    aturSalah(Object.keys(h.galat.isian).length ? h.galat.isian : { umum: h.galat.pesan });
    form.querySelector<HTMLElement>(`[name="${Object.keys(h.galat.isian)[0]}"]`)?.focus();
  }
  const qr = isi && buatQr(isi.alamat);
  return (
    <main className="grid min-h-dvh place-items-center bg-hijau-gelap p-3 py-8">
      <div className="w-full max-w-[560px]">
        <p className="px-4 pb-5 text-2xl font-extrabold tracking-[-0.03em] text-white">BantuUMKM <span className="text-terang">Admin</span></p>
        <div className="animate-naik rounded-[2rem] bg-white p-6 sm:p-9">
          {cadangan ? <>
            <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.04em]">Simpan kode cadangan ini</h1>
            <p className="pt-3 pb-6 text-sekunder">Kalau HP-mu hilang, satu kode ini gantiin kode dari aplikasi waktu masuk. Sekali pakai, dan cuma tampil sekarang.</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-3xl bg-abu p-5 font-bold tabular-nums select-all">{cadangan.map((k) => <li key={k}>{k}</li>)}</ul>
            <div className="flex flex-wrap gap-2 pt-6"><Button asChild size="lg"><Link href="/masuk">Udah aku simpan, masuk sekarang</Link></Button><Button size="lg" variant="secondary" onClick={() => void navigator.clipboard.writeText(cadangan.join('\n')).then(() => kabari('Kodenya udah disalin'), () => ingatkan('Belum bisa disalin. Catat manual, ya.'))}>Salin semua</Button></div>
          </> : isi ? <>
            <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.04em]">Halo, {isi.nama}</h1>
            <p className="pt-3 pb-7 text-sekunder">Akunmu {isi.email}. Bikin kata sandi sama pasang autentikatornya, sekali aja.</p>
            <form method="post" onSubmit={kirim} noValidate className="grid gap-5">
              <input type="hidden" name="username" autoComplete="username" value={isi.email} readOnly />
              <IsianSandi label="Kata sandi baru" name="sandi" autoComplete="new-password" bantu="Minimal 12 karakter. Satu kalimat pendek juga boleh." salah={salah.sandi} />
              <IsianSandi label="Ulangi kata sandinya" name="ulang" autoComplete="new-password" salah={salah.ulang} />
              <section aria-label="Pasang autentikator" className="grid gap-4 rounded-3xl bg-abu p-5">
                <p>Buka aplikasi autentikator di HP, misalnya Google Authenticator, terus pindai kotak ini.</p>
                {qr && <svg viewBox={`-4 -4 ${qr.length + 8} ${qr.length + 8}`} role="img" aria-label="Kode QR buat aplikasi autentikator" shapeRendering="crispEdges" className="mx-auto w-full max-w-56 rounded-3xl bg-white"><path d={jalurQr(qr)} fill="#000" /></svg>}
                <p className="text-base text-sekunder">Lagi buka di HP itu? <a href={isi.alamat} className="font-bold text-teks underline underline-offset-4">Tekan di sini</a>, atau ketik kunci ini: <b className="break-all text-teks select-all">{isi.kunci.match(/.{1,4}/g)!.join(' ')}</b></p>
              </section>
              <Isian label="Kode 6 angka yang muncul" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} salah={salah.kode} />
              <GalatUmum pesan={salah.umum ?? null} />
              <Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi disiapin' : 'Siapin akunku'}</Button>
            </form>
          </> : galat ? <>
            <h1 className="text-3xl leading-tight font-extrabold tracking-[-0.04em]">Undangannya nggak bisa dibuka</h1>
            <p className="pt-3 pb-6 text-sekunder">{galat}</p>
            <Button asChild variant="secondary"><Link href="/masuk">Ke halaman masuk</Link></Button>
          </> : <Memuat />}
        </div>
      </div>
    </main>
  );
}
