'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { urut } from '@bantu/ui/lib/urut';
import { alurCabang, alurSub } from '@bantu/data/alur';
import { masihJalan } from '@bantu/data/tambahan';
import { Formulir } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { PilihAlur, Urutan } from '@/komponen/pilih-alur';
import { useAmbil, useRuang } from '@/komponen/ruang';

/** Cara usahanya jalan. Bawaannya satu buat semua cabang, dan cabang tertentu boleh beda. */
export function AturAlur() {
  const { bisnis, muatUlang } = useRuang();
  /** 'semua' berarti bawaan semua cabang. */
  const [buka, aturBuka] = useState<string | null>(null);
  const [pilih, aturPilih] = useState<string[]>([]);
  const semua = alurSub(bisnis.subkategori);
  const tambahan = useAmbil('tambahan', () => layanan.tambahanUsaha(bisnis.id));
  if (!semua.length) return null;
  const bawaan = alurCabang({ ...bisnis, alur_cabang: undefined }, '');
  const beda = bisnis.cabang.filter((c) => bisnis.alur_cabang?.[c.id]);
  const cabang = bisnis.cabang.find((c) => c.id === buka);
  const mulai = (tempat: string) => { aturPilih((tempat === 'semua' ? bawaan : alurCabang(bisnis, tempat)).map((a) => a.kunci)); aturBuka(tempat); };
  const beres = async (pesan: string) => { aturBuka(null); await muatUlang(); kabari(pesan); };
  return (
    <section id="cara" className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9 lg:col-span-2" style={urut(3)}>
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Cara usahamu jalan</h2><p className="pt-1 text-sekunder">Urutan kerja dan waktu bayarnya di semua layar ngikutin ini.</p></div>
        {semua.length > 1 && <Button variant="secondary" onClick={() => mulai('semua')}>{bawaan.length ? 'Ganti caranya' : 'Pilih caranya'}</Button>}
      </div>
      {bawaan.length ? <ul className="grid gap-3">{bawaan.map((a, n) => (
        <li key={a.kunci} className="grid gap-3 rounded-3xl bg-abu p-5"><p><b className="text-lg">{a.nama}</b><span className="block text-base text-sekunder">{n ? 'Kadang dipakai' : 'Yang utama'}. {a.bayar}.</span></p><Urutan alur={a} /></li>
      ))}</ul> : <p className="rounded-3xl bg-krem p-5">Belum dipilih, jadi masih pakai urutan umum.</p>}
      {bisnis.cabang.length > 1 && semua.length > 1 && bawaan.length > 0 && (
        <div className="pt-6"><h3 className="pb-2 text-lg font-extrabold">Tiap cabang</h3>
          <ul>{bisnis.cabang.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-2 border-abu py-3 last:border-0"><span className="min-w-0"><b className="block">{c.nama}</b><span className="text-base text-sekunder">{beda.includes(c) ? alurCabang(bisnis, c.id).map((a) => a.nama).join(' + ') : 'Ikut bawaan'}</span></span><Button size="sm" variant="secondary" aria-label={`Atur cara ${c.nama}`} onClick={() => mulai(c.id)}>Bedain</Button></li>
          ))}</ul>
        </div>
      )}
      <Panel buka={!!buka} onBuka={() => aturBuka(null)} judul={cabang ? `Cara di ${cabang.nama}` : 'Cara usahamu jalan'} ket="Yang lagi jalan tetap beres pakai cara lamanya. Yang baru ngikutin pilihan ini.">
        {buka && <div className="grid gap-3">
          <Formulir tombol="Pakai cara ini" kirim={() => layanan.aturAlur(bisnis.id, cabang?.id ?? null, pilih)} onBeres={() => void beres('Caranya udah diganti')}>
            {(salah) => <><PilihAlur sub={bisnis.subkategori} punya={(tambahan.data?.punya ?? []).filter((p) => masihJalan(p)).map((p) => p.kunci)} nilai={pilih} onUbah={aturPilih} />{salah.alur && <p role="alert" className="font-bold text-bahaya">{salah.alur}</p>}</>}
          </Formulir>
          {cabang && beda.includes(cabang) && <Formulir tombol="Balik ikut bawaan" kirim={() => layanan.aturAlur(bisnis.id, cabang.id, null)} onBeres={() => void beres(`${cabang.nama} ikut bawaan lagi`)}>{() => null}</Formulir>}
        </div>}
      </Panel>
    </section>
  );
}
