'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { buatQr, jalurQr } from '@bantu/data/qr';
import { Formulir } from './alat';
import { KODE_CONTOH, layanan } from './layanan';

const Percobaan = ({ teks }: { teks: string }) => KODE_CONTOH && <p className="rounded-2xl bg-abu px-5 py-3.5 text-base">Masih percobaan. {teks}</p>;
/** Digambar di perangkat ini. Kuncinya nggak pernah dikirim ke layanan gambar mana pun. */
function KodeQr({ isi }: { isi: string }) {
  const m = buatQr(isi);
  return m && <svg viewBox={`-4 -4 ${m.length + 8} ${m.length + 8}`} role="img" aria-label="Kode QR buat aplikasi autentikator" shapeRendering="crispEdges" className="mx-auto w-full max-w-60 rounded-3xl bg-white"><path d={jalurQr(m)} fill="#000" /></svg>;
}

/** Pasang kode keamanan, atau cukup masukin kodenya kalau udah pernah pasang. `onAman` jalan begitu kodenya diterima server. */
export function IsiMfa({ aktif, onAman, onBeres }: { aktif: boolean; onAman?: () => void; onBeres: () => void }) {
  const [tahap, aturTahap] = useState<'sandi' | 'pindai' | 'cadangan' | 'kode'>(aktif ? 'kode' : 'sandi');
  const [kunci, aturKunci] = useState<{ rahasia: string; tautan: string } | null>(null);
  const [cadangan, aturCadangan] = useState<string[]>([]);
  if (tahap === 'kode') return (
    <Formulir tombol="Lanjut" kirim={(d) => layanan.cekMfa(d('kode').replace(/\s/g, ''))} onBeres={({ cadangan_sisa: sisa }) => { onAman?.(); if (sisa < 3) ingatkan(`Kode cadanganmu tinggal ${sisa}`); onBeres(); }}>
      {(salah) => <>
        <Isian label="Kode 6 angka" name="kode" autoFocus autoComplete="one-time-code" autoCapitalize="characters" maxLength={24} bantu="Lihat di aplikasi autentikatormu. HP-nya hilang? Pakai salah satu kode cadangan." salah={salah.kode} />
        <Percobaan teks={`Pakai kode ${KODE_CONTOH}.`} />
      </>}
    </Formulir>
  );
  if (tahap === 'sandi') return (
    <Formulir tombol="Lanjut" kirim={async (d) => { const h = await layanan.siapkanMfa(d('sandi')); if (!h.ok && h.galat.kode === 'mfa_already_on') aturTahap('kode'); return h; }} onBeres={(k) => { aturKunci(k); aturTahap('pindai'); }}>
      {(salah) => <>
        <IsianSandi label="Kata sandimu" name="sandi" autoComplete="current-password" bantu="Biar pasti yang masang ini memang kamu." salah={salah.kata_sandi} />
        <Percobaan teks="Isi apa aja boleh." />
      </>}
    </Formulir>
  );
  if (tahap === 'pindai') return (
    <div className="grid gap-5">
      <ol className="grid gap-2">
        <li><b>1.</b> Buka aplikasi autentikator di HP, misalnya Google Authenticator.</li>
        <li><b>2.</b> Pindai kotak ini. Kalau lagi buka di HP itu, <a href={kunci!.tautan} className="font-bold underline underline-offset-4">tekan di sini</a>.</li>
        <li><b>3.</b> Tulis 6 angka yang muncul.</li>
      </ol>
      <KodeQr isi={kunci!.tautan} />
      <p className="text-base text-sekunder">Nggak bisa dipindai? Ketik kunci ini di aplikasinya: <b className="break-all text-teks select-all">{kunci!.rahasia.match(/.{1,4}/g)!.join(' ')}</b></p>
      <Formulir tombol="Aktifkan" kirim={(d) => layanan.aktifkanMfa(d('kode').replace(/\s/g, ''))} onBeres={(h) => { aturKunci(null); aturCadangan(h.cadangan); aturTahap('cadangan'); onAman?.(); }}>
        {(salah) => <>
          <Isian label="Kode 6 angka" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} salah={salah.kode} />
          <Percobaan teks={`Nggak perlu pasang aplikasinya. Pakai kode ${KODE_CONTOH}.`} />
        </>}
      </Formulir>
    </div>
  );
  return (
    <div className="grid gap-5">
      <div><h3 className="text-xl font-extrabold">Simpan kode cadangan ini</h3><p className="pt-1 text-sekunder">Kalau HP-mu hilang, satu kode ini bisa gantiin kode dari aplikasi. Satu kode cuma bisa dipakai sekali. Simpan di tempat aman, karena cuma tampil sekarang.</p></div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-3xl bg-abu p-5 font-bold tabular-nums select-all">{cadangan.map((k) => <li key={k} className="break-all">{k}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <Button size="lg" onClick={() => { kabari('Akunmu udah lebih aman'); onBeres(); }}>Udah aku simpan</Button>
        <Button size="lg" variant="secondary" onClick={() => void navigator.clipboard.writeText(cadangan.join('\n')).then(() => kabari('Kodenya udah disalin'), () => ingatkan('Belum bisa disalin. Catat manual, ya.'))}>Salin semua</Button>
      </div>
    </div>
  );
}

/** Muncul di bagian yang sensitif. */
export function PasangMfa({ aktif, onBeres }: { aktif: boolean; onBeres: () => void }) {
  return (
    <section className="grid animate-naik items-center gap-8 rounded-[2rem] bg-white p-7 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
      <div className="grid place-items-center rounded-[2rem] bg-krem p-8 max-lg:hidden" aria-hidden><Gambar nama="laptop" className="h-44 w-auto animate-lompat lg:h-60" /></div>
      <div>
        <h2 className="text-3xl leading-tight font-extrabold tracking-[-0.04em]">{aktif ? 'Masukin kode keamananmu' : 'Amanin akunmu dulu, ya'}</h2>
        <p className="pt-3 pb-6 text-sekunder">{aktif ? 'Bagian ini isinya penting, jadi perlu kode sebentar. Habis itu nggak ditanya lagi selama 12 jam.' : 'Bagian ini isinya penting. Jadi selain kata sandi, kamu perlu kode dari aplikasi autentikator. Pasangnya sekali aja.'}</p>
        <IsiMfa aktif={aktif} onBeres={onBeres} />
      </div>
    </section>
  );
}

/** Dipakai waktu perintahnya baru ditolak server karena butuh kode. Habis kodenya benar, perintahnya jalan sendiri. */
export function PanelMfa({ buka, aktif, onAman, onTutup }: { buka: boolean; aktif: boolean; onAman: () => void; onTutup: () => void }) {
  return <Panel buka={buka} onBuka={(b) => { if (!b) onTutup(); }} tengah judul={aktif ? 'Masukin kode keamananmu' : 'Amanin akunmu dulu, ya'} ket={aktif ? 'Yang ini penting, jadi perlu kode sebentar. Habis itu nggak ditanya lagi selama 12 jam.' : 'Yang ini penting, jadi perlu kode dari aplikasi autentikator. Pasangnya sekali aja.'}>{buka && <IsiMfa aktif={aktif} onAman={onAman} onBeres={onTutup} />}</Panel>;
}
