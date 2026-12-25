'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Isian } from '@bantu/ui/components/isian';
import { bantuan } from '@/isi/tanya';
import { TanyaJawab, type Tanya } from './tanya-jawab';

export function CariBantuan() {
  const [cari, atur] = useState('');
  const semua = bantuan();
  const kata = cari.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const cocok = (t: Tanya) => kata.every((k) => `${t.tanya} ${t.jawab}`.toLowerCase().includes(k));
  const jumlah = semua.reduce((n, k) => n + k.isi.filter(cocok).length, 0);
  return (
    <div className="isi">
      <form role="search" className="max-w-[620px]" onSubmit={(e) => e.preventDefault()} data-masuk="naik">
        <Isian label="Cari pertanyaan" type="search" autoComplete="off" placeholder="Misalnya: internet mati" value={cari} onChange={(e) => atur(e.target.value)} />
      </form>
      <p className="sr-only" role="status">{kata.length > 0 && `${jumlah} jawaban ditemukan.`}</p>
      {semua.map((k, i) => (
        <section key={k.judul} className="kelompok" aria-labelledby={`k-${i}`} hidden={!k.isi.some(cocok)}>
          <h2 id={`k-${i}`} data-masuk="naik">{k.judul}</h2>
          <div className="tj__daftar"><TanyaJawab key={cari} isi={k.isi} tampil={cocok} /></div>
        </section>
      ))}
      {jumlah === 0 && <p className="kosong">Yah, belum ada jawabannya. Coba kata lain, atau <Link className="tautan" href="/kontak">tanya kami aja</Link>.</p>}
    </div>
  );
}
