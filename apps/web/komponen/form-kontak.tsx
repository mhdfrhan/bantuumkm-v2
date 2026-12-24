'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { Tombol } from '@bantu/ui/components/tombol';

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

/** Isian hanya diperiksa di browser. Belum ada yang dikirim atau disimpan. */
export function FormKontak({ isian = BAWAAN, tombol = 'Kirim pesan' }: { isian?: IsianSurat[]; tombol?: string }) {
  const [isi, aturIsi] = useState<Record<string, string>>({});
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [terkirim, aturTerkirim] = useState(false);
  const judul = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (terkirim) judul.current?.focus(); }, [terkirim]);
  const kolom = (k: IsianSurat) => ({
    name: k.kunci, label: k.label, bantu: k.bantu, autoComplete: k.isi, value: isi[k.kunci] ?? '', salah: salah[k.kunci],
    onChange: (e: { target: { value: string } }) => {
      aturIsi({ ...isi, [k.kunci]: e.target.value });
      if (salah[k.kunci]) aturSalah({ ...salah, [k.kunci]: periksa(k, e.target.value.trim()) });
    },
  });
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hasil = Object.fromEntries(isian.map((k) => [k.kunci, periksa(k, (isi[k.kunci] ?? '').trim())]));
    aturSalah(hasil);
    const gagal = isian.find((k) => hasil[k.kunci]);
    if (gagal) (e.currentTarget.elements.namedItem(gagal.kunci) as HTMLElement).focus();
    else aturTerkirim(true);
  };
  if (terkirim) return (
    <div className="terkirim">
      <h2 tabIndex={-1} ref={judul}>Sip, isiannya udah lengkap</h2>
      <p>Halaman ini masih percobaan, jadi pesan kamu belum dikirim ke siapa pun dan nggak disimpan.</p>
      <Tombol teks="Tulis lagi" size="lg" onClick={() => { aturIsi({}); aturTerkirim(false); }} />
    </div>
  );
  return (
    <form className="surat" onSubmit={kirim} noValidate>
      {isian.map((k) => (k.panjang ? <IsianPanjang key={k.kunci} {...kolom(k)} /> : <Isian key={k.kunci} {...kolom(k)} />))}
      <Tombol type="submit" teks={tombol} size="lg" className="justify-self-start" />
    </form>
  );
}
