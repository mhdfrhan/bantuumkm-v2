'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { Tombol } from '@bantu/ui/components/tombol';
import { ALAMAT } from '@bantu/data/pengaturan';
import { DARI_SERVER } from '@/isi/setelan';

export type IsianSurat = { kunci: string; label: string; kosong: string; panjang?: boolean; bantu?: string; isi?: string };
const BAWAAN: IsianSurat[] = [
  { kunci: 'nama', label: 'Nama kamu', kosong: 'Namanya belum diisi nih.', isi: 'name' },
  { kunci: 'balas', label: 'Nomor HP atau email', kosong: 'Isi nomor HP atau email dulu, biar bisa kami balas.' },
  { kunci: 'pesan', label: 'Mau tanya apa?', kosong: 'Pesannya belum ditulis nih.', panjang: true },
];
function periksa(k: IsianSurat, v: string): string {
  if (!v) return k.kosong;
  if (k.kunci !== 'balas') return '';
  const hp = /^[+\d][\d\s-]*$/.test(v) && v.replace(/\D/g, '').length >= 9;
  return hp || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Kayaknya nomor HP atau emailnya belum lengkap.';
}

type Jawab = { ok: true } | { ok: false; pesan: string; isian: Record<string, string> };
const NAMA_SERVER: Record<string, string> = { name: 'nama', reply: 'balas', business: 'usaha', message: 'pesan' };
const GAGAL = 'Pesannya belum terkirim. Cek internetmu, lalu coba lagi.';
async function kirimSurat(topik: 'umum' | 'modul', isi: Record<string, string>, jebakan: string): Promise<Jawab> {
  try {
    const r = await fetch(`${ALAMAT.api}/v1/contact`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ topic: topik, name: isi.nama ?? '', reply: isi.balas ?? '', business: isi.usaha ?? '', message: isi.pesan ?? '', website: jebakan }),
    });
    if (r.ok) return { ok: true };
    const { error: e } = (await r.json()) as { error?: { message?: string; fields?: Record<string, string> } };
    const isian = Object.fromEntries(Object.entries(e?.fields ?? {}).flatMap(([k, v]) => (NAMA_SERVER[k] ? [[NAMA_SERVER[k], v]] : [])));
    return { ok: false, pesan: r.status === 429 ? 'Kamu udah beberapa kali kirim. Coba lagi sejam lagi, ya.' : e?.message ?? GAGAL, isian };
  } catch { return { ok: false, pesan: GAGAL, isian: {} }; }
}

/** Pesannya masuk ke menu Tiket di admin. Kalau datanya masih contoh, nggak ada yang dikirim dan itu dibilangin. */
export function FormKontak({ topik = 'umum', isian = BAWAAN, tombol = 'Kirim pesan' }: { topik?: 'umum' | 'modul'; isian?: IsianSurat[]; tombol?: string }) {
  const [isi, aturIsi] = useState<Record<string, string>>({});
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [terkirim, aturTerkirim] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [gagal, aturGagal] = useState('');
  const jebakan = useRef<HTMLInputElement>(null);
  const judul = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (terkirim) judul.current?.focus(); }, [terkirim]);
  const kolom = (k: IsianSurat) => ({
    name: k.kunci, label: k.label, bantu: k.bantu, autoComplete: k.isi, value: isi[k.kunci] ?? '', salah: salah[k.kunci],
    onChange: (e: { target: { value: string } }) => {
      aturIsi({ ...isi, [k.kunci]: e.target.value });
      if (salah[k.kunci]) aturSalah({ ...salah, [k.kunci]: periksa(k, e.target.value.trim()) });
    },
  });
  const kirim = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sibuk) return;
    const formulir = e.currentTarget.elements;
    const sorot = (k: string) => (formulir.namedItem(k) as HTMLElement | null)?.focus();
    const hasil = Object.fromEntries(isian.map((k) => [k.kunci, periksa(k, (isi[k.kunci] ?? '').trim())]));
    aturSalah(hasil);
    aturGagal('');
    const kurang = isian.find((k) => hasil[k.kunci]);
    if (kurang) return sorot(kurang.kunci);
    if (!DARI_SERVER) return aturTerkirim(true);
    aturSibuk(true);
    const h = await kirimSurat(topik, isi, jebakan.current?.value ?? '');
    aturSibuk(false);
    if (h.ok) return aturTerkirim(true);
    aturSalah(h.isian);
    const tolak = isian.find((k) => h.isian[k.kunci]);
    if (tolak) sorot(tolak.kunci);
    else aturGagal(h.pesan);
  };
  if (terkirim) return (
    <div className="terkirim">
      <h2 tabIndex={-1} ref={judul}>{DARI_SERVER ? 'Makasih, pesanmu udah masuk' : 'Sip, isiannya udah lengkap'}</h2>
      <p>{DARI_SERVER ? 'Tim kami balas lewat nomor atau email yang kamu tulis.' : 'Halaman ini masih percobaan, jadi pesan kamu belum dikirim ke siapa pun dan nggak disimpan.'}</p>
      <Tombol teks="Tulis lagi" size="lg" onClick={() => { aturIsi({}); aturTerkirim(false); }} />
    </div>
  );
  return (
    <form method="post" className="surat" onSubmit={kirim} noValidate>
      {isian.map((k) => (k.panjang ? <IsianPanjang key={k.kunci} {...kolom(k)} /> : <Isian key={k.kunci} {...kolom(k)} />))}
      <input ref={jebakan} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {gagal && <p role="alert" className="text-base font-bold text-bahaya">{gagal}</p>}
      <Tombol type="submit" teks={sibuk ? 'Lagi dikirim' : tombol} disabled={sibuk} size="lg" className="justify-self-start" />
    </form>
  );
}
