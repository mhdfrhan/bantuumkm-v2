'use client';
import { useState } from 'react';
import { CameraIcon, CameraOffIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { IsianPanjang } from '@bantu/ui/components/isian';
import { IsianPin } from '@bantu/ui/components/isian-pin';
import { kabari } from '@bantu/ui/components/kabar';
import { KATA_PIN, pinGampang } from '@bantu/data/absensi';
import type { Absen, IsiAbsensi } from '@bantu/data/tipe';
import { KameraMuka } from './kamera-muka';
import { layanan } from './layanan';
import { useRuang } from './ruang';

/** Isinya diketik dua kali, supaya nggak ada PIN yang salah pencet. `ganti` minta PIN lamanya dulu. */
export function BikinPin({ ganti, onBeres }: { ganti?: boolean; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [lama, aturLama] = useState<string | null>(ganti ? null : '');
  const [baru, aturBaru] = useState<string | null>(null);
  const [isi, aturIsi] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  const lanjut = (f: () => void) => { aturIsi(''); aturSalah(undefined); f(); };
  async function lengkap(n: string) {
    if (lama === null) { lanjut(() => aturLama(n)); return; }
    if (baru === null) { lanjut(() => (pinGampang(n) ? aturSalah(KATA_PIN) : aturBaru(n))); return; }
    if (n !== baru) { lanjut(() => aturBaru(null)); aturSalah('Belum sama. Ulangi dari awal, ya.'); return; }
    aturSibuk(true);
    const h = await layanan.aturPinAbsen(bisnis.id, { pin: n, lama: lama || undefined });
    aturSibuk(false);
    if (h.ok) { kabari(ganti ? 'PIN-nya udah diganti' : 'PIN-mu udah jadi'); onBeres(); return; }
    aturIsi(''); aturBaru(null);
    if (h.galat.isian.lama) aturLama(null);
    aturSalah(h.galat.isian.lama ?? h.galat.isian.pin ?? h.galat.pesan);
  }
  const [judul, ket] = lama === null ? ['PIN yang sekarang', 'Ketik dulu PIN absenmu.'] : baru === null ? [ganti ? 'PIN barunya' : 'Bikin PIN absen', 'Pilih 6 angka yang kamu ingat. Jangan kasih tahu siapa pun.'] : ['Ketik sekali lagi', 'Biar yakin nggak salah pencet.'];
  return <div key={judul} className="animate-naik"><IsianPin label={judul!} ket={ket} nilai={isi} onUbah={(n) => { aturIsi(n); if (n) aturSalah(undefined); }} onLengkap={(n) => void lengkap(n)} salah={salah} sibuk={sibuk} /></div>;
}

/** Absen masuk atau pulang: foto muka dulu kalau pemiliknya mewajibkan, baru PIN. */
export default function LayarAbsen({ aksi, d, onBeres }: { aksi: 'masuk' | 'pulang'; d: IsiAbsensi; onBeres: (a: Absen) => void }) {
  const { bisnis } = useRuang();
  const [adaPin, aturAdaPin] = useState(() => !!d.orang.find((o) => o.id === d.aku)?.pin);
  const [wajib, aturWajib] = useState(d.wajib_foto);
  const [setuju, aturSetuju] = useState(d.setuju_foto);
  const [foto, aturFoto] = useState<string | null>(null);
  /** null berarti pakai kamera. Kalau diisi, absennya nunggu disetujui. */
  const [alasan, aturAlasan] = useState<string | null>(null);
  const [tulis, aturTulis] = useState<{ ket: string } | null>(null);
  const [pin, aturPin] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);

  async function kirim(n: string) {
    aturSibuk(true); aturSalah(undefined);
    const h = await layanan.absenKerja(bisnis.id, { aksi, pin: n, ...(wajib && (foto ? { foto, setuju_foto: true } : { tanpa_foto: alasan ?? '' })) });
    aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    aturPin(''); aturSalah(h.galat.pesan);
    /* Aturannya bisa berubah pas layar ini kebuka. */
    if (h.galat.kode === 'perlu_pin') aturAdaPin(false);
    if (h.galat.kode === 'perlu_foto' || h.galat.kode === 'foto_rusak') { aturWajib(true); aturFoto(null); aturAlasan(null); }
  }
  if (!adaPin) return <BikinPin onBeres={() => { aturSalah(undefined); aturAdaPin(true); }} />;
  if (wajib && tulis) return (
    <form className="grid animate-naik gap-5" onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('alasan') ?? '').trim(); if (t) { aturAlasan(t); aturTulis(null); } else aturSalah('Tulis dulu alasannya.'); }}>
      <p className="flex items-start gap-4 rounded-3xl bg-krem p-5"><CameraOffIcon className="size-6 shrink-0" aria-hidden /><span>{tulis.ket} {aksi === 'masuk' ? 'Kamu tetap bisa absen, nanti dicek dulu sama pemilik atau manajermu.' : 'Kamu tetap bisa absen pulang. Alasannya kelihatan sama pemilik atau manajermu.'}</span></p>
      <IsianPanjang label="Kenapa tanpa foto?" name="alasan" maxLength={200} className="[&_textarea]:min-h-28" placeholder="Misalnya: kameranya pecah" salah={salah} />
      <Button type="submit" size="lg">Lanjut isi PIN</Button>
      <Button type="button" variant="ghost" onClick={() => { aturSalah(undefined); aturTulis(null); }}>Coba kamera lagi</Button>
    </form>
  );
  if (wajib && !setuju && alasan === null) return (
    <div className="grid animate-naik gap-5">
      <div className="grid gap-4 rounded-3xl bg-mint p-6"><CameraIcon className="size-9" aria-hidden /><h3 className="text-2xl font-extrabold tracking-[-0.035em]">Mukamu difoto waktu absen</h3><p>Fotonya cuma buat mastiin yang absen memang kamu. Disimpan {d.lama_foto} hari, terus dihapus. Yang bisa lihat cuma kamu, pemilik, dan yang ngurus absen.</p></div>
      <Button size="lg" onClick={() => aturSetuju(true)}>Oke, aku setuju</Button>
      <Button variant="ghost" onClick={() => aturTulis({ ket: 'Nggak apa-apa kalau kamu nggak mau difoto.' })}>Aku nggak mau difoto</Button>
    </div>
  );
  if (wajib && !foto && alasan === null) return (
    <div className="grid animate-naik gap-3">
      {salah && <p role="alert" className="text-center font-bold text-bahaya">{salah}</p>}
      <KameraMuka onFoto={(f) => { aturSalah(undefined); aturFoto(f); }} onGagal={(k) => aturTulis({ ket: k === 'izin' ? 'Kameranya belum diizinin. Buka izin kamera di pengaturan browsermu, atau absen tanpa foto.' : 'Kameranya nggak bisa dibuka.' })} />
      <Button variant="ghost" onClick={() => aturTulis({ ket: 'Mukamu nggak kebaca kamera?' })}>Nggak bisa foto</Button>
    </div>
  );
  return (
    <div className="grid justify-items-center gap-4">
      {wajib && (foto ? <div className="flex w-full animate-lompat items-center gap-4 rounded-full bg-mint p-2 pr-3"><img src={`data:image/jpeg;base64,${foto}`} alt="Fotomu barusan" className="size-16 -scale-x-100 rounded-full object-cover outline-3 outline-hijau" /><b className="mr-auto">Fotonya udah pas</b><Button variant="putih" size="sm" disabled={sibuk} onClick={() => { aturPin(''); aturFoto(null); }}>Ulangi</Button></div>
        : <p className="w-full rounded-3xl bg-krem px-5 py-4">Tanpa foto: {alasan}. <button type="button" className="min-h-11 cursor-pointer font-bold underline underline-offset-4" onClick={() => { aturPin(''); aturAlasan(null); }}>Pakai kamera aja</button></p>)}
      <div className="w-full animate-naik"><IsianPin label="PIN absenmu" ket={wajib ? undefined : aksi === 'masuk' ? 'Jam masuknya dicatat begitu PIN-nya cocok.' : 'Jam pulangnya dicatat begitu PIN-nya cocok.'} nilai={pin} onUbah={(n) => { aturPin(n); if (n) aturSalah(undefined); }} onLengkap={(n) => void kirim(n)} salah={salah} sibuk={sibuk} /></div>
    </div>
  );
}
